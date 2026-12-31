// Dados frescos (30/12/2026): a página usa a cópia mais nova entre o branch 'ao-vivo' e data/, se atualiza sozinha e ao voltar do segundo
// plano, e mostra a reação do Ibovespa e do dólar aos dados que saíram no dia.
// Uso: servir a pasta do site e rodar `node tests/dados_frescos.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), ler = p => JSON.parse(fs.readFileSync(p));
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('::error::' + m); } console.log((c ? 'ok   ' : 'ERRO ') + m); };
const AGORA = '2026-12-29T12:29:00-03:00', D29 = ler('data/dias/2026-12-29.json'), corta = (l, h) => l.filter(p => p[0] <= h);
const REAC = [{ hora: '10h30', tipo: 'ipca', pais: 'BR', evento: 'IPCA (teste)', win: 0.42, wdo: -0.13 }, { hora: '09h', tipo: 'pnad', pais: 'BR', evento: 'PNAD (teste)', win: -0.2, abertura: true }];
const CAL = { atualizado_em: '2026-12-29T07:50:00-03:00', eventos: [
    { data: '2026-12-29', hora: '09h', tipo: 'pnad', pais: 'BR', evento: 'PNAD (teste)', importancia: 2, resultado: '5,0%', consenso: '5,1%' },
    { data: '2026-12-29', hora: '10h30', tipo: 'ipca', pais: 'BR', evento: 'IPCA (teste)', importancia: 3, resultado: '0,40%', consenso: '0,45%', anterior: '0,30%' },
    { data: '2026-12-29', hora: '16h', tipo: 'ata-fomc', pais: 'US', evento: 'Ata (teste)', importancia: 2 }] };
