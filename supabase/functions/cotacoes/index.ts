// Lectnex PRO · Edge Function "cotacoes": cotações com atraso (Yahoo Finance) para ativos dos EUA, da B3 (.SA) e câmbio.
// Só responde para quem o banco confirma como autorizado (lx_autorizado) — a página não consegue usar a função sem login.
// Recebe só os códigos dos ativos (nunca quantidade ou valor). Até 40 códigos por chamada.
// Com {historico:true} devolve o fechamento mensal (sem ajuste) dos últimos 5 anos: {historico:{SYM:{'AAAA-MM':close}}}.
// Com {historico:true, diario:true, anos?:1..10} devolve o fechamento diário (padrão: último ano): {historico:{SYM:{'AAAA-MM-DD':close}}} (data local da bolsa).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const ORIGENS = ['https://lectnex.com.br', 'https://www.lectnex.com.br', 'https://antenornonato7.github.io'];
const cors = (o: string | null) => ({
    'Access-Control-Allow-Origin': o && ORIGENS.includes(o) ? o : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
});

Deno.serve(async (req) => {
    const h = cors(req.headers.get('Origin'));
    if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json' } });
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: ok, error } = await sb.rpc('lx_autorizado');
    if (error || ok !== true) return json({ erro: 'não autorizado' }, 403);
    let corpo: { simbolos?: unknown; historico?: boolean; diario?: boolean; anos?: number } = {};
    try { corpo = await req.json(); } catch (_) { /* vazio */ }
    const lista = (Array.isArray(corpo.simbolos) ? corpo.simbolos : []).map(String).filter((s) => /^[A-Z0-9.\-^=]{1,15}$/.test(s)).slice(0, 40);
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
    const out: Record<string, unknown> = {};
    await Promise.all(lista.map(async (s) => {
        try {
            const r = await fetch(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&range=1d`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
            const m = (await r.json())?.chart?.result?.[0]?.meta;
            if (m?.regularMarketPrice) out[s] = { preco: m.regularMarketPrice, moeda: m.currency, quando: m.regularMarketTime ? m.regularMarketTime * 1000 : null,
                var: m.chartPreviousClose ? (m.regularMarketPrice / m.chartPreviousClose - 1) * 100 : null };
        } catch (_) { /* ignora o símbolo */ }
    }));
    return json({ cotacoes: out, fonte: 'Yahoo Finance (atraso de ~15 min)' });
});
