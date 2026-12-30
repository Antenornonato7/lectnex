// Lectnex Business, na prévia: entrada só de quem pode, busca da profissão por apelido, as 13 telas iniciais (largura, leitura,
// contraste, botão do dia à vista), menu, troca de profissão, dados guardados, baixar, apagar e abrir sem internet.
// Uso: node tests/pro/business.cjs http://localhost:8770 [pasta-prints] [computador|android|iphone]
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3], SO = process.argv[4];
const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); }, ver = (c, m, d) => c ? ok(m) : erro(m + (d !== undefined ? ': ' + JSON.stringify(d).slice(0, 400) : ''));
const IDS = ['cabeleireiro', 'barbeiro', 'manicure', 'esteticista', 'motorista', 'entregador', 'frete', 'pedreiro', 'eletricista', 'diarista', 'marmita', 'roupas', 'professor'];
const PERFIS = [['computador', 'chromium', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
const U = (q = '') => `${BASE}/business/${q}`;

// mede, dentro da página: sobra de largura, texto quebrado, botão do dia visível, alvos de toque e contraste das letras
const medir = () => {
    const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    // cor em [r, g, b, alfa]; color-mix() devolve "color(srgb …)". Fundo meio transparente é somado ao que está por trás.
    const cor = s => { const x = s.match(/color\(srgb ([^)]+)\)/), m = x || s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[, /]+/).map(Number), k = x ? 255 : 1; return [p[0] * k, p[1] * k, p[2] * k, p.length > 3 ? p[3] : 1]; };
    const fundo = el => { const cam = []; for (let e = el; e; e = e.parentElement) { const c = cor(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { cam.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255]; for (const c of cam.reverse()) b = b.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return b; };
    const fracos = [];
    for (const s of ['.rot', '.num', '.sub', '.prof', '.pri', '.hoje span', '.hoje b', '.tabs button.on', '.tabs button:not(.on)', '.cartao h2', '.cartao b', '.cartao small', '.cartao .v', '.cartao .sec', '.cartao .chip', '.tempo span', '.dias span', '.dias span b', '.leg span', '.ck li', '.duas li', '.conta span']) {
        for (const el of document.querySelectorAll(s)) {
            if (!el.textContent.trim() || (cor(getComputedStyle(el).color) || [0, 0, 0, 1])[3] === 0) continue;
            const st = getComputedStyle(el), a = lum((cor(st.color) || [0, 0, 0]).slice(0, 3)), b = lum(fundo(el)), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), px = parseFloat(st.fontSize), grande = px >= 24 || (px >= 18.66 && +st.fontWeight >= 700);
            if (r < (grande ? 3 : 4.5)) fracos.push(`${s} "${el.textContent.trim().slice(0, 18)}" ${r.toFixed(2)}`);
        }
    }
    const pri = document.querySelector('.pri'), rp = pri && pri.getBoundingClientRect(), tabs = [...document.querySelectorAll('.tabs button')];
    return { sobra: document.documentElement.scrollWidth - innerWidth, ruim: (document.body.innerText.match(/undefined|NaN|\bnull\b|Infinity|\[object/) || [])[0] || '', tabs: tabs.map(b => b.innerText.trim()),
        baixo: tabs.filter(b => b.getBoundingClientRect().height < 44).length + [...document.querySelectorAll('.sec,.pm button,.prof')].filter(b => b.getBoundingClientRect().height < 32).length,
        priVisivel: !!rp && rp.top >= 0 && rp.bottom <= innerHeight + 1 && rp.height >= 48, fracos: [...new Set(fracos)].slice(0, 8), num: (document.querySelector('.num') || {}).innerText };
};

async function perfil([nome, motor, opt]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit' || !/Executable doesn't exist/.test(e.message)) throw e; console.log('AVISO iphone: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); opt = Object.assign({}, opt, { defaultBrowserType: undefined }); motor = 'chromium'; }
    const v = (x, m, d) => ver(x, `${nome}: ${m}`, d);
    const novo = async () => { const c = await br.newContext(Object.assign({ locale: 'pt-BR', acceptDownloads: true }, opt)), p = await c.newPage(); p.on('pageerror', e => erro(`${nome}: erro na página: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) erro(`${nome}: console: ${m.text()}`); }); return [c, p]; };
    const foto = async (p, n) => { if (!OUT) return; await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${nome}-${n}.png` }); };
    const txt = p => p.evaluate(() => document.body.innerText);

    // 1. quem não pode não entra
    for (const [q, espera, rot] of [['?papel=membro', /ainda não abriu para esta conta/, 'outro membro do PRO não entra no Business'], ['?tela=login', /Entre no Lectnex PRO/, 'sem login, manda entrar no PRO'], ['?tela=negado', /Acesso negado/, 'conta não autorizada é barrada'], ['?tela=mfa', /código de 6 dígitos/, 'pede o segundo fator quando a conta tem']]) {
        const [c, p] = await novo(); await p.goto(U(q)); await p.waitForSelector('.cheia h1'); const t = await txt(p);
        v(espera.test(t) && !/O que você faz/.test(t) && !(await p.$('.tabs')), rot, t.slice(0, 120)); if (q === '?papel=membro') await foto(p, '0-fechado'); await c.close();
    }

    // 2. primeira vez: escolher a profissão, pelo nome ou pelo apelido
    const [c, p] = await novo();
    await p.goto(U()); await p.waitForSelector('#busca');
    v((await p.$$('#res .op:not([disabled])')).length === 13 && /O que você faz\?/.test(await txt(p)), 'primeira vez: pergunta a profissão e mostra as 13'); await foto(p, '1-escolher');
    const busca = async t => { await p.fill('#busca', t); return p.evaluate(() => ({ certos: [...document.querySelectorAll('#res .op:not([disabled])')].map(e => e.childNodes[1].textContent.trim()), breve: [...document.querySelectorAll('#res .op[disabled]')].map(e => e.innerText.replace(/\s+/g, ' ').trim()), msg: (document.querySelector('#res .meta') || {}).innerText || '' })); };
    for (const [t, quem] of [['uber', 'Motorista de aplicativo'], ['faxineira', 'Diarista'], ['salão', 'Cabeleireiro'], ['SALAO', 'Cabeleireiro'], ['motoboy', 'Entregador'], ['carreto', 'Frete e mudança'], ['quentinha', 'Marmita'], ['sacoleira', 'Vendedor de roupas'], ['aula particular', 'Professor particular'], ['barb', 'Barbeiro'], ['sou manicure', 'Manicure']]) { const r = await busca(t); v(r.certos[0] === quem, `busca "${t}" acha ${quem}`, r); }
    let r = await busca('taxista'); v(!r.certos.length && r.breve.some(b => /Taxista.*em breve/.test(b)), 'profissão das próximas levas aparece como "em breve" e não abre', r);
    r = await busca('xyzabc'); v(!r.certos.length && /Não achei "xyzabc"/.test(r.msg), 'busca sem resultado explica o que fazer', r);
    r = await busca('uber'); await foto(p, '2-busca');
    await p.click('#res .op:not([disabled])'); await p.waitForSelector('.tabs');
    let m = await p.evaluate(medir);
    v(/R\$\s2,10/.test(m.num) && m.tabs.join('|') === 'Mínimo|Meu dia|Carro|Dinheiro|Fiscal' && /por hora/.test(await p.innerText('.sub')), 'motorista: mínimo por km e por hora, com o menu dele', m);
    v(/exemplo/i.test(await p.innerText('.topo')), 'os dados de exemplo estão marcados na tela');

    // 3. menu: o que ainda vai chegar diz o que faz e quando chega
    await p.click('.tabs button:nth-of-type(4)'); await p.waitForSelector('.breve');
    let t = await txt(p); v(/Fechar o dia em três campos/.test(t) && /Entrega 2/.test(t) && /Voltar para Mínimo/.test(t), 'Dinheiro: diz o que faz e em qual entrega chega', t.slice(0, 200)); await foto(p, '3-secao');
    await p.click('.pri'); await p.waitForSelector('.cartao .barra'); v(/R\$\s2,10/.test(await p.innerText('.num')), 'volta para a ferramenta principal');
    await p.click('.pri'); await p.waitForSelector('.aviso'); v(/ainda é um exemplo/.test(await p.innerText('.aviso')), 'botão do dia avisa que ainda é exemplo, sem fingir que gravou');

    // 4. duas profissões na mesma conta, troca com um toque e fica guardado
    await p.click('.prof'); await p.waitForSelector('.folha'); await foto(p, '4-conta');
    await p.click('[data-a=outra]'); await p.waitForSelector('#busca'); await p.fill('#busca', 'barbearia'); await p.click('#res .op:not([disabled])'); await p.waitForSelector('.listra');
    m = await p.evaluate(medir); v(m.tabs.join('|') === 'Fila|Cortes|Preços|Caixa|Nota' && m.num === '4', 'segunda profissão: barbeiro abre com a fila e o menu dele', m);
    await p.click('.prof'); await p.waitForSelector('.folha'); v((await p.$$('.folha [data-a=ativa]')).length === 2, 'a conta mostra as duas profissões');
    await p.click('.folha [data-a=ativa][data-id=motorista]'); await p.waitForSelector('.cartao .barra');
    await p.waitForTimeout(3300); await p.click('.prof'); await p.waitForSelector('#estado');
    v(/neste aparelho e na conta/.test(await p.innerText('#estado')), 'as profissões foram guardadas também na conta', await p.innerText('#estado'));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=baixar]')]); const arq = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    v(arq.app === 'Lectnex Business' && arq.profissoes.join() === 'motorista,barbeiro' && arq.profissao_aberta === 'motorista', 'baixar todos os meus dados entrega um arquivo com as profissões', arq);
    await p.reload(); await p.waitForSelector('.tabs'); v(/R\$\s2,10/.test(await p.innerText('.num')), 'fechou e abriu de novo: continua na profissão escolhida');

    // 5. sem internet (o aparelho guarda os arquivos do app)
    if (motor === 'chromium') {
        await p.evaluate(() => localStorage.setItem('lx-pro-auth', 'demo'));   // no app de verdade, o login do PRO deixa a sessão guardada aqui; a demonstração não tem login
        await p.evaluate(async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++) await new Promise(r => setTimeout(r, 100)); });
        await p.reload(); await p.waitForSelector('.tabs'); await c.setOffline(true); await p.reload(); await p.waitForSelector('.tabs', { timeout: 15000 });
        const off = await p.evaluate(async () => { await document.fonts.ready; return { num: document.querySelector('.num').innerText, letra: document.fonts.check('17px Inter') && document.fonts.check('800 58px Sora'), css: getComputedStyle(document.querySelector('.pri')).borderRadius }; });
        v(/R\$\s2,10/.test(off.num) && off.letra && off.css === '14px', 'sem internet: abre com a profissão, o visual e as letras', off);
        await p.click('.tabs button:nth-of-type(2)'); await p.waitForSelector('.breve'); await p.click('.prof'); await p.waitForSelector('#estado');
        v(/Guardado neste aparelho/.test(await p.innerText('#estado')), 'sem internet: o menu funciona e avisa que está guardado no aparelho'); await p.click('[data-a=fecha]'); await c.setOffline(false);
    }

    // 6. apagar tudo
    await p.click('.prof').catch(() => { }); await p.waitForSelector('.folha'); await p.click('[data-a=apagar]'); await p.waitForSelector('[data-a=apagarSim]'); v(/Não dá para desfazer/.test(await p.innerText('.folha')), 'apagar pede confirmação antes');
    await p.click('[data-a=apagarSim]'); await p.waitForSelector('#busca'); v(/O que você faz\?/.test(await txt(p)) && await p.evaluate(() => !localStorage.getItem('lectnexbusiness.v2')), 'apagar todos os meus dados limpa o aparelho e volta ao começo');
    await c.close();

    // 7. as 13 telas iniciais
    const [c2, p2] = await novo();
    for (const id of IDS) {
        await p2.goto(U('?p=' + id)); await p2.waitForSelector('.tabs'); await p2.evaluate(() => document.fonts.ready); await p2.waitForTimeout(150);
        m = await p2.evaluate(medir);
        v(m.sobra <= 1 && !m.ruim && m.tabs.length === 5 && !m.baixo && m.priVisivel, `${id}: cabe na largura, texto certo, 5 itens no menu e botão do dia à vista`, m);
        v(!m.fracos.length, `${id}: letras com contraste de leitura`, m.fracos);
        await foto(p2, id);
    }
    await p2.goto(U('?p=barbeiro&tapado=1')); await p2.waitForSelector('.tabs');
    v(await p2.evaluate(() => getComputedStyle(document.querySelector('.prof')).color === 'rgba(0, 0, 0, 0)' && !/Barbeiro/.test(document.title)), 'prova do nome tapado: o nome da profissão some da tela e do título');
    if (nome === 'android') { await p2.setViewportSize({ width: 360, height: 640 }); for (const id of IDS) { await p2.goto(U('?p=' + id)); await p2.waitForSelector('.tabs'); m = await p2.evaluate(medir); v(m.sobra <= 1 && m.priVisivel, `${id}: cabe em celular pequeno (360 px)`, m); } }
    await c2.close();

    await br.close();
}
Promise.all(PERFIS.filter(x => !SO || x[0] === SO).map(perfil)).then(() => { console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
