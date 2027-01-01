// Régua de larguras do PRO (31/12/2026): abre TODAS as telas do terminal em cada largura, do celular pequeno ao monitor grande, e acusa o que passar
// da borda da tela: página que rola para o lado, ou conteúdo cortado pela borda. Cada falha sai com o nome da peça e uma foto do ponto exato.
// As telas vêm da lista GRUPOS do pro/pro.js: tela nova entra na régua sozinha. Também acusa erro de JavaScript ao abrir qualquer tela.
// Por dentro (01/01/2027): em cada tela também abre as dobras, troca cada aba e filtro em botão, abre um exemplar de cada linha ou formulário que abre por
// clique e mede de novo. No fim, as janelas do terminal: busca, menu da conta, central de módulos e conversa com o Lectnex AI.
// Não clica no que grava, apaga, baixa ou sai (NAO_CLICA). Não confere: listas de escolha (select), o segundo nível (aba dentro de aba), o Fit e o
// Business, nem o que rola dentro da própria caixa (menos campo e botão que saem do painel: esses contam). Tema: só o Terminal (trocar de tema recarrega a página).
// Uso: node tests/pro/regua.cjs http://localhost:8770 [pasta das fotos] [só estas telas, separadas por vírgula]
const pw = require('playwright'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const BASE = process.argv[2] || 'http://localhost:8770', FOTOS = process.argv[3] || process.env.REGUA_FOTOS || path.join(os.tmpdir(), 'regua-fotos'), SO = (process.argv[4] || '').split(',').filter(Boolean);
const falhas = [];
const ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (!c && d !== undefined ? ': ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 6000) : '')); if (!c) falhas.push(m); };

// largura, altura, motor e aparelho: dois celulares (o iPhone no motor do Safari), tablet em pé e deitado, notebooks e monitor
const LARGURAS = [
    [360, 780, 'chromium', 'Pixel 7', 'celular Android pequeno'], [390, 844, 'webkit', 'iPhone 14', 'iPhone'], [412, 915, 'chromium', 'Pixel 7', 'celular Android'],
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
    // no celular o painel rola por dentro: tabela larga ali é de propósito, mas campo ou botão que sai do painel está cortado
    for (const e of document.querySelectorAll('#main .panel input, #main .panel select, #main .panel textarea, #main .panel button')) {
        const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || e.closest('table')) continue;
        let a = e.parentElement; while (a && !a.matches('.panel') && cs(a).overflowX === 'visible') a = a.parentElement;
        if (a && a.matches('.panel') && r.right > a.getBoundingClientRect().right + 1) fora.add(e);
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


// ---- por dentro das telas
const NAO_CLICA = { dados: ['fav', 'pbFav', 'del', 'tdDel', 'gcDel', 'gcRen', 'tira', 'prov', 'provFora', 'pago', 'lxOperei', 'lxIgnorar', 'copia', 'cp', 'ncVoz', 'go', 'tema'],
    texto: '^(gravar|salvar|apagar|excluir|remover|dispensar|lançar|publicar|imprimir|baixar|copiar|sair|encerrar|ativar|gerar endereço|guardar|criar|adicionar|buscar no gmail|está tudo certo|planilha|movimentações \\(|diário \\()' };
// o que dá para abrir na tela de agora: [{ tipo, nome, chave }]; a chave acha a mesma peça depois que a tela é redesenhada
const ajudas = () => {
    if (window.__regua) return;
    const st = document.createElement('style'); st.textContent = '*,*::before,*::after{transition:none!important;animation-duration:.001s!important;animation-iteration-count:1!important}'; document.head.appendChild(st);
    const visivel = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const ass = e => [e.tagName, e.id, JSON.stringify(e.dataset), e.getAttribute('href') || '', e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)].join('|');
    const pecas = () => [...document.querySelectorAll('#main button, #main [role="button"], #main [role="tab"], #main a[href*="#/"]')].filter(visivel);
    const GRUPO = '.seg, .fx-chips, [role="tablist"]', rotulo = e => (e.textContent.trim() || e.title || e.getAttribute('aria-label') || Object.keys(e.dataset)[0] || e.className).replace(/\s+/g, ' ').slice(0, 30);
    const aceso = e => e.classList.contains('on') || e.getAttribute('aria-selected') === 'true';
    window.__regua = {
        lista(nao) {
            const re = new RegExp(nao.texto, 'i'), tela = location.hash.split('?')[0] + '?', tipos = new Set(), L = [], grupos = new Map();
            for (const e of pecas()) {
                if (e.disabled || nao.dados.some(k => k in e.dataset) || re.test(rotulo(e))) continue;
                if (e.tagName === 'A') { if (e.getAttribute('href').startsWith(tela) && e.closest('.fx-abas, [role="tablist"], nav') && !aceso(e)) L.push({ tipo: 'aba', nome: rotulo(e), chave: ass(e) }); continue; }
                const g = e.closest(GRUPO);
                if (g) { if (!grupos.has(g)) { const o = [...g.querySelectorAll('button')].find(aceso); grupos.set(g, o ? ass(o) : null); } if (!aceso(e)) L.push({ tipo: 'aba', nome: rotulo(e), chave: ass(e), volta: grupos.get(g) }); continue; }
                const t = e.id || e.className.replace(/\bon\b/, '').trim() + '|' + Object.keys(e.dataset).join(); if (tipos.has(t)) continue; tipos.add(t);
                L.unshift({ tipo: 'abre', nome: rotulo(e), chave: ass(e) });
            }
            return L;
        },
        clica(chave) { const e = pecas().find(x => ass(x) === chave); if (!e) return false; e.click(); return true; },
        dobras() { if (window.__recolhe) window.__recolhe(); const D = [...document.querySelectorAll('#main details:not([open])')]; D.forEach(d => { d.open = true; }); return D.length; },
        // espera a tela parar de mudar (120 ms sem mexer no conteúdo, no máximo 4 s) e sair do esqueleto
        calma: () => new Promise(ok => { const t0 = performance.now(); let t; const fim = () => { ob.disconnect(); requestAnimationFrame(() => requestAnimationFrame(ok)); }, arma = () => { clearTimeout(t); t = setTimeout(() => { if (document.querySelector('#main .sk') && performance.now() - t0 < 15000) arma(); else fim(); }, 120); };
            const alvo = document.getElementById('main'), ob = new MutationObserver(() => { if (performance.now() - t0 < 4000) arma(); }); ob.observe(alvo, { childList: true, subtree: true, attributes: true }); arma(); })
    };
};
// janela aberta: tem de caber inteira na tela, e o que está dentro dela tem de caber nela
const medeJanela = sel => {
    const j = document.querySelector(sel); if (!j || !j.getBoundingClientRect().width) return { pecas: [{ peca: sel, de: 0, ate: 0, y: 0, alt: 0, texto: 'a janela não abriu' }] };
    const W = document.documentElement.clientWidth, H = innerHeight, r = j.getBoundingClientRect(), out = [], nome = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
    const poe = (e, q, texto) => out.push({ peca: nome(e), de: Math.round(q.left), ate: Math.round(q.right), y: Math.round(q.top + scrollY), alt: Math.round(q.height), texto });
    if (r.left < -1 || r.right > W + 1) poe(j, r, 'janela passa do lado da tela'); if (r.top < -1 || r.bottom > H + 1) poe(j, r, `janela passa do alto ou do pé da tela (de ${Math.round(r.top)} a ${Math.round(r.bottom)} de ${H})`);
    const fora = new Set();
    for (const e of j.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1 || (q.right <= r.right + 1 && q.left >= r.left - 1)) continue; let c = false; for (let a = e.parentElement; a && a !== j; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { c = true; break; } if (!c) { if (!fora.has(e.parentElement)) poe(e, q, (e.textContent || '').trim().slice(0, 40)); fora.add(e); } }
    return { pecas: out.slice(0, 6) };
};
const JANELAS = [['busca', '#search-open', '.search-box', "const q = document.getElementById('search-q'); q.value = 'petr'; q.dispatchEvent(new Event('input', { bubbles: true }));"], ['menu da conta', '#user-btn', '#user-menu'],
    ['central de módulos', '#tabbar [data-tb="mais"]', '#mais .sheet-caixa'], ['conversa com o Lectnex AI', '#ia-top, .ia-fab', '#ia-chat']];

const navs = {}, abreNav = motor => navs[motor] || (navs[motor] = pw[motor].launch().then(b => ({ b, motor }), e => { if (motor !== 'webkit') throw e; console.log('AVISO iPhone: sem WebKit aqui, conferido no Chromium'); return abreNav('chromium'); }));
const TODAS = TELAS.filter(t => t !== 'ativo').concat('ativo', 'fundamentos?tk=PETR4').filter(t => !SO.length || SO.includes(t.split('?')[0]));
const R = new Map(LARGURAS.map(l => [l[0], { ruins: [], telas: 0, dentro: 0, janelas: 0 }]));

// um lote: algumas telas numa largura, em página própria
async function lote([w, h, motor, aparelho], telas, janelas) {
    const { b, motor: real } = await abreNav(motor), S = R.get(w), dev = aparelho ? Object.assign({}, pw.devices[aparelho]) : {}; if (real !== motor) delete dev.defaultBrowserType;
    const cx = await b.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }, dev, { viewport: { width: w, height: h } })), p = await cx.newPage();
    let erros = [], rede = 0; p.on('pageerror', e => erros.push(e.message)); p.on('request', () => rede++); p.on('requestfinished', () => rede--); p.on('requestfailed', () => rede--);
    p.on('popup', q => q.close().catch(() => { }));
    await p.route(u => !u.href.startsWith(BASE), r => r.abort());
    const calma = async () => { for (let i = 0; i < 20; i++) { await p.evaluate(() => window.__regua.calma()); if (rede <= 0) return; await p.waitForTimeout(50); } };
    // troca de tela: marca o conteúdo antigo e só segue quando ele saiu (senão mediria a tela anterior)
    const vai = async t => {
        await p.evaluate(t => { scrollTo(0, 0); if (location.hash === '#/' + t) return; [...document.getElementById('main').children].forEach(e => { e.dataset.velha = '1'; }); location.hash = '#/' + t; }, t);
        await p.waitForFunction(() => { const m = document.getElementById('main'); return m.children.length && !m.querySelector(':scope > [data-velha], .sk'); }, null, { timeout: 15000, polling: 30 }).catch(() => { }); await calma();
    };
    // o PRO recolhe as notas longas em "Como é calculado" 1,6 s depois de abrir a tela: a régua guarda essa função e a chama ela mesma, para não depender do relógio
    await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if (f && f.name === 'recolherNotas') { window.__recolhe = f; return 0; } return st.call(window, f, ms, ...a); }; });
    await p.goto(`${BASE}/index.html#/central`, { waitUntil: 'load' });
    await p.waitForSelector('#faixa .faixa-in > span', { state: 'attached', timeout: 30000 }); await p.evaluate(ajudas); rede = 0; await calma();   // os números chegaram
    // mede e anota só o que ainda não foi acusado nesta tela
    const confere = async (tela, onde, vistas, medida) => {
        const m = medida || await p.evaluate(mede), novas = m.pecas.filter(x => !vistas.has(x.peca)), rola = m.sobra > 0 && !vistas.has('rola'); m.pecas.forEach(x => vistas.add(x.peca)); if (m.sobra > 0) vistas.add('rola');
        if (novas.length || rola) {
            const W = m.W || w, foto = path.join(FOTOS, `${tela}${onde ? '-' + onde.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 30) : ''}-${w}.png`), topo = novas.length ? Math.max(0, Math.min(...novas.map(x => x.y)) - 160) : 0;
            try { fs.mkdirSync(FOTOS, { recursive: true }); await p.evaluate(marca, [novas, W]); await p.screenshot(medida ? { path: foto } : { path: foto, fullPage: true, clip: { x: 0, y: topo, width: W + Math.max(0, m.sobra), height: Math.min(900, Math.max(h, 400)) } }); } catch (e) { console.log(`AVISO sem foto de ${tela} em ${w} px: ${e.message.split('\n')[0]}`); }
            await p.evaluate(() => document.querySelectorAll('[data-regua]').forEach(e => e.remove()));
            S.ruins.push({ tela: tela + (onde ? ` › ${onde}` : ''), rola: m.sobra > 0 ? m.sobra + ' px' : 'não', pecas: novas.map(x => `${x.peca} (de ${x.de} a ${x.ate} px${x.texto ? ', "' + x.texto + '"' : ''})`), foto });
        }
        if (erros.length) { S.ruins.push({ tela: tela + (onde ? ` › ${onde}` : ''), erro: 'erro na página: ' + [...new Set(erros)].join(' | ').slice(0, 300) }); erros = []; }
        return m;
    };
    for (let tela of telas) {
        const nome = tela.split('?')[0], vistas = new Set(); erros = [];
        if (tela === 'ativo') {   // a ficha precisa de um ativo da carteira
            await vai('ativos'); const a = await p.evaluate(() => { const a = document.querySelector('#main a[href*="#/ativo?id="]'); return a && a.getAttribute('href').replace(/^.*#\//, ''); });
            if (!a) { S.ruins.push({ tela: 'ativo', erro: 'nenhum ativo da carteira leva à ficha' }); continue; } tela = a;
        }
        await vai(tela); S.telas++;
        const m = await confere(nome, '', vistas);
        if (m.esqueleto || m.letras < 20) { S.ruins.push({ tela: nome, erro: m.esqueleto ? 'a tela não terminou de carregar em 15 s' : `a tela abriu vazia (${m.letras} letras)` }); continue; }
        await p.keyboard.press('Escape');   // a tela "busca" abre a janela da busca sozinha
        if (await p.evaluate(() => window.__regua.dobras())) { await calma(); S.dentro++; await confere(nome, 'dobras abertas', vistas); if (process.env.REGUA_LISTA) console.log(`     ${w} px ${nome} › dobras`); }
        const aqui = await p.evaluate(() => location.hash), L = await p.evaluate(n => window.__regua.lista(n), NAO_CLICA);
        const voltas = new Set();
        for (const x of L) {
            if (!await p.evaluate(c => window.__regua.clica(c), x.chave)) continue;   // saiu da tela com um clique anterior
            await calma();
            if (await p.evaluate(a => location.hash.split('?')[0] !== a.split('?')[0], aqui)) { erros = []; await vai(aqui.slice(2)); continue; }   // era um atalho para outra tela
            S.dentro++; await confere(nome, x.nome, vistas); if (x.volta) voltas.add(x.volta); if (process.env.REGUA_LISTA) console.log(`     ${w} px ${nome} › ${x.tipo} ${x.nome}`);
        }
        for (const c of voltas) { await p.evaluate(c => window.__regua.clica(c), c); await calma(); }   // devolve a aba que estava escolhida: várias valem para outras telas
    }
    if (janelas) {
        await vai('central');
        for (const [nome, botao, sel, faz] of JANELAS) {
            if (!await p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(e => e.getBoundingClientRect().width > 0); if (e) e.click(); return !!e; }, botao)) { if (w <= 430 || !/módulos/.test(nome)) S.ruins.push({ tela: nome, erro: 'o botão que abre a janela não está na tela' }); continue; }
            if (faz) await p.evaluate(faz); await p.waitForTimeout(150); await calma(); S.janelas++;
            await confere(nome, '', new Set(), Object.assign({ sobra: 0 }, await p.evaluate(medeJanela, sel))); await confere(nome, 'página', new Set());
            await p.keyboard.press('Escape'); await p.evaluate(s => { const e = document.querySelector(s); if (e && e.getBoundingClientRect().width) { const f = e.querySelector('[data-fecha-mais], [aria-label^="Fechar"]'); if (f) f.click(); } }, sel);
        }
    }
    await cx.close();
}
(async () => {
    console.log(`${TELAS.length} telas do pro.js, ${LARGURAS.length} larguras`); const t0 = Date.now();
    const LOTES = 4, fila = []; for (let i = 0; i < LOTES; i++) for (const l of LARGURAS) fila.push([l, TODAS.filter((_, n) => n % LOTES === i), i === 0 && (!SO.length || SO.includes('janelas'))]);
    await Promise.all(Array.from({ length: +process.env.REGUA_JUNTOS || Math.max(4, Math.round(os.cpus().length * 2.5)) }, async () => { while (fila.length) await lote(...fila.shift()); }));
    for (const [w, , , , rotulo] of LARGURAS) {
        const S = R.get(w); if (!SO.length && S.dentro < 120) S.ruins.push({ tela: 'régua', erro: `só ${S.dentro} aberturas por dentro das telas (o normal passa de 120): os botões mudaram e a régua deixou de achá-los` });
        ver(!S.ruins.length, `${w} px (${rotulo}): nada passa da borda em ${S.telas} telas, ${S.dentro} abas, dobras e formulários e ${S.janelas} janelas`, '\n' + S.ruins.map(x => x.erro ? `     · ${x.tela}: ${x.erro}` : `     · ${x.tela}: rola para o lado ${x.rola}; ${x.pecas.join('; ') || 'sem peça apontada'}\n       foto: ${x.foto}`).join('\n'));
    }
    for (const n of Object.values(navs)) await (await n).b.close().catch(() => { });
    console.log((falhas.length ? `${falhas.length} largura(s) com falha · fotos em ${FOTOS}` : 'tudo certo') + ` · ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });
