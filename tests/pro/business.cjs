// Lectnex Business, na prévia: entrada só de quem pode, busca da profissão por apelido, as 13 telas iniciais (largura, leitura,
// contraste, botão do dia à vista), menu, troca de profissão, dados guardados, baixar, apagar e abrir sem internet.
// Dinheiro: fechar o dia em três campos, sobrou de verdade, guardar e meta, corrigir, apagar, outro aparelho e as 13 línguas.
// O relógio começa em 30/12/2026, 10h de Brasília, para o teste dar o mesmo resultado em qualquer dia.
// Uso: node tests/pro/business.cjs http://localhost:8770 [pasta-prints] [computador|android|iphone]
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3], SO = process.argv[4];
const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); }, ver = (c, m, d) => c ? ok(m) : erro(m + (d !== undefined ? ': ' + JSON.stringify(d).slice(0, 400) : ''));
const IDS = ['cabeleireiro', 'barbeiro', 'manicure', 'esteticista', 'motorista', 'entregador', 'frete', 'pedreiro', 'eletricista', 'diarista', 'marmita', 'roupas', 'professor'];
const PERFIS = [['computador', 'chromium', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
const U = (q = '') => `${BASE}/business/${q}`;
// o que cada profissão tem de ler no fechar o dia
const LINGUA = { cabeleireiro: ['Clientes atendidas', 'Quanto entrou'], barbeiro: Object.assign(['Cortes', 'Entrou no caixa', 'Saiu do caixa'], { acao: 'Fechar o caixa' }), manicure: ['Clientes atendidas', 'esmalte'], esteticista: ['Sessões feitas', 'descartável'], motorista: Object.assign(['Km rodados', 'Entrou nos apps', 'combustível'], { acao: 'Fechar o meu dia' }),
    entregador: ['Entregas', 'Entrou nos apps'], frete: ['Fretes feitos', 'pedágio'], pedreiro: Object.assign(['Horas de obra', 'Recebeu hoje', 'Gastou do seu bolso'], { acao: 'Anotar o dia' }), eletricista: Object.assign(['Horas de serviço', 'Recebeu hoje'], { acao: 'Anotar o dia' }), diarista: ['Casas feitas', 'passagem'], marmita: ['Marmitas entregues', 'embalagem'], roupas: ['Peças vendidas', 'compra de peças'], professor: ['Aulas dadas', 'internet'] };
// roda dentro da página, antes do app: 15 dias fechados em dezembro para cada profissão, com guardar e meta (só no aparelho do teste)
const SEMENTE = () => {
    const B = { cabeleireiro: [61000, 9000, 5], barbeiro: [49500, 4000, 11], manicure: [33000, 3500, 6], esteticista: [52000, 6000, 4], motorista: [31800, 12000, 142], entregador: [19000, 4500, 21], frete: [76000, 21000, 2], pedreiro: [35000, 3000, 8], eletricista: [42000, 5500, 7], diarista: [18000, 1800, 1], marmita: [61200, 29000, 34], roupas: [43000, 16000, 6], professor: [28000, 1500, 4] };
    const itens = {}, din = {}; let k = 7;
    for (const id in B) {
        din[id] = { imp: 8800, man: 35200, dias: 22, meta: 400000 };
        for (let d = 14; d <= 30; d++) { if (new Date(2026, 11, d).getDay() === 0) continue; k = (k * 73 + 11) % 97; const f = 0.8 + k / 97 * 0.4, dia = '2026-12-' + d;
            itens['dia-' + id + '-' + dia] = { id: 'dia-' + id + '-' + dia, tipo: 'dia', apagado: false, sujo: 0, dados: { prof: id, dia, ent: Math.round(B[id][0] * f / 500) * 500, gas: Math.round(B[id][1] * f / 100) * 100, qtd: Math.max(1, Math.round(B[id][2] * f)), gua: 2000, upd: 1 } }; }
    }
    localStorage.setItem('lectnexbusiness.v2', JSON.stringify({ v: 2, upd: 1, profs: ['motorista'], ativa: 'motorista', din })); localStorage.setItem('lectnexbusiness.itens.v1', JSON.stringify({ puxado: 0, itens }));
};

// mede, dentro da página: sobra de largura, texto quebrado, botão do dia visível, alvos de toque e contraste das letras
const medir = () => {
    const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    // cor em [r, g, b, alfa]; color-mix() devolve "color(srgb …)". Fundo meio transparente é somado ao que está por trás.
    const cor = s => { const x = s.match(/color\(srgb ([^)]+)\)/), m = x || s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[, /]+/).map(Number), k = x ? 255 : 1; return [p[0] * k, p[1] * k, p[2] * k, p.length > 3 ? p[3] : 1]; };
    const fundo = el => { const cam = []; for (let e = el; e; e = e.parentElement) { const c = cor(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { cam.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255]; for (const c of cam.reverse()) b = b.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return b; };
    const fracos = [];
    for (const s of ['.rot', '.num', '.sub', '.prof', '.pri', '.hoje span', '.hoje b', '.tabs button.on', '.tabs button:not(.on)', '.cartao h2', '.cartao b', '.cartao small', '.cartao .v', '.cartao .sec', '.cartao .chip', '.tempo span', '.dias span', '.dias span b', '.leg span', '.ck li', '.duas li', '.conta span', '.volta', '.campo', '.campo small', '.seg button', '.lin span', '.lin.tot .v', '.mesnav h2', '.atalhos .sec', '.peq', '.cartao p', '.sec.larga', '.link']) {
        for (const el of document.querySelectorAll(s)) {
            if (!el.textContent.trim() || (cor(getComputedStyle(el).color) || [0, 0, 0, 1])[3] === 0) continue;
            const st = getComputedStyle(el), a = lum((cor(st.color) || [0, 0, 0]).slice(0, 3)), b = lum(fundo(el)), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), px = parseFloat(st.fontSize), grande = px >= 24 || (px >= 18.66 && +st.fontWeight >= 700);
            if (r < (grande ? 3 : 4.5)) fracos.push(`${s} "${el.textContent.trim().slice(0, 18)}" ${r.toFixed(2)}`);
        }
    }
    const pri = document.querySelector('.pri'), rp = pri && pri.getBoundingClientRect(), tabs = [...document.querySelectorAll('.tabs button')];
    return { sobra: document.documentElement.scrollWidth - innerWidth, ruim: (document.body.innerText.match(/undefined|NaN|\bnull\b|Infinity|\[object/) || [])[0] || '', tabs: tabs.map(b => b.innerText.trim()),
        baixo: tabs.filter(b => b.getBoundingClientRect().height < 44).length + [...document.querySelectorAll('.sec,.pm button,.prof')].filter(b => b.getBoundingClientRect().height < 32).length,
        priVisivel: !!rp && rp.top >= 0 && rp.bottom <= innerHeight + 1 && rp.height >= 48, fracos: [...new Set(fracos)].slice(0, 8), num: (document.querySelector('.num') || {}).innerText };
};

async function perfil([nome, motor, opt]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit' || !/Executable doesn't exist/.test(e.message)) throw e; console.log('AVISO iphone: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); opt = Object.assign({}, opt, { defaultBrowserType: undefined }); motor = 'chromium'; }
    const v = (x, m, d) => ver(x, `${nome}: ${m}`, d);
    const novo = async semente => { const c = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', acceptDownloads: true }, opt)); if (semente) await c.addInitScript(semente); const p = await c.newPage(); await p.clock.install({ time: new Date('2026-12-30T10:00:00-03:00') }); p.on('pageerror', e => erro(`${nome}: erro na página: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) erro(`${nome}: console: ${m.text()}`); }); return [c, p]; };
    const foto = async (p, n) => { if (!OUT) return; await p.waitForTimeout(350); await p.evaluate(() => document.querySelectorAll('.aviso').forEach(x => x.remove())); await p.screenshot({ path: `${OUT}/${nome}-${n}.png` }); };
    const txt = p => p.evaluate(() => document.body.innerText);

    // 1. quem não pode não entra
    for (const [q, espera, rot] of [['?papel=membro', /ainda não abriu para esta conta/, 'outro membro do PRO não entra no Business'], ['?tela=login', /Entre no Lectnex PRO/, 'sem login, manda entrar no PRO'], ['?tela=negado', /Acesso negado/, 'conta não autorizada é barrada'], ['?tela=mfa', /código de 6 dígitos/, 'pede o segundo fator quando a conta tem']]) {
        const [c, p] = await novo(); await p.goto(U(q)); await p.waitForSelector('.cheia h1'); const t = await txt(p);
        v(espera.test(t) && !/O que você faz/.test(t) && !(await p.$('.tabs')), rot, t.slice(0, 120)); if (q === '?papel=membro') await foto(p, '0-fechado'); await c.close();
    }

    // 2. primeira vez: escolher a profissão, pelo nome ou pelo apelido
    const [c, p] = await novo();
    await p.goto(U()); await p.waitForSelector('#busca');
    v((await p.$$('#res .op:not([disabled])')).length === 13 && /O que você faz\?/.test(await txt(p)), 'primeira vez: pergunta a profissão e mostra as 13'); await foto(p, '1-escolher');
    const busca = async t => { await p.fill('#busca', t); return p.evaluate(() => ({ certos: [...document.querySelectorAll('#res .op:not([disabled])')].map(e => e.childNodes[1].textContent.trim()), breve: [...document.querySelectorAll('#res .op[disabled]')].map(e => e.innerText.replace(/\s+/g, ' ').trim()), msg: (document.querySelector('#res .meta') || {}).innerText || '' })); };
    for (const [t, quem] of [['uber', 'Motorista de aplicativo'], ['faxineira', 'Diarista'], ['salão', 'Cabeleireiro'], ['SALAO', 'Cabeleireiro'], ['motoboy', 'Entregador'], ['carreto', 'Frete e mudança'], ['quentinha', 'Marmita'], ['sacoleira', 'Vendedor de roupas'], ['aula particular', 'Professor particular'], ['barb', 'Barbeiro'], ['sou manicure', 'Manicure']]) { const r = await busca(t); v(r.certos[0] === quem, `busca "${t}" acha ${quem}`, r); }
    let r = await busca('taxista'); v(!r.certos.length && r.breve.some(b => /Taxista.*em breve/.test(b)), 'profissão das próximas levas aparece como "em breve" e não abre', r);
    r = await busca('xyzabc'); v(!r.certos.length && /Não achei "xyzabc"/.test(r.msg), 'busca sem resultado explica o que fazer', r);
    r = await busca('uber'); await foto(p, '2-busca');
    await p.click('#res .op:not([disabled])'); await p.waitForSelector('.tabs');
    let m = await p.evaluate(medir);
    v(/R\$\s2,10/.test(m.num) && m.tabs.join('|') === 'Mínimo|Meu dia|Carro|Dinheiro|Fiscal' && /por hora/.test(await p.innerText('.sub')), 'motorista: mínimo por km e por hora, com o menu dele', m);
    v(/exemplo/i.test(await p.innerText('.topo')), 'os dados de exemplo estão marcados na tela');

    // 3. menu: o que ainda vai chegar diz o que faz e quando chega
    await p.click('.tabs button:nth-of-type(3)'); await p.waitForSelector('.breve');
    let t = await txt(p); v(/Combustível, pneu, óleo/.test(t) && /Entrega 5/.test(t) && /Voltar para Mínimo/.test(t) && !/exemplo/i.test(await p.innerText('.topo')), 'Carro: diz o que faz e em qual entrega chega', t.slice(0, 200)); await foto(p, '3-secao');
    await p.click('.pri'); await p.waitForSelector('.cartao .barra'); v(/R\$\s2,10/.test(await p.innerText('.num')), 'volta para a ferramenta principal');

    // 3b. DINHEIRO: fechar o dia em três campos, na língua do motorista
    const num = () => p.innerText('.num'), sub = () => p.innerText('.sub'), corpo = () => p.innerText('.corpo');
    const preenche = async (ent, gas, qtd) => { await p.fill('#din-ent', ent); await p.fill('#din-gas', gas); await p.fill('#din-qtd', qtd); };
    v(/Hoje ainda não fechou/.test(await p.innerText('.hoje')) && /Fechar o meu dia/.test(await p.innerText('.hoje')), 'tela inicial: a faixa de hoje diz que o dia ainda não fechou');
    await p.click('.hoje'); await p.waitForSelector('#din-ent');
    t = await corpo(); v(/Entrou nos apps/.test(t) && /Gastou na rua/.test(t) && /combustível/.test(t) && /Km rodados/.test(t) && (await p.$$('[data-din]')).length === 3 && await p.evaluate(() => document.activeElement.id === 'din-ent'), 'fechar o dia: três campos com as palavras do motorista, já no primeiro', t.slice(0, 200));
    await preenche('318', '120', '142'); v(/R\$\s198$/.test(await num()), 'o "sobrou" muda enquanto digita', await num()); await foto(p, 'din-1-fechar');
    await p.fill('#din-ent', 'abc'); v(/Confira os números/.test(await sub()), 'letra no lugar de número é avisada na hora'); await p.click('.pri'); await p.waitForSelector('.aviso'); v(!!(await p.$('#din-ent')) && /Confira/.test(await p.innerText('.aviso')), 'e não deixa fechar com número errado');
    await p.fill('#din-ent', '318'); await p.press('#din-qtd', 'Enter'); await p.waitForSelector('.mesnav');
    t = await corpo(); v(/R\$\s198$/.test(await num()) && /1 dia fechado/.test(await sub()) && /Sobrou de verdade em dezembro/.test(await p.innerText('.rot')) && /R\$\s1,39 por km/.test(t) && /qua 30\/12/.test(t), 'Enter no último campo fecha o dia: mês, hoje e caderno aparecem', t.slice(0, 300));
    await p.click('.tabs button:nth-of-type(1)'); await p.waitForSelector('.hoje'); v(/Hoje: 142 km · sobrou R\$\s198/.test(await p.innerText('.hoje')), 'tela inicial: a faixa de hoje mostra o número de verdade', await p.innerText('.hoje'));
    await p.click('.pri'); await p.waitForSelector('.mesnav'); v(/Corrigir o dia de hoje/.test(await p.innerText('.pri')), 'motorista: o botão do dia da tela inicial abre o dinheiro de verdade');
    // guardar e meta
    await p.click('[data-t=guardar]'); await p.waitForSelector('#cfg-imp'); await p.fill('#cfg-imp', '88'); await p.fill('#cfg-man', '352'); await p.fill('#cfg-meta', '4.000');
    v(/R\$\s20$/.test(await num()) && /precisa entrar R\$\s202 por dia/.test(await sub()) && /Carro: manutenção/.test(await corpo()), 'guardar e meta: R$ 440 por mês em 22 dias dá R$ 20 por dia, e mostra quanto precisa entrar', [await num(), await sub()]); await foto(p, 'din-3-guardar');
    await p.fill('#cfg-dias', '40'); await p.click('.pri'); await p.waitForSelector('.aviso'); v(!!(await p.$('#cfg-dias')), 'dias fora de 1 a 31 não são aceitos'); await p.fill('#cfg-dias', '22');
    await p.click('.pri'); await p.waitForSelector('.mesnav'); t = await corpo(); v(/Meta de dezembro/.test(t) && /faltam R\$\s3\.802/.test(t) && /R\$\s198$/.test(await num()), 'meta do mês aparece, e o dia já fechado não muda', t.slice(0, 300));
    // ontem, repetindo o último
    await p.click('.pri'); await p.waitForSelector('#din-ent'); v((await p.inputValue('#din-ent')) === '318' && /Corrigindo · hoje/.test(await p.innerText('.rot')), 'corrigir abre o dia com os números dele');
    await p.click('[data-a=dinDia]:nth-of-type(2)'); await p.waitForSelector('[data-a=dinRepetir]'); v((await p.inputValue('#din-ent')) === '' && /ontem/.test(await p.innerText('.rot')), 'ontem abre vazio');
    await p.click('[data-a=dinRepetir]'); v((await p.inputValue('#din-ent')) === '318' && (await p.inputValue('#din-qtd')) === '142' && /R\$\s178$/.test(await num()) && /já sem os R\$\s20 guardados/.test(await sub()), 'repetir o último preenche os três campos, já descontando o guardado', [await num(), await sub()]);
    await p.click('.pri'); await p.waitForSelector('.mesnav'); v(/R\$\s376$/.test(await num()) && /2 dias fechados · meta de R\$\s4\.000/.test(await sub()), 'dois dias: o mês soma R$ 376', [await num(), await sub()]);
    // corrigir pelo caderno, com centavos
    await p.click('.dia[data-dia="2026-12-29"]'); await p.waitForSelector('#din-gas'); await p.fill('#din-gas', '100,50'); v(/R\$\s197,50$/.test(await num()), 'centavos com vírgula entram na conta', await num());
    await p.click('.pri'); await p.waitForSelector('.mesnav'); v(/R\$\s395,50$/.test(await num()), 'correção muda o total do mês', await num());
    // outro dia e "e se eu parar um dia?"
    await p.click('[data-t=parar]'); await p.waitForSelector('.num.txt'); v(/Ainda não sei/.test(await num()) && /mais 1 dia/.test(await sub()), 'parar um dia: com 2 dias fechados, pede mais 1'); await p.click('.pri'); await p.waitForSelector('.mesnav');
    await p.click('.pri'); await p.waitForSelector('#din-ent'); await p.click('[data-a=dinOutro]'); await p.waitForSelector('#din-data'); v((await p.getAttribute('#din-data', 'max')) === '2026-12-30', 'outro dia: não aceita data no futuro');
    await p.fill('#din-data', '2026-12-28'); await p.waitForFunction(() => /seg 28\/12/.test(document.querySelector('.rot').innerText)); await preenche('300', '100', '130'); await p.click('.pri'); await p.waitForSelector('.mesnav');
    v(/R\$\s575,50$/.test(await num()) && /3 dias fechados/.test(await sub()), 'terceiro dia, em outra data', await num());
    await p.click('[data-t=parar]'); await p.waitForFunction(() => /custa/.test(document.querySelector('.rot').innerText)); t = await corpo();
    v(/R\$\s211,83$/.test(await num()) && /Deixa de sobrar/.test(t) && /R\$\s191,83/.test(t) && /Contas que não param/.test(t) && /Para folgar 1 dia e bater a meta/.test(t), 'parar um dia: a média que deixa de sobrar mais as contas que não param', [await num(), t.slice(0, 200)]); await foto(p, 'din-4-parar');
    await p.click('.pri'); await p.waitForSelector('.mesnav'); await foto(p, 'din-2-resumo');
    // apagar um dia
    await p.click('.dia[data-dia="2026-12-28"]'); await p.waitForSelector('[data-a=dinApagar]'); await p.click('[data-a=dinApagar]'); await p.waitForSelector('[data-a=dinApagarSim]'); v(/Não dá para desfazer/.test(await corpo()), 'apagar um dia pede confirmação');
    await p.click('[data-a=dinApagarSim]'); await p.waitForSelector('.mesnav'); v(/R\$\s395,50$/.test(await num()) && !(await p.$('.dia[data-dia="2026-12-28"]')), 'dia apagado sai do caderno e do total');
    // outro aparelho: um dia fechado lá aparece aqui; um dia apagado lá some daqui
    await p.waitForTimeout(3300);
    const deFora = (id, dados, apagado) => p.evaluate(async ([id, dados, apagado]) => { await window.supabase.createClient().from('business_itens').upsert({ user_id: 'demo', id, tipo: 'dia', dados, apagado, atualizado_em: new Date().toISOString() }); window.dispatchEvent(new Event('online')); }, [id, dados, apagado]);
    await deFora('dia-motorista-2026-12-27', { prof: 'motorista', dia: '2026-12-27', qtd: 100, ent: 25000, gas: 5000, gua: 2000, upd: Date.now() + 60000 }, false);
    await p.waitForSelector('.dia[data-dia="2026-12-27"]', { timeout: 8000 }); v(/R\$\s575,50$/.test(await num()), 'dia fechado em outro aparelho aparece aqui e entra no total', await num());
    await deFora('dia-motorista-2026-12-29', { upd: Date.now() + 60000 }, true);
    await p.waitForFunction(() => !document.querySelector('.dia[data-dia="2026-12-29"]'), null, { timeout: 8000 }); v(/R\$\s378$/.test(await num()), 'dia apagado em outro aparelho some daqui', await num());
    await p.click('[data-a=dinMes][data-d="-1"]'); await p.waitForFunction(() => /novembro/.test(document.querySelector('.rot').innerText)); v(/R\$\s0$/.test(await num()) && /Nenhum dia fechado neste mês/.test(await corpo()), 'caderno: volta um mês e mostra que está vazio');
    await p.click('[data-a=dinMes][data-d="1"]'); await p.waitForFunction(() => /dezembro/.test(document.querySelector('.rot').innerText)); v(await p.evaluate(() => document.querySelector('[data-a=dinMes][data-d="1"]').disabled), 'caderno: não avança para o mês que vem');
    await p.click('.tabs button:nth-of-type(1)'); await p.waitForSelector('.cartao .barra');

    // 4. duas profissões na mesma conta, troca com um toque e fica guardado
    await p.click('.prof'); await p.waitForSelector('.folha'); await foto(p, '4-conta');
    await p.click('[data-a=outra]'); await p.waitForSelector('#busca'); await p.fill('#busca', 'barbearia'); await p.click('#res .op:not([disabled])'); await p.waitForSelector('.listra');
    m = await p.evaluate(medir); v(m.tabs.join('|') === 'Fila|Cortes|Preços|Caixa|Nota' && m.num === '4', 'segunda profissão: barbeiro abre com a fila e o menu dele', m);
    v(/exemplo/i.test(await p.innerText('.topo')), 'a ferramenta que ainda é exemplo está marcada na tela');
    await p.click('.pri'); await p.waitForSelector('.aviso'); v(/ainda é um exemplo/.test(await p.innerText('.aviso')), 'botão do dia que ainda é exemplo avisa, sem fingir que gravou');
    await p.click('.tabs button:nth-of-type(4)'); await p.waitForSelector('.mesnav'); v(/R\$\s0$/.test(await p.innerText('.num')) && /Fechar o caixa/.test(await p.innerText('.pri')), 'o caixa do barbeiro é separado do dinheiro do motorista', await p.innerText('.num'));
    await p.click('.tabs button:nth-of-type(1)'); await p.waitForSelector('.listra');
    await p.click('.prof'); await p.waitForSelector('.folha'); v((await p.$$('.folha [data-a=ativa]')).length === 2, 'a conta mostra as duas profissões');
    await p.click('.folha [data-a=ativa][data-id=motorista]'); await p.waitForSelector('.cartao .barra');
    await p.waitForTimeout(3300); await p.click('.prof'); await p.waitForSelector('#estado');
    v(/neste aparelho e na conta/.test(await p.innerText('#estado')), 'as profissões foram guardadas também na conta', await p.innerText('#estado'));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=baixar]')]); const arq = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    v(arq.app === 'Lectnex Business' && arq.profissoes.join() === 'motorista,barbeiro' && arq.profissao_aberta === 'motorista' && arq.registros.length === 2 && arq.registros.some(r => r.tipo === 'dia' && r.dia === '2026-12-30' && r.ent === 31800 && r.gas === 12000 && r.qtd === 142) && arq.guardar_e_meta_em_centavos_por_mes.motorista.meta === 400000, 'baixar todos os meus dados entrega as profissões, os dias fechados e a meta', arq);
    await p.reload(); await p.waitForSelector('.tabs'); v(/R\$\s2,10/.test(await p.innerText('.num')) && /sobrou R\$\s198/.test(await p.innerText('.hoje')), 'fechou e abriu de novo: continua na profissão escolhida, com o dia fechado');

    // 5. sem internet (o aparelho guarda os arquivos do app)
    if (motor === 'chromium') {
        await p.evaluate(() => localStorage.setItem('lx-pro-auth', 'demo'));   // no app de verdade, o login do PRO deixa a sessão guardada aqui; a demonstração não tem login
        await p.evaluate(async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++) await new Promise(r => setTimeout(r, 100)); });
        await p.reload(); await p.waitForSelector('.tabs'); await c.setOffline(true); await p.reload(); await p.waitForSelector('.tabs', { timeout: 15000 });
        const off = await p.evaluate(async () => { await document.fonts.ready; return { num: document.querySelector('.num').innerText, letra: document.fonts.check('17px Inter') && document.fonts.check('800 58px Sora'), css: getComputedStyle(document.querySelector('.pri')).borderRadius }; });
        v(/R\$\s2,10/.test(off.num) && off.letra && off.css === '14px', 'sem internet: abre com a profissão, o visual e as letras', off);
        await p.click('.tabs button:nth-of-type(4)'); await p.waitForSelector('.mesnav'); await p.click('.pri'); await p.waitForSelector('#din-ent'); await p.click('[data-a=dinOutro]'); await p.waitForSelector('#din-data'); await p.fill('#din-data', '2026-12-26');
        await p.waitForFunction(() => /sáb 26\/12/.test(document.querySelector('.rot').innerText)); await p.fill('#din-ent', '200'); await p.click('.pri'); await p.waitForSelector('.dia[data-dia="2026-12-26"]');
        await p.waitForTimeout(3000); await p.click('.prof'); await p.waitForSelector('#estado');
        v(/Guardado neste aparelho\./.test(await p.innerText('#estado')) && !/e na conta/.test(await p.innerText('#estado')), 'sem internet: fecha o dia e avisa que ficou guardado no aparelho', await p.innerText('#estado'));
        await c.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForFunction(() => /e na conta/.test(document.querySelector('#estado').innerText), null, { timeout: 8000 });
        v(await p.evaluate(async () => (await window.supabase.createClient().from('business_itens').select('*').eq('id', 'dia-motorista-2026-12-26')).data.length === 1), 'a internet voltou: o dia fechado sem internet sobe para a conta sozinho'); await p.click('[data-a=fecha]');
    }

    // 6. apagar tudo
    await p.click('.prof').catch(() => { }); await p.waitForSelector('.folha'); await p.click('[data-a=apagar]'); await p.waitForSelector('[data-a=apagarSim]'); v(/Não dá para desfazer/.test(await p.innerText('.folha')), 'apagar pede confirmação antes');
    await p.click('[data-a=apagarSim]'); await p.waitForSelector('#busca'); v(/O que você faz\?/.test(await txt(p)) && await p.evaluate(() => !localStorage.getItem('lectnexbusiness.v2') && !localStorage.getItem('lectnexbusiness.itens.v1')), 'apagar todos os meus dados limpa as profissões e os dias fechados e volta ao começo');
    await c.close();

    // 7. as 13 profissões, com um mês de dias fechados de exemplo: tela inicial, dinheiro e o fechar o dia na língua de cada uma
    const [c2, p2] = await novo(SEMENTE);
    for (const id of IDS) {
        await p2.goto(U('?p=' + id)); await p2.waitForSelector('.tabs'); await p2.evaluate(() => document.fonts.ready); await p2.waitForTimeout(150);
        m = await p2.evaluate(medir);
        v(m.sobra <= 1 && !m.ruim && m.tabs.length === 5 && !m.baixo && m.priVisivel, `${id}: cabe na largura, texto certo, 5 itens no menu e botão do dia à vista`, m);
        v(!m.fracos.length, `${id}: letras com contraste de leitura`, m.fracos);
        v(/^Hoje: .+ · sobrou R\$\s/.test(await p2.innerText('.hoje span')), `${id}: a faixa de hoje da tela inicial é de verdade`, await p2.innerText('.hoje'));
        await foto(p2, id);
        const L = LINGUA[id]; await p2.click('.tabs button:nth-of-type(4)'); await p2.waitForSelector('.mesnav'); m = await p2.evaluate(medir);
        let t = await p2.innerText('.corpo');
        v(m.sobra <= 1 && !m.ruim && m.priVisivel && !m.fracos.length && /Meta de dezembro/.test(t) && (await p2.$$('.dia')).length === 15 && !/exemplo/i.test(await p2.innerText('.topo')), `${id}: dinheiro do mês com meta e caderno, sem etiqueta de exemplo`, [m.fracos, m.sobra, m.priVisivel, t.slice(0, 120)]);
        await foto(p2, id + '-din');
        await p2.click('.dia[data-dia="2026-12-30"]'); await p2.waitForSelector('#din-ent'); m = await p2.evaluate(medir); t = await p2.innerText('.corpo');
        v(m.sobra <= 1 && !m.ruim && m.priVisivel && !m.fracos.length && L.every(x => t.includes(x)), `${id}: fechar o dia fala a língua da profissão (${L[0]}, ${L[1]})`, [t.slice(0, 160), m.fracos]);
        // a foto do fechar o dia: um dia novo, com o botão da profissão e o "repetir o último" (aqui nada é gravado: ?p= só olha)
        await p2.click('[data-a=dinApagar]'); await p2.click('[data-a=dinApagarSim]'); await p2.waitForSelector('.mesnav'); await p2.click('.pri'); await p2.waitForSelector('[data-a=dinRepetir]'); await p2.click('[data-a=dinRepetir]');
        v((await p2.innerText('.pri')).trim() === (L.acao || 'Fechar o dia') && (await p2.inputValue('#din-ent')) !== '' && !/−/.test(await p2.innerText('.num')), `${id}: dia novo com o botão "${L.acao || 'Fechar o dia'}" e repetir o último`, await p2.innerText('.pri'));
        await foto(p2, id + '-fechar');
    }
    await p2.goto(U('?p=barbeiro&tapado=1')); await p2.waitForSelector('.tabs');
    v(await p2.evaluate(() => getComputedStyle(document.querySelector('.prof')).color === 'rgba(0, 0, 0, 0)' && !/Barbeiro/.test(document.title)), 'prova do nome tapado: o nome da profissão some da tela e do título');
    if (nome === 'android') { await p2.setViewportSize({ width: 360, height: 640 }); for (const id of IDS) { await p2.goto(U('?p=' + id)); await p2.waitForSelector('.tabs'); m = await p2.evaluate(medir); v(m.sobra <= 1 && m.priVisivel, `${id}: cabe em celular pequeno (360 px)`, m);
        await p2.click('.tabs button:nth-of-type(4)'); await p2.waitForSelector('.mesnav'); await p2.click('.dia'); await p2.waitForSelector('#din-ent'); m = await p2.evaluate(medir); v(m.sobra <= 1 && m.priVisivel, `${id}: fechar o dia cabe em celular pequeno (360 px)`, m); } }
    await c2.close();

    // 8. a entrada pelo menu "Mais" do PRO, ao lado do Fit: só o dono vê
    if (nome !== 'computador') for (const [q, deve] of [['', true], ['&papel=membro', false]]) {
        const [c3, p3] = await novo(); await p3.goto(`${BASE}/index.html?t=${Math.random()}${q}`); await p3.waitForSelector('[data-tb="mais"]', { timeout: 15000 }); await p3.waitForTimeout(700);
        await p3.click('[data-tb="mais"]'); await p3.waitForSelector('#mais-body .mais-fit');
        const tem = await p3.evaluate(() => { const a = document.querySelector('#mais-body .mais-biz'); return a ? a.getAttribute('href') : ''; });
        v(deve ? tem === 'business/' : !tem, deve ? 'menu do PRO: o dono vê a entrada do Business ao lado do Fit' : 'menu do PRO: outro membro não vê a entrada do Business', tem);
        if (deve) await foto(p3, '5-menu-pro'); await c3.close();
    }
    await br.close();
}
Promise.all(PERFIS.filter(x => !SO || x[0] === SO).map(perfil)).then(() => { console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
