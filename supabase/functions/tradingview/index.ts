// Lectnex PRO · Edge Function "tradingview": recebe os alertas (webhook) dos indicadores Lectnex no TradingView.
// Funciona sem o site aberto. Não executa ordens. Configuração no Supabase: "Verify JWT" DESLIGADO (o TradingView não manda login).
// Proteções, nesta ordem (o TradingView cancela se a resposta passar de 3 s, então tudo é curto):
//  1. só POST; corpo de até 4 KB;
//  2. token aleatório no endereço (?t=...), comparado pelo hash SHA-256 com pro_webhook_tokens (ativo);
//  3. origem: só os 4 IPs oficiais de webhook do TradingView (52.89.214.238, 34.212.75.30, 54.218.53.128, 52.32.178.7);
//  4. limite: no máximo 30 alertas por minuto por token;
//  5. validação do JSON (campos e tipos), sem aceitar campo de senha;
//  6. anti-replay: "enviado_em" precisa estar a até 5 min do relógio do servidor; atrasado (barra fechada há mais de 2 períodos) é gravado e marcado;
//  7. dedupe: o mesmo "id" do evento não entra duas vezes (unique no banco).
// Toda recusa fica em pro_webhook_falhas (sem guardar o token).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

export const IPS_TRADINGVIEW = ['52.89.214.238', '34.212.75.30', '54.218.53.128', '52.32.178.7'];
const INDICADORES = ['ancora', 'smc', 'elefante', 'ancora_smc', 'outro'];
const PROIBIDOS = /senha|password|passwd|secret|token|api[_-]?key/i;

export type Sinal = { evento_id: string; indicador: string; versao: string | null; ticker: string; contrato: string | null; timeframe: string; tipo: string; direcao: string;
    preco: number | null; stop: number | null; alvo: number | null; confirmado: boolean; atrasado: boolean; barra_em: string; enviado_em: string; bruto: Record<string, unknown> };

const txt = (v: unknown, max: number) => typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '';
const numero = (v: unknown) => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; };
const instante = (v: unknown) => { if (v == null || v === '') return null; const n = Number(v); const d = isFinite(n) ? new Date(n < 1e12 ? n * 1000 : n) : new Date(String(v)); return isNaN(d.getTime()) ? null : d; };
// "5", "15", "60", "1D", "5m", "1h" → minutos (para marcar atraso)
export function minutosTf(tf: string): number | null {
    const m = /^(\d+)\s*([smhdwSMHDW]?)$/.exec(tf.trim()); if (!m) return null;
    const n = Number(m[1]), u = m[2].toLowerCase();
    return u === 's' ? n / 60 : u === 'h' ? n * 60 : u === 'd' ? n * 1440 : u === 'w' ? n * 10080 : n;
}

// valida e normaliza o JSON do alerta; devolve {ok:false, motivo} quando recusa
export function validar(corpo: unknown, agora: Date): { ok: true; sinal: Sinal } | { ok: false; motivo: string } {
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return { ok: false, motivo: 'corpo não é um objeto JSON' };
    const c = corpo as Record<string, unknown>;
    if (Object.keys(c).some((k) => PROIBIDOS.test(k))) return { ok: false, motivo: 'campo de credencial no corpo (não envie senhas ou chaves)' };
    const evento_id = txt(c.id, 120), indicador = txt(c.indicador, 20).toLowerCase(), ticker = txt(c.ticker, 30).toUpperCase(), timeframe = txt(c.timeframe, 10), tipo = txt(c.tipo, 40).toLowerCase();
    const dir = txt(c.direcao, 10).toLowerCase(), direcao = ['compra', 'buy', 'long'].includes(dir) ? 'compra' : ['venda', 'sell', 'short'].includes(dir) ? 'venda' : ['neutro', 'flat', ''].includes(dir) ? 'neutro' : '';
    if (!evento_id) return { ok: false, motivo: 'falta "id" (identificador único do evento)' };
    if (!INDICADORES.includes(indicador)) return { ok: false, motivo: `indicador inválido: use ${INDICADORES.join(', ')}` };
    if (!ticker || !timeframe || !tipo) return { ok: false, motivo: 'faltam "ticker", "timeframe" ou "tipo"' };
    if (!direcao) return { ok: false, motivo: 'direção inválida: use compra, venda ou neutro' };
    const preco = numero(c.preco), stop = numero(c.stop), alvo = numero(c.alvo);
    if ([preco, stop, alvo].some((x) => Number.isNaN(x))) return { ok: false, motivo: 'preço, stop ou alvo não numérico' };
    const barra = instante(c.barra_em), enviado = instante(c.enviado_em);
    if (!barra || !enviado) return { ok: false, motivo: 'faltam "barra_em" ou "enviado_em" (horário da barra e do envio)' };
    if (Math.abs(agora.getTime() - enviado.getTime()) > 5 * 60e3) return { ok: false, motivo: 'enviado_em fora da janela de 5 min (possível reenvio/replay ou relógio errado)' };
    const tfMin = minutosTf(timeframe), atrasado = tfMin != null && agora.getTime() - barra.getTime() > (2 * tfMin + 1) * 60e3;
    const conf = c.confirmado;
    return { ok: true, sinal: { evento_id, indicador, versao: txt(c.versao, 30) || null, ticker, contrato: txt(c.contrato, 20).toUpperCase() || null, timeframe, tipo, direcao,
        preco, stop, alvo, confirmado: !(conf === false || conf === 'false' || conf === 0), atrasado, barra_em: barra.toISOString(), enviado_em: enviado.toISOString(), bruto: c } };
}

