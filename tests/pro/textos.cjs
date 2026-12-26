// Textos do PRO saem sempre como texto: põe uma marca inofensiva (<i data-lxp>) em códigos, nomes, painel do indicador e dados do site,
// abre todas as telas da prévia e falha se alguma marca virar elemento da página. O controle (esc desligado) prova que o teste enxerga.
// Uso: node tests/pro/textos.cjs http://localhost:8770   (prévia de tests/pro/build-previa.sh)
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', PARTES = 4;
const marca = c => `LX'"><i data-lxp="${c}"></i>`;
const CODIGOS = ['tk', 'tks', 'ticker', 'cod', 'codigo', 'pais', 'sigla'];
// dados públicos: só textos (datas, números, endereços e chaves ficam como estão)
const marcar = (o, k = '') => typeof o === 'string' ? (CODIGOS.includes(k) || !(/^\d|^https?:|^[A-Z0-9^.=-]{1,12}$/.test(o) || o.length < 3) ? o + marca('site.' + k) : o)
    : Array.isArray(o) ? o.map(x => marcar(x, k)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([a, b]) => [a, marcar(b, a)])) : o;
// banco de demonstração: roda no navegador, logo depois de demo-supabase.js
const noBanco = `;(() => { const DB = window.__DEMO_DB, m = c => 'LX\\'"><i data-lxp="' + c + '"></i>';
    const CAMPOS = { pro_carteiras: ['nome', 'instituicao'], pro_ativos: ['codigo', 'nome', 'setor', 'rf_emissor'], pro_movimentacoes: ['observacao'], pro_trades: ['estrategia', 'nota', 'conta'], pro_acessos: ['email', 'evento', 'navegador'] };
    for (const [t, cs] of Object.entries(CAMPOS)) (DB[t] || []).forEach(r => cs.forEach(c => { r[c] = (r[c] || '') + m(t + '.' + c); }));
    (DB.pro_lectnex_estados || []).forEach(e => ['contratos', 'sinais_dia', 'stops_dia', 'saude_n', 'grau', 'setup', 'ticker'].forEach(k => { e.dados[k] = String(e.dados[k]) + m('indicador.' + k); })); })();`;
(async () => {
    const br = await pw.chromium.launch(), t0 = Date.now();
    const src = await (await fetch(BASE + '/pro.js')).text();
    const rotas = [...src.slice(src.indexOf('const GRUPOS'), src.indexOf('const PLANO')).matchAll(/\['([a-z-]+)', '/g)].map(m => m[1]).concat(['ativo?id=a1', 'ativo?id=a13']);
    if (rotas.length < 40) throw new Error('lista de telas não encontrada em pro.js');
    async function passar(telas, semEsc) {
        const ctx = await br.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(), achados = new Map(); let comTexto = 0;
        await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
        await p.route('**/data/**/*.json*', async r => { const f = await r.fetch(); if (!f.ok()) return r.fulfill({ response: f }); let j; try { j = await f.json(); } catch (_) { return r.fulfill({ response: f }); } return r.fulfill({ response: f, body: JSON.stringify(marcar(j)) }); });
        await p.route('**/demo-supabase.js*', async r => { const f = await r.fetch(); return r.fulfill({ response: f, body: await f.text() + noBanco }); });
        if (semEsc) await p.route('**/pro.js*', async r => { const f = await r.fetch(), s = await f.text(), n = s.replace(/const esc = s => String\(s == null \? '' : s\)\.replace\(\/\[&<>"'\]\/g/, "const esc = s => String(s == null ? '' : s).replace(/[\\u0000]/g"); if (n === s) throw new Error('controle: esc não encontrado em pro.js'); return r.fulfill({ response: f, body: n }); });
        await p.goto(BASE + '/index.html#/' + telas[0]); await p.waitForTimeout(2500);
        for (const h of telas) {
            await p.evaluate(x => { location.hash = '#/' + x; }, h); await p.waitForTimeout(700);
            const olhar = async onde => { const r = await p.evaluate(() => ({ L: [...document.querySelectorAll('[data-lxp]')].map(e => e.getAttribute('data-lxp') + ' em ' + (e.parentElement ? e.parentElement.tagName : '?')), t: document.getElementById('main').innerHTML.includes('data-lxp='), erro: (document.getElementById('main').textContent.match(/não carregou:.{0,80}/) || [])[0] }));
                r.L.forEach(x => achados.set(onde + ': ' + x, 1)); if (r.t) comTexto++; if (r.erro) achados.set(onde + ': tela com erro, ' + r.erro, 1); };
            await olhar(h);
            for (const alvo of ['Ativos', 'Setor']) { const b = p.locator('#main .seg button, #main .chips button').filter({ hasText: new RegExp('^' + alvo + '$') }).first(); if (h === 'consolidacao' && await b.count()) { await b.click(); await p.waitForTimeout(300); await olhar(h + ' [' + alvo + ']'); } }
        }
        await ctx.close(); return { achados: [...achados.keys()], comTexto };
    }
    const partes = Array.from({ length: PARTES }, (_, i) => rotas.filter((_, j) => j % PARTES === i));
    const R = await Promise.all(partes.map(x => passar(x))), ruins = R.flatMap(r => r.achados), comTexto = R.reduce((a, r) => a + r.comTexto, 0);
    const controle = await passar(['ativos', 'consolidacao'], true);
    await br.close();
    ruins.forEach(x => console.log('ERRO ' + x));
    if (!controle.achados.length) { console.log('ERRO controle: com esc desligado o teste não viu nada'); process.exit(1); }
    if (comTexto < 10) { console.log(`ERRO só ${comTexto} telas mostraram a marca como texto: o teste não está alcançando os dados`); process.exit(1); }
    if (ruins.length) process.exit(1);
    console.log(`ok   ${rotas.length} telas do PRO: marca sempre como texto (${comTexto} telas a mostram; controle viu ${controle.achados.length}) em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
})().catch(e => { console.log('ERRO ' + e.message); process.exit(1); });
