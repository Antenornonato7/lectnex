// Notícias do pregão na Central (no lugar do Resumo do Trading Desk): lista, filtros, notícia aberta, o quadro "O que está mexendo agora" ao lado, chegada de notícia nova,
// voz, reserva sem rede e dia sem pregão, em computador, Android e iPhone. Dados reais de 30/12/2026 (fixtures/noticias-3012.json e fora-3012.json).
// Uso: node tests/pro/noticias.cjs http://localhost:8770 [pasta-prints]
const pw = require('playwright'), path = require('node:path'), NT = require('../../pro/mod-noticias.js'), F = require('./fixtures/noticias-3012.json'), MX = require('../../pro/mod-mexe.js'), Q = require('./fixtures/fora-3012.json');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3];
// Os 2 min passam com o relógio pulando (fastForward), não correndo (runFor): a página desiste do noticiário ao vivo em 9 s e da reserva em
// 12 s, e com o relógio correndo esses prazos venciam em milésimos de tempo real. O pedido era cancelado antes de a resposta voltar, às
// vezes antes de chegar ao contador deste teste, e a conferência falhava sem a página ter problema (mesma corrida de tests/dados_frescos.cjs,
// 30/12/2026). O pulo dispara cada relógio vencido uma vez, já na hora nova, e o prazo da página passa a contar em tempo real.
// chega() espera a condição (olha a cada 25 ms) em vez de uma pausa fixa.
const chega = async (p, f, ms = 4000) => { for (const t0 = Date.now(); !(await f()) && Date.now() - t0 < ms;) await p.waitForTimeout(25); return !!(await f()); };
const falhas = [], ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (!c && d !== undefined ? ': ' + JSON.stringify(d).slice(0, 400) : '')); if (!c) falhas.push(m); };
/* ---- a lista, sem navegador */
{
    const csp = /connect-src ([^;]+)/.exec(require('node:fs').readFileSync(path.join(__dirname, '../../pro/index.html'), 'utf8'))[1].split(' '), alvo = /AOVIVO = '([^']+)'/.exec(require('node:fs').readFileSync(path.join(__dirname, '../../pro/mod-noticias.js'), 'utf8'))[1];
    ver(csp.some(x => x.endsWith('/ao-vivo/') && alvo.startsWith(x)) && !csp.includes('https://raw.githubusercontent.com'), 'a página só libera a pasta do noticiário, e nada mais desse endereço', csp);
    const L = NT.lista(F.depois, F.calendario.eventos, '2026-12-30'), T = L.map(n => n.titulo);
    ver(L.length > 25 && L.every((n, i) => !i || n.hora <= L[i - 1].hora), 'lista do dia da mais nova para a mais velha', L.length);
    ver(!L.some((a, i) => L.some((b, j) => j > i && a.titulo === b.titulo)), 'nenhum título repetido');
    const c = L.find(n => n.k === 'dado:caged'); ver(c && c.hora === '10:30' && /12\.751/.test(c.res) && /27,5/.test(c.esp) && c.ib === -0.07 && c.us === 0.15, 'número do Caged com esperado, anterior e reação', c);
    ver(!L.some(n => n.dado && /PMI de Chicago/.test(n.titulo)), 'dado de importância baixa fica só na agenda');
    ver(!T.some(t => /melhor investir|coisas para saber|ranking/i.test(t)), 'texto de investimento de longo prazo fica fora');
    ver(L.filter(n => n.en).every(n => n.alto) && !L.some(n => n.en && /[ãçé]/.test(n.titulo)), 'em inglês só o que é de alto impacto');
    ver(!NT.emIngles({ fonte: 'Folha', titulo: 'Bolsas sobem com as big techs' }) && NT.emIngles({ fonte: 'CNBC', titulo: 'Dow falls 300 points' }), 'português com "as" não vira inglês');
    const g = NT.lista({ hoje: [{ titulo: 'Copom sobe a Selic para 14% ao ano', fonte: 'Folha', url: 'https://a.invalid/1', publicado: '2026-12-30T18:32-03:00', impacto: 'alto', ativos: ['DI'] }, { titulo: 'Copom sobe Selic a 14% ao ano, como esperado', fonte: 'Valor', url: 'https://a.invalid/2', publicado: '2026-12-30T18:35-03:00', impacto: 'alto', ativos: ['WDO'] }], noticias: [{ titulo: 'x', url: 'javascript:alert(1)', publicado: '2026-12-30T18:35-03:00' }] }, [], '2026-12-30');
    ver(g.length === 1 && g[0].hora === '18:32' && g[0].outras.join() === 'Valor' && g[0].ativos.join() === 'DI,WDO', 'a mesma notícia em dois veículos é uma linha só, na hora da primeira; endereço estranho não entra', g);
