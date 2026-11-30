// Lectnex PRO · Edge Function "resumo-mensal": no dia 1º, avisa no celular que o mês fechou, com aportes, proventos e vencimentos do mês seguinte.
// Quem chama: o agendamento do próprio banco (pg_cron + pg_net, migração 0013), com um segredo guardado no Vault; a função confere o hash.
// Patrimônio, rentabilidade e IR são calculados no PRO ao abrir (com cotações); o aviso só traz números que dependem das movimentações.
// "Verify JWT" desligado: a autenticação é o cabeçalho x-lx-cron (comparado por hash SHA-256 com public.pro_cron_segredo).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const brl = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function sha256(t: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }

type Mov = { user_id: string; ativo_id: string; data: string; tipo: string; quantidade: number | null; preco: number | null; valor: number | null };
type Ativo = { id: string; user_id: string; codigo: string; moeda: string; rf_vencimento: string | null };

// mês que acabou, no horário de Brasília
export function mesFechado(agora: Date) {
    const b = new Date(agora.getTime() - 3 * 3600e3), y = b.getUTCFullYear(), m = b.getUTCMonth() + 1;
    const mes = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`, prox = `${y}-${String(m).padStart(2, '0')}`;
    return { mes, prox };
}
export function montarTexto(mes: string, prox: string, movs: Mov[], ativos: Ativo[]) {
    const brlIds = new Set(ativos.filter((a) => a.moeda !== 'USD').map((a) => a.id));
    const doMes = movs.filter((m) => m.data.startsWith(mes) && brlIds.has(m.ativo_id));
    const v = (m: Mov) => Number(m.quantidade || 0) * Number(m.preco || 0);
    const aporte = doMes.filter((m) => ['compra', 'saldo_inicial'].includes(m.tipo)).reduce((x, m) => x + v(m), 0) - doMes.filter((m) => m.tipo === 'venda').reduce((x, m) => x + v(m), 0);
    const prov = doMes.filter((m) => ['dividendo', 'jcp', 'rendimento'].includes(m.tipo)).reduce((x, m) => x + Number(m.valor || 0), 0);
    const comMov = new Set(movs.map((m) => m.ativo_id));
    const venc = ativos.filter((a) => (a.rf_vencimento || '').startsWith(prox) && comMov.has(a.id));
    const nm = (k: string) => MES[+k.slice(5) - 1];
    const titulo = `Lectnex PRO · ${nm(mes)[0].toUpperCase() + nm(mes).slice(1)} fechado`;
    const partes = [`aportes ${brl(aporte)}`, `proventos ${brl(prov)}`, venc.length ? `${venc.length} vencimento${venc.length > 1 ? 's' : ''} em ${nm(prox)}` : `nenhum vencimento em ${nm(prox)}`];
    return { titulo, corpo: `${partes.join(' · ')}. Toque para ver patrimônio, rentabilidade contra o CDI e o IR do mês.`, aporte, prov, venc: venc.length };
}

export async function tratar(req: Request): Promise<Response> {
    if (req.method !== 'POST') return new Response('método não permitido', { status: 405 });
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const seg = req.headers.get('x-lx-cron') || '';
    if (seg.length < 32) return new Response('não autorizado', { status: 401 });
    const { data: s } = await sb.from('pro_cron_segredo').select('hash').eq('id', 1).maybeSingle();
    if (!s || s.hash !== await sha256(seg)) return new Response('não autorizado', { status: 401 });
    const app = Deno.env.get('ONESIGNAL_APP_ID'), key = Deno.env.get('ONESIGNAL_API_KEY');
    if (!app || !key) return Response.json({ erro: 'segredos do OneSignal ausentes' }, { status: 500 });
    const { mes, prox } = mesFechado(new Date()), out: Record<string, string> = {};
    // donos com ativos cadastrados (a preferência fica em pro_config; sem linha lá, o aviso vale como ligado)
    const { data: donos, error: e1 } = await sb.from('pro_ativos').select('user_id');
    if (e1) return Response.json({ erro: 'leitura dos ativos: ' + e1.message }, { status: 500 });
    for (const uid of [...new Set((donos || []).map((d) => d.user_id as string))]) {
        const c = { user_id: uid };
        const { data: cfg } = await sb.from('pro_config').select('prefs').eq('user_id', uid).maybeSingle();
        const prefs = ((cfg && cfg.prefs) || {}) as Record<string, unknown>;
        if (prefs.resumoPush === false) { out[c.user_id] = 'desligado'; continue; }
        const [{ data: movs }, { data: ativos }] = await Promise.all([
            sb.from('pro_movimentacoes').select('user_id, ativo_id, data, tipo, quantidade, preco, valor').eq('user_id', c.user_id),
            sb.from('pro_ativos').select('id, user_id, codigo, moeda, rf_vencimento').eq('user_id', c.user_id)]);
        if (!movs || !movs.length) { out[c.user_id] = 'sem movimentações'; continue; }
        const t = montarTexto(mes, prox, movs as Mov[], (ativos || []) as Ativo[]);
        const h = await sha256(`resumo:${c.user_id}:${mes}`), idem = `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
        const r = await fetch('https://api.onesignal.com/notifications', { method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + key },
            body: JSON.stringify({ app_id: app, target_channel: 'push', include_aliases: { external_id: [c.user_id] }, idempotency_key: idem, headings: { en: t.titulo, pt: t.titulo }, contents: { en: t.corpo, pt: t.corpo }, url: 'https://lectnex.com.br/pro/#/visao', ttl: 86400 }) });
        out[c.user_id] = r.ok ? 'enviado' : `OneSignal recusou (${r.status})`;
    }
    return Response.json({ mes, resultado: Object.values(out) });
}
if (!(globalThis as Record<string, unknown>).__LX_TESTE__) Deno.serve(tratar);
