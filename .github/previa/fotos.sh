# navegadores: chromium webkit
# IR de LCI/LCA no simulador e na Academia: teste e fotos. Apagar .github/previa/ antes do merge.
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 2
cat > ir-site-fotos.cjs <<'JS'
const pw = require('playwright'), OUT = process.env.SAIDA, BASE = 'http://localhost:8766/laboratorio.html';
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok   ' : 'ERRO ') + m); };
(async () => {
    for (const pf of [{ n: 'computador', m: 'chromium', o: { viewport: { width: 1440, height: 900 } } }, { n: 'android', m: 'chromium', o: pw.devices['Pixel 7'] }, { n: 'iphone', m: 'webkit', o: pw.devices['iPhone 14'] }]) {
        const br = await pw[pf.m].launch();
        for (const [q, dia] of [['hoje', '2026-12-29T15:00:00-03:00'], ['janeiro', '2027-01-04T11:00:00-03:00']]) for (const tema of pf.n === 'computador' ? ['escuro', 'claro'] : ['escuro']) {
            const cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }, pf.o)), p = await cx.newPage(), nome = `${pf.n}-${q}${tema === 'claro' ? '-claro' : ''}`;
            p.on('pageerror', e => ok(false, nome + ' pageerror: ' + e.message));
            await p.clock.install({ time: new Date(dia) }); await p.clock.resume();
            await p.route(u => u.origin !== 'http://localhost:8766', r => r.abort());
            const larg = async t => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(x <= 1, `${nome} ${t}: sem rolagem lateral (${x})`); };
            const some = () => p.addStyleTag({ content: 'header,nav[class*="fixed"],.fixed,[class*="fixed"]{visibility:hidden!important}' });
            const temaJS = t => { document.documentElement.classList.toggle('dark', t === 'escuro'); };
            await p.goto(BASE + '?tab=rf'); await p.waitForTimeout(2500); await p.evaluate(temaJS, tema);
            await p.evaluate(() => document.getElementById('lab-panel-rf').scrollIntoView()); await p.waitForTimeout(500);
            if (pf.n === 'computador') { await p.evaluate(() => scrollBy(0, -140)); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${nome}-simulador-tela.png` }); }
            ok(await p.$eval('#sim-rf-emissao', e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth), nome + ': campo da emissão cabe');
            await larg('simulador'); await some(); await p.locator('#lab-panel-rf').screenshot({ path: `${OUT}/${nome}-simulador.png` });
            await p.goto(BASE + '?licao=A4'); await p.waitForTimeout(2500); await p.evaluate(temaJS, tema);
            await larg('lição'); await some(); await p.locator('#ac-player').screenshot({ path: `${OUT}/${nome}-licao.png` });
            await cx.close();
        }
        await br.close();
    }
    console.log(falhas ? falhas + ' FALHA(S)' : 'FOTOS OK'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO ' + e.message); process.exit(1); });
JS
R=0; node tests/renda_fixa.cjs http://localhost:8766 || R=1; node ir-site-fotos.cjs || R=1; exit $R
