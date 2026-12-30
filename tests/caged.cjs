// Número do Caged lido na fonte oficial (30/12/2026, coletor/caged.py): entra na home, na agenda e no Modo Pregão enquanto o calendário não
// tem o resultado; quando o calendário tem, vale o dele. Uso: servir a pasta do site e rodar `node tests/caged.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), ler = p => JSON.parse(fs.readFileSync(p));
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('::error::' + m); } console.log((c ? 'ok   ' : 'ERRO ') + m); };
const AGORA = '2026-12-29T10:47:00-03:00';
const cal = (resultado, surpresa) => ({ atualizado_em: '2026-12-29T07:50:00-03:00', eventos: [
    { data: '2026-12-29', hora: '10h30', tipo: 'caged', pais: 'BR', evento: 'Novo Caged — emprego formal (nov)', importancia: 2, resultado: resultado || null, consenso: '+27,5 mil vagas (mediana Projeções Broadcast)', anterior: '+3.271 vagas (out)', impacto: { di: 'volatil', wdo: 'volatil' }, nota: 'Nota do dia.', surpresa: surpresa || null },
    { data: '2026-12-29', hora: '16h', tipo: 'ata-fomc', pais: 'US', evento: 'Ata (teste)', importancia: 2, resultado: null }] });
const D29 = ler('data/dias/2026-12-29.json'), corta = l => l.filter(p => p[0] <= '10:30');
const vivo = resultados => ({ atualizado_em: AGORA, noticias: [], hoje: [], mercado: { data: '2026-12-29', atualizado_em: AGORA, ibov: { anterior: D29.ibov.anterior, pontos: corta(D29.ibov.pontos) }, dolar: { anterior: D29.dolar.anterior, pontos: corta(D29.dolar.pontos) }, marcadores: [] }, ...(resultados ? { resultados } : {}) });
const SAIU = { data: '2026-12-29', itens: [{ tipo: 'caged', pais: 'BR', resultado: '−12.751 vagas', fonte: 'Ministério do Trabalho e Emprego', visto: '10h45', surpresa: { direcao: 'abaixo' } }] };
const IX = ler('data/dias/indice.json'), ate = l => l.filter(d => (d.data || d) <= '2026-12-28'), ATE28 = Array.isArray(IX) ? ate(IX) : { ...IX, dias: ate(IX.dias) };
(async () => {
    const br = await chromium.launch(), erros = [];
    const abre = async (pag, w, c, v, espera) => {
        const cx = await br.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 500, hasTouch: w < 500, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await cx.newPage();
        await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        p.on('pageerror', e => erros.push(e.message)); p.vivo = v;
        await p.route(u => !u.href.startsWith(BASE), r => /ao-vivo\/noticias-agora/.test(r.request().url()) ? r.fulfill({ json: p.vivo }) : r.abort());
        await p.route('**/data/calendario.json*', r => r.fulfill({ json: c })); await p.route('**/data/semana/*.json*', r => r.fulfill({ status: 404, body: '' }));
        await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: ATE28 })); await p.clock.install({ time: new Date(AGORA) });
        await p.goto(`${BASE}/${pag}`, { waitUntil: 'load' }); await p.waitForSelector(espera); await p.waitForTimeout(700); return p;
    };
    const tx = (p, s) => p.locator(s).first().innerText().then(t => t.replace(/\s+/g, ' ').trim()), largura = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    await Promise.all([1280, 390].map(async w => {
        const t = w < 500 ? 'celular' : 'computador', H = '#ev-lista li', A = '#ag-lista li';
        let p = await abre('index.html', w, cal(), vivo(), H); ok(/Novo Caged[^]*aguardando o número/.test(await tx(p, '#ev-lista')), `${t}: sem o número na fonte, a home segue aguardando`);
        p.vivo = vivo(SAIU); await p.clock.runFor(80e3); await p.waitForTimeout(400);
        const h = await tx(p, '#ev-lista'); ok(/Novo Caged[^]*Saiu: −12\.751 vagas/.test(h) && !/aguardando/.test(h), `${t}: o número entra sozinho na home aberta`);
        ok(await p.locator('.lx-hm-saiu').first().getAttribute('title') === 'Fonte: Ministério do Trabalho e Emprego', `${t}: home diz a fonte`); ok(await largura(p), `${t}: home sem rolagem lateral`); await p.context().close();
        p = await abre('index.html', w, cal('−12.700 vagas'), vivo(SAIU), H); ok(/Saiu: −12\.700 vagas/.test(await tx(p, '#ev-lista')), `${t}: com o resultado no calendário, vale o do calendário`); await p.context().close();
        p = await abre('index.html', w, cal(), vivo({ ...SAIU, data: '2026-12-28' }), H); ok(/aguardando o número/.test(await tx(p, '#ev-lista')), `${t}: número de outro dia não entra`); await p.context().close();
        p = await abre('macro.html', w, cal(), vivo(SAIU), A); const a = await tx(p, '#ag-lista');
        ok(/abaixo do esperado: −12\.751/.test(a) && /27,5 mil/.test(a), `${t}: agenda com saiu, esperado e a marca de abaixo`); ok(await largura(p), `${t}: agenda sem rolagem lateral`);
        await p.locator('#ag-lista summary', { hasText: 'Novo Caged' }).click(); ok(/Fonte do resultado: Ministério do Trabalho e Emprego\./.test(await tx(p, '#ag-lista details[open]')), `${t}: a nota da agenda diz a fonte`); await p.context().close();
    }));
    { const p = await abre('index.html', 1280, cal(), vivo(SAIU), '#ev-lista li'); await p.evaluate(() => document.getElementById('pg-open').click()); await p.waitForTimeout(500); await p.clock.runFor(2500);
      ok(/SAIU\s*−12\.751 vagas/.test(await tx(p, '#pg-ev')), 'Modo Pregão mostra o número'); await p.context().close(); }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await br.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('::error::' + e.message); process.exit(1); });
