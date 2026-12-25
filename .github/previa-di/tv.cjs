const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:720}});await p.goto('http://localhost:8766/.github/previa-di/tv.html');await p.waitForTimeout(15000);
for(const f of p.frames()){try{console.log('FRAME',f.url().slice(0,80),'|',(await f.locator('body').innerText()).replace(/\s+/g,' ').slice(0,500))}catch(e){}}
await p.screenshot({path:'fotos/tv.png'});await b.close()})();
