(cd "$ANTES" && python3 -m http.server 8767 >/dev/null 2>&1 &) ; python3 -m http.server 8766 >/dev/null 2>&1 & sleep 1
node -e '
const pw=require("playwright");(async()=>{for(const n of ["chromium","webkit"]){const b=await pw[n].launch();const p=await b.newPage({viewport:{width:390,height:844}});
for(const [k,u] of [["antes",8767],["depois",8766]]){await p.goto(`http://localhost:${u}/404.html`,{waitUntil:"domcontentloaded"});await p.screenshot({path:`${process.env.SAIDA}/${n}-${k}.png`});}
await b.close();console.log(n,"ok")}})().catch(e=>{console.error(e);process.exit(1)})'