const o = MX.puxadores(Q.medidas.acoes && Object.fromEntries(Object.entries(Q.medidas.acoes).map(([t, x]) => [t, Object.assign({ t, nome: t }, x)])), 168224.94);
    ver(o && o.sobe.length === 4 && o.cai.length === 4 && o.sobe.every((x, i) => x.v > 0 && (!i || x.v <= o.sobe[i - 1].v)) && o.cai.every((x, i) => x.v < 0 && (!i || x.v >= o.cai[i - 1].v)) && o.cai[0].t === 'VALE3' && Math.abs(o.cai[0].v + 207.6) < 1, 'as quatro que mais puxam para cada lado, da mais forte para a mais fraca, em pontos', o);
    ver(MX.puxadores({}, 1e5) === null && MX.comum(null, '^VIX') === null && MX.mov('ES=F', { preco: 1, var: null }) === null, 'sem dado, o quadro não inventa número');
    ver(Math.abs(MX.mov('^TNX', { preco: 4.2, var: 5 }) - .2) < 1e-9 && MX.comum(Q.historico, '^GSPC') > .001, 'juro em pontos percentuais e dia comum medido em 60 pregões');
}
/* ---- a tela */
const intra = (m, quando) => { const t = Date.parse(quando), s = k => ({ pts: m[k].pontos.map(([h, v]) => [Date.parse(`${m.data}T${h}:00-03:00`), v]).filter(x => x[0] <= t), prev: m[k].anterior }); return { '^BVSP': s('ibov'), 'BRL=X': s('dolar') }; };
// cotações do teste: as de fora na hora pedida (a EWZ, parada desde as 18h) e, com o pregão aberto, as ações do índice com preço novo
const cot = quando => { const t = Date.parse(quando) - 15 * 6e4, o = Object.fromEntries(Object.entries(Q.cotacoes).map(([k, v]) => [k, [v[0], v[1], Math.min(v[2], t)]])); if (/T1[0-7]/.test(quando)) Object.entries(Q.medidas.acoes).forEach(([k, x]) => { o[k + '.SA'] = [x.p, x.d1, t]; }); return o; };
const PERFIS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
async function perfil([nome, motor, opt]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit') throw e; console.log('AVISO iphone: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); }
    const cel = nome !== 'computador', v = (c, m, d) => ver(c, `${nome}: ${m}`, d);
    const nova = async (quando, vivo) => {
        const cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' }, opt)), p = await cx.newPage(), E = { corpo: F.antes, vivo, pedidos: 0 };
        p.on('pageerror', e => v(false, 'erro na página: ' + e.message));
        await p.addInitScript(([q, h, i]) => { window.__DEMO_Q = q; window.__DEMO_HIST = h; window.__DEMO_INTRA = i; }, [cot(quando), Q.historico, intra(F.depois.mercado, quando)]);
        await p.route('**/data/medidas.json*', r => r.fulfill({ json: Object.assign({}, Q.medidas, /T1[0-7]/.test(quando) ? { atualizado_em: '2026-12-30T16:21-03:00' } : {}) })); await p.route('**/data/cotacoes.json*', async r => { const j = await (await r.fetch()).json(); j.itens = (j.itens || []).map(x => x.ticker === 'IBOV' ? Q.ibov : x); r.fulfill({ json: j }); });
        await p.addInitScript(() => { window.__fala = []; const s = { speak: u => window.__fala.push([u.lang, u.text]), cancel() { }, getVoices: () => [] }; Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true }); });
        await p.route(u => !u.href.startsWith(BASE), r => r.abort());
        await p.route('https://raw.githubusercontent.com/**', r => { E.pedidos++; return E.vivo ? r.fulfill({ json: E.corpo, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
        await p.route('**/data/noticias-agora.json*', r => E.vivo === 'nada' ? r.abort() : r.fulfill({ json: E.corpo })); await p.route('**/data/calendario.json*', r => r.fulfill({ json: F.calendario }));
        await p.clock.install({ time: new Date(quando) });
        await p.goto(`${BASE}/index.html#/central`, { waitUntil: 'load' }); await p.clock.runFor(3000); await p.waitForSelector('#nc', { timeout: 20000 }); await p.clock.runFor(1500); await p.waitForTimeout(700);
        return [p, E];
    };
    const foto = async (p, n, so) => { if (!OUT) return; await p.evaluate(() => document.querySelectorAll('.demo-cel').forEach(e => e.remove())); await p.evaluate(s => { const e = document.querySelector(s); window.scrollTo(0, s === 'body' ? 0 : e.getBoundingClientRect().top + scrollY - 70); }, so || '#nc'); await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, `${nome}-${n}.png`) }); };
    const passa = async (p, t) => { const d = await p.evaluate(() => ({ l: document.documentElement.scrollWidth - innerWidth, ruim: (document.querySelector('#nc').innerText.match(/undefined|NaN|\bnull\b|Infinity/) || [])[0] || '', fora: [...document.querySelectorAll('#nc *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.seg') && !e.closest('svg') && (r.right > innerWidth + 1 || r.left < -1); }).length })); v(d.l <= 0 && !d.ruim && !d.fora, 'nada sobra na largura nem texto quebrado: ' + t, d); };
    const horas = p => p.evaluate(() => [...document.querySelectorAll('.nc-l > li')].filter(e => e.offsetHeight).map(e => e.querySelector('.nc-h').innerText));

    let [p, E] = await nova('2026-12-30T17:11:30-03:00', true);
    v(!/Resumo do Trading Desk/i.test(await p.innerText('#main')) && /Suas áreas/i.test(await p.innerText('#main')) && /Acessos recentes/i.test(await p.innerText('#main')) && /Treino de hoje/i.test(await p.innerText('#main')), 'o resumo saiu e o resto da Central ficou');
    const ordem = await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return [y('.ct-g3'), y('#nc'), y('.ct-sec')]; }); v(ordem[0] < ordem[1] && ordem[1] < ordem[2], 'no mesmo lugar: depois dos cartões do dia e antes de Suas áreas', ordem);
    v(/atualizado 17h11/.test(await p.innerText('.nc-tt')), 'mostra a hora da última leitura', await p.innerText('.nc-tt')); v((await horas(p)).length === (cel ? 6 : 7), 'lista curta de início', await horas(p)); await passa(p, 'aberta');
    // chega notícia nova sem mexer na página
    if (!cel) await p.click('[data-nc-voz]'); else await p.tap('[data-nc-voz]');
    v(await p.locator('[data-nc-voz][aria-pressed=true]').count() === 1, 'liga a voz');
    E.corpo = F.depois; await p.clock.fastForward(125e3); await chega(p, () => p.locator('.nc-i.urg').count()); await p.waitForTimeout(800);   // a pausa é só para a Central, que se refaz depois do pulo, assentar
    const urg = await p.evaluate(() => [...document.querySelectorAll('.nc-i.urg')].map(e => e.innerText)); v(urg.length >= 1 && /AGORA/.test(urg[0]) && /DIs fecham/.test(urg.join()), 'notícia nova de alto impacto entra sozinha, em vermelho', urg);
    const fala = await p.evaluate(() => window.__fala); v(fala.length === 2 && /Voz ligada/.test(fala[0][1]) && /InfoMoney\. DIs fecham/.test(fala[1][1]) && fala[1][0] === 'pt-BR', 'a voz lê só a nova de alto impacto', fala);
    v(await p.locator('.nc-nova').count() >= 1, 'as outras novas levam a marca NOVA'); await passa(p, 'com notícia nova'); await foto(p, '1-noticias'); await foto(p, '0-central', 'body');
    // a notícia aberta: número, reação e botões, na própria linha
    await p.click('[data-nc="dado:ata-fomc"]'); await p.waitForTimeout(200); const ab = await p.innerText('.nc-i.sel');
    v(await p.locator('.nc-det:visible').count() === 1 && /0,15%/.test(ab) && /quase todos/.test(ab) && /Não quer dizer que ela foi a causa/.test(ab), 'tocar na notícia abre número, reação de 30 min e aviso', ab.slice(0, 300));
    // o quadro ao lado
    const lado = async q => ({ t: await q.innerText('.mx'), n: await q.locator('.mx-l').count(), b: await q.locator('.mx-b i').count(), p: await q.evaluate(() => [...document.querySelectorAll('.mx-pl')].map(e => [e.querySelector('b.mono').textContent, e.lastElementChild.textContent, e.getAttribute('href')])) });
    let mx = await lado(p); v(mx.n === 7 && mx.b === 7 && (await p.locator('.mx-b i:visible').count() === (cel ? 0 : 7)) && /S&P 500/.test(mx.t) && /−0,91%/.test(mx.t) && /p\.p\./.test(mx.t), 'lá fora: sete cotações com variação e barra', mx.t.slice(0, 400));
    v(/Quem puxa o Ibovespa\s+1[67]h\d\d · −\d/.test(mx.t) && mx.p.length === 8 && mx.p[4][0] === 'VALE3' && /^−\d/.test(mx.p[4][1]) && mx.p.every(x => x[2].startsWith('#/fundamentos?tk=')) && /sobem/.test(mx.t) && /caem/.test(mx.t), 'quem puxa o Ibovespa: quatro de cada lado, com link para a ação', mx.p);
    v(!/compr[ae]|venda|sinal/i.test(mx.t) && await p.locator('.nc-gc, .nc-alvo').count() === 0, 'o gráfico pequeno saiu e nada ali é sinal');
    await passa(p, 'com a notícia aberta'); await foto(p, '2-noticia-aberta', cel ? '.nc-i.sel' : '#nc'); if (cel) await foto(p, '3-mexendo-agora', '.mx');
    await p.click('[data-nc-f="win"]'); let t = await p.evaluate(() => [...document.querySelectorAll('.nc-l > li')].map(e => [...e.querySelectorAll('.ct-tag')].map(x => x.textContent).join(' '))); v(t.length > 3 && t.every(x => /\bWIN\b/.test(x)), 'filtro WIN', t.slice(0, 3));
    await p.click('[data-nc-f="alto"]'); v(await p.evaluate(() => [...document.querySelectorAll('.nc-l > li')].every(e => e.classList.contains('alto'))), 'filtro Alto impacto'); await p.click('[data-nc-f="tudo"]');
    await p.click('[data-nc-mais]'); v((await horas(p)).length > 25, 'Ver todas abre o dia inteiro'); await passa(p, 'todas'); await foto(p, '4-todas'); await p.click('[data-nc-mais]'); v((await horas(p)).length < 8, 'Mostrar menos');
    const alv = await p.evaluate(() => [...document.querySelectorAll('#nc button, #nc a')].filter(e => e.offsetHeight).map(e => [e.innerText.slice(0, 20), e.offsetHeight])); v(!cel || alv.every(x => x[1] >= 38), 'botões com altura para o dedo', alv.filter(x => x[1] < 38));
    const li = await p.evaluate(() => [...document.querySelectorAll('.nc-ac a')].map(a => [a.target, a.rel, a.protocol])); v(li.length === 0 || li.every(x => x[0] === '_blank' && /noopener/.test(x[1]) && x[2] === 'https:'), 'a matéria abre em outra aba', li);
    if (cel) { const s = await p.evaluate(() => { const e = document.querySelector('#nc .seg'); return [e.scrollWidth, e.clientWidth]; }); v(s[0] <= s[1] + 1, 'os cinco filtros cabem na tela', s); }
    // a voz continua nas outras telas; sem voz, sair da Central para de buscar
    await p.evaluate(() => { location.hash = '#/diario'; }); await p.clock.runFor(2000); await p.waitForTimeout(300); let n0 = E.pedidos; await p.clock.fastForward(125e3); v(await chega(p, () => E.pedidos > n0), 'com a voz ligada, segue lendo nas outras telas', [n0, E.pedidos]);
    await p.evaluate(() => { location.hash = '#/central'; }); await p.clock.runFor(2000); await p.waitForTimeout(500); await p.click('[data-nc-voz]'); await p.evaluate(() => { location.hash = '#/diario'; }); await p.clock.runFor(2000); await p.waitForTimeout(300); n0 = E.pedidos; await p.clock.fastForward(125e3); v(!(await chega(p, () => E.pedidos > n0, 1000)), 'com a voz desligada, para fora da Central', [n0, E.pedidos]);
    if (!cel) { await p.evaluate(() => { location.hash = '#/central'; }); await p.clock.runFor(2000); await p.waitForTimeout(400); await p.evaluate(() => { document.documentElement.dataset.tema = 'claro'; document.documentElement.dataset.visual = ''; }); await foto(p, '5-claro'); }
    await p.context().close();
    // sem o noticiário ao vivo: usa a reserva do site; sem nada: avisa e tenta de novo
    [p, E] = await nova('2026-12-30T17:40:00-03:00', false); v((await horas(p)).length >= 6 && /atrasado/.test(await p.innerText('.nc-tt')), 'sem o ao vivo usa a reserva e avisa que está atrasado', await p.innerText('.nc-tt')); await p.context().close();
    [p, E] = await nova('2026-12-30T17:40:00-03:00', 'nada'); await p.route('https://raw.githubusercontent.com/**', r => r.abort()); await p.reload(); await p.clock.runFor(4000); await p.waitForTimeout(800); v(/Não foi possível ler as notícias/.test(await p.innerText('#nc')), 'sem rede nenhuma: aviso no cartão', await p.innerText('#nc')); await p.context().close();
    // à noite a fonte fica parada: o quadro diz há quanto tempo
    [p, E] = await nova('2026-12-30T20:50:30-03:00', true); await p.waitForTimeout(300); mx = await lado(p); v(/20h0\d · há 4\d min/.test(mx.t) && /EWZ\s+Brasil em NY · 18h00/.test(mx.t) && /Quem puxou o Ibovespa\s+hoje/.test(mx.t), 'à noite, mostra há quanto tempo a cotação está parada', mx.t.slice(0, 300)); await passa(p, 'à noite'); await p.context().close();
    // cotações sem resposta: o quadro avisa e as notícias continuam
    { const cx = await br.newContext(Object.assign({ locale: 'pt-BR', serviceWorkers: 'block' }, opt)), q = await cx.newPage(); await q.addInitScript(() => { window.__DEMO_Q = Object.fromEntries(['ES=F', 'NQ=F', 'EWZ', 'DX-Y.NYB', '^TNX', 'BZ=F', '^VIX'].map(k => [k, [NaN, NaN, 0]])); }); await q.route('https://raw.githubusercontent.com/**', r => r.fulfill({ json: F.depois, headers: { 'access-control-allow-origin': '*' } })); await q.route('**/data/medidas.json*', r => r.abort()); await q.clock.install({ time: new Date('2026-12-30T17:14:00-03:00') }); await q.goto(BASE + '/index.html#/central'); await q.clock.runFor(4000); await q.waitForSelector('.nc-l'); await q.waitForTimeout(500); const t = await q.innerText('#nc'); v(/não responderam/.test(t) && !/undefined|NaN/.test(t) && await q.locator('.nc-l > li').count() > 5, 'sem cotação: o quadro avisa e as notícias continuam', t.slice(-400)); await cx.close(); }
    // 31/12, sem pregão e sem notícia do dia: mostra as do último pregão, com a data
    [p, E] = await nova('2026-12-31T07:00:00-03:00', true); v(/Do último pregão, 30\/12/.test(await p.innerText('#nc')) && await p.locator('.nc-i.urg').count() === 0, 'dia sem notícia: as do último pregão, com a data e sem "agora"', (await p.innerText('#nc')).slice(0, 200)); await p.waitForTimeout(400); mx = await lado(p); v(/Quem puxou o Ibovespa/.test(mx.t) && /30\/12/.test(mx.t) && mx.n === 7, 'sem pregão, o quadro mostra o último dia, com a data', mx.t.slice(0, 500)); await passa(p, 'dia sem pregão'); await p.context().close();
    if (!cel) for (const w of [820, 1100, 1920, 2540]) { const cx = await br.newContext({ viewport: { width: w, height: 900 }, locale: 'pt-BR' }), q = await cx.newPage(); await q.route('https://raw.githubusercontent.com/**', r => r.fulfill({ json: F.depois, headers: { 'access-control-allow-origin': '*' } })); await q.clock.install({ time: new Date('2026-12-30T17:14:00-03:00') }); await q.goto(BASE + '/index.html#/central'); await q.clock.runFor(4000); await q.waitForSelector('.nc-l'); await q.waitForTimeout(300); const s = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); v(s <= 0, `largura ${w}: sem rolagem para o lado`, s); if (w > 1100) { const h = await q.evaluate(() => ['.nc-e', '.mx'].map(x => Math.round(document.querySelector(x).getBoundingClientRect().height))); v(Math.abs(h[0] - h[1]) <= 2, `largura ${w}: o quadro ocupa a altura toda da lista`, h); } if (OUT && w === 1920) { await q.evaluate(() => window.scrollTo(0, document.querySelector('#nc').getBoundingClientRect().top + scrollY - 80)); await q.waitForTimeout(300); await q.screenshot({ path: path.join(OUT, 'computador-6-tela-larga.png') }); } await cx.close(); }
    await br.close();
}
(async () => { for (const x of PERFIS) await perfil(x); console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); })().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });
