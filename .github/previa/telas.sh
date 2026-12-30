# Robô de verdade contra a fonte oficial, com o calendário de hoje sem o resultado do Caged; depois os testes e as fotos.
pip install -q pypdf==7.4.2
python3 - 2>/dev/null <<'P'
import datetime as dt, json, os, sys, urllib.request
sys.path.insert(0, 'coletor'); import caged
c = json.load(open('data/calendario.json', encoding='utf-8'))
for e in c['eventos']:
    if e['data'] == '2026-12-30' and e['tipo'] in ('caged', 'pmi-chicago'): e['resultado'] = e['surpresa'] = None
json.dump(c, open('/tmp/cal.json', 'w'), ensure_ascii=False)
r = caged.rodar({}, '/tmp/cal.json', dt.datetime(2026, 12, 30, 10, 45, tzinfo=caged.BRT))
print('ROBÔ:', json.dumps(r, ensure_ascii=False)); assert r['itens']
n = json.load(urllib.request.urlopen('https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json'))
m = n['mercado']; assert m['data'] == '2026-12-30'
for k in ('ibov', 'dolar'): m[k]['pontos'] = [p for p in m[k]['pontos'] if p[0] <= '10:45']
m['dados'] = [x for x in m.get('dados', []) if x['hora'] < '10h']; m['marcadores'] = []
n['hoje'] = [x for x in n['hoje'] if x['publicado'][11:16] <= '10:45']; n['noticias'] = n['hoje'][-6:]; n['atualizado_em'] = m['atualizado_em'] = '2026-12-30T10:46-03:00'
n.pop('resultados', None); json.dump(n, open('/tmp/sem.json', 'w')); n['resultados'] = r; json.dump(n, open('/tmp/com.json', 'w'))
P
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
cat > fotos.cjs <<'J'
const { chromium, webkit, devices } = require('playwright'), fs = require('fs'), S = process.env.SAIDA, ler = p => JSON.parse(fs.readFileSync(p));
const CAL = ler('/tmp/cal.json'), IX = ler('data/dias/indice.json'), ate = l => l.filter(d => (d.data || d) <= '2026-12-29'), I = Array.isArray(IX) ? ate(IX) : { ...IX, dias: ate(IX.dias) };
(async () => {
  const cr = await chromium.launch(), wk = await webkit.launch();
  const U = { computador: [cr, { viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1.5 }], android: [cr, { ...devices['Pixel 7'] }], iphone: [wk, { ...devices['iPhone 14'] }] };
  await Promise.all(Object.entries(U).flatMap(([ap, [b, o]]) => ['sem', 'com'].flatMap(v => [['index.html', '#ev-lista', 'home'], ['macro.html', '#ag-lista', 'agenda']].map(async ([pag, sel, nome]) => {
    const cx = await b.newContext({ ...o, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await cx.newPage();
    await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
    await p.route('**/ao-vivo/noticias-agora.json*', r => r.fulfill({ json: ler(`/tmp/${v}.json`), headers: { 'access-control-allow-origin': '*' } })); await p.route('**/ao-vivo/cotacoes*', r => r.abort());
    await p.route('**/data/calendario.json*', r => r.fulfill({ json: CAL })); await p.route('**/data/semana/*.json*', r => r.fulfill({ status: 404, body: '' })); await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: I }));
    await p.clock.install({ time: new Date('2026-12-30T10:48:00-03:00') });
    await p.goto('http://localhost:8766/' + pag, { waitUntil: 'load' }); await p.waitForSelector(sel + ' li'); await p.waitForTimeout(2500);
    if (nome === 'agenda' && v === 'com' && ap !== 'android') await p.locator('#ag-lista summary', { hasText: 'Novo Caged' }).click();
    await p.evaluate(s => { const l = [...document.querySelectorAll(s + ' li')].find(x => /Caged/.test(x.innerText)); l.scrollIntoView({ block: 'center' }); }, sel); await p.waitForTimeout(500);
    await p.screenshot({ path: `${S}/${ap}-${nome}-${v}.png` }); await cx.close();
  }))));
  await cr.close(); await wk.close();
})().catch(e => { console.log(e); process.exit(1); });
J
# o motor do iPhone obedece a esta regra também em localhost e não carregaria nada; some só na cópia da foto
sed -i -E 's/;? ?upgrade-insecure-requests//' index.html macro.html
node fotos.cjs
