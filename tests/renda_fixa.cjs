// IR da LCI/LCA no site público (Lei 15.588/2026): a calculadora de renda fixa (ferramentas.html?tab=rf).
// Emitida até 31/12/2026 = isenta; de 01/01/2027 em diante = 5% sobre o rendimento. Confere a conta, os textos e o que abre em cada ano.
// Uso: servir a pasta do site e rodar `node tests/renda_fixa.cjs [http://localhost:8766]`.
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '');
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok   ' : 'ERRO ') + m); };
const num = t => parseFloat(t.replace(/[^\d,]/g, '').replace(',', '.'));
const perto = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;
(async () => {
    const br = await chromium.launch();
    for (const [dia, ano] of [['2026-12-31T23:30:00-03:00', 2026], ['2027-01-01T00:30:00-03:00', 2027]]) {
        const cx = await br.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', timezoneId: 'America/Chicago' }), p = await cx.newPage();
        p.on('pageerror', e => ok(false, `${ano}: erro de JavaScript: ${e.message}`));
        await p.clock.install({ time: new Date(dia) }); await p.clock.resume();
        await p.route(u => u.origin !== new URL(BASE).origin, r => r.abort());
        await p.goto(`${BASE}/ferramentas.html?tab=rf`); await p.waitForTimeout(1500);
        const T = id => p.textContent('#' + id), poe = (id, v) => p.fill('#' + id, String(v));
        ok(await p.inputValue('#sim-rf-emissao') === (ano === 2026 ? 'ate2026' : 'de2027'), `${ano}: a calculadora abre no caso certo (hora de Brasília)`);
        for (const [cap, meses, cdi, cdb, lci] of [[50000, 24, 13.65, 110, 94], [10000, 5, 14.9, 100, 90], [1000, 120, 10, 105, 88]]) {
            await poe('sim-rf-cap', cap); await poe('sim-rf-months', meses); await poe('sim-rf-cdi', cdi); await poe('sim-rf-cdb', cdb); await poe('sim-rf-lci', lci);
            const anos = meses / 12, d = meses * 30, reg = d <= 180 ? .225 : d <= 360 ? .2 : d <= 720 ? .175 : .15, ganho = t => cap * (Math.pow(1 + cdi / 100 * t / 100, anos) - 1);
            const eq = {};
            for (const [op, ir] of [['ate2026', 0], ['de2027', 0.05]]) {
                await p.selectOption('#sim-rf-emissao', op);
                ok(perto(num(await T('sim-rf-out-lci')), cap + ganho(lci) * (1 - ir)), `${ano} · ${meses} meses · ${op}: valor líquido da LCI/LCA`);
                ok(perto(num(await T('sim-rf-out-cdb')), cap + ganho(cdb) * (1 - reg)), `${ano} · ${meses} meses · ${op}: CDB não muda`);
                ok(new RegExp(ir ? 'IR DE 5%' : 'ISENTA IR').test(await T('sim-rf-lci-rot')), `${op}: rótulo do cartão`);
                const b = await p.$$eval('#sim-rf-verdict strong', L => L.map(x => x.textContent)); eq[op] = [num(b[2]), num(b[3])];
                // o CDB que empata tem de dar o mesmo líquido
                ok(perto(cap + ganho(eq[op][0]) * (1 - reg), cap + ganho(lci) * (1 - ir), cap * 0.0015 * Math.max(1, anos)), `${op}: o CDB de ${eq[op][0]}% do CDI empata`);
            }
            ok(eq.ate2026[0] === eq.de2027[1] && eq.ate2026[1] === eq.de2027[0] && eq.ate2026[0] > eq.de2027[0], 'os dois casos aparecem nos dois textos, e a isenta equivale a mais');
        }
        ok(/emitidos de 01\/01\/2027 em diante pagam 5% de IR/.test(await p.textContent('main')), 'texto com a regra nova');
        await cx.close();
    }
    await br.close();
    console.log(falhas ? `${falhas} FALHA(S)` : 'RENDA FIXA OK'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO ' + e.message); process.exit(1); });
