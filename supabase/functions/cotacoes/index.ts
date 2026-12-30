// Lectnex PRO · Edge Function "cotacoes": cotações com atraso (Yahoo Finance) para ativos dos EUA, da B3 (.SA) e câmbio.
// Só responde para quem o banco confirma como autorizado (lx_autorizado) — a página não consegue usar a função sem login.
// Recebe só os códigos dos ativos (nunca quantidade ou valor). Até 40 códigos por chamada.
// Com {historico:true} devolve o fechamento mensal (sem ajuste) dos últimos 5 anos: {historico:{SYM:{'AAAA-MM':close}}}.
// Com {intraday:true} devolve o pregão atual de 5 em 5 minutos: {intraday:{SYM:{pts:[[ms,close]],prev,estado,fonte}}}; estado = pre | regular | pos | fechado.
// Com {velas:true, anos?:1..5} devolve abertura, máxima, mínima, fechamento e volume por dia (até 5 códigos): {velas:{SYM:[['AAAA-MM-DD',a,h,l,c,v]]}}.
// Com {historico:true, diario:true, anos?:1..10} devolve o fechamento diário (padrão: último ano): {historico:{SYM:{'AAAA-MM-DD':close}}} (data local da bolsa).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const ORIGENS = ['https://lectnex.com.br', 'https://www.lectnex.com.br', 'https://antenornonato7.github.io'];
const cors = (o: string | null) => ({
    'Access-Control-Allow-Origin': o && ORIGENS.includes(o) ? o : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
});

// Cache curto na própria função (vale enquanto a instância está quente): celular e computador abertos juntos fazem 1 consulta ao Yahoo por minuto.
const CACHE = new Map<string, { t: number; v: unknown }>();
const TTL = 60_000;
async function yahoo(s: string, qs: string) {
    for (const host of ['query2', 'query1']) {
        try {
            const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?${qs}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
            if (!r.ok) continue;
            const res = (await r.json())?.chart?.result?.[0];
            if (res) return res;
        } catch (_) { /* tenta o outro host */ }
    }
    return null;
}

// barras diárias do Yahoo em linhas curtas; o preço mais recente vale como fechamento do dia dele
// À noite o Yahoo tira o pregão do dia das barras diárias e só deixa o preço final: aí a abertura, a máxima e a mínima vêm das barras de 5 minutos (intra). Zero no Yahoo é falta de dado, nunca preço
export function barras(res: Record<string, any> | null | undefined, intra?: Record<string, any> | null): (string | number)[][] {
    const ts: number[] = res?.timestamp ?? [], q = res?.indicators?.quote?.[0] ?? {}, m = res?.meta ?? {}, off: number = m.gmtoffset ?? 0, out: (string | number)[][] = [];
    const dia = (t: number) => new Date((t + off) * 1000).toISOString().slice(0, 10), r = (v: number) => Math.round(v * 1e4) / 1e4;
    ts.forEach((t, i) => { const c = q.close?.[i]; if (!c) return; const b = [dia(t), r(q.open?.[i] || c), r(q.high?.[i] || c), r(q.low?.[i] || c), r(c), q.volume?.[i] ?? 0]; if (out.length && out[out.length - 1][0] === b[0]) out[out.length - 1] = b; else out.push(b); });
    const p = m.regularMarketPrice, t = m.regularMarketTime;
    if (p && t && out.length) { const d = dia(t), u = out[out.length - 1]; if (d === u[0]) { u[4] = r(p); u[2] = Math.max(u[2] as number, r(p)); u[3] = Math.min(u[3] as number, r(p)); } else if (d > (u[0] as string)) {
        const iq = intra?.indicators?.quote?.[0] ?? {}, no = ((intra?.timestamp ?? []) as number[]).map((x, i) => [x, i]).filter(([x, i]) => dia(x) === d && iq.close?.[i]).map(([, i]) => i), hs = no.map((i) => iq.high?.[i] || iq.close[i]), ls = no.map((i) => iq.low?.[i] || iq.close[i]);
        out.push([d, r(no.length ? iq.open?.[no[0]] || p : p), r(Math.max(p, m.regularMarketDayHigh || p, ...hs)), r(Math.min(p, m.regularMarketDayLow || p, ...ls)), r(p), m.regularMarketVolume || no.reduce((a, i) => a + (iq.volume?.[i] ?? 0), 0)]);
    } }
    return out;
}

