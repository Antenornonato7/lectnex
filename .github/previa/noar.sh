# Confere no site publicado, com links de exemplo criados no banco (apagados depois). Apagar este arquivo em seguida.
cat > noar.cjs <<'J'
const pw = require('playwright'), fs = require('fs'), S = process.env.SAIDA, B = 'https://lectnex.com.br/pro/business/'; let ruim = 0; const log = [];
const v = (ok, m, d) => { if (!ok) ruim++; const l = (ok ? 'ok ' : 'ERRO ') + m + (ok ? '' : ' :: ' + d); log.push(l); console.log(l); };
(async () => {
  for (const f of ['index.html', 'aprova.js', 'aprovar/', 'aprovar/aprovar.js', 'aprovar/aprovar.css']) { const r = await fetch(B + f + '?x=' + Date.now()), t = await r.text(); v(r.status === 200 && (f !== 'index.html' || (t.includes('aprova.js') && t.includes('20270101d'))), 'no ar: ' + f, r.status); }
  const a = await pw.chromium.launch(), i = await pw.webkit.launch();
  const abre = async (br, ap, id, n) => { const c = await br.newContext({ ...pw.devices[ap], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await c.newPage(); p.on('pageerror', e => v(false, n + ': erro na página', e.message)); p.on('console', m => m.type() === 'error' && v(false, n + ': console', m.text())); await p.goto(B + 'aprovar/#c=' + id); await p.waitForSelector('main .de'); await p.waitForLoadState('networkidle'); return p; };
  const tx = async p => (await p.innerText('main')).replace(/\s+/g, ' '), foto = (p, n) => p.screenshot({ path: S + '/' + n + '.png' });
  let p = await abre(a, 'Pixel 7', 'b35df784-34f3-4ee7-8ffc-41329deac930', 'mecânico'); v(/Oficina Exemplo Carro de Exemplo .*R\$ 520.*R\$ 320/.test(await tx(p)), 'mecânico no Android: o link abre', await tx(p)); await foto(p, '1-abre');
  await p.click('.dois .sim >> nth=0'); await p.click('.dois .nao >> nth=1'); await p.click('#enviar'); await p.waitForSelector('.quando'); v(/Resposta enviada .*Você aprovou R\$ 520/.test(await tx(p)), 'mecânico: a resposta foi aceita pelo banco', await tx(p)); await p.evaluate(() => scrollTo(0, 0)); await foto(p, '2-respondeu');
  p = await abre(i, 'iPhone 14', '4067a3ef-aa39-4ced-83ab-5821e9ea78c4', 'encanador'); v(/Oi, Exemplo! .*Total ?R\$ 240/.test(await tx(p)), 'encanador no iPhone: o link abre', await tx(p)); await foto(p, '3-iphone-abre');
  await p.click('.bt.nao'); await p.click('[data-m="1"]'); await p.click('#recusar'); await p.waitForSelector('.quando'); v(/Tudo bem, Exemplo.*Nada foi aprovado/.test(await tx(p)), 'encanador: "Não quero" foi aceito pelo banco', await tx(p)); await p.evaluate(() => scrollTo(0, 0)); await foto(p, '4-iphone-nao');
  p = await abre(i, 'iPhone 14', 'd99e5c6f-1b5a-4be1-bbd7-4809b627086d', 'cancelado'); v(/Este link foi cancelado/.test(await tx(p)) && !/R\$/.test(await tx(p)), 'link cancelado não mostra preço', await tx(p)); await foto(p, '5-cancelado');
  await a.close(); await i.close(); fs.writeFileSync(S + '/resultado.txt', log.join('\n')); process.exit(ruim ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
J
node noar.cjs
