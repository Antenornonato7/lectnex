// velas de verdade para as fotos, feitas pelo próprio código da função cotacoes
(globalThis as Record<string, unknown>).__LX_TESTE__ = true;
const { barras } = await import('../../supabase/functions/cotacoes/index.ts');
const y = async (t: string, q: string) => (await (await fetch(`https://query2.finance.yahoo.com/v8/finance/chart/${t}.SA?${q}`, { headers: { 'User-Agent': 'Mozilla/5.0' } })).json())?.chart?.result?.[0];
const out: Record<string, unknown[]> = {}; for (const t of ['PETR4', 'VALE3', 'ITUB4', 'MGLU3', 'B3SA3']) { const b = barras(await y(t, 'interval=1d&range=2y'), await y(t, 'interval=5m&range=1d')); out[t + '.SA'] = b; console.log(t, b.length, JSON.stringify(b[b.length - 1])); }
Deno.writeTextFileSync(Deno.args[0], 'window.__DEMO_VELAS=' + JSON.stringify(out) + ';');
