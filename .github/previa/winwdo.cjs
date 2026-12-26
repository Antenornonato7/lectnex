const pw = require('playwright'), OUT = process.env.SAIDA; let falhas = 0;
const vale = (c, m, x) => { console.log(`${c ? 'ok  ' : 'ERRO'} ${m}${c ? '' : ' → ' + x}`); if (!c) falhas++; };
const G = 'WIN 9h às 18h25WDO 9h às 18h30Ações 10h às 18h', GC = 'WIN 13h às 18h25WDO 13h às 18h30Ações 13h às 18h';
const DIA = [/^09:00Abertura do WIN e do WDO/, /^10:00Abertura das ações/, /^18:25Fechamento do WIN.*WDO fecha às 18h30 · ações, às 18h/];
// [nome, hora de Brasília, topo, selo da Central, grade, itens da agenda (na ordem)]
const C = [
    ['1-abertura-9h05', '2026-12-28T09:05', 'WIN/WDO aberto · fecha em 9h20', 'aberto · fecha em 9h20', G, DIA],
    ['2-antes-da-abertura', '2027-01-13T08:00', 'WIN/WDO fechado · abre hoje 9h', 'fechado · abre em 1h00', G, DIA],
    ['3-meio-do-dia', '2027-01-13T11:00', 'WIN/WDO aberto · fecha em 7h25', 'aberto · fecha em 7h25', G, DIA],
    ['4-so-wdo-18h27', '2027-01-13T18:27', 'WDO aberto · fecha em 0h03', 'só WDO · fecha em 3 min', G, DIA],
    ['5-depois-do-fechamento', '2027-01-13T19:00', 'WIN/WDO fechado · abre qui 9h', 'fechado · abre qui 9h', G, DIA],
    ['6-vencimento-do-win', '2027-02-17T17:00', 'WIN/WDO aberto · fecha em 1h25', 'aberto · fecha em 1h25', G, [DIA[0], DIA[1], /^18:00WING27 vence hoje.*até as 18h/, DIA[2]]],
    ['7-quarta-de-cinzas', '2027-02-10T10:30', 'WIN/WDO fechado · abre hoje 13h', 'fechado · abre em 2h30', GC, [/^13:00Abertura do pregão.*WIN, WDO e ações · Quarta-feira de Cinzas/, DIA[2]]],
    ['8-natal', '2026-12-25T14:00', 'Sem pregão hoje · volta seg 28/12 9h', 'sem pregão hoje', '', []],
    ['9-antevespera-noite', '2026-12-23T19:00', 'WIN/WDO fechado · abre seg 28/12 9h', 'fechado · abre seg 28/12 9h', G, DIA]
];
(async () => {
    const perfis = [['computador', 'chromium', { viewport: { width: 1440, height: 900 } }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']], ['celular-360', 'chromium', Object.assign({}, pw.devices['Pixel 7'], { viewport: { width: 360, height: 740 } })]].filter(p => !process.env.SO || process.env.SO.split(',').includes(p[0]));
    await Promise.all(perfis.map(async ([nome, motor, opt]) => {
        const br = await pw[motor].launch();
        const abrir = async (porta, quando, hash, espera = 3500) => {
            const ctx = await br.newContext(Object.assign({}, opt, { locale: 'pt-BR', timezoneId: 'America/Chicago' })), p = await ctx.newPage(), T = +new Date(quando + ':00-03:00');
            await p.clock.install({ time: T }); p.on('pageerror', e => { if (porta === 8771) vale(false, `${nome} ${quando} sem erro de página`, e.message); });
            await p.route(u => !u.href.startsWith('http://localhost'), r => r.abort());
            await p.goto(`http://localhost:${porta}/index.html${hash}`); await p.waitForTimeout(espera); return { p, fim: () => ctx.close() };
        };
        const ler = p => p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; }, L = [...document.querySelectorAll('.ct-agenda li')].map(l => l.textContent.replace(/\s+/g, ' ').trim());
            // texto cortado ou para fora do painel
            const fora = [...document.querySelectorAll('.ct-pregao .ct-ph, .ct-hor span, .topbar #pregao, .ct-agenda li b')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline'); }).map(e => e.className + ':' + e.textContent.trim().slice(0, 40));
            const tb = [...document.querySelectorAll('.topbar > *')].map(e => e.getBoundingClientRect()).filter(r => r.width), sobre = tb.some((a, i) => tb.some((b, k) => k > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
            return { topo: q('#pregao span'), dica: (document.querySelector('#pregao') || {}).title, selo: q('.ct-pregao .ct-st'), grade: q('.ct-hor'), nota: q('.ct-fer'), L, fora, sobre, larg: document.documentElement.scrollWidth - innerWidth }; });
        const Bolsa = L => L.filter(x => /Abertura d|Fechamento d|vence hoje/.test(x));
        for (const [k, quando, topo, selo, grade, itens] of C) {
            const A = await abrir(8771, quando, '#/central'), t = await ler(A.p), B = Bolsa(t.L), m = `${nome} ${k}:`;
            vale(t.topo === topo, `${m} topo "${topo}"`, t.topo); vale(t.selo === selo, `${m} Central "${selo}"`, t.selo); vale(t.grade === grade, `${m} grade "${grade}"`, t.grade);
            vale(B.length === itens.length && itens.every((r, i) => r.test(B[i])), `${m} agenda com ${itens.length} itens de pregão na ordem`, B.join(' | ')); vale(t.larg <= 1, `${m} cabe na largura`, t.larg);
            vale(!t.fora.length, `${m} nada cortado`, t.fora.join(' | ')); vale(!t.sobre, `${m} topo sem sobreposição`, '');
            if (k[0] === '7') vale(t.nota === 'Quarta-feira de Cinzas: hoje a B3 abre às 13h.', `${m} aviso do dia`, t.nota);
            if (k[0] === '8') vale(t.nota === 'Natal: a B3 não abre hoje. Volta seg 28/12 às 9h.' && t.L.some(x => /B3 fechada/.test(x)), `${m} aviso do feriado`, t.nota);
            if (nome === 'computador') console.log('info', k, '|', t.dica, '|', t.L.join(' / '));
            await A.p.screenshot({ path: `${OUT}/${nome}-${k}.png` });
            if (k[0] === '1' && nome !== 'computador') { await A.p.locator('.ct-agenda').scrollIntoViewIfNeeded(); await A.p.waitForTimeout(300); await A.p.locator('.ct-agenda').screenshot({ path: `${OUT}/${nome}-${k}-agenda.png` }); }
            await A.fim();
        }
        // o relógio anda sozinho: 8h59 → 9h00
        { const A = await abrir(8771, '2027-01-13T08:59', '#/central'), a = (await ler(A.p)).topo; await A.p.clock.runFor(95000); await A.p.waitForTimeout(300); const b = (await ler(A.p)).topo; vale(/fechado · abre hoje 9h/.test(a) && /aberto/.test(b), `${nome}: o topo vira de fechado para aberto às 9h`, a + ' → ' + b); await A.fim(); }
        { const A = await abrir(8772, '2026-12-28T09:05', '#/central'); const t = await ler(A.p); console.log('info ANTES', nome, t.topo, '|', t.selo, '|', Bolsa(t.L).join(' / '), '| topo sobreposto', t.sobre, '| fora', t.fora.join()); await A.p.screenshot({ path: `${OUT}/antes-${nome}-1-abertura-9h05.png` }); if (nome !== 'computador') await A.p.locator('.ct-agenda').screenshot({ path: `${OUT}/antes-${nome}-1-agenda.png` }); await A.fim(); }
        // o que depende de ações não muda às 9h05 nem no meio do dia: mesmos avisos de antes na Visão geral e no painel do LECTNEX
        for (const [quando, hash] of [['2026-12-28T09:05', '#/visao'], ['2027-01-13T09:05', '#/visao'], ['2026-12-28T09:05', '#/lectnex']]) {
            const r = {}; for (const porta of [8772, 8771]) { const A = await abrir(porta, quando, hash, 5000); r[porta] = await A.p.evaluate(() => [...document.querySelectorAll('#main .note, #main .alert, #main .aviso-dobra')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' || ')); await A.fim(); }
            vale(r[8771] === r[8772], `${nome} ${quando} ${hash}: mesmos avisos de antes`, r[8772].slice(0, 300) + ' ≠ ' + r[8771].slice(0, 300)); if (nome === 'computador') console.log('info avisos', hash, r[8771].slice(0, 200));
        }
        await br.close();
    }));
    console.log(falhas ? `\nFALHOU (${falhas})` : '\nTELAS OK'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
