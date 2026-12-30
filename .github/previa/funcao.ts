// compara a função cotacoes de hoje no ar (antiga.ts) com a nova, nos mesmos pedidos que as telas fazem; o banco é um servidor de mentira que autoriza
Deno.serve({ port: 9911, onListen() {} }, () => new Response('true', { headers: { 'Content-Type': 'application/json' } }));
Deno.env.set('SUPABASE_URL', 'http://localhost:9911'); Deno.env.set('SUPABASE_ANON_KEY', 'x');
type H = (r: Request) => Promise<Response>; const hs: H[] = []; const sv = Deno.serve;
(Deno as unknown as Record<string, unknown>).serve = (f: H) => { hs.push(f); return {}; };
await import(new URL('file://' + Deno.args[0]).href); await import('../../supabase/functions/cotacoes/index.ts');
(Deno as unknown as Record<string, unknown>).serve = sv;
const pede = async (h: H, b: unknown) => { const r = await h(new Request('http://x/', { method: 'POST', headers: { Authorization: 'Bearer x', Origin: 'https://lectnex.com.br', 'Content-Type': 'application/json' }, body: JSON.stringify(b) })); return { s: r.status, o: r.headers.get('Access-Control-Allow-Origin'), j: await r.json() }; };
const forma = (v: unknown): unknown => Array.isArray(v) ? (v.length ? [forma(v[0])] : []) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, forma((v as Record<string, unknown>)[k])])) : typeof v;
let ruim = 0;
for (const [n, b] of [['cotação', { simbolos: ['PETR4.SA', '^BVSP', 'BRL=X', 'AAPL'] }], ['5 minutos', { simbolos: ['^BVSP', 'BRL=X'], intraday: true }], ['diário', { simbolos: ['^BVSP', 'EWZ'], historico: true, diario: true }], ['diário 5 anos', { simbolos: ['PETR4.SA'], historico: true, diario: true, anos: 5 }], ['mensal', { simbolos: ['PETR4.SA', '^BVSP'], historico: true }], ['vazio', {}]] as [string, unknown][]) {
    const [a, c] = await Promise.all([pede(hs[0], b), pede(hs[1], b)]); delete a.j.cache; delete c.j.cache;
    const ig = JSON.stringify(a) === JSON.stringify(c), fo = JSON.stringify(forma(a)) === JSON.stringify(forma(c)); if (!fo) ruim++;
    console.log(fo ? 'ok  ' : 'ERRO', n, a.s, c.s, ig ? 'resposta idêntica' : 'mesma forma, preço andou', JSON.stringify(a.j).length, JSON.stringify(c.j).length);
}
const v = await pede(hs[1], { simbolos: ['ITUB4.SA', 'BBAS3.SA'], velas: true, anos: 2 }); console.log('velas', v.s, Object.entries(v.j.velas as Record<string, unknown[]>).map(([k, l]) => k + ' ' + l.length + ' ' + JSON.stringify(l[l.length - 1])).join(' | '));
console.log(ruim ? ruim + ' diferença(s)' : 'tudo certo'); Deno.exit(ruim ? 1 : 0);
