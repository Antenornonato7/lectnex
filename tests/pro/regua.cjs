// Régua de larguras do PRO (31/12/2026): abre TODAS as telas do terminal em cada largura, do celular pequeno ao monitor grande, e acusa o que passar
// da borda da tela: página que rola para o lado, ou conteúdo cortado pela borda. Cada falha sai com o nome da peça e uma foto do ponto exato.
// As telas vêm da lista GRUPOS do pro/pro.js: tela nova entra na régua sozinha. Também acusa erro de JavaScript ao abrir qualquer tela.
// Não confere: janelas e painéis que abrem por clique, abas internas de cada tela, nem os temas claro e Midnight (a barra de cima deles está em barra.cjs).
// Uso: node tests/pro/regua.cjs http://localhost:8770 [pasta das fotos] [só estas telas, separadas por vírgula]
const pw = require('playwright'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const BASE = process.argv[2] || 'http://localhost:8770', FOTOS = process.argv[3] || process.env.REGUA_FOTOS || path.join(os.tmpdir(), 'regua-fotos'), SO = (process.argv[4] || '').split(',').filter(Boolean);
const falhas = [];
const ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (!c && d !== undefined ? ': ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900) : '')); if (!c) falhas.push(m); };

// largura, altura, motor e aparelho: dois celulares (o iPhone no motor do Safari), tablet em pé e deitado, notebooks e monitor
const LARGURAS = [
    [360, 780, 'chromium', 'Pixel 7', 'celular Android pequeno'], [390, 844, 'webkit', 'iPhone 14', 'iPhone'],
    [768, 1024, 'chromium', null, 'tablet em pé'], [1024, 768, 'chromium', null, 'tablet deitado'],
    [1366, 768, 'chromium', null, 'notebook'], [1440, 900, 'chromium', null, 'notebook 1440'], [1920, 1080, 'chromium', null, 'monitor']];

// telas do terminal, lidas do próprio pro.js
const fonte = fs.readFileSync(path.join(__dirname, '../../pro/pro.js'), 'utf8'), ini = fonte.indexOf('const GRUPOS = ['), bloco = fonte.slice(ini, fonte.indexOf('\n    ];', ini));
const TELAS = [...bloco.matchAll(/\['([a-z0-9-]+)', '[^']*', \d(?:, true)?\]/g)].map(m => m[1]);
if (ini < 0 || TELAS.length < 40) { console.log(`ERRO a lista de telas do pro/pro.js não foi lida (${TELAS.length} telas): o formato de GRUPOS mudou`); process.exit(1); }

/* O que passa da borda, medido dentro da página. Vale só o que chega à borda da tela: o que está dentro de uma caixa que rola ou corta por conta
   própria (tabela larga com rolagem, faixa de cotações, abas que deslizam) não conta. O casco da página (html, body, #app, #main) não é caixa:
   se é ele que corta, o conteúdo sumiu da tela. */
const mede = () => {
    const W = document.documentElement.clientWidth, sobra = document.documentElement.scrollWidth - W;
    const CASCO = new Set([document.documentElement, document.body, document.getElementById('app'), document.getElementById('main')]);
    const est = new Map(), cs = e => { let s = est.get(e); if (!s) est.set(e, s = getComputedStyle(e)); return s; };
    const contido = e => { for (let a = e.parentElement; a; a = a.parentElement) { if (CASCO.has(a)) continue; const s = cs(a); if (s.overflowX !== 'visible' || s.contain.includes('paint') || s.contain === 'strict' || s.contain === 'content') return true; } return false; };
    const fixo = e => { for (let a = e; a; a = a.parentElement) if (cs(a).position === 'fixed') return true; return false; };
    const nome = e => { const um = x => x.tagName.toLowerCase() + (x.id ? '#' + x.id : '') + (typeof x.className === 'string' && x.className.trim() ? '.' + x.className.trim().split(/\s+/).slice(0, 3).join('.') : ''); const p = []; for (let a = e; a && a !== document.body && p.length < 3; a = a.parentElement) p.unshift(um(a)); return p.join(' > '); };
    const fora = new Set();
    for (const e of document.querySelectorAll('body *')) {
        if (e.closest('[data-regua]')) continue;
        const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
        const s = cs(e), folga = s.overflowX === 'auto' || s.overflowX === 'scroll' ? 4 : 1;   // faixa que rola e sangra até a borda (abas): 4 px de folga
        const dir = r.right > W + folga, esq = r.left < -folga && r.right > 1; if (!dir && !esq) continue;
        if (s.visibility === 'hidden' || s.display === 'contents') continue;
        if (fixo(e) && (r.left >= W || !dir)) continue;   // painel guardado fora da tela, à espera de abrir
        if (contido(e)) continue;
        fora.add(e);
    }
    // só as peças de fora: quem tem o pai também para fora é consequência dele
    const raizes = [...fora].filter(e => !fora.has(e.parentElement));
    const main = document.getElementById('main');
    return { W, sobra, letras: main ? main.innerText.trim().length : 0, esqueleto: !!(main && main.querySelector('.sk')), pecas: raizes.slice(0, 6).map(e => { const r = e.getBoundingClientRect(); return { peca: nome(e), de: Math.round(r.left), ate: Math.round(r.right), y: Math.round(r.top + scrollY), alt: Math.round(r.height), texto: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50) }; }), total: raizes.length };
};
// foto do ponto: a peça contornada e a linha da borda da tela
const marca = ([pecas, W]) => {
    const c = document.createElement('div'); c.dataset.regua = '1'; c.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none';
    const alto = Math.max(document.documentElement.scrollHeight, innerHeight);
    c.innerHTML = `<div style="position:absolute;left:${W - 2}px;top:0;width:2px;height:${alto}px;background:#ff2d55"></div>` + pecas.map(p => `<div style="position:absolute;left:${p.de}px;top:${p.y}px;width:${p.ate - p.de}px;height:${p.alt}px;outline:3px solid #ff2d55;outline-offset:-1px;background:rgba(255,45,85,.12)"></div>`).join('');
    document.body.appendChild(c);
};

async function largura([w, h, motor, aparelho, rotulo]) {
    let br, real = motor; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit') throw e; console.log(`AVISO ${w} px: sem WebKit aqui, conferido no Chromium`); br = await pw.chromium.launch(); real = 'chromium'; }
    const dev = aparelho ? Object.assign({}, pw.devices[aparelho]) : {}; if (real !== motor) delete dev.defaultBrowserType;
    const cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }, dev, { viewport: { width: w, height: h } })), p = await cx.newPage();
    let erros = []; p.on('pageerror', e => erros.push(e.message));
    await p.route(u => !u.href.startsWith(BASE), r => r.abort());
    await p.goto(`${BASE}/index.html#/central`, { waitUntil: 'load' });
    await p.waitForSelector('#faixa .faixa-in > span', { state: 'attached', timeout: 30000 });   // os números chegaram
    // telas que precisam de um ativo: a ficha de um ativo da carteira e a página de uma ação
    await p.evaluate(() => { location.hash = '#/ativos'; }); await p.waitForTimeout(700);
    const ficha = await p.evaluate(() => { const a = document.querySelector('#main a[href*="#/ativo?id="]'); return a ? a.getAttribute('href').replace(/^.*#\//, '') : null; });
    const telas = TELAS.filter(t => t !== 'ativo').concat(ficha ? [ficha] : [], ['fundamentos?tk=PETR4']).filter(t => !SO.length || SO.includes(t.split('?')[0]));
    const ruins = [];
    for (const tela of telas) {
        erros = [];
        await p.evaluate(t => { scrollTo(0, 0); location.hash = '#/' + t; }, tela); await p.waitForTimeout(250);
        await p.waitForFunction(() => { const m = document.getElementById('main'); return m && m.children.length && !m.querySelector('.sk'); }, null, { timeout: 15000 }).catch(() => { });
        await p.waitForTimeout(250);
        const m = await p.evaluate(mede), nomeTela = tela.split('?')[0];
        if (m.sobra > 0 || m.pecas.length) {
            const foto = path.join(FOTOS, `${nomeTela}-${w}.png`), topo = m.pecas.length ? Math.max(0, Math.min(...m.pecas.map(x => x.y)) - 160) : 0;
            try { fs.mkdirSync(FOTOS, { recursive: true }); await p.evaluate(marca, [m.pecas, m.W]); await p.screenshot({ path: foto, fullPage: true, clip: { x: 0, y: topo, width: Math.max(m.W, m.W + Math.max(0, m.sobra)), height: Math.min(900, Math.max(h, 400)) } }); } catch (e) { console.log(`AVISO sem foto de ${nomeTela} em ${w} px: ${e.message.split('\n')[0]}`); }
            await p.evaluate(() => document.querySelectorAll('[data-regua]').forEach(e => e.remove()));
            ruins.push({ tela: nomeTela, rola: m.sobra > 0 ? m.sobra + ' px' : 'não', pecas: m.pecas.map(x => `${x.peca} (de ${x.de} a ${x.ate} px${x.texto ? ', "' + x.texto + '"' : ''})`), foto });
        }
        if (m.esqueleto || m.letras < 20) ruins.push({ tela: nomeTela, erro: m.esqueleto ? 'a tela não terminou de carregar em 15 s' : `a tela abriu vazia (${m.letras} letras)` });
        if (erros.length) ruins.push({ tela: nomeTela, erro: 'erro na página: ' + [...new Set(erros)].join(' | ').slice(0, 300) });
        if (process.env.REGUA_LISTA) console.log(`     ${w} px ${nomeTela}: ${m.letras} letras`);
    }
    ver(!ruins.length, `${w} px (${rotulo}): nada passa da borda nas ${telas.length} telas`, '\n' + ruins.map(x => x.erro ? `     · ${x.tela}: ${x.erro}` : `     · ${x.tela}: rola para o lado ${x.rola}; ${x.pecas.join('; ') || 'sem peça apontada'}\n       foto: ${x.foto}`).join('\n'));
    await br.close();
    return ruins.length;
}
(async () => {
    console.log(`${TELAS.length} telas do pro.js, ${LARGURAS.length} larguras`);
    // três larguras por vez: cabe na máquina dos testes sem atrasar as telas
    const fila = LARGURAS.slice(); await Promise.all([0, 1, 2].map(async () => { while (fila.length) await largura(fila.shift()); }));
    console.log(falhas.length ? `${falhas.length} largura(s) com falha · fotos em ${FOTOS}` : 'tudo certo'); process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });
