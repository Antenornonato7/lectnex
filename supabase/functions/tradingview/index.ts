// Lectnex PRO · Edge Function "tradingview": recebe os alertas (webhook) do indicador LECTNEX PRO 3.6 no TradingView.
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
// Aviso no celular (opcional): alerta confirmado, no horário e do indicador escolhido em Configurações do PRO vira push do OneSignal
// só para o aparelho ligado à conta do dono (external_id = id do usuário). Precisa dos segredos ONESIGNAL_APP_ID e ONESIGNAL_API_KEY
// no Supabase; sem eles, nada é enviado. O push sai depois da resposta ao TradingView (não atrasa o webhook).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

export const IPS_TRADINGVIEW = ['52.89.214.238', '34.212.75.30', '54.218.53.128', '52.32.178.7'];
const INDICADORES = ['lectnex', 'outro'];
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

// tipos de evento do LECTNEX PRO 3.6.1: entrada_smc, entrada_ancora_4h, ancora_rompimento, elefante, elefante_volume, dia_encerrado
export const TIPOS_PADRAO = ['entrada_smc', 'entrada_ancora_4h', 'ancora_rompimento', 'dia_encerrado'];
export type PrefsPush = { ativo?: boolean; ini?: string; fim?: string; tipos?: string[] };
// decide se um sinal vira aviso no celular: confirmado, não atrasado, tipo de evento escolhido, dia útil e dentro da janela (horário de Brasília)
export function deveAvisar(s: Pick<Sinal, 'tipo' | 'confirmado' | 'atrasado'>, p: PrefsPush | null | undefined, agora: Date): boolean {
    const P = Object.assign({ ativo: true, ini: '08:45', fim: '18:30', tipos: TIPOS_PADRAO }, p || {});
    if (!P.ativo || !s.confirmado || s.atrasado || !(P.tipos || []).includes(s.tipo)) return false;
    const brt = new Date(agora.getTime() - 3 * 3600e3), dia = brt.getUTCDay(), hm = brt.toISOString().slice(11, 16);
    return dia > 0 && dia < 6 && hm >= P.ini && hm <= P.fim;
}
const TIPO_NOME: Record<string, string> = { entrada_smc: 'Entrada SMC', entrada_ancora_4h: 'Âncora 4H', ancora_rompimento: 'Rompimento da Âncora', elefante: 'Barra Elefante', elefante_volume: 'Elefante + volume', dia_encerrado: 'Dia encerrado' };
export function textoAviso(s: Sinal) {
    const n = (v: number | null) => v == null ? '' : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const b = s.bruto || {}, grau = typeof b.grau === 'string' && b.grau && b.grau !== '4H' ? ` ${b.grau}` : '', setup = typeof b.setup === 'string' && b.setup ? ` · ${b.setup.toLowerCase()}` : '';
    if (s.tipo === 'dia_encerrado') return { titulo: `LECTNEX 3.6 · ${s.contrato || s.ticker}`, corpo: `🛑 Limite de perda do dia atingido${setup}. Pare por hoje.` };
    const dir = s.direcao === 'compra' ? '▲ COMPRA' : s.direcao === 'venda' ? '▼ VENDA' : 'Neutro';
    return { titulo: `LECTNEX 3.6 · ${TIPO_NOME[s.tipo] || s.tipo}${grau} · ${s.contrato || s.ticker} ${s.timeframe}m`, corpo: `${dir}${setup}${s.preco != null ? ` · entrada ${n(s.preco)}` : ''}${s.stop != null ? ` · stop ${n(s.stop)}` : ''}${s.alvo != null ? ` · alvo ${n(s.alvo)}` : ''}` };
}

export async function sha256(s: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }

