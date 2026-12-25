// Blocos Brasil (R$) e EUA (US$) na carteira do PRO: nunca somados. Roda na prévia com dados de demonstração.
// Uso: node tests/pro/blocos.cjs http://localhost:8770 [pasta-prints]
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3];
let semWebkit = false; const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); };
const BR = ['PETR4', 'HGLG11', 'ITUB4'], US = ['VANGUARD TARGET 2070', 'BRK.B'];
(async () => {
    const perfis = [
        { nome: 'computador', motor: 'chromium', opt: { viewport: { width: 1440, height: 900 } } },
        { nome: 'android', motor: 'chromium', opt: pw.devices['Pixel 7'] },
        { nome: 'iphone', motor: 'webkit', opt: pw.devices['iPhone 14'] }
    ];
    for (const pf of perfis) {
        // sem o WebKit instalado (máquina de desenvolvimento), o iPhone roda no Chromium com o mesmo tamanho de tela, e o teste AVISA;
        // no GitHub o WebKit existe (previa.yml, linha "# navegadores: webkit") e o iPhone é conferido no motor do Safari
        let br; try { br = await pw[pf.motor].launch(); } catch (e) { if (pf.motor !== 'webkit' || !/Executable doesn't exist/.test(e.message)) throw e;
            console.log('AVISO iphone: WebKit não instalado nesta máquina; conferido no Chromium com a tela do iPhone 14'); semWebkit = true;
            br = await pw.chromium.launch(); pf.opt = Object.assign({}, pf.opt, { defaultBrowserType: 'chromium' }); }
        const ctx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }, pf.opt)), p = await ctx.newPage();
        p.on('pageerror', e => erro(`${pf.nome} pageerror: ${e.message}`));
        await p.route(/fonts\.(googleapis|gstatic)\.com|brapi\.dev|bcb\.gov\.br/, r => r.abort());
        const ir = async (hash, espera) => { await p.goto(BASE + '/index.html' + hash); await p.waitForTimeout(espera || 2500); };
        const foto = async n => { if (OUT) await p.screenshot({ path: `${OUT}/${pf.nome}-${n}.png`, fullPage: n.startsWith('patrimonio') || n.startsWith('metas') }); };
        // texto da tela sem a barra do bloco (ela mostra os dois nomes)
        const texto = async () => p.evaluate(() => { const m = document.querySelector('#main').cloneNode(true); m.querySelectorAll('.bloco-bar').forEach(e => e.remove()); document.body.appendChild(m); m.style.cssText = 'position:absolute;left:-9999px;top:0'; const t = m.innerText; m.remove(); return t; });
        const ctxDe = (t, re) => { const i = t.search(re); return i < 0 ? '' : JSON.stringify(t.slice(Math.max(0, i - 60), i + 40)); };
        // Patrimônio · Brasil (padrão)
        await ir('#/patrimonio', 3500);
        if (!(await p.locator('#main [data-bloco="BR"].on').count())) erro(`${pf.nome}: barra de bloco ausente ou Brasil não marcado`); else ok(`${pf.nome}: barra Brasil | EUA`);
        let t = await texto();
        if (US.some(c => t.includes(c))) erro(`${pf.nome}: ativo em dólar aparece no bloco Brasil`); else ok(`${pf.nome}: bloco Brasil sem ativos em dólar`);
        if (!BR.some(c => t.includes(c))) erro(`${pf.nome}: bloco Brasil sem os ativos em real`);
        if (/US\$/.test(t)) erro(`${pf.nome}: US$ no bloco Brasil ${ctxDe(t, /US\$/)}`);
        if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) erro(`${pf.nome}: página passa da largura da tela`);
        await p.waitForTimeout(2000);
        { const el = p.locator('#rs-rt'); if (await el.count()) { const v = parseFloat(((await el.first().innerText()) || '').replace(/[^\d,\-+−]/g, '').replace('−', '-').replace(',', '.')); if (isFinite(v) && Math.abs(v) > 30) erro(`${pf.nome}: rentabilidade do bloco Brasil fora do razoável (${v}%)`); else ok(`${pf.nome}: rentabilidade Brasil = ${v}%`); } }
        await foto('patrimonio-brasil');
        // troca para EUA
        await p.locator('#main [data-bloco="US"]').first().click(); await p.waitForTimeout(3000);
        t = await texto();
        if (BR.some(c => t.includes(c))) erro(`${pf.nome}: ativo em real aparece no bloco EUA ${ctxDe(t, new RegExp(BR.find(c => t.includes(c))))}`); else ok(`${pf.nome}: bloco EUA sem ativos em real`);
        if (!US.some(c => t.includes(c))) erro(`${pf.nome}: bloco EUA sem os ativos em dólar`);
        if (!/US\$/.test(t)) erro(`${pf.nome}: bloco EUA sem US$`); else ok(`${pf.nome}: bloco EUA em dólar`);
        if (/R\$\s?\d/.test(t)) erro(`${pf.nome}: valor em R$ dentro do bloco EUA ${ctxDe(t, /R\$\s?\d/)}`);
        await foto('patrimonio-eua');
        // rentabilidade do bloco EUA plausível (antes saía +234% com a carteira pequena e um aporte grande)
        await p.waitForTimeout(2500);
        for (const sel of ['#rs-r12', '#rs-rt']) { const el = p.locator(sel); if (!(await el.count())) continue;
            const v = parseFloat(((await el.first().innerText()) || '').replace(/[^\d,\-+−]/g, '').replace('−', '-').replace(',', '.'));
            if (isFinite(v) && Math.abs(v) > 60) erro(`${pf.nome}: rentabilidade do bloco EUA fora do razoável (${v}%) em ${sel}`); else ok(`${pf.nome}: rentabilidade EUA ${sel} = ${v}%`); }
        // a escolha fica lembrada nas outras telas
        for (const [h, n] of [['#/visao', 'visao-eua'], ['#/ativos', 'posicoes-eua'], ['#/dividendos', 'proventos-eua'], ['#/metas', 'metas-eua'], ['#/rentabilidade', 'rentabilidade-eua']]) {
            await ir(h, 3500); t = await texto();
            if (BR.some(c => t.includes(c)) && h !== '#/visao') erro(`${pf.nome} ${h}: ativo em real no bloco EUA`);
            if (!(await p.locator('#main [data-bloco="US"].on').count())) erro(`${pf.nome} ${h}: bloco EUA não ficou lembrado`);
            await foto(n);
        }
        ok(`${pf.nome}: EUA lembrado em Visão geral, Posições, Proventos, Metas e Rentabilidade`);
        await ir('#/visao', 3500); await p.locator('#main [data-bloco="BR"]').first().click(); await p.waitForTimeout(3000); await foto('visao-brasil');
        await ir('#/metas', 3000); await foto('metas-brasil');
        // Central: os dois blocos lado a lado, nunca somados
        await ir('#/central', 3500); t = await texto();
        if (!/US\$/.test(t)) erro(`${pf.nome}: Central sem o valor em dólar`); else ok(`${pf.nome}: Central mostra Brasil e EUA separados`);
        await foto('central');
        // telas fora do bloco continuam iguais (Lançamentos e Câmbio veem tudo)
        await ir('#/movimentacoes', 3000); t = await texto();
        if (await p.locator('#main [data-bloco]').count()) erro(`${pf.nome}: barra de bloco apareceu em Lançamentos`); else ok(`${pf.nome}: Lançamentos sem barra de bloco`);
        await br.close();
    }
    console.log(falhas.length ? `\n${falhas.length} FALHA(S)` : semWebkit ? '\nBLOCOS OK (iPhone conferido no Chromium: falta o WebKit nesta máquina)' : '\nBLOCOS OK');
    process.exit(falhas.length ? 1 : 0);
})();
