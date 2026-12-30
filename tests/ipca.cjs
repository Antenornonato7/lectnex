// Número do IPCA lido no IBGE (coletor/ipca.py): entra na home, na agenda e no Modo Pregão enquanto o calendário não tem o resultado;
// quando o calendário tem, vale o dele. Uso: servir a pasta do site e rodar `node tests/ipca.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), ler = p => JSON.parse(fs.readFileSync(p));
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('::error::' + m); } console.log((c ? 'ok   ' : 'ERRO ') + m); };
const AGORA = '2026-12-11T09:06:00-03:00', D11 = ler('data/dias/2026-12-11.json');
const cal = (resultado, surpresa) => ({ atualizado_em: '2026-12-11T07:50:00-03:00', eventos: [
    { data: '2026-12-11', hora: '09h', tipo: 'ipca', pais: 'BR', evento: 'IPCA de novembro (IBGE)', importancia: 3, resultado: resultado || null, consenso: '+0,37% no mês', anterior: '+0,14% no mês (4,63% em 12 meses)', impacto: { di: 'volatil', wdo: 'volatil', win: 'volatil' }, nota: 'Nota do dia.', surpresa: surpresa || null },
    { data: '2026-12-11', hora: '11h40', tipo: 'fala-fed', pais: 'US', evento: 'Fala do Fed (teste)', importancia: 1, resultado: null }] });
const vivo = resultados => ({ atualizado_em: AGORA, noticias: [], hoje: [], mercado: { data: '2026-12-11', atualizado_em: AGORA, dolar: { anterior: D11.dolar.anterior, pontos: D11.dolar.pontos.filter(p => p[0] <= '09:05') }, marcadores: [] }, ...(resultados ? { resultados } : {}) });
const SAIU = { data: '2026-12-11', itens: [{ tipo: 'ipca', pais: 'BR', resultado: '+0,36% no mês (4,82% em 12 meses)', fonte: 'IBGE', visto: '09h02' }] };
const IX = ler('data/dias/indice.json'), ate = l => l.filter(d => (d.data || d) <= '2026-12-10'), ATE = Array.isArray(IX) ? ate(IX) : { ...IX, dias: ate(IX.dias) };
(async () => {
    const br = await chromium.launch(), erros = [];
    const abre = async (pag, w, c, v, espera) => {
        const cx = await br.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 500, hasTouch: w < 500, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await cx.newPage();
        await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        p.on('pageerror', e => erros.push(e.message)); p.vivo = v;
        await p.route(u => !u.href.startsWith(BASE), r => /ao-vivo\/noticias-agora/.test(r.request().url()) ? r.fulfill({ json: p.vivo }) : r.abort());
        await p.route('**/data/calendario.json*', r => r.fulfill({ json: c })); await p.route('**/data/semana/*.json*', r => r.fulfill({ status: 404, body: '' }));
        await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: ATE })); await p.clock.install({ time: new Date(AGORA) });
        await p.goto(`${BASE}/${pag}`, { waitUntil: 'load' }); await p.waitForSelector(espera); await p.waitForTimeout(700); return p;
    };
    const tx = (p, s) => p.locator(s).first().innerText().then(t => t.replace(/\s+/g, ' ').trim()), largura = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    await Promise.all([1280, 390].map(async w => {
        const t = w < 500 ? 'celular' : 'computador', H = '#ev-lista li', A = '#ag-lista li';
        let p = await abre('index.html', w, cal(), vivo(), H); ok(/IPCA de novembro[^]*aguardando o número/.test(await tx(p, '#ev-lista')), `${t}: sem o número na fonte, a home segue aguardando`);
        p.vivo = vivo(SAIU); await p.clock.runFor(80e3); await p.waitForTimeout(400);
        const h = await tx(p, '#ev-lista'); ok(/IPCA de novembro[^]*Saiu: \+0,36% no mês \(4,82% em 12 meses\)/.test(h) && !/aguardando/.test(h), `${t}: o número entra sozinho na home aberta`);
        ok(await p.locator('.lx-hm-saiu').first().getAttribute('title') === 'Fonte: IBGE', `${t}: home diz a fonte`); ok(await largura(p), `${t}: home sem rolagem lateral`); await p.context().close();
        p = await abre('index.html', w, cal('+0,40% no mês'), vivo(SAIU), H); ok(/Saiu: \+0,40% no mês/.test(await tx(p, '#ev-lista')), `${t}: com o resultado no calendário, vale o do calendário`); await p.context().close();
        p = await abre('index.html', w, cal(), vivo({ ...SAIU, data: '2026-12-10' }), H); ok(/aguardando o número/.test(await tx(p, '#ev-lista')), `${t}: número de outro dia não entra`); await p.context().close();
        p = await abre('macro.html', w, cal(), vivo(SAIU), A); const a = await tx(p, '#ag-lista');
        ok(/\+0,36%/.test(a) && /\+0,37%/.test(a) && /\+0,14%/.test(a), `${t}: agenda com saiu, esperado e anterior`); ok(await largura(p), `${t}: agenda sem rolagem lateral`);
        await p.locator('#ag-lista summary', { hasText: 'IPCA de novembro' }).click(); ok(/Fonte do resultado: IBGE\./.test(await tx(p, '#ag-lista details[open]')), `${t}: a nota da agenda diz a fonte`); await p.context().close();
    }));
    { const p = await abre('index.html', 1280, cal(), vivo(SAIU), '#ev-lista li'); await p.evaluate(() => document.getElementById('pg-open').click()); await p.waitForTimeout(500); await p.clock.runFor(2500);
      ok(/SAIU\s*\+0,36% no mês/.test(await tx(p, '#pg-ev')), 'Modo Pregão mostra o número'); await p.context().close(); }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await br.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('::error::' + e.message); process.exit(1); });