export async function sha256(s: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }

export type Deps = {
    agora: () => Date;
    acharToken: (hash: string) => Promise<{ id: string; user_id: string } | null>;
    contarUltimoMinuto: (tokenId: string) => Promise<number>;
    inserir: (row: Sinal & { user_id: string; token_id: string }) => Promise<'ok' | 'duplicado'>;
    falha: (motivo: string, ip: string, userId: string | null) => Promise<void>;
    usou: (tokenId: string) => Promise<void>;
};
export async function tratar(req: Request, d: Deps): Promise<Response> {
    const r = (status: number, o: unknown) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || '';
    if (req.method !== 'POST') return r(405, { erro: 'use POST' });
    const t = new URL(req.url).searchParams.get('t') || '';
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(t)) { await d.falha('token ausente ou malformado', ip, null); return r(401, { erro: 'token inválido' }); }
    const tok = await d.acharToken(await sha256(t));
    if (!tok) { await d.falha('token desconhecido ou revogado', ip, null); return r(401, { erro: 'token inválido' }); }
    // origem conferida depois do token para a recusa aparecer na conta do dono (com o IP recebido), útil para diagnosticar
    if (!IPS_TRADINGVIEW.includes(ip)) { await d.falha('origem fora dos IPs do TradingView', ip, tok.user_id); return r(403, { erro: 'origem não permitida' }); }
    if (await d.contarUltimoMinuto(tok.id) >= 30) { await d.falha('limite de 30 alertas por minuto', ip, tok.user_id); return r(429, { erro: 'muitos alertas por minuto' }); }
    const bruto = await req.text();
    if (bruto.length > 4096) { await d.falha('corpo maior que 4 KB', ip, tok.user_id); return r(413, { erro: 'corpo grande demais' }); }
    let corpo: unknown; try { corpo = JSON.parse(bruto); } catch (_) { await d.falha('mensagem não é JSON (configure a mensagem do alerta como JSON)', ip, tok.user_id); return r(400, { erro: 'JSON inválido' }); }
    const v = validar(corpo, d.agora());
    if (!v.ok) { await d.falha(v.motivo, ip, tok.user_id); return r(422, { erro: v.motivo }); }
    const res = await d.inserir(Object.assign({}, v.sinal, { user_id: tok.user_id, token_id: tok.id }));
    await d.usou(tok.id);
    return r(200, res === 'duplicado' ? { ok: true, duplicado: true } : { ok: true, atrasado: v.sinal.atrasado });
}

function depsSupabase(): Deps {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    return {
        agora: () => new Date(),
        acharToken: async (hash) => { const { data } = await sb.from('pro_webhook_tokens').select('id,user_id').eq('token_hash', hash).eq('ativo', true).maybeSingle(); return data ?? null; },
        contarUltimoMinuto: async (tokenId) => { const { count } = await sb.from('pro_sinais').select('id', { count: 'exact', head: true }).eq('token_id', tokenId).gte('recebido_em', new Date(Date.now() - 60e3).toISOString()); return count ?? 0; },
        inserir: async (row) => { const { error } = await sb.from('pro_sinais').insert(row); if (error && error.code === '23505') return 'duplicado'; if (error) throw error; return 'ok'; },
        falha: async (motivo, ip, userId) => { await sb.from('pro_webhook_falhas').insert({ motivo: motivo.slice(0, 200), ip: ip.slice(0, 60), user_id: userId }); },
        usou: async (tokenId) => { await sb.from('pro_webhook_tokens').update({ ultimo_uso: new Date().toISOString() }).eq('id', tokenId); }
    };
}

if (!(globalThis as Record<string, unknown>).__LX_TESTE__) {
    Deno.serve((req) => tratar(req, depsSupabase()).catch(() => new Response(JSON.stringify({ erro: 'falha interna' }), { status: 500, headers: { 'Content-Type': 'application/json' } })));
}
