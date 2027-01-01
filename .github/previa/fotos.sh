git clone -q --depth 1 -b "previa-saida/$GITHUB_REF_NAME/cvm" "https://github.com/$GITHUB_REPOSITORY" "$RUNNER_TEMP/novos"
(cd "$ANTES" && bash tests/pro/build-previa.sh "$RUNNER_TEMP/p-antes" >/dev/null)
cp "$RUNNER_TEMP"/novos/fundamentos/* data/fundamentos/; bash tests/pro/build-previa.sh "$RUNNER_TEMP/p-depois" >/dev/null
(cd "$RUNNER_TEMP/p-antes" && python3 -m http.server 8771 >/dev/null 2>&1 &) ; (cd "$RUNNER_TEMP/p-depois" && python3 -m http.server 8772 >/dev/null 2>&1 &) ; sleep 1
cat > foto.cjs <<'J'
const pw = require('playwright'), S = process.env.SAIDA; let ruim = 0;
const P = [['computador', 'chromium', { viewport: { width: 1440, height: 900 } }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
Promise.all(P.flatMap(([n, m, o]) => [['antes', 8771], ['depois', 8772]].map(async ([q, porta]) => {
    const b = await pw[m].launch(), c = await b.newContext({ ...o, locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await c.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message));
    await p.route(/bcb\.gov\.br|brapi\.dev/, r => r.abort());
    for (const tk of ['PETR4', 'ITUB4']) {
        await p.goto(`http://localhost:${porta}/index.html?t=${tk}#/fundamentos?tk=${tk}&aba=balancos`); await p.waitForSelector('text=Demonstrações anuais', { timeout: 20000 }); await p.waitForTimeout(1500);
        const d = await p.evaluate(() => { const t = [...document.querySelectorAll('table')].find(t => /Receita líquida/.test(t.innerText)); return { anos: [...t.querySelectorAll('thead th')].map(x => x.innerText), rec: t.querySelector('tbody tr').innerText, tri: [...document.querySelectorAll('svg[aria-label="Receita e lucro trimestrais"] text')].map(x => x.textContent).filter(x => /^\dT/.test(x)), sobra: document.documentElement.scrollWidth - innerWidth, nan: /undefined|NaN|Infinity/.test(document.querySelector('#main').innerText) }; });
        console.log(n, q, tk, JSON.stringify(d), erros.join('|')); if (d.sobra > 1 || d.nan || erros.length || (q === 'depois' && (d.anos.length !== 7 || d.tri.length !== 9))) { ruim++; console.log('ERRO'); }
        await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => x.innerText.trim().toLowerCase() === 'anual'); h && h.scrollIntoView({ block: 'start' }); scrollBy(0, -130); }); await p.waitForTimeout(300);
        await p.screenshot({ path: `${S}/${tk}-${n}-${q}.png` });
        await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => /Demonstrações anuais/i.test(x.innerText)); h && h.scrollIntoView({ block: 'start' }); scrollBy(0, -130); }); await p.waitForTimeout(300);
        await p.screenshot({ path: `${S}/${tk}-${n}-${q}-tabela.png` });
    }
    await b.close();
}))).then(() => process.exit(ruim ? 1 : 0));
J
node foto.cjs