const NOT = { atualizado_em: AGORA, noticias: [], hoje: [], mercado: { data: '2026-12-29', atualizado_em: AGORA, ibov: { anterior: D29.ibov.anterior, pontos: corta(D29.ibov.pontos, '12:13') }, dolar: { anterior: D29.dolar.anterior, pontos: corta(D29.dolar.pontos, '12:28') }, marcadores: [], dados: REAC } };
// a cópia do site ficou nas 11h46; a do branch ao-vivo já tem a cotação das 12h01
const cot = (hora, preco) => { const c = ler('data/cotacoes.json'); const q = `2026-12-29T${hora}:00-03:00`; c.atualizado_em = new Date(Date.parse(q) + 15 * 6e4).toISOString(); c.cotado_em = c.mapa_em = q; [...c.itens, ...c.mapa, ...(c.outras || [])].forEach(x => { x.hora = q; if (x.ticker === 'PETR4') x.preco = preco; }); return c; };
const VELHA = cot('11:46', 41.11), NOVA = cot('12:01', 42.22), MAIS = cot('12:16', 43.33);
const IX = ler('data/dias/indice.json'), ate = l => l.filter(d => (d.data || d) <= '2026-12-28'), ATE28 = Array.isArray(IX) ? ate(IX) : { ...IX, dias: ate(IX.dias) };
(async () => {
    const br = await chromium.launch(), erros = [];
    const nova = async (w, vivo) => {
        const cx = await br.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 500, hasTouch: w < 500, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await cx.newPage();
        await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        p.on('pageerror', e => erros.push(e.message)); p.vivo = vivo; p.pedidos = 0;
        await p.route(u => !u.href.startsWith(BASE), r => { const u = r.request().url(); if (/ao-vivo\/cotacoes/.test(u)) { p.pedidos++; return p.vivo ? r.fulfill({ json: p.vivo }) : r.abort(); } if (/ao-vivo\/noticias-agora/.test(u) && p.vivo) return r.fulfill({ json: NOT }); return r.abort(); });
        await p.route('**/data/cotacoes.json*', r => r.fulfill({ json: VELHA })); await p.route('**/data/calendario.json*', r => r.fulfill({ json: CAL })); await p.route('**/data/semana/*.json*', r => r.fulfill({ status: 404, body: '' }));
        // o dia do teste ainda não foi para o arquivo
        await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: ATE28 })); await p.clock.install({ time: new Date(AGORA) }); return p;
    };
    const petr = p => p.clock.runFor(6e3).then(() => p.evaluate(async () => { const c = await LX.dados('cotacoes', true); return [c.itens.find(x => x.ticker === 'PETR4').preco, c.cotado_em.slice(11, 16)].join(' '); }));
    const tx = (p, s) => p.locator(s).first().innerText().then(t => t.replace(/\s+/g, ' ').trim());
    // O relógio pula (fastForward) em vez de correr (runFor): a página desiste do branch ao-vivo em 3 s, e com o relógio correndo esses 3 s
    // passavam em milésimos, antes de o pedido chegar a este teste. Pedido cancelado tão cedo nem é contado, e o teste falhava de vez em
    // quando (30/12/2026). Com o pulo, a página pede já na hora nova e tem os 3 s de verdade para a resposta.
    const chega = async (p, f, ms = 2500) => { for (const t0 = Date.now(); !f() && Date.now() - t0 < ms;) await p.waitForTimeout(25); return f(); };

    for (const w of [1280, 390]) {
        const t = w < 500 ? 'celular' : 'computador';
        { const p = await nova(w, NOVA); await p.goto(`${BASE}/index.html`, { waitUntil: 'load' }); await p.waitForTimeout(1200); ok(/Em 30 min: Ibovespa/.test(await tx(p, '#ev-lista')), `${t}: a reação já aparece ao abrir a home`);
          ok(await petr(p) === '42.22 12:01', `${t}: vale a cotação do branch ao-vivo, mais nova que a do site`);
          p.vivo = VELHA; await p.route('**/data/cotacoes.json*', r => r.fulfill({ json: MAIS })); ok(await petr(p) === '43.33 12:16', `${t}: se a cópia do site for a mais nova, vale ela`);
          p.vivo = null; ok(await petr(p) === '43.33 12:16', `${t}: sem o branch ao-vivo, a página usa a cópia do site`);
          p.vivo = MAIS; const n = p.pedidos; await p.clock.fastForward(125e3); ok(await chega(p, () => p.pedidos > n), `${t}: a home aberta busca as cotações de novo em 2 min`);
          const ev = await tx(p, '#ev-lista'); ok(/Em 30 min: Ibovespa \+0,42% · dólar −0,13%/.test(ev) && /Na abertura: Ibovespa −0,20%/.test(ev), `${t}: eventos de hoje com a reação medida`);
          ok(!/Ata[^]*Em 30 min[^]*$/.test(ev.slice(ev.indexOf('Ata'))), `${t}: dado que não saiu fica sem reação`);
          ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${t}: home sem rolagem lateral`); await p.context().close(); }
        { const p = await nova(w, NOVA); await p.goto(`${BASE}/macro.html`, { waitUntil: 'load' }); await p.waitForSelector('#ag-lista .lx-reac');
          ok(/IPCA \(teste\)[^]*Em 30 min: Ibovespa \+0,42% · dólar −0,13%/.test(await tx(p, '#ag-lista')), `${t}: agenda com a reação embaixo do dado`);
          ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${t}: agenda sem rolagem lateral`); await p.context().close(); }
        { const p = await nova(w, NOVA); await p.goto(`${BASE}/futuros.html`, { waitUntil: 'load' }); await p.waitForSelector('.ww-q-barras svg'); await p.locator('#ww-q-tipos button', { hasText: 'IPCA' }).click();
          ok(/^Saiu hoje às 10h30\. Em 30 min: Ibovespa \+0,42%/.test(await tx(p, '#ww-q-hoje')), `${t}: "Quando sai o dado" mostra o de hoje`);
          await p.locator('#ww-q-tipos button', { hasText: 'Copom' }).click(); ok(await p.locator('#ww-q-hoje').isHidden(), `${t}: dado que não saiu hoje fica sem a linha`); await p.context().close(); }
        { const p = await nova(w, NOVA); await p.goto(`${BASE}/acoes.html`, { waitUntil: 'load' }); await p.waitForTimeout(1500);
          ok(await tx(p, '#bo-quando') === 'hoje, cotação das 12h01', `${t}: Bolsa mostra o horário da cotação`); await p.context().close(); }
    }
    { // aba em segundo plano não busca; ao voltar, busca na hora
        const p = await nova(1280, NOVA); await p.goto(`${BASE}/index.html`, { waitUntil: 'load' }); await p.waitForTimeout(800);
        const esconde = v => p.evaluate(x => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => x }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => x ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, v);
        await esconde(true); let n = p.pedidos; await p.clock.fastForward(600e3); await p.waitForTimeout(200); ok(p.pedidos === n, 'aba escondida: não gasta internet');
        await esconde(false); await p.waitForTimeout(300); ok(p.pedidos === n + 1, 'voltou para a aba: atualiza na hora'); await p.context().close();
    }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await br.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('::error::' + e.message); process.exit(1); });
