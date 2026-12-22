// Carteira satélite do bloco EUA na Central de alertas. Roda na prévia com dados de demonstração
// (Satélite demo com MSFT e XYZW; regra 20% da carteira e 5% por empresa).
// Uso: node tests/pro/satelite.cjs http://localhost:8770 [pasta-prints]
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3];
const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); };
(async () => {
    const perfis = [
        { nome: 'computador', motor: 'chromium', opt: { viewport: { width: 1440, height: 900 } } },
        { nome: 'android', motor: 'chromium', opt: pw.devices['Pixel 7'] },
        { nome: 'iphone', motor: 'webkit', opt: pw.devices['iPhone 14'] }
    ];
    for (const pf of perfis) {
        const br = await pw[pf.motor].launch(), ctx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }, pf.opt)), p = await ctx.newPage();
        p.on('pageerror', e => erro(`${pf.nome} pageerror: ${e.message}`));
        await p.route(/fonts\.(googleapis|gstatic)\.com|brapi\.dev|bcb\.gov\.br/, r => r.abort());
        await p.goto(BASE + '/index.html#/alertas'); await p.waitForTimeout(4000);
        const t = await p.locator('#main').innerText();
        if (/Satélite demo é \d+% do bloco EUA/.test(t)) ok(`${pf.nome}: aviso da carteira satélite acima de 20%`); else erro(`${pf.nome}: sem o aviso da carteira satélite`);
        if (/MSFT passou de 5% do bloco EUA|empresas da Satélite demo passaram de 5%/.test(t)) ok(`${pf.nome}: aviso de empresa acima de 5%`); else erro(`${pf.nome}: sem o aviso por empresa`);
        if (!(await p.locator('#sat-panel').count())) erro(`${pf.nome}: painel da carteira satélite ausente`); else ok(`${pf.nome}: painel da carteira satélite`);
        const painel = (await p.locator('#sat-panel').innerText().catch(() => '')) || '';
        if (/R\$\s?\d/.test(painel)) erro(`${pf.nome}: valor em R$ no painel do bloco EUA`); else ok(`${pf.nome}: painel só em US$`);
        if (/PETR4|HGLG11|ITUB4/.test(painel)) erro(`${pf.nome}: ativo do Brasil no painel do bloco EUA`);
        if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) erro(`${pf.nome}: página passa da largura da tela`);
        if (OUT) await p.screenshot({ path: `${OUT}/${pf.nome}-alertas.png`, fullPage: true });
        // sino conta os avisos de atenção
        const sino = await p.evaluate(() => { const b = document.querySelector('#bell-n'); return b ? b.textContent.trim() : null; });
        console.log(`info ${pf.nome}: número no sino = ${sino}`);
        // mudar a regra para 50% tira o aviso da carteira
        await p.fill('#sat-max', '50'); await p.click('#sat-form button[type=submit]'); await p.waitForTimeout(2500);
        const t2 = await p.locator('#main .panel').first().innerText();   // só a lista "Agora" (o histórico guarda o aviso antigo)
        if (/Satélite demo é \d+% do bloco EUA/.test(t2)) erro(`${pf.nome}: aviso continua com limite de 50%`); else ok(`${pf.nome}: limite salvo, aviso some acima do novo limite`);
        // deixar o 401(k) demo fora do total: a satélite passa a pesar mais e o aviso volta, com a base no texto
        await p.selectOption('#sat-fora', 'c3'); await p.click('#sat-form button[type=submit]'); await p.waitForTimeout(2500);
        const t3 = await p.locator('#main .panel').first().innerText();
        if (/Satélite demo é \d+% do bloco EUA sem 401\(k\) demo/.test(t3)) ok(`${pf.nome}: 401(k) fora do total, aviso com a base certa`); else erro(`${pf.nome}: sem o aviso com o 401(k) fora do total`);
        if (OUT) await p.screenshot({ path: `${OUT}/${pf.nome}-alertas-sem-401k.png`, fullPage: true });
        await br.close();
    }
    if (falhas.length) { console.log(`\nSATÉLITE FALHOU (${falhas.length})`); process.exit(1); }
    console.log('\nSATÉLITE OK');
})().catch(e => { console.error(e); process.exit(1); });