export type Deps = {
    agora: () => Date;
    acharToken: (hash: string) => Promise<{ id: string; user_id: string } | null>;
    contarUltimoMinuto: (tokenId: string) => Promise<number>;
    inserir: (row: Sinal & { user_id: string; token_id: string }) => Promise<'ok' | 'duplicado'>;
    falha: (motivo: string, ip: string, userId: string | null) => Promise<void>;
    usou: (tokenId: string) => Promise<void>;
    avisar?: (row: Sinal & { user_id: string }) => Promise<void>;
    depois?: (p: Promise<unknown>) => void;
    // teste pelo PRO: login do dono (JWT do Supabase) em vez dos IPs do TradingView
    autenticar?: (authorization: string) => Promise<string | null>;
    tokenAtivo?: (userId: string) => Promise<{ id: string } | null>;
    testesUltimoMinuto?: (userId: string) => Promise<number>;
    pushTeste?: (row: Sinal & { user_id: string }) => Promise<string>;
    // estado do painel (tipo "estado", 3.6.2): vai para pro_lectnex_estados, sem aviso no celular
    inserirEstado?: (row: { user_id: string; evento_id: string; barra_em: string; dados: Record<string, unknown> }) => Promise<void>;
};
const ORIGENS = ['https://lectnex.com.br', 'https://www.lectnex.com.br'];
export const corsDe = (o: string | null) => ({ 'Access-Control-Allow-Origin': o && ORIGENS.includes(o) ? o : ORIGENS[0], 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' });
// "Enviar alerta de teste" (página do PRO): mesmo caminho de validação, gravação e aviso, marcado como TESTE.
// Exige login autorizado e um endereço de webhook ativo; ignora horário e filtros do aviso para o dono conferir o celular.
export async function tratarTeste(req: Request, d: Deps): Promise<Response> {
    const h = corsDe(req.headers.get('Origin')), r = (status: number, o: unknown) => new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
    if (req.method !== 'POST') return r(405, { erro: 'use POST' });
    if (!d.autenticar || !d.tokenAtivo || !d.testesUltimoMinuto) return r(501, { erro: 'teste indisponível' });
    const uid = await d.autenticar(req.headers.get('Authorization') || '');
    if (!uid) return r(401, { erro: 'entre no PRO para testar' });
    const tok = await d.tokenAtivo(uid);
    if (!tok) return r(409, { erro: 'nenhum endereço de webhook ativo: gere um antes de testar' });
    if (await d.testesUltimoMinuto(uid) >= 5) return r(429, { erro: 'muitos testes em 1 minuto' });
    const agora = d.agora(), ms = agora.getTime(), id = `teste-${ms}-${Math.random().toString(36).slice(2, 8)}`;
    const v = validar({ id, indicador: 'lectnex', versao: '3.6.1', ticker: 'WINZ2026', contrato: 'WINZ2026', timeframe: '9', tipo: 'teste', grau: 'TESTE', setup: 'ALERTA DE TESTE', direcao: 'compra', preco: 128450, stop: 128300, alvo: 128750, barra_em: ms, enviado_em: ms, confirmado: true, teste: true }, agora);
    if (!v.ok) return r(500, { erro: v.motivo });
    const res = await d.inserir(Object.assign({}, v.sinal, { user_id: uid, token_id: tok.id }));
    const push = d.pushTeste ? await d.pushTeste(Object.assign({}, v.sinal, { user_id: uid })).catch((e) => 'erro: ' + String(e && e.message || e)) : 'indisponível';
    return r(200, { ok: res === 'ok', evento_id: id, push });
}
export async function tratar(req: Request, d: Deps): Promise<Response> {
    if (new URL(req.url).searchParams.get('teste') === '1') return tratarTeste(req, d);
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
    if (v.sinal.tipo === 'estado') {
        if (d.inserirEstado) await d.inserirEstado({ user_id: tok.user_id, evento_id: v.sinal.evento_id, barra_em: v.sinal.barra_em, dados: v.sinal.bruto });
        await d.usou(tok.id);
        return r(200, { ok: true, estado: true });
    }
    const res = await d.inserir(Object.assign({}, v.sinal, { user_id: tok.user_id, token_id: tok.id }));
    await d.usou(tok.id);
    if (res === 'ok' && d.avisar) { const p = d.avisar(Object.assign({}, v.sinal, { user_id: tok.user_id })).catch(() => { }); if (d.depois) d.depois(p); else await p; }
    return r(200, res === 'duplicado' ? { ok: true, duplicado: true } : { ok: true, atrasado: v.sinal.atrasado });
}

// manda o push pelo OneSignal só para o aparelho ligado à conta (external_id); devolve o que aconteceu, em português
async function enviarPush(row: Sinal & { user_id: string }): Promise<string> {
    const app = Deno.env.get('ONESIGNAL_APP_ID'), key = Deno.env.get('ONESIGNAL_API_KEY'); if (!app || !key) return 'segredos do OneSignal ausentes';
    const t = row.tipo === 'teste' ? { titulo: 'LECTNEX 3.6 · TESTE', corpo: '✅ Alerta de teste: o webhook e o aviso no celular estão funcionando.' } : textoAviso(row);
    const h = await sha256(row.user_id + ':' + row.evento_id), idem = `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;   // mesmo evento = mesmo aviso
    const res = await fetch('https://api.onesignal.com/notifications', { method: 'POST', signal: AbortSignal.timeout(4000), headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + key },
        body: JSON.stringify({ app_id: app, target_channel: 'push', include_aliases: { external_id: [row.user_id] }, idempotency_key: idem, headings: { en: t.titulo, pt: t.titulo }, contents: { en: t.corpo, pt: t.corpo }, url: 'https://lectnex.com.br/pro/#/sinais', ttl: 900 }) });
    const j = await res.json().catch(() => ({})) as { id?: string; errors?: unknown };
    if (!res.ok) return `OneSignal recusou (${res.status})`;
    if (!j.id || (j.errors && JSON.stringify(j.errors).includes('not subscribed'))) return 'nenhum aparelho ativado';
    return 'enviado';
}

function depsSupabase(): Deps {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    return {
        agora: () => new Date(),
        acharToken: async (hash) => { const { data } = await sb.from('pro_webhook_tokens').select('id,user_id').eq('token_hash', hash).eq('ativo', true).maybeSingle(); return data ?? null; },
        contarUltimoMinuto: async (tokenId) => { const { count } = await sb.from('pro_sinais').select('id', { count: 'exact', head: true }).eq('token_id', tokenId).gte('recebido_em', new Date(Date.now() - 60e3).toISOString()); return count ?? 0; },
        inserir: async (row) => { const { error } = await sb.from('pro_sinais').insert(row); if (error && error.code === '23505') return 'duplicado'; if (error) throw error; return 'ok'; },
        falha: async (motivo, ip, userId) => { await sb.from('pro_webhook_falhas').insert({ motivo: motivo.slice(0, 200), ip: ip.slice(0, 60), user_id: userId }); },
        usou: async (tokenId) => { await sb.from('pro_webhook_tokens').update({ ultimo_uso: new Date().toISOString() }).eq('id', tokenId); },
        avisar: async (row) => {
            const { data } = await sb.from('pro_config').select('prefs').eq('user_id', row.user_id).maybeSingle();
            if (!deveAvisar(row, (data?.prefs as Record<string, unknown> | undefined)?.sinaisPush as PrefsPush, new Date())) return;
            await enviarPush(row);
        },
        autenticar: async (authorization) => {
            if (!/^Bearer\s+\S+/.test(authorization)) return null;
            const u = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
            const [{ data: usr }, { data: ok }] = await Promise.all([u.auth.getUser(authorization.replace(/^Bearer\s+/, '')), u.rpc('lx_autorizado')]);
            return ok === true && usr?.user?.id ? usr.user.id : null;
        },
        tokenAtivo: async (userId) => { const { data } = await sb.from('pro_webhook_tokens').select('id').eq('user_id', userId).eq('ativo', true).limit(1).maybeSingle(); return data ?? null; },
        testesUltimoMinuto: async (userId) => { const { count } = await sb.from('pro_sinais').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('tipo', 'teste').gte('recebido_em', new Date(Date.now() - 60e3).toISOString()); return count ?? 0; },
        pushTeste: (row) => enviarPush(row),
        inserirEstado: async (row) => {
            const { error } = await sb.from('pro_lectnex_estados').insert(row); if (error && error.code !== '23505') throw error;
            if (Math.random() < 0.05) await sb.from('pro_lectnex_estados').delete().eq('user_id', row.user_id).lt('barra_em', new Date(Date.now() - 5 * 864e5).toISOString());
        },
        depois: (p) => { const er = (globalThis as Record<string, unknown>).EdgeRuntime as { waitUntil?: (p: Promise<unknown>) => void } | undefined; if (er && er.waitUntil) er.waitUntil(p); }
    };
}

if (!(globalThis as Record<string, unknown>).__LX_TESTE__) {
    Deno.serve((req) => tratar(req, depsSupabase()).catch(() => new Response(JSON.stringify({ erro: 'falha interna' }), { status: 500, headers: { ...corsDe(req.headers.get('Origin')), 'Content-Type': 'application/json' } })));
}
