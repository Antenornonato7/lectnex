# navegadores: chromium webkit
# IR de 5% e Copom no PRO: fotos no computador, Android e iPhone. Só dados de demonstração. Apagar .github/previa/ antes do merge.
python3 -m http.server 8766 >/dev/null 2>&1 &
D="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$D" >/dev/null
(cd "$D" && exec python3 -m http.server 8770 >/dev/null 2>&1) &
sleep 2
cat > ir-2027-fotos.cjs <<'JS'
const pw = require('playwright'), OUT = process.env.SAIDA, BASE = 'http://localhost:8770/index.html';
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok   ' : 'ERRO ') + m); };
// quatro papéis de mentira: comprado em 2026, comprado em 2027, emitido em 2026 e comprado em 2027, e um com aplicação nos dois anos
const EXTRA = `;(() => { const D = window.__DEMO_DB, at = (id, codigo, classe, taxa) => D.pro_ativos.push({ id, codigo, classe, moeda: 'BRL', rf_indexador: 'cdi', rf_taxa: taxa, rf_vencimento: '2029-01-15', rf_emissor: 'Banco Demo', rf_liquidez: 'vencimento' }),
    mv = (id, ativo_id, data) => D.pro_movimentacoes.push({ id, carteira_id: 'c1', ativo_id, data, tipo: 'compra', quantidade: 1, preco: 10000, taxas: 0, valor: null, evento: null, origem: 'manual' });
    at('x1', 'LCI DEMO 92% CDI A', 'lci_lca', 92); mv('mx1', 'x1', '2026-11-03'); at('x2', 'LCA DEMO 92% CDI B', 'lci_lca', 92); mv('mx2', 'x2', '2027-01-04');
    at('x3', 'CRI DEMO 100% CDI', 'cri_cra', 100); mv('mx3', 'x3', '2027-01-04'); at('x4', 'LCI DEMO 92% CDI C', 'lci_lca', 92); mv('mx4', 'x4', '2026-11-03'); mv('mx5', 'x4', '2027-01-04');
    D.pro_config.forEach(c => { c.prefs.rfEmissao = { x3: 'ate2026' }; }); })();`;
