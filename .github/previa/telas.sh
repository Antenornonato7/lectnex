# Robô de verdade contra o IBGE, com a agenda de 11/12 (dia do IPCA de novembro) às 9h02, sem os resultados; depois as fotos.
python3 - <<'P'
import datetime as dt, json, sys
sys.path.insert(0, 'coletor'); import ipca, resultados
sem = json.load(open('data/semana/2026-12-07.json', encoding='utf-8'))['eventos']
ev = [dict(e, resultado=None, surpresa=None) if e['data'] == '2026-12-11' else e for e in sem if e['data'] <= '2026-12-11']
json.dump({'atualizado_em': '2026-12-11T07:50:18-03:00', 'eventos': ev}, open('/tmp/cal.json', 'w'), ensure_ascii=False)
r = resultados.rodar({}, ipca, '/tmp/cal.json', dt.datetime(2026, 12, 11, 9, 2, tzinfo=resultados.BRT))
print('ROBÔ:', json.dumps(r, ensure_ascii=False)); assert r['itens']
D = json.load(open('data/dias/2026-12-11.json')); at = '2026-12-11T09:06-03:00'
m = {'data': '2026-12-11', 'atualizado_em': at, 'dolar': {'anterior': D['dolar'].get('anterior'), 'pontos': [p for p in D['dolar']['pontos'] if p[0] <= '09:05']}, 'marcadores': []}
n = {'mercado': m, 'hoje': [], 'noticias': [], 'atualizado_em': at}
json.dump(n, open('/tmp/sem.json', 'w')); json.dump({**n, 'resultados': r}, open('/tmp/com.json', 'w'))
P
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
cat > fotos.cjs <<'J'
const { chromium, webkit, devices } = require('playwright'), fs = require('fs'), S = process.env.SAIDA, ler = p => JSON.parse(fs.readFileSync(p));
const CAL = ler('/tmp/cal.json'), IX = ler('data/dias/indice.json'), ate = l => l.filter(d => (d.data || d) <= '2026-12-10'), I = Array.isArray(IX) ? ate(IX) : { ...IX, dias: ate(IX.dias) };
(async () => {
  const cr = await chromium.launch(), wk = await webkit.launch();
  const U = { computador: [cr, { viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1.5 }], android: [cr, { ...devices['Pixel 7'] }], iphone: [wk, { ...devices['iPhone 14'] }] };
  await Promise.all(Object.entries(U).flatMap(([ap, [b, o]]) => ['sem', 'com'].flatMap(v => [['index.html', '#ev-lista', 'home'], ['macro.html', '#ag-lista', 'agenda']].map(async ([pag, sel, nome]) => {
    const cx = await b.newContext({ ...o, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await cx.newPage();
    await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
    await p.route('**/ao-vivo/noticias-agora.json*', r => r.fulfill({ json: ler(`/tmp/${v}.json`), headers: { 'access-control-allow-origin': '*' } })); await p.route('**/ao-vivo/cotacoes*', r => r.abort());
    await p.route('**/data/calendario.json*', r => r.fulfill({ json: CAL })); await p.route('**/data/semana/*.json*', r => r.fulfill({ status: 404, body: '' })); await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: I }));
    await p.route('**/data/agenda-futura.json*', r => r.fulfill({ json: { eventos: [] } }));
    await p.clock.install({ time: new Date('2026-12-11T09:06:00-03:00') });
    await p.goto('http://localhost:8766/' + pag, { waitUntil: 'load' }); await p.waitForSelector(sel + ' li'); await p.waitForTimeout(2500);
    if (nome === 'agenda' && v === 'com' && ap !== 'android') await p.locator('#ag-lista summary', { hasText: 'IPCA de novembro' }).first().click();
    await p.evaluate(s => { const l = [...document.querySelectorAll(s + ' li')].filter(x => /IPCA de novembro/.test(x.innerText)).pop(); l.scrollIntoView({ block: 'center' }); }, sel); await p.waitForTimeout(500);
    await p.screenshot({ path: `${S}/${ap}-${nome}-${v}.png` }); await cx.close();
  }))));
  await cr.close(); await wk.close();
})().catch(e => { console.log(e); process.exit(1); });
J
# o motor do iPhone obedece a esta regra também em localhost e não carregaria nada; some só na cópia da foto
sed -i -E 's/;? ?upgrade-insecure-requests//' index.html macro.html
node fotos.cjs
