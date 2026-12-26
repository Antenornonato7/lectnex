# navegadores: chromium
# Sonda: quais quadros do TradingView mostram os contratos de DI
mkdir -p sonda
cat > sonda/index.html <<'H'
<!doctype html><meta charset=utf-8><body style="margin:0"><div id=b style="height:390px"></div><script>
const p=new URLSearchParams(location.search),t=p.get('t'),c=JSON.parse(p.get('c'));
const w=document.createElement('div');w.className='tradingview-widget-container';w.style.height='100%';w.innerHTML='<div class="tradingview-widget-container__widget" style="height:100%"></div>';
const s=document.createElement('script');s.src='https://s3.tradingview.com/external-embedding/embed-widget-'+t+'.js';s.async=true;s.text=JSON.stringify(c);w.appendChild(s);b.appendChild(w);</script>
H
python3 -m http.server 8080 -d sonda >/dev/null 2>&1 &
cat > sonda.cjs <<'J'
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const O = process.env.SAIDA;
  const R = ['1m|1D', '3m|1D', '12m|1D', '60m|1W'];
  const ov = (y, o = {}) => ['symbol-overview', Object.assign({ symbols: [['jan/' + y, 'BMFBOVESPA:DI1F' + y + '|12M']], chartOnly: true, width: '100%', height: '100%', autosize: true, locale: 'br', colorTheme: 'light', theme: 'light', isTransparent: true, chartType: 'area', lineColor: '#0B7F7C', topColor: 'rgba(11,127,124,.22)', bottomColor: 'rgba(11,127,124,0)', lineWidth: 2, dateRanges: R, valuesTracking: '1', changeMode: 'no-values', scalePosition: 'right', scaleMode: 'Normal', noTimeScale: false, hideMarketStatus: true, hideSymbolLogo: true, fontFamily: 'Inter, sans-serif' }, o)];
  const adv = (y, o = {}) => ['advanced-chart', Object.assign({ symbol: 'BMFBOVESPA:DI1F' + y, interval: 'D', range: '12M', style: '3', locale: 'br', theme: 'light', colorTheme: 'light', timezone: 'America/Sao_Paulo', allow_symbol_change: false, hide_side_toolbar: true, hide_top_toolbar: true, hide_legend: true, hide_volume: true, withdateranges: true, save_image: false, autosize: true }, o)];
  const L = [
    ...[2027, 2028, 2029, 2030, 2031, 2032, 2033, 2035].map(y => ['ov5a-' + y, ...ov(y, { symbols: [['x', 'BMFBOVESPA:DI1F' + y + '|60M']] })]),
    ['ov-2029', ...ov(2029)], ['ov-2029-cel', ...ov(2029)], ['ov-2029-v2', ...ov(2029, { valuesTracking: '2' })], ['ov-2029-cheio', ...ov(2029, { chartOnly: false, changeMode: 'price-only' })],
    ['ov-2034', ...ov(2034, { symbols: [['x', 'BMFBOVESPA:DI1F2034|3M']], dateRanges: ['1m|1D', '3m|1D'] })], ['ov-2035', ...ov(2035)],
    ['adv-2029', ...adv(2029)], ['adv-2029-cel', ...adv(2029)], ['adv-2034', ...adv(2034, { range: '3M' })], ['adv-2035', ...adv(2035)],
  ];
  await Promise.all([0, 1, 2, 3, 4, 5].map(async k => { for (let i = k; i < L.length; i += 6) {
    const [n, t, c] = L[i], p = await b.newPage({ viewport: { width: n.endsWith('cel') ? 358 : 900, height: 400 } });
    await p.goto('http://localhost:8080/?t=' + t + '&c=' + encodeURIComponent(JSON.stringify(c)));
    await p.waitForTimeout(9000);
    const txt = []; for (const f of p.frames().slice(1)) txt.push((await f.evaluate(() => document.body.innerText).catch(e => 'ERRO ' + e.message)).replace(/\s+/g, ' ').slice(0, 400));
    await p.mouse.move(n.endsWith('cel') ? 200 : 600, 200); await p.waitForTimeout(500); console.log(n, '|', txt.join(' || ')); await p.screenshot({ path: `${O}/${n}.png` }); await p.close();
  } }));
  await b.close();
})();
J
node sonda.cjs