const serie = (de, ate, v) => { const L = []; for (let d = new Date(de + 'T12:00:00Z'); d <= new Date(ate + 'T12:00:00Z'); d = new Date(+d + 864e5)) if (d.getUTCDay() % 6) L.push({ data: d.toISOString().slice(0, 10).split('-').reverse().join('/'), valor: v }); return L; };
(async () => {
    for (const pf of [{ n: 'computador', m: 'chromium', o: { viewport: { width: 1440, height: 900 } } }, { n: 'android', m: 'chromium', o: pw.devices['Pixel 7'] }, { n: 'iphone', m: 'webkit', o: pw.devices['iPhone 14'] }]) {
        const br = await pw[pf.m].launch();
        for (const [quando, telas] of [['2027-07-01T11:00:00-03:00', ['renda-fixa', 'ir-anual']], ['2026-12-28T11:00:00-03:00', ['macro', 'cenarios', 'inteligencia']]]) {
            const cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }, pf.o)), p = await cx.newPage();
            p.on('pageerror', e => ok(false, pf.n + ' pageerror: ' + e.message));
            await p.clock.install({ time: new Date(quando) }); await p.clock.resume();
            await p.route(/fonts\.(googleapis|gstatic)\.com|brapi\.dev|olinda\.bcb/, r => r.abort());
            await p.route(/api\.bcb\.gov\.br/, r => { const s = (r.request().url().match(/sgs\.(\d+)/) || [])[1], hj = quando.slice(0, 10);
                const b = s === '12' ? serie('2025-01-02', hj, '0.0513') : s === '432' ? [{ data: '28/12/2026', valor: '13.75' }] : s === '433' || s === '189' ? Array.from({ length: 30 }, (_, i) => ({ data: `01/${String(i % 12 + 1).padStart(2, '0')}/${2025 + Math.floor(i / 12)}`, valor: '0.4' })) : [{ data: '28/12/2026', valor: '5.5' }];
                return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) }); });
            await p.route('**/demo-supabase.js*', async r => { const f = await r.fetch(); return r.fulfill({ response: f, body: await f.text() + EXTRA }); });
            for (const t of telas) {
                await p.goto(BASE + '#/' + t); await p.waitForTimeout(4000);
                const tx = (await p.textContent('#main')).replace(/\s+/g, ' ');
                if (t === 'renda-fixa') {
                    ok(/isento de IR/.test(tx) && /líquido de IR \(5%\)/.test(tx) && /líquido de IR \(5% em parte\)/.test(tx), pf.n + ': isento, 5% e misto na tabela');
                    ok((await p.inputValue('[data-c="b.tipo"]')) === 'lci_ir5', pf.n + ': em 2027 o comparador abre com LCI de 5%');
                    await p.click('[data-rf="x2"]'); await p.waitForTimeout(300);
                    await p.locator('#rf-ed-x2 [data-p="emissao"]').scrollIntoViewIfNeeded(); await p.locator('#rf-ed-x2').evaluate(e => scrollBy(0, e.getBoundingClientRect().top - innerHeight * .3)); await p.waitForTimeout(300);
                    { const larguraTela = await p.evaluate(() => innerWidth), cx2 = await p.locator('#rf-ed-x2 .rf-ed').boundingBox(), em = await p.locator('#rf-ed-x2 [data-p="emissao"]').boundingBox();
                      ok(em.x >= 0 && em.x + em.width <= larguraTela && (pf.n === 'computador' || (cx2.x >= 0 && cx2.x + cx2.width <= larguraTela)), pf.n + ': campo da emissão inteiro na tela'); }
                     await p.screenshot({ path: `${OUT}/${pf.n}-editar-emissao.png` });
                    await p.selectOption('#rf-ed-x2 [data-p="emissao"]', 'ate2026'); await p.click('[data-rf-salvar="x2"]'); await p.waitForTimeout(2500);
                    ok(!/líquido de IR \(5%\)/.test((await p.textContent('#main')).replace(/\s+/g, ' ')), pf.n + ': informar emissão até 2026 tira o imposto');
                    await p.click('[data-rf="x2"]'); await p.selectOption('#rf-ed-x2 [data-p="emissao"]', ''); await p.click('[data-rf-salvar="x2"]'); await p.waitForTimeout(2500);
                    ok(await p.evaluate(() => [...document.querySelectorAll('#rf-cmp select')].every(s => s.getBoundingClientRect().right <= s.closest('.pc-k').getBoundingClientRect().right)), pf.n + ': comparador cabe no cartão');
                    await p.locator('[data-c="b.taxa"]').evaluate(e => e.closest('.pc-k').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${pf.n}-comparador.png` });
                }
                if (t === 'ir-anual') ok(/Título com IR de 5% na fonte/.test(tx) && /separe em dois itens/.test(tx) && /Título isento \(CRI\/CRA\)/.test(tx), pf.n + ': códigos da declaração');
                if (t === 'macro') ok(/283ª reunião/.test(tx) && /27\/01\/2027/.test(tx) && !/282ª/.test(tx), pf.n + ': Copom de dezembro e próxima em 27/01/2027');
                if (t === 'cenarios') ok(/A próxima decisão sai em 27\/01\/2027/.test(tx) && !(await p.locator('#main details', { hasText: 'A próxima decisão sai' }).count()), pf.n + ': cenários sem a prévia velha');
                if (t === 'inteligencia') ok(/pela segunda reunião seguida/.test(tx), pf.n + ': resumo com a decisão de dezembro');
                const larg = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(larg <= 1, `${pf.n} ${t}: sem rolagem lateral da página (${larg})`);
                await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `${OUT}/${pf.n}-${t}.png`, fullPage: true });
            }
            await cx.close();
        }
        await br.close();
    }
    console.log(falhas ? falhas + ' FALHA(S)' : 'PRÉVIA IR 2027 OK'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO ' + e.message); process.exit(1); });
JS
node ir-2027-fotos.cjs
