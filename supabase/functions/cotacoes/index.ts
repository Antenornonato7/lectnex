// Lectnex PRO · Edge Function "cotacoes": cotações com atraso (Yahoo Finance) para ativos dos EUA, da B3 (.SA) e câmbio.
// Só responde para quem o banco confirma como autorizado (lx_autorizado) — a página não consegue usar a função sem login.
// Recebe só os códigos dos ativos (nunca quantidade ou valor). Até 40 códigos por chamada.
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
    let corpo: { simbolos?: unknown } = {};
    try { corpo = await req.json(); } catch (_) { /* vazio */ }
    const lista = (Array.isArray(corpo.simbolos) ? corpo.simbolos : []).map(String).filter((s) => /^[A-Z0-9.\-^=]{1,15}$/.test(s)).slice(0, 40);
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
