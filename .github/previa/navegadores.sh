# navegadores: webkit
cat > /tmp/w.cjs <<'J'
const pw=require('playwright');(async()=>{const b=await pw.webkit.launch();const c=await b.newContext();const p=await c.newPage();p.on('crash',()=>console.log('CAIU'));p.on('close',()=>console.log('fechou'));
for(const u of ['http://localhost:8766/index.html','http://localhost:8766/macro.html']){await p.goto(u,{waitUntil:'domcontentloaded'}).catch(e=>console.log(e.message));for(let i=0;i<6;i++){await p.waitForTimeout(700).catch(()=>{});console.log(u.slice(-10),i,await p.evaluate(()=>[!!navigator.serviceWorker,!!navigator.serviceWorker?.controller,window.isSecureContext].join()).catch(e=>e.message.split('\\n')[0]))}}
await b.close()})()
J
cp /tmp/w.cjs ./w-tmp.cjs
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1; timeout 60 node w-tmp.cjs || true
echo "=== ANTES"; timeout 120 node tests/pagina_nova.cjs webkit "$ANTES" || true
echo "=== DEPOIS"; timeout 120 node tests/pagina_nova.cjs webkit
