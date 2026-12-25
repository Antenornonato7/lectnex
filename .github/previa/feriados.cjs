const pw = require('playwright'), OUT = process.env.SAIDA; let falhas = 0;
const vale = (c, m, x) => { console.log(`${c ? 'ok  ' : 'ERRO'} ${m}${c ? '' : ' → ' + x}`); if (!c) falhas++; };
// [nome, hora de Brasília, topo, selo da Central, nota, abertura na agenda]
const C = [
    ['1-natal', '2026-12-25T09:00', 'Sem pregão hoje · volta seg 28/12 10h', 'sem pregão hoje', 'Natal: a B3 não abre hoje. Volta seg 28/12 às 10h.', null],
    ['1b-natal-tarde', '2026-12-25T14:00', 'Sem pregão hoje · volta seg 28/12 10h', 'sem pregão hoje', 'Natal: a B3 não abre hoje. Volta seg 28/12 às 10h.', null],
    ['2-antevespera-noite', '2026-12-23T19:00', 'Pregão fechado · abre seg 28/12 10h', 'fechado · abre seg 28/12 10h', '', '10:00'],
    ['3-volta-do-feriado', '2026-12-28T09:00', 'Pregão fechado · abre hoje 10h', 'fechado · abre em 1h00', '', '10:00'],
    ['4-carnaval', '2027-02-08T11:00', 'Sem pregão hoje · volta qua 10/02 13h', 'sem pregão hoje', 'Carnaval: a B3 não abre hoje. Volta qua 10/02 às 13h.', null],
    ['5-quarta-de-cinzas', '2027-02-10T10:30', 'Pregão fechado · abre hoje 13h', 'fechado · abre em 2h30', 'Quarta-feira de Cinzas: hoje a B3 abre às 13h.', '13:00'],
    ['7-ano-novo', '2027-01-01T11:00', 'Sem pregão hoje · volta seg 04/01 10h', 'sem pregão hoje', 'Ano Novo: a B3 não abre hoje. Volta seg 04/01 às 10h.', null],
    ['6-dia-comum', '2027-01-13T11:00', 'Pregão aberto · fecha em 7h00', 'aberto · fecha em 7h00', '', '10:00']
];
const FER = "['2026-12-24','2026-12-25'].includes(d)";
(async () => {
    const perfis = [['computador', 'chromium', { viewport: { width: 1440, height: 900 } }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
    for (const [nome, motor, opt] of perfis) {
        const br = await pw[motor].launch();
        const abrir = async (porta, quando, hash, espera = 3500) => {
            const ctx = await br.newContext(Object.assign({}, opt, { locale: 'pt-BR', timezoneId: 'America/Chicago' })), p = await ctx.newPage(), T = +new Date(quando + ':00-03:00');
            await p.clock.install({ time: T }); p.on('pageerror', e => { if (porta === 8771) vale(false, `${nome} ${quando} sem erro de página`, e.message); });
            await p.route(u => !u.href.startsWith('http://localhost'), r => r.abort());
            // demonstração: o último dia com cotação também respeita o Natal
            await p.route(/demo-supabase\.js/, async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace('return w > 0 && w < 6; };', `return w > 0 && w < 6 && !${FER}; };`) }); });
            await p.goto(`http://localhost:${porta}/index.html${hash}`); await p.waitForTimeout(espera); return { p, fim: () => ctx.close() };
        };
        const ler = p => p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; }, L = [...document.querySelectorAll('.ct-agenda li')].map(l => l.textContent.replace(/\s+/g, ' ').trim());
            return { topo: q('#pregao span'), dica: (document.querySelector('#pregao') || {}).title, selo: q('.ct-pregao .ct-st'), nota: q('.ct-fer'), L, larg: document.documentElement.scrollWidth - innerWidth, contratos: q('#contratos') }; });
        for (const [k, quando, topo, selo, nota, abre] of C) {
            const A = await abrir(8771, quando, '#/central'), t = await ler(A.p), ab = t.L.find(x => /Abertura do pregão/.test(x));
            vale(t.topo === topo, `${nome} ${k}: topo "${topo}"`, t.topo); vale(t.selo === selo, `${nome} ${k}: Central "${selo}"`, t.selo); vale(t.nota === nota, `${nome} ${k}: aviso "${nota}"`, t.nota);
            vale(abre ? !!ab && ab.startsWith(abre) : !ab, `${nome} ${k}: agenda ${abre ? 'abre ' + abre : 'sem abertura de pregão'}`, ab); vale(t.larg <= 1, `${nome} ${k}: cabe na largura`, t.larg);
            if (k === '1-natal') vale(t.L.some(x => /B3 fechada/.test(x)), `${nome}: agenda avisa B3 fechada`, t.L.join('|'));
            if (k === '4-carnaval') vale(t.L.some(x => /^—?Carnaval · B3 fechada/.test(x)), `${nome}: Carnaval na agenda sem depender do site`, t.L.join('|'));
            if (k === '7-ano-novo') vale(t.L.filter(x => /B3.*fechad/i.test(x)).length === 1, `${nome}: Ano Novo aparece uma vez só na agenda`, t.L.join('|'));
            console.log('info', nome, k, t.contratos, '|', t.dica);
            await A.p.screenshot({ path: `${OUT}/${nome}-${k}.png` }); await A.fim();
        }
        { const A = await abrir(8772, '2026-12-25T09:00', '#/central'); console.log('info ANTES', nome, JSON.stringify(await ler(A.p))); await A.p.screenshot({ path: `${OUT}/antes-${nome}-1-natal.png` }); await A.fim(); }
        { const A = await abrir(8772, '2026-12-25T14:00', '#/central'); const t = await ler(A.p); console.log('info ANTES 14h', nome, t.topo, '|', t.selo); await A.fim(); }
        for (const [porta, q] of [[8772, 'antes'], [8771, 'depois']]) {
            const A = await abrir(porta, '2026-12-25T14:00', '#/visao', 5000), t = await A.p.evaluate(() => document.querySelector('#main .aviso-dobra li') ? [...document.querySelectorAll('#main .aviso-dobra li')].map(x => x.textContent).join(' | ') : ''), par = /(PETR4|HGLG11|ITUB4).*?último preço de 23/.test(t);
            if (q === 'depois') vale(!par, `${nome}: no Natal, sem aviso falso de cotação parada`, t); else console.log('info ANTES', nome, 'ativos da B3 com aviso de cotação parada no Natal:', par, t.slice(0, 200));
            await A.p.screenshot({ path: `${OUT}/${q}-${nome}-visao-natal.png` }); await A.fim();
            const B = await abrir(porta, '2026-12-25T14:00', '#/lectnex', 4000), l = await B.p.evaluate(() => document.querySelector('#main').innerText.slice(0, 500));
            if (q === 'depois') vale(/Sem pregão hoje \(Natal\)|Nenhum estado recebido/.test(l), `${nome}: painel do LECTNEX sem alarme no Natal`, l); else console.log('info ANTES', nome, 'lectnex:', l.replace(/\s+/g, ' ').slice(0, 260));
            await B.p.screenshot({ path: `${OUT}/${q}-${nome}-lectnex-natal.png` }); await B.fim();
        }
        await br.close();
    }
    console.log(falhas ? `\nFALHOU (${falhas})` : '\nTELAS OK'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
