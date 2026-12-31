// PRO com o pregão aberto (30/12/2026): a faixa do topo, a Central e o Painel do Brasil mostram o Ibovespa e o dólar de hoje, não o fechamento
// do pregão anterior, e a tela Mercado se atualiza sozinha. Uso: montar a prévia (build-previa.sh), servir e rodar `node tests/pro/pregao_vivo.cjs <url>`.
const { chromium } = require('playwright'), BASE = (process.argv[2] || 'http://localhost:8770').replace(/\/$/, '');
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('::error::' + m); } console.log((c ? 'ok   ' : 'ERRO ') + m); };
const fs = require('node:fs'), D28 = fs.readFileSync('data/dias/2026-12-28.json', 'utf8'), IX = JSON.parse(fs.readFileSync('data/dias/indice.json')), ate = l => l.filter(d => (d.data || d) <= '2026-12-28'), ATE28 = Array.isArray(IX) ? ate(IX) : { ...IX, dias: ate(IX.dias) };
(async () => {
    const br = await chromium.launch(), erros = [];
    const nova = async (w, quando) => { const cx = await br.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 500, hasTouch: w < 500, locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' }), p = await cx.newPage();
        p.on('pageerror', e => erros.push(e.message)); await p.route(u => !u.href.startsWith(BASE), r => r.abort()); 
        await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: ATE28 })); await p.route('**/data/dias/2026-12-28.json*', r => r.fulfill({ body: D28, contentType: 'application/json' }));   // o dia do teste ainda não foi para o arquivo
        await p.clock.install({ time: new Date(quando) }); return p; };
    const abre = async (p, h) => { await p.goto(`${BASE}/index.html#/${h}`, { waitUntil: 'load' }); await p.clock.runFor(3000); await p.waitForTimeout(1500); await p.clock.runFor(3000); await p.waitForTimeout(500); };
    // O relógio pula (fastForward) em vez de correr (runFor): com ele correndo, o prazo de 25 s das leituras da página (comPrazo) vencia em
    // milésimos de tempo real e, em máquina lenta, a tela se refazia com a leitura cancelada. chega() espera a condição em vez de pausa fixa.
    const chega = async (p, f, ms = 4000) => { for (const t0 = Date.now(); !(await f()) && Date.now() - t0 < ms;) await p.waitForTimeout(25); return !!(await f()); };
    const faixa = p => p.locator('#faixa .faixa-in').innerText().then(t => t.replace(/\s+/g, ' '));
    for (const w of [1440, 390]) {
        const t = w < 500 ? 'celular' : 'computador', p = await nova(w, '2026-12-29T12:29:00-03:00'); await abre(p, 'central');
        const dia = await p.evaluate(() => document.querySelector('.ct-pregao .ct-lbl').textContent);
        ok(dia.trim() === 'Ibovespa', `${t}: Central com o pregão de hoje, sem data de ontem (${dia.trim()})`);
        if (w > 860) { const f = await faixa(p); ok(/Ibovespa 1\d\d\.\d{3}/i.test(f) && !/Ibovespa (de )?\d\d\/\d\d/i.test(f), `faixa do topo com o Ibovespa de hoje: ${f.slice(0, 60)}`); }
        await abre(p, 'market'); await p.evaluate(() => { document.querySelector('.d-card').dataset.velha = '1'; const d = document.querySelector('.d-corr details'); if (d) d.open = true; });
        await p.clock.fastForward(125e3);
        ok(await chega(p, () => p.evaluate(() => { const c = document.querySelector('.d-card'); return !!c && !c.dataset.velha; })), `${t}: a tela Mercado se refaz sozinha em 2 min`);
        await p.clock.runFor(2000); await p.waitForTimeout(300);
        ok(await p.evaluate(() => { const d = document.querySelector('.d-corr details'); return !d || d.open; }), `${t}: bloco aberto continua aberto`);
        await p.context().close();
    }
    { const p = await nova(1440, '2026-12-29T09:20:00-03:00'); await abre(p, 'central'); ok(/Ibovespa \d\d\/\d\d/i.test(await faixa(p)), 'antes da abertura da bolsa: o número do pregão anterior leva a data dele'); await p.context().close(); }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await br.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('::error::' + e.message); process.exit(1); });
