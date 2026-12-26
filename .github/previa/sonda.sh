# navegadores: chromium
# Sonda: quais quadros do TradingView mostram os contratos de DI
mkdir -p sonda
cat > sonda/index.html <<'H'
<!doctype html><meta charset=utf-8><body style="margin:0"><div id=b style="height:460px"></div><script>
const p=new URLSearchParams(location.search),t=p.get('t'),c=JSON.parse(p.get('c'));
const w=document.createElement('div');w.className='tradingview-widget-container';w.style.height='100%';w.innerHTML='<div class="tradingview-widget-container__widget" style="height:100%"></div>';
const s=document.createElement('script');s.src='https://s3.tradingview.com/external-embedding/embed-widget-'+t+'.js';s.async=true;s.text=JSON.stringify(c);w.appendChild(s);b.appendChild(w);</script>
H
python3 -m http.server 8080 -d sonda >/dev/null 2>&1 &
cat > sonda.cjs <<'J'
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const O = process.env.SAIDA;
  const adv = s => ['advanced-chart', { symbol: s, interval: 'D', range: '12M', style: '3', locale: 'br', theme: 'light', colorTheme: 'light', timezone: 'America/Sao_Paulo', allow_symbol_change: false, hide_side_toolbar: true, save_image: false, autosize: true }];
  const L = [
    ...[2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034].map(y => ['adv-' + y, ...adv('BMFBOVESPA:DI1F' + y)]),
    ['adv-win', ...adv('BMFBOVESPA:WIN1!')], ['adv-di11', ...adv('BMFBOVESPA:DI11!')],
    ['over-2029', 'symbol-overview', { symbols: [['jan/2029', 'BMFBOVESPA:DI1F2029|12M'], ['jan/2031', 'BMFBOVESPA:DI1F2031|12M']], width: '100%', height: '100%', locale: 'br', colorTheme: 'light', chartType: 'area' }],
    ['mini-2029', 'mini-symbol-overview', { symbol: 'BMFBOVESPA:DI1F2029', width: '100%', height: '100%', locale: 'br', dateRange: '12M', colorTheme: 'light', autosize: true }],
    ['quote-2029', 'single-quote', { symbol: 'BMFBOVESPA:DI1F2029', width: '100%', locale: 'br', colorTheme: 'light' }],
  ];
  await Promise.all([0, 1, 2, 3].map(async k => { for (let i = k; i < L.length; i += 4) {
    const [n, t, c] = L[i], p = await b.newPage({ viewport: { width: 900, height: 470 } });
    await p.goto('http://localhost:8080/?t=' + t + '&c=' + encodeURIComponent(JSON.stringify(c)));
    await p.waitForTimeout(22000);
    const txt = []; for (const f of p.frames().slice(1)) txt.push((await f.evaluate(() => document.body.innerText).catch(e => 'ERRO ' + e.message)).replace(/\s+/g, ' ').slice(0, 400));
    console.log(n, '|', txt.join(' || ')); await p.screenshot({ path: `${O}/${n}.png` }); await p.close();
  } }));
  await b.close();
})();
J
node sonda.cjs
