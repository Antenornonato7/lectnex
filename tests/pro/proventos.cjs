// Proventos automáticos no PRO: lança uma vez só, na data de pagamento, respeita o que a pessoa corrige, apaga ou importa.
// Roda na prévia com dados de demonstração. Uso: node tests/pro/proventos.cjs http://localhost:8770 [pasta-prints]
const pw = require('playwright'), fs = require('fs');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3];
const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); }, ve = (c, m) => c ? ok(m) : erro(m);
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
(async () => {
    const perfis = [
        { nome: 'computador', motor: 'chromium', opt: { viewport: { width: 1440, height: 900 } } },
        { nome: 'android', motor: 'chromium', opt: pw.devices['Pixel 7'] },
        { nome: 'iphone', motor: 'webkit', opt: pw.devices['iPhone 14'] }
    ];
    await Promise.all(perfis.map(async pf => {
        const N = pf.nome, br = await pw[pf.motor].launch(), ctx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }, pf.opt));
        const nova = async (hash, q) => { const p = await ctx.newPage(); p.on('pageerror', e => erro(`${N} pageerror: ${e.message}`)); await p.route(/fonts\.(googleapis|gstatic)\.com|brapi\.dev|bcb\.gov\.br/, r => r.abort()); await p.goto(`${BASE}/index.html${q || ''}${hash}`); await p.waitForTimeout(5000); return p; };
        const tela = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(1800); };
        const movs = p => p.evaluate(() => window.__DEMO_DB.pro_movimentacoes.filter(m => ['dividendo', 'jcp', 'rendimento'].includes(m.tipo)));
        const foto = async (p, n, cheia = true) => { if (OUT) await p.screenshot({ path: `${OUT}/${N}-${n}.png`, fullPage: cheia }); };
        const largura = async (p, n) => ve(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${N}: ${n} cabe na largura`);
        const autos = L => L.filter(m => m.origem === 'automatico');

        // 1) ligado: abriu, lançou
        const p = await nova('#/dividendos');
        let L = await movs(p), A = autos(L); const n0 = A.length;
        ve(n0 >= 5, `${N}: lançou sozinho ${n0} proventos`);
        ve(A.every(m => m.evento && m.data === m.evento.split('|')[2] && m.data <= HOJE), `${N}: todos na data de pagamento e nenhum futuro`);
        ve(new Set(A.map(m => m.evento + m.ativo_id + m.carteira_id)).size === n0, `${N}: nenhum repetido`);
        ve(A.some(m => m.tipo === 'jcp' && /IR 17,5%/.test(m.observacao)), `${N}: JCP com o imposto descontado e explicado`);
        const usd = await p.evaluate(() => window.__DEMO_DB.pro_ativos.filter(a => a.moeda === 'USD').map(a => a.id));
        ve(!A.some(m => usd.includes(m.ativo_id)), `${N}: nada em ativo dos EUA`);
        ve(await p.locator('#pv-liga').isChecked(), `${N}: chave aparece ligada`);
        ve(await p.locator('.pv-meses details').count() >= 2, `${N}: mês a mês com ${await p.locator('.pv-meses details').count()} meses`);
        // a soma do mês na tela = a soma dos lançamentos do mês
        { const mes = A.map(m => m.data.slice(0, 7)).sort().pop(), brs = await p.evaluate(() => window.__DEMO_DB.pro_ativos.filter(a => a.moeda !== 'USD').map(a => a.id)), soma = L.filter(m => brs.includes(m.ativo_id) && m.data.slice(0, 7) === mes && m.data <= HOJE).reduce((s, m) => s + Number(m.valor), 0), t = await p.locator('.pv-meses summary').first().innerText();
            ve(t.replace(/\s/g, ' ').includes(soma.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })), `${N}: total de ${mes} na tela bate com a soma`); }
        await largura(p, 'Proventos'); await foto(p, 'proventos');
        { const pq = await p.evaluate(() => [...document.querySelectorAll('.pv-chave, .pv-lista .btn, .pv-meses summary')].filter(e => e.offsetParent && innerWidth < 861).map(e => e.getBoundingClientRect()).filter(r => r.height < 43.5).length); ve(!pq, `${N}: botões com altura de toque (${pq} pequenos)`); }
        await foto(p, 'proventos-topo', false);
        for (const [q, n] of [['#pv-auto', 'automatico'], ['.pv-meses', 'mes-a-mes']]) { await p.evaluate(q => { const e = document.querySelector(q); scrollTo(0, e.getBoundingClientRect().top + scrollY - (innerWidth < 861 ? 130 : 160)); }, q); await p.waitForTimeout(400); await foto(p, n, false); }
        await p.evaluate(() => scrollTo(0, 0));

        // 2) navegar e voltar não repete
        for (const h of ['#/patrimonio', '#/central', '#/movimentacoes', '#/dividendos']) await tela(p, h);
        ve((await movs(p)).length === L.length, `${N}: trocar de tela não lança de novo`);

        // 3) apagar um: não volta
        const alvo = A[0]; await tela(p, '#/movimentacoes?ativo=' + alvo.ativo_id);
        ve(await p.locator('.pv-selo').count() > 0, `${N}: lançamento automático tem o selo AUTO`); await foto(p, 'lancamentos');
        await p.locator(`[data-del="${alvo.id}"]`).click(); await p.locator('[data-sim]').click(); await p.waitForTimeout(1500);
        for (const h of ['#/patrimonio', '#/dividendos']) await tela(p, h);
        await p.waitForTimeout(1200);
        ve(!(await movs(p)).some(m => m.evento === alvo.evento && m.ativo_id === alvo.ativo_id), `${N}: o que foi apagado não volta sozinho`);

        // 4) corrigir um: vale o valor da pessoa
        const c = A.find(m => m.id !== alvo.id); await p.evaluate(() => document.querySelectorAll('.pv-meses details').forEach(d => { d.open = true; }));
        await p.locator(`a[href*="editar=${c.id}"]`).click(); await p.waitForTimeout(1500);
        await p.fill('#mv-v', '12.34'); await p.locator('#mv-form button[type=submit], #mv-form .btn-gold').first().click(); await p.waitForTimeout(1500);
        for (const h of ['#/patrimonio', '#/dividendos']) await tela(p, h);
        { const r = (await movs(p)).filter(m => m.evento === c.evento && m.ativo_id === c.ativo_id); ve(r.length === 1 && Number(r[0].valor) === 12.34 && r[0].origem === 'manual', `${N}: corrigido fica com o valor da pessoa e não duplica (${JSON.stringify(r.map(x => [x.valor, x.origem]))})`); }

        // 5) extrato da B3 corrige o automático em vez de duplicar
        const e = A.find(m => m.id !== alvo.id && m.id !== c.id), cod = await p.evaluate(id => window.__DEMO_DB.pro_ativos.find(a => a.id === id).codigo, e.ativo_id), vx = (Number(e.valor) + 0.02).toFixed(2).replace('.', ',');
        const nomes = { dividendo: 'Dividendo', jcp: 'Juros Sobre Capital Próprio', rendimento: 'Rendimento' }, antes = (await movs(p)).length;
        const csv = `Entrada/Saída;Data;Movimentação;Produto;Instituição;Quantidade;Preço unitário;Valor da Operação\nCredito;${e.data.split('-').reverse().join('/')};${nomes[e.tipo]};${cod} - EMPRESA DEMO;SANTANDER TORO;10;R$ 1,00;R$ ${vx}\n`;
        await tela(p, '#/movimentacoes'); await p.setInputFiles('#imp-arq', { name: 'movimentacao-demo.csv', mimeType: 'text/csv', buffer: Buffer.from('\ufeff' + csv) }); await p.waitForTimeout(2000);
        ve((await p.locator('#imp-res').innerText()).includes('corrige o automático'), `${N}: importador mostra que corrige o automático`);
        await p.locator('#imp-ok').click(); await p.waitForTimeout(2000);
        { const T = await movs(p), r = T.find(m => m.id === e.id); ve(T.length === antes && r && r.origem === 'importacao' && r.valor.toFixed(2).replace('.', ',') === vx, `${N}: extrato corrigiu os centavos sem duplicar`); }

        // 6) corrigir uma compra antiga refaz só os automáticos que ninguém mexeu
        { const x = A.find(m => ![alvo.id, c.id, e.id].includes(m.id)), k = await p.evaluate(id => { const m = window.__DEMO_DB.pro_movimentacoes.find(y => y.ativo_id === id && y.tipo === 'compra'); return { id: m.id, q: m.quantidade }; }, x.ativo_id), un = Number(x.evento && (x.observacao.match(/R\$ ([\d.,]+)/) || [])[1].replace(',', '.'));
            await tela(p, '#/movimentacoes?editar=' + k.id); await p.fill('#mv-q', String(k.q + 10)); await p.locator('#mv-form button[type=submit], #mv-form .btn-gold').first().click(); await p.waitForTimeout(3000);
            const T = await movs(p), r = T.find(m => m.id === x.id); ve(!!r && Math.abs(r.valor - x.valor - 10 * un) < 0.02, `${N}: compra corrigida refaz o automático (${x.valor} → ${r && r.valor})`);
            ve(Number(T.find(m => m.id === c.id).valor) === 12.34, `${N}: o que a pessoa corrigiu continua igual`); }
        // 7) dispensar tira da lista
        { await tela(p, '#/dividendos'); const q = p.locator('#main [data-prov-fora]'), n = await q.count(); if (n) { await q.first().click(); await p.waitForTimeout(800); } ve(n > 0 && await q.count() === n - 1, `${N}: dispensar tira da lista`); }
        await p.close();

        // 8) desligado: nada entra sozinho, a lista espera por você e o botão lança
        const d = await nova('#/dividendos', '?prov=off');
        ve(!autos(await movs(d)).length, `${N}: desligado não lança nada`);
        const nb = await d.locator('#main [data-prov]').count(); ve(nb >= 5, `${N}: desligado mostra ${nb} para lançar`);
        await foto(d, 'desligado'); await d.locator('#pv-todos').click(); await d.waitForTimeout(3500);
        ve(autos(await movs(d)).length >= 5, `${N}: "Lançar os já pagos" lança`); await d.close();
        // 9) segunda pessoa: área vazia, desligado e sem erro
        const m = await nova('#/dividendos', '?papel=membro'); ve(!(await movs(m)).length && !(await m.locator('#pv-liga').isChecked()), `${N}: a conta da 2ª pessoa não muda`); await m.close();
        // 10) bloco EUA: sem painel automático, com o aviso
        const u = await nova('#/dividendos'); await u.locator('#main [data-bloco="US"]').first().click(); await u.waitForTimeout(2000); ve(!(await u.locator('#pv-auto').count()), `${N}: bloco EUA sem o automático`); ve(!/R\$\s?\d/.test(await u.locator('#main').innerText()), `${N}: bloco EUA sem R$`); await foto(u, 'proventos-eua'); await u.locator('#main [data-bloco="BR"]').first().click(); await u.waitForTimeout(800); await u.close();
        await br.close();
    }));
    console.log(falhas.length ? `${falhas.length} FALHA(S) NOS PROVENTOS` : 'PROVENTOS NA TELA OK'); process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });
