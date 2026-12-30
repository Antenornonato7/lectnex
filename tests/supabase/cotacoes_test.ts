// Barras diárias da função "cotacoes" ({velas:true}). Uso: deno test --allow-env tests/supabase/cotacoes_test.ts
(globalThis as Record<string, unknown>).__LX_TESTE__ = true;
const { barras } = await import('../../supabase/functions/cotacoes/index.ts');
const igual = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`); };
const T = Date.UTC(2026, 11, 28, 13) / 1000, D = 86400;
const res = (o: Record<string, unknown> = {}, meta: Record<string, unknown> = {}) => ({ timestamp: [T, T + D], indicators: { quote: [Object.assign({ open: [10, 11], high: [12, 13], low: [9, 10], close: [11, 12], volume: [100, 200] }, o)] }, meta: Object.assign({ gmtoffset: -10800 }, meta) });
Deno.test('duas barras, data local da bolsa', () => igual(barras(res()), [['2026-12-28', 10, 12, 9, 11, 100], ['2026-12-29', 11, 13, 10, 12, 200]], 'barras'));
Deno.test('barra vazia do último pregão usa a cotação', () => igual(barras(res({ open: [10, null], high: [12, null], low: [9, null], close: [11, null], volume: [100, null] }, { regularMarketPrice: 12.5, regularMarketTime: T + D + 3600, regularMarketDayHigh: 13, regularMarketDayLow: 11.8, regularMarketVolume: 300 })), [['2026-12-28', 10, 12, 9, 11, 100], ['2026-12-29', 12.5, 13, 11.8, 12.5, 300]], 'vazia'));
Deno.test('preço do dia corrige o fechamento sem sair da faixa', () => igual(barras(res({}, { regularMarketPrice: 14, regularMarketTime: T + D + 3600 }))[1], ['2026-12-29', 11, 14, 10, 14, 200], 'preço'));
Deno.test('sem resposta: lista vazia', () => igual([barras(null), barras({})], [[], []], 'vazio'));
Deno.test('dia que sumiu das barras diárias sai das barras de 5 minutos', () => igual(barras({ ...res({}, { regularMarketPrice: 12.5, regularMarketTime: T + 2 * D + 3600 }) }, { timestamp: [T + 2 * D, T + 2 * D + 300], indicators: { quote: [{ open: [12, 12.2], high: [12.4, 13], low: [11.9, 12.1], close: [12.2, 12.6], volume: [5, 6] }] } })[2], ['2026-12-30', 12, 13, 11.9, 12.5, 11], 'intra'));