if (!(globalThis as Record<string, unknown>).__LX_TESTE__) Deno.serve(async (req) => {
    const h = cors(req.headers.get('Origin'));
    if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json' } });
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: ok, error } = await sb.rpc('lx_autorizado');
    if (error || ok !== true) return json({ erro: 'não autorizado' }, 403);
    let corpo: { simbolos?: unknown; historico?: boolean; diario?: boolean; anos?: number; intraday?: boolean; velas?: boolean } = {};
    try { corpo = await req.json(); } catch (_) { /* vazio */ }
    const lista = (Array.isArray(corpo.simbolos) ? corpo.simbolos : []).map(String).filter((s) => /^[A-Z0-9.\-^=]{1,15}$/.test(s)).slice(0, 40);
    if (corpo.intraday) {
        const out: Record<string, unknown> = {}, agora = Date.now() / 1000;
        await Promise.all(lista.slice(0, 12).map(async (s) => {
            try {
                const r = await fetch(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=5m&range=1d&includePrePost=false`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
                const res = (await r.json())?.chart?.result?.[0]; if (!res) return;
                const ts: number[] = res.timestamp ?? [], cl: (number | null)[] = res.indicators?.quote?.[0]?.close ?? [], m = res.meta ?? {}, p = m.currentTradingPeriod ?? {};
                const pts = ts.map((t, i) => [t * 1000, cl[i]]).filter((x) => x[1] != null);
                const dentro = (q: { start?: number; end?: number } | undefined) => q && q.start != null && q.end != null && agora >= q.start && agora < q.end;
                const estado = dentro(p.regular) ? 'regular' : dentro(p.pre) ? 'pre' : dentro(p.post) ? 'pos' : 'fechado';
                if (pts.length) out[s] = { pts, prev: m.chartPreviousClose ?? m.previousClose ?? null, estado, fonte: 'Yahoo Finance (5 min, atraso de ~15 min)' };
            } catch (_) { /* ignora o símbolo */ }
        }));
        return json({ intraday: out });
    }
    if (corpo.velas) {
        const out: Record<string, unknown> = {}, anos = Math.min(5, Math.max(1, Math.round(Number(corpo.anos) || 1)));
        await Promise.all(lista.slice(0, 5).map(async (s) => { const [d, i] = await Promise.all([yahoo(s, `interval=1d&range=${anos}y`), yahoo(s, 'interval=5m&range=1d').catch(() => null)]), b = barras(d, i); if (b.length) out[s] = b; }));
        return json({ velas: out, fonte: 'Yahoo Finance (barras diárias, atraso de ~15 min)' });
    }
    if (corpo.historico) {
        const hist: Record<string, Record<string, number>> = {};
        await Promise.all(lista.map(async (s) => {
            try {
                const r = await fetch(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?${corpo.diario ? `interval=1d&range=${Math.min(10, Math.max(1, Math.round(Number(corpo.anos) || 1)))}y` : 'interval=1mo&range=5y'}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
                const res = (await r.json())?.chart?.result?.[0];
                const ts: number[] = res?.timestamp ?? [], cl: (number | null)[] = res?.indicators?.quote?.[0]?.close ?? [];
                const m: Record<string, number> = {}, off: number = res?.meta?.gmtoffset ?? 0;
                ts.forEach((t, i) => { const c = cl[i]; if (c != null) m[new Date((t + (corpo.diario ? off : 0)) * 1000).toISOString().slice(0, corpo.diario ? 10 : 7)] = c; });
                if (Object.keys(m).length) hist[s] = m;
            } catch (_) { /* ignora o símbolo */ }
        }));
        return json({ historico: hist, fonte: corpo.diario ? 'Yahoo Finance (fechamento diário, 1 ano)' : 'Yahoo Finance (fechamento mensal, sem ajuste)' });
    }
    const out: Record<string, unknown> = {}, agora = Date.now();
    let doCache = 0;
    await Promise.all(lista.map(async (s) => {
        const c = CACHE.get(s);
        if (c && agora - c.t < TTL) { out[s] = c.v; doCache++; return; }
        try {
            const m = (await yahoo(s, 'interval=1d&range=1d'))?.meta;
            if (m?.regularMarketPrice) {
                const v = { preco: m.regularMarketPrice, moeda: m.currency, nome: m.longName || m.shortName || null, quando: m.regularMarketTime ? m.regularMarketTime * 1000 : null,
                    var: m.chartPreviousClose ? (m.regularMarketPrice / m.chartPreviousClose - 1) * 100 : null };
                out[s] = v; CACHE.set(s, { t: agora, v });
            } else if (c) out[s] = c.v;   // Yahoo sem resposta: vale a última leitura boa
        } catch (_) { if (c) out[s] = c.v; }
    }));
    if (CACHE.size > 2000) CACHE.clear();
    return json({ cotacoes: out, fonte: 'Yahoo Finance via servidor Lectnex (atraso de ~15 min)', cache: doCache });
});
