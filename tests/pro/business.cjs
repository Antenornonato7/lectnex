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
// profissões em que a ferramenta da tela inicial ainda é exemplo: nenhuma das 13
const EXEMPLO = [];
// as duas em que a faixa de baixo da tela inicial é da própria ferramenta, e não o "Hoje"
const FAIXA = { pedreiro: /^Falta receber nesta obra: R\$\s3\.900/, eletricista: /^Marque os pontos por cômodo/ };
const crc16 = s => { let c = 0xFFFF; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); };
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
    // os números das três ferramentas novas, para a tela inicial delas abrir de verdade
    const fer = { motorista: { litro: 619, kml: 10, manut: 0, parcela: 0, seguro: 0, km: 3000 }, entregador: { apps: ['iFood', '99Food'], meta: 20000 }, frete: { vol: [8000, 12000, 18000], km: 500, andar: 5000, ajud: 12000, esp: 4000, custo: 120 } };
    Object.assign(fer, { eletricista: { p: [8000, 7000, 13800, 22000] }, marmita: { pratos: [{ id: 'p1', nome: 'Frango grelhado', valor: 1800, ing: [['Frango, peito', 200, 'g', 2200]] }, { id: 'p2', nome: 'Carne de panela', valor: 1800, ing: [] }], base: [['Arroz e feijão', 250, 'g', 700]], fecha: '20:00' } });
    const poe = (id, tipo, prof, d) => { itens[id] = { id, tipo, apagado: false, sujo: 0, dados: Object.assign({ id, prof, upd: 1 }, d) }; };
    poe('planta-eletricista-1', 'planta', 'eletricista', { titulo: 'Apartamento do Sr. Jorge', nome: 'Jorge Almeida', tel: '', comodos: [{ n: 'Sala', p: [4, 2, 1, 0] }, { n: 'Cozinha', p: [4, 1, 2, 0] }, { n: 'Quarto', p: [3, 1, 1, 0] }, { n: 'Banheiro', p: [1, 2, 1, 0] }], orc: '' });
    poe('obra-pedreiro-1', 'obra', 'pedreiro', { titulo: 'Banheiro da Dona Vera', nome: 'Vera Lúcia', tel: '', etapas: [['Demolição', 80000, 2], ['Hidráulica', 120000, 2], ['Revestimento', 150000, 0], ['Louças e metais', 130000, 0], ['Acabamento', 110000, 0]].map((e, i) => ({ id: 'e' + i, n: e[0], v: e[1], s: e[2], cob: '', feito: '' })) });
    [['Dona Cida', 2, 1], ['Seu João', 10, 6], ['Escritório Lima', 10, 5]].forEach((x, i) => poe('ped-marmita-' + i, 'ped', 'marmita', { dia: '2026-12-31', nome: x[0], tel: '', itens: [['p1', x[1]], ['p2', x[2]]], total: (x[1] + x[2]) * 1800, entrega: 'e', pago: 'p', cob: '' }));
    [['Vestido midi floral', 'M', 12900], ['Calça wide preta', '38', 11900], ['Blusa de tricô', 'P', 7900]].forEach((x, i) => poe('peca-roupas-' + i, 'peca', 'roupas', { nome: x[0], tam: x[1], valor: x[2], st: i < 2 ? 'r' : 'e', sac: i < 2 ? 'sac-roupas-1' : '', dia: '', pg: '' }));
    poe('sac-roupas-1', 'sac', 'roupas', { nome: 'Ana Paula', tel: '', pecas: ['peca-roupas-0', 'peca-roupas-1'], volta: '2027-01-02', comb: '', fim: null });
    for (const id in fer) itens['fer-' + id] = { id: 'fer-' + id, tipo: 'fer', apagado: false, sujo: 0, dados: Object.assign({ id: 'fer-' + id, prof: id, upd: 1 }, fer[id]) };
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
    const novo = async (semente, hora = '10:00') => { const c = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', acceptDownloads: true }, opt)); if (semente) await c.addInitScript(semente); const p = await c.newPage(); await p.clock.install({ time: new Date(`2026-12-30T${hora}:00-03:00`) }); p.on('pageerror', e => erro(`${nome}: erro na página: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) erro(`${nome}: console: ${m.text()}`); }); return [c, p]; };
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
    v(/Dois minutos/.test(m.num) && m.tabs.join('|') === 'Mínimo|Meu dia|Carro|Dinheiro|Fiscal' && (await p.$$('.cartao [data-f]')).length === 5 && m.priVisivel && !m.fracos.length, 'motorista: na primeira vez, o começo de dois minutos pede cinco números, com o menu dele', m);
    v(!/exemplo/i.test(await p.innerText('.topo')), 'a tela inicial do motorista não é mais exemplo');
    await p.click('.pri'); await p.waitForSelector('.aviso'); v(/preço do litro/.test(await p.innerText('.aviso')) && !!(await p.$('#rod-litro')), 'sem o preço do litro, os km por litro e os km do mês, o mínimo não é guardado');
    await p.fill('#rod-litro', '6,19'); await p.fill('#rod-kml', '10'); await p.fill('#rod-km', '3000'); v(/R\$\s0,62/.test(await p.innerText('.num')), 'o mínimo aparece enquanto digita', await p.innerText('.num'));
    await p.click('.pri'); await p.waitForSelector('.cartao .barra'); m = await p.evaluate(medir);
    v(/R\$\s0,62/.test(m.num) && /por km rodado/.test(await p.innerText('.sub')) && /Falta a manutenção e o seguro/.test(await p.innerText('.corpo')) && m.priVisivel && !m.fracos.length && m.sobra <= 1, 'só com o combustível: mínimo de R$ 0,62 por km e o aviso do que falta', m);
    await p.evaluate(async () => { if (!navigator.serviceWorker) return; await navigator.serviceWorker.ready; for (let i = 0; i < 30 && !navigator.serviceWorker.controller; i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 400)); });
    v(!(await p.evaluate(() => [...document.querySelectorAll('.aviso')].some(a => /versão nova/.test(a.innerText)))), 'primeira abertura: o app se guarda no aparelho sem avisar "versão nova" à toa');

    // 3. menu: o que ainda vai chegar diz o que faz e quando chega
    await p.click('.tabs button:nth-of-type(3)'); await p.waitForSelector('.breve');
    let t = await txt(p); v(/Combustível, pneu, óleo/.test(t) && /Entrega 5/.test(t) && /Voltar para Mínimo/.test(t) && !/exemplo/i.test(await p.innerText('.topo')), 'Carro: diz o que faz e em qual entrega chega', t.slice(0, 200)); await foto(p, '3-secao');
    await p.click('.pri'); await p.waitForSelector('.cartao .barra'); v(/R\$\s0,62/.test(await p.innerText('.num')), 'volta para a ferramenta principal');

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
    await p.click('.hoje'); await p.waitForSelector('.mesnav'); v(/Corrigir o dia de hoje/.test(await p.innerText('.pri')), 'motorista: a faixa de hoje da tela inicial abre o dinheiro de verdade');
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
    t = await corpo(); v(/R\$\s2,10/.test(await num()) && /Carro\s*0,12/.test(t) && /Imposto e INSS\s*0,03/.test(t) && /Meu salário\s*1,33/.test(t) && !/Falta a manutenção/.test(t), 'o mínimo usa o imposto, o carro e a meta ditos no Guardar e meta: R$ 2,10 por km', [await num(), t.slice(0, 200)]);
    v(/dias? acima, \d abaixo/.test(t) && (await p.$$('.d7 i')).length === 2, 'os dias fechados aparecem contra a linha do mínimo', t.slice(0, 400));

    // 4. duas profissões na mesma conta, troca com um toque e fica guardado
    await p.click('.prof'); await p.waitForSelector('.folha'); await foto(p, '4-conta');
    await p.click('[data-a=outra]'); await p.waitForSelector('#busca'); await p.fill('#busca', 'barbearia'); await p.click('#res .op:not([disabled])'); await p.waitForSelector('.listra');
    m = await p.evaluate(medir); v(m.tabs.join('|') === 'Fila|Cortes|Preços|Caixa|Nota' && m.num === '0' && /Cadeira livre/.test(await p.innerText('.sub')), 'segunda profissão: barbeiro abre com a fila dele, vazia, e o menu dele', m);
    v(!/exemplo/i.test(await p.innerText('.topo')) && /Pôr na fila/.test(await p.innerText('.pri')), 'a fila do barbeiro é de verdade: sem etiqueta de exemplo');
    await p.click('.tabs button:nth-of-type(4)'); await p.waitForSelector('.mesnav'); v(/R\$\s0$/.test(await p.innerText('.num')) && /Fechar o caixa/.test(await p.innerText('.pri')), 'o caixa do barbeiro é separado do dinheiro do motorista', await p.innerText('.num'));
    await p.click('.tabs button:nth-of-type(1)'); await p.waitForSelector('.listra');
    await p.click('.prof'); await p.waitForSelector('.folha'); v((await p.$$('.folha [data-a=ativa]')).length === 2, 'a conta mostra as duas profissões');
    await p.click('.folha [data-a=ativa][data-id=motorista]'); await p.waitForSelector('.cartao .barra');
    await p.waitForTimeout(3300); await p.click('.prof'); await p.waitForSelector('#estado');
    v(/neste aparelho e na conta/.test(await p.innerText('#estado')), 'as profissões foram guardadas também na conta', await p.innerText('#estado'));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=baixar]')]); const arq = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    v(arq.app === 'Lectnex Business' && arq.profissoes.join() === 'motorista,barbeiro' && arq.profissao_aberta === 'motorista' && arq.registros.length === 3 && arq.registros.some(r => r.tipo === 'fer' && r.litro === 619 && r.km === 3000) && arq.registros.some(r => r.tipo === 'dia' && r.dia === '2026-12-30' && r.ent === 31800 && r.gas === 12000 && r.qtd === 142) && arq.guardar_e_meta_em_centavos_por_mes.motorista.meta === 400000, 'baixar todos os meus dados entrega as profissões, os dias fechados e a meta', arq);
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
        v((FAIXA[id] || /^Hoje: .+ · sobrou R\$\s/).test(await p2.innerText('.hoje span')), `${id}: a faixa de baixo da tela inicial é de verdade`, await p2.innerText('.hoje'));
        v(/exemplo/i.test(await p2.innerText('.topo')) === EXEMPLO.includes(id), `${id}: ${EXEMPLO.includes(id) ? 'a ferramenta que ainda é exemplo está marcada na tela' : 'a tela inicial é de verdade, sem etiqueta de exemplo'}`);
        if (EXEMPLO.includes(id)) { await p2.click('.pri'); await p2.waitForSelector('.aviso'); v(/ainda é um exemplo/.test(await p2.innerText('.aviso')), 'botão do dia que ainda é exemplo avisa, sem fingir que gravou'); }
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

    // 9. ENTREGA 3: agenda, clientes, serviços e preços, fila e cobrança, cada uma na língua da profissão
    const [c4, q] = await novo(() => { if (!localStorage.getItem('lectnexbusiness.v2')) localStorage.setItem('lectnexbusiness.v2', JSON.stringify({ v: 2, upd: 1, profs: ['cabeleireiro', 'barbeiro', 'roupas', 'diarista'], ativa: 'cabeleireiro', din: {} })); }, '09:31');   // 9h31: os horários livres do teste não mudam mesmo se a máquina for lenta
    await q.goto(U()); await q.waitForSelector('.tabs'); await q.evaluate(() => { Object.defineProperty(navigator, 'share', { value: async d => { window.__mandou = d.text; }, configurable: true }); });
    const qn = () => q.innerText('.num'), qs = () => q.innerText('.sub'), qc = () => q.innerText('.corpo'), qa = async re => { await q.waitForFunction(r => [...document.querySelectorAll('.aviso')].some(a => new RegExp(r).test(a.innerText)), re.source, { timeout: 6000 }); };
    const mede = async rot => { const m = await q.evaluate(medir); v(m.sobra <= 1 && !m.ruim && m.priVisivel && !m.fracos.length, rot + ': cabe na largura, botão principal à vista e letras com contraste', [m.sobra, m.ruim, m.priVisivel, m.fracos]); };
    const trocar = async id => { await q.click('.prof'); await q.waitForSelector('.folha'); await q.click(`.folha [data-a=ativa][data-id=${id}]`); await q.waitForFunction(() => !document.querySelector('.folha')); };
    const aba = async n => { await q.click(`.tabs button:nth-of-type(${n})`); await q.waitForTimeout(60); };
    // --- cabeleireiro: agenda
    let t4 = await qc(); v(/Livre/.test(await qn()) && /Nenhum horário marcado/.test(await qs()) && !/exemplo/i.test(await q.innerText('.topo')) && /Marcar horário/.test(await q.innerText('.pri')) && /Livre: 10:00, 11:00, 12:00/.test(t4) && /Hoje ainda não fechou/.test(await q.innerText('.hoje')), 'cabeleireiro: a agenda abre de verdade, vazia, com os horários livres de hoje a partir de agora', t4.slice(0, 200));
    const marcar = async (nome, hora, oque, valor, tel) => { await q.click('.pri'); await q.waitForSelector('#ag-nome'); await q.fill('#ag-nome', nome); if (hora) await q.fill('#ag-hora', hora); if (oque) await q.fill('#ag-oque', oque); if (valor) await q.fill('#ag-valor', valor); if (tel) await q.fill('#ag-tel', tel); };
    await q.click('.pri'); await q.waitForSelector('#ag-nome'); await q.click('.pri'); await qa(/quem é/); v(!!(await q.$('#ag-nome')), 'marcar sem nome não passa'); await q.click('.volta'); await q.waitForSelector('.semana');
    await marcar('Marina Souza', '14:30', 'Escova', '80', '11 98888-7777'); await mede('cabeleireiro, marcar horário'); await foto(q, 'e3-2-marcar'); await q.press('#ag-tel', 'Enter'); await q.waitForSelector('.semana');
    t4 = await qc(); v(/Próxima cliente/.test(await q.innerText('.rot')) && /^14:30$/.test(await qn()) && /Marina Souza · Escova · R\$\s80/.test(await qs()) && /Livre: 10:00, 11:00, 12:00, 13:00, 15:30, 16:30/.test(t4), 'marcou: a próxima cliente vai para o alto e o horário dela sai dos livres', [await qn(), await qs(), t4.slice(0, 260)]);
    await marcar('Carla', '09:00', 'Corte', '50', ''); await q.click('.pri'); await q.waitForSelector('.semana');
    await marcar('Bia', '15:00', '', '', ''); await q.click('.pri'); await qa(/bate com Marina Souza às 14:30/); v(true, 'horário que bate com outro é guardado, mas avisa'); await mede('cabeleireiro, agenda do dia'); await foto(q, 'e3-1-agenda');
    await q.click('.lin.dia:has-text("Bia")'); await q.waitForSelector('[data-a=agApagar]'); await q.click('[data-a=agApagar]'); await q.click('[data-a=agApagarSim]'); await q.waitForSelector('.semana'); v(!/Bia/.test(await qc()), 'desmarcar tira da agenda');
    await aba(3); await q.waitForSelector('[data-a=cliNovo]'); t4 = await qc(); v(/^3$/.test(await qn()) && /Marina Souza/.test(t4) && /Carla/.test(t4), 'quem foi marcada entrou sozinha em Clientes', t4.slice(0, 160)); await mede('cabeleireiro, clientes');
    await q.click('.lin.dia:has-text("Marina")'); await q.waitForSelector('#cli-obs'); v((await q.inputValue('#cli-tel')) === '(11) 98888-7777' && /wa\.me\/5511988887777/.test(await q.getAttribute('a.sec', 'href')), 'a ficha da cliente tem o WhatsApp e o botão de chamar');
    await q.fill('#cli-obs', 'Gosta de escova modelada.'); await q.click('.pri'); await q.waitForSelector('[data-a=cliNovo]'); v(/Gosta de escova/.test(await qc()), 'anotação da cliente fica guardada'); await foto(q, 'e3-3-clientes');
    // concluir: recebi na hora, ou cobrar depois
    await aba(1); await q.waitForSelector('.semana'); await q.click('.lin.dia:has-text("Carla")'); await q.waitForSelector('[data-a=agFeito]'); v(/Concluir: recebi R\$\s50/.test(await q.innerText('.pri')), 'horário de hoje: o botão principal conclui e diz quanto recebeu'); await foto(q, 'e3-4-concluir');
    await q.click('.pri'); await q.waitForSelector('.semana'); v(/feito/.test(await q.innerText('.lin.dia:has-text("Carla")')), 'concluído e recebido fica marcado como feito');
    await q.click('.lin.dia:has-text("Marina")'); await q.waitForSelector('[data-a=agFeito][data-p="0"]'); await q.click('[data-a=agFeito][data-p="0"]'); await q.waitForSelector('.semana'); v(/a receber/.test(await q.innerText('.lin.dia:has-text("Marina")')) && /Tudo feito/.test(await qn()), 'concluir e cobrar depois: fica "a receber" e o dia aparece como feito');
    // cobrança, dentro do Dinheiro
    await aba(4); await q.waitForSelector('[data-a=cobAbrir]'); t4 = await qc(); v(/A receber/.test(t4) && /de 1 pessoa/.test(t4) && /R\$\s80/.test(t4), 'Dinheiro mostra o que falta receber: a cobrança nasceu sozinha da agenda', t4.slice(-260));
    await q.click('[data-a=cobAbrir]'); await q.waitForSelector('[data-a=cobNovo]'); v(/R\$\s80/.test(await qn()) && /de 1 pessoa/.test(await qs()), 'a receber: total e quantas pessoas'); await mede('cabeleireiro, a receber');
    await q.click('.lin.dia:has-text("Marina")'); await q.waitForSelector('#cob-msg'); let msg = await q.innerText('#cob-msg'), href = await q.getAttribute('a.pri', 'href');
    v(/Oi, Marina!/.test(msg) && /R\$\s80/.test(msg) && /Escova/.test(msg) && !/br\.gov\.bcb/.test(msg) && href.startsWith('https://wa.me/5511988887777?text=') && decodeURIComponent(href).includes('Oi, Marina!'), 'cobrar: mensagem pronta e botão que abre o WhatsApp da cliente', [msg, href.slice(0, 80)]);
    await q.click('[data-a=cobPix]'); await q.waitForSelector('#pix-chave'); await q.fill('#pix-nome', 'Salão da Ana'); await q.fill('#pix-cidade', 'São Paulo');
    for (const ruim of ['123.456.789-09', '12.345.678/0001-90', '11988887777']) { await q.fill('#pix-chave', ruim); await q.click('.pri'); await qa(/não guarda CPF nem CNPJ/); await q.evaluate(() => document.querySelectorAll('.aviso').forEach(x => x.remove())); }
    v(!!(await q.$('#pix-chave')) && await q.evaluate(() => !JSON.parse(localStorage.getItem('lectnexbusiness.v2')).pix), 'Pix: CPF, CNPJ e número solto são recusados como chave e nada é guardado');
    await q.fill('#pix-chave', 'Ana@Exemplo.com'); await mede('meu Pix'); await q.click('.pri'); await q.waitForSelector('#cob-msg'); msg = await q.innerText('#cob-msg'); const cola = (await q.innerText('#cob-cola')).trim();
    v(cola.includes('0014br.gov.bcb.pix0115ana@exemplo.com') && cola.includes('540580.00') && cola.includes('5912Salao da Ana') && cola.includes('6009Sao Paulo') && cola.slice(-4) === crc16(cola.slice(0, -4)), 'cobrança com Pix copia e cola: chave, valor de R$ 80, nome, cidade e código de conferência certos', cola);
    v(/Meu Pix: ana@exemplo\.com\n\(Salao da Ana\)/.test(msg) && decodeURIComponent(await q.getAttribute('a.pri', 'href')).includes('Meu Pix: ana@exemplo.com') && !msg.includes('br.gov.bcb'), 'a chave Pix vai na mensagem do WhatsApp; o copia e cola fica separado, para mandar sozinho'); await mede('cabeleireiro, cobrar'); await foto(q, 'e3-5-cobrar');
    await q.click('[data-a=cobPago]'); await q.waitForSelector('[data-a=cobNovo]'); v(/R\$\s0$/.test(await qn()) && /Ninguém te deve/.test(await qs()) && /pago em 30\/12/.test(await qc()), 'marcar como pago: sai de quem deve e fica em pagas por último');
    // fechar o dia já preenchido
    await q.click('.volta'); await q.waitForSelector('.mesnav'); await q.click('.pri'); await q.waitForSelector('#din-ent'); t4 = await qc();
    v((await q.inputValue('#din-ent')) === '130' && (await q.inputValue('#din-qtd')) === '2' && /Já veio preenchido: 2 horários \(R\$\s50\), 1 cobrança paga \(R\$\s80\)/.test(t4) && /R\$\s130$/.test(await qn()) && await q.evaluate(() => document.activeElement.id === 'din-gas'), 'fechar o dia já vem preenchido com os horários concluídos e a cobrança paga; falta só o gasto', [await q.inputValue('#din-ent'), await q.inputValue('#din-qtd'), t4.slice(0, 200)]);
    await mede('fechar o dia preenchido'); await foto(q, 'e3-6-fechar'); await q.fill('#din-gas', '20'); await q.click('.pri'); await q.waitForSelector('.mesnav'); v(/R\$\s110$/.test(await qn()), 'fechou: sobrou R$ 110');
    await aba(1); await q.waitForSelector('.semana'); await marcar('Dona Vera', '08:00', 'Corte', '40', ''); await q.click('.pri'); await q.waitForSelector('.semana'); await q.click('.lin.dia:has-text("Dona Vera")'); await q.waitForSelector('[data-a=agFeito]'); await q.click('.pri'); await q.waitForSelector('.semana');
    await aba(4); await q.waitForSelector('.mesnav'); await q.click('.pri'); await q.waitForSelector('[data-a=dinSomar]'); v(/entrou mais R\$\s40/.test(await qc()), 'dia já fechado: o que entrou depois é oferecido para somar'); await q.click('[data-a=dinSomar]'); await q.waitForFunction(() => !document.querySelector('[data-a=dinSomar]'));
    v((await q.inputValue('#din-ent')) === '170' && /R\$\s150$/.test(await qn()), 'somar: o dia passa a R$ 170 de entrada', await q.inputValue('#din-ent')); await q.click('.volta'); await q.waitForSelector('.mesnav');
    // horários livres, horário de trabalho e confirmação de amanhã
    await aba(1); await q.waitForSelector('.semana'); await q.click('[data-a=agLivres]'); let foi = await q.evaluate(() => window.__mandou);
    v(/Meus horários livres/.test(foi) && /qua 30\/12: 10:00, 11:00, 12:00, 13:00, 15:30, 16:30/.test(foi) && /qui 31\/12: 8:00, 9:00/.test(foi) && !/dom /.test(foi), 'mandar horários livres: texto pronto com os próximos dias, sem os horários ocupados e sem o domingo', foi);
    await q.click('[data-a=agHorario]'); await q.waitForSelector('#hor-ini'); await q.fill('#hor-fim', '16:00'); await q.click('[data-a=agDiaSem][data-d="4"]'); await mede('meu horário de trabalho'); await q.click('.pri'); await q.waitForSelector('.semana');
    v(/Livre: 10:00, 11:00, 12:00, 13:00$/m.test(await q.innerText('#ag-livres')), 'horário de trabalho até as 16h: os livres acabam mais cedo', await q.innerText('#ag-livres'));
    await q.click('.semana button:nth-of-type(2)'); await q.waitForFunction(() => /quinta/.test(document.querySelector('.rot').innerText)); v(/Você não trabalha neste dia/.test(await q.innerText('#ag-livres')), 'dia desmarcado no horário de trabalho não oferece horário');
    await marcar('marina souza', '10:00', 'Escova', '80', ''); v((await q.inputValue('#ag-dia')) === '2026-12-31', 'marcar a partir de um dia da semana já vem com esse dia'); await q.click('.pri'); await q.waitForSelector('.semana');
    v(/Marina Souza/.test(await qc()), 'nome digitado em minúsculas vira o da ficha'); await q.click('.lin.dia:has-text("Marina")'); await q.waitForSelector('.msg'); href = decodeURIComponent(await q.getAttribute('a.pri', 'href'));
    v(/Confirmar no WhatsApp/.test(await q.innerText('.pri')) && href.startsWith('https://wa.me/5511988887777?text=') && /Oi, Marina! Confirmando o seu horário amanhã às 10:00 \(Escova\)\. Valor: R\$ 80\. Pode confirmar\?/.test(href), 'horário de amanhã: confirmação pronta no WhatsApp; o nome e o número vieram sozinhos da ficha da cliente', href); await mede('confirmar horário'); await foto(q, 'e3-7-confirmar');
    // --- barbeiro: cortes, preços e fila
    await trocar('barbeiro'); await aba(2); await q.waitForSelector('[data-a=srvNovo]');
    for (const [n, pr, mi] of [['Corte', '35', '30'], ['Corte e barba', '55', '45']]) { await q.click('.pri'); await q.waitForSelector('#srv-nome'); await q.fill('#srv-nome', n); await q.fill('#srv-preco', pr); await q.fill('#srv-min', mi); await q.press('#srv-min', 'Enter'); await q.waitForSelector('[data-a=srvNovo]'); }
    t4 = await qc(); v(/^2$/.test(await qn()) && /Corte e barba/.test(t4) && /45 min/.test(t4) && /R\$\s55/.test(t4), 'barbeiro: Cortes guarda serviço, preço e tempo', t4.slice(0, 160)); await mede('barbeiro, cortes');
    await aba(3); await q.waitForSelector('.tabela'); t4 = await qc(); v(/Corte\s+R\$\s35/.test(t4) && /Mandar a tabela/.test(await q.innerText('.pri')), 'barbeiro: Preços mostra a tabela pronta', t4.slice(0, 120)); await mede('barbeiro, preços'); await foto(q, 'e3-9-precos');
    await q.click('.pri'); foi = await q.evaluate(() => window.__mandou); v(/Tabela de preços\nCorte: R\$ 35\nCorte e barba: R\$ 55/.test(foi), 'mandar a tabela: texto pronto', foi);
    await aba(1); await q.waitForSelector('[data-a=filaNovo]'); const por = async (nome, srv) => { await q.click('[data-a=filaNovo]'); await q.waitForSelector('#fila-nome'); if (nome) await q.fill('#fila-nome', nome); await q.click(`.lin.dia:has(b:text-is("${srv}"))`); await q.waitForSelector('[data-a=filaMandar]'); };
    await por('João', 'Corte'); v(/^0$/.test(await qn()) && /João/.test(await q.innerText('[aria-label="Na cadeira"]')) && /espera uns 30 min/.test(await qs()), 'fila: o primeiro vai direto para a cadeira', [await qn(), await qs()]);
    await por('Pedro', 'Corte e barba'); await por('', 'Corte'); t4 = await q.innerText('[aria-label="Esperando"]');
    v(/^2$/.test(await qn()) && /1º · Pedro/.test(t4) && /espera uns 30 min/.test(t4) && /2º · Cliente 3/.test(t4) && /mais ou menos 1h15/.test(t4) && /quem chegar agora espera mais ou menos 1h45/.test(await qs()) && /Chamar o próximo: Pedro/.test(await q.innerText('.pri')), 'fila: dois esperando, com a espera de cada um pelo tempo dos serviços', [await qs(), t4]);
    await mede('barbeiro, fila'); await foto(q, 'e3-8-fila');
    await q.clock.fastForward('10:00'); await q.waitForFunction(() => /uns 20 min/.test(document.querySelector('[aria-label="Esperando"]').innerText), null, { timeout: 5000 }); v(true, 'fila: a espera diminui sozinha com o relógio');
    await q.click('[data-a=filaMandar]'); foi = await q.evaluate(() => window.__mandou); v(/Agora tem 2 na fila\. Quem chegar espera mais ou menos 1h35\./.test(foi), 'mandar a espera de agora: texto pronto', foi);
    await q.click('.pri'); await q.waitForFunction(() => /Pedro/.test(document.querySelector('[aria-label="Na cadeira"]').innerText)); v(/^1$/.test(await qn()) && /1 corte/.test(await q.innerText('[aria-label="Hoje"]')) && /R\$\s35/.test(await q.innerText('[aria-label="Hoje"]')), 'chamar o próximo: quem estava na cadeira entra nos atendidos');
    await q.click('.lin.dia:has-text("Cliente 3")'); await q.waitForSelector('[data-a=filaSaiu]'); await q.click('[data-a=filaSaiu]'); await q.waitForSelector('[data-a=filaMandar]'); v(/^0$/.test(await qn()) && /Terminou: Pedro/.test(await q.innerText('.pri')), 'desistiu: sai da fila e não conta');
    await q.click('.pri'); await q.waitForFunction(() => /Cadeira livre/.test(document.querySelector('[aria-label="Na cadeira"]').innerText)); v(/2 cortes/.test(await q.innerText('[aria-label="Hoje"]')) && /R\$\s90/.test(await q.innerText('[aria-label="Hoje"]')), 'terminou: 2 cortes e R$ 90 no dia');
    await aba(4); await q.waitForSelector('.mesnav'); await q.click('.pri'); await q.waitForSelector('#din-ent'); v((await q.inputValue('#din-ent')) === '90' && (await q.inputValue('#din-qtd')) === '2' && /2 cortes \(R\$\s90\)/.test(await qc()), 'fechar o caixa já vem com os cortes da fila', await q.inputValue('#din-ent')); await q.click('.volta');
    // --- vendedor de roupas: fiado no lugar próprio do menu
    await trocar('roupas'); await aba(2); await q.waitForSelector('[data-a=cobNovo]'); v(/Fiado a receber/.test(await q.innerText('.rot')) && /Anotar fiado/.test(await q.innerText('.pri')), 'roupas: Fiado é a cobrança com as palavras dela');
    await q.click('.pri'); await q.waitForSelector('#cob-nome'); t4 = await qc(); v(/O que levou/.test(t4) && (await q.getAttribute('#cob-motivo', 'placeholder')) === '3 peças', 'anotar fiado pergunta o que levou'); await q.fill('#cob-nome', 'Rê'); await q.fill('#cob-valor', '120'); await q.fill('#cob-motivo', '3 peças'); await q.fill('#cob-dia', '2026-12-10');
    await q.click('.pri'); await q.waitForSelector('#cob-msg'); v(/Rê deve/.test(await q.innerText('.rot')) && /há 20 dias/.test(await qs()) && /wa\.me\/\?text=/.test(await q.getAttribute('a.pri', 'href')), 'fiado anotado: há quantos dias e, sem número, o WhatsApp abre para escolher a pessoa', await qs());
    await q.click('.volta'); await q.waitForSelector('[data-a=cobNovo]'); await mede('roupas, fiado'); await foto(q, 'e3-10-fiado');
    await aba(4); await q.waitForSelector('[data-a=cobAbrir]'); v(/Fiado a receber/.test(await qc()) && /R\$\s120/.test(await qc()), 'roupas: o Dinheiro mostra o fiado a receber'); await q.click('[data-a=cobAbrir]'); await q.waitForSelector('[data-a=cobNovo]'); v(/Fiado/.test(await q.innerText('.tabs button.on')), 'e o botão leva para o Fiado');
    // --- diarista: casas e semana, com repetição
    await trocar('diarista'); await aba(3); await q.waitForSelector('[data-a=cliNovo]'); v(/Nova casa/.test(await q.innerText('.pri')), 'diarista: a lista é de casas'); await q.click('.pri'); await q.waitForSelector('#cli-nome'); v(/Endereço, dia e valor/.test(await qc()), 'a casa pede endereço, dia e valor');
    await q.fill('#cli-nome', 'Lúcia'); await q.fill('#cli-obs', 'Rua das Flores, 120 · quartas · R$ 180'); await q.click('.pri'); await q.waitForSelector('[data-a=cliNovo]');
    await aba(1); await q.waitForSelector('.semana'); v(/Nenhuma casa marcada/.test(await qs()) && /Este dia está livre/.test(await q.innerText('#ag-livres')), 'diarista: semana vazia, dia livre');
    await q.click('.pri'); await q.waitForSelector('#ag-nome'); v(!(await q.$('#ag-hora')) && /dia todo/.test(await q.innerText('.seg .on')) && /Repetir toda semana/.test(await qc()), 'marcar casa: sem hora, dia todo e pode repetir toda semana');
    await q.fill('#ag-nome', 'Lúcia'); await q.fill('#ag-valor', '180'); await q.check('#ag-rep'); await mede('diarista, marcar casa'); await q.click('.pri'); await qa(/nas 4 semanas seguintes/); await q.waitForSelector('.semana');
    v(/Casa de hoje/.test(await q.innerText('.rot')) && /^Lúcia$/.test(await qn()) && /dia todo · R\$\s180/.test(await qs()) && /Sem vaga neste dia/.test(await q.innerText('#ag-livres')), 'a casa de hoje vai para o alto e o dia deixa de estar livre', [await q.innerText('.rot'), await qs()]); await mede('diarista, semana'); await foto(q, 'e3-11-semana');
    await q.click('[data-a=agLivres]'); foi = await q.evaluate(() => window.__mandou); v(/Meus dias livres/.test(foi) && !/qua 30\/12/.test(foi) && /qui 31\/12/.test(foi) && !/qua 06\/01/.test(foi), 'mandar os dias livres: sem as quartas da Lúcia', foi);
    await q.click('[data-a=agSem][data-d="7"]'); await q.waitForFunction(() => /quarta, 06\/01/.test(document.querySelector('.rot').innerText)); v(/Lúcia/.test(await qc()) && /^1$/.test(await qn()), 'a repetição marcou a quarta da semana seguinte');
    // tudo isso foi para a conta, e só o que é permitido guardar
    await q.waitForTimeout(3300); const banco = await q.evaluate(async () => (await window.supabase.createClient().from('business_itens').select('*').eq('user_id', 'demo')).data.map(r => [r.tipo, JSON.stringify(r.dados || {})]));
    const tipos = [...new Set(banco.map(b => b[0]))].sort().join(); v(tipos === 'cli,cob,dia,fila,marc,srv', 'agenda, clientes, serviços, fila e cobranças sobem para a conta', tipos);
    v(!banco.some(b => /cpf|cnpj|\d{3}\.\d{3}\.\d{3}-\d{2}/i.test(b[1])), 'nenhum registro guarda número de documento');
    await q.click('.prof'); await q.waitForSelector('[data-a=baixar]'); const [dl4] = await Promise.all([q.waitForEvent('download'), q.click('[data-a=baixar]')]); const arq4 = JSON.parse(require('fs').readFileSync(await dl4.path(), 'utf8')), tp = t => arq4.registros.filter(r => r.tipo === t);
    v(arq4.meu_pix.chave === 'ana@exemplo.com' && arq4.horario_de_trabalho.cabeleireiro.fim === '16:00' && tp('marc').length >= 8 && tp('cli').some(c => c.nome === 'Marina Souza' && c.tel === '11988887777') && tp('srv').length === 2 && tp('fila').length === 3 && tp('cob').some(c => c.nome === 'Rê' && c.valor === 12000), 'baixar meus dados traz agenda, clientes, serviços, fila, cobranças, o Pix e o horário de trabalho', [arq4.meu_pix, tp('marc').length, tp('fila').length]);
    await q.click('[data-a=fecha]');
    await q.reload(); await q.waitForSelector('.semana'); v(/Casa de hoje/.test(await q.innerText('.rot')), 'fechou e abriu de novo: a semana continua lá');
    await c4.close();

    // 10. ENTREGA 4: combinado com aceite (o cliente abre um link sem cadastro), extra com novo aceite e "avisar as de amanhã"
    const [c5, g] = await novo(() => { if (!localStorage.getItem('lectnexbusiness.v2')) localStorage.setItem('lectnexbusiness.v2', JSON.stringify({ v: 2, upd: 1, profs: ['diarista', 'eletricista', 'manicure', 'cabeleireiro'], ativa: 'diarista', din: {}, pix: { chave: 'rosa@exemplo.com', nome: 'Rosa Lima', cidade: 'Sao Paulo' } })); });
    await g.goto(U()); await g.waitForSelector('.tabs');
    const rn = () => g.innerText('.num'), rs = () => g.innerText('.sub'), rc = () => g.innerText('.corpo'), ra = async re => { await g.waitForFunction(x => [...document.querySelectorAll('.aviso')].some(a => new RegExp(x).test(a.innerText)), re.source, { timeout: 6000 }); await g.evaluate(() => document.querySelectorAll('.aviso').forEach(x => x.remove())); };
    const rmede = async (pg, rot) => { const m = await pg.evaluate(medir); v(m.sobra <= 1 && !m.ruim && m.priVisivel && !m.fracos.length, rot + ': cabe na largura, botão principal à vista e letras com contraste', [m.sobra, m.ruim, m.priVisivel, m.fracos]); };
    const rtrocar = async id => { await g.click('.prof'); await g.waitForSelector('.folha'); await g.click(`.folha [data-a=ativa][data-id=${id}]`); await g.waitForFunction(() => !document.querySelector('.folha')); };
    const raba = async n => { await g.click(`.tabs button:nth-of-type(${n})`); await g.waitForTimeout(80); };
    const UUID = /combinado\/#c=([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/;
    // --- diarista: o combinado mora no menu
    await raba(2); await g.waitForSelector('[data-a=combNovo]'); v(/Combinado/.test(await g.innerText('.rot')) && /^0$/.test(await rn()) && /Nenhum combinado ainda/.test(await rs()) && /Sem cadastro/.test(await rc()) && !/exemplo/i.test(await g.innerText('.topo')), 'diarista: o Combinado abre vazio, sem exemplo, e explica o aceite', [await rs(), await rc()]); await rmede(g, 'diarista, combinados');
    await g.click('.pri'); await g.waitForSelector('#comb-nome'); await g.click('.pri'); await ra(/para quem/); v(!!(await g.$('#comb-nome')), 'combinado sem nome não passa');
    v(/Incluído: limpeza/.test(await g.inputValue('#comb-regras')) && /Rosa Lima/.test(await g.inputValue('#comb-assina')), 'as regras da profissão já vêm escritas e quem assina vem do Pix');
    await g.fill('#comb-nome', 'Lúcia Souza'); await g.fill('#comb-tel', '11 97777-6666'); await g.fill('#comb-titulo', 'Faxina completa');
    await g.fill('#comb-it', 'Diária'); await g.fill('#comb-iv', 'abc'); await g.click('[data-a=combItem]'); await ra(/item e o valor/);
    await g.fill('#comb-iv', '180'); await g.click('[data-a=combItem]'); await g.waitForFunction(() => /Diária/.test(document.querySelector('.cartao .lin')?.innerText || ''));
    await g.fill('#comb-it', 'Passar roupa'); await g.fill('#comb-iv', '40'); v(/R\$\s220/.test(await rn()), 'o total soma sozinho enquanto digita', await rn());
    await g.fill('#comb-quando', 'toda quarta, das 8h às 16h'); await g.fill('#comb-sinal', '50'); await rmede(g, 'diarista, novo combinado'); await foto(g, 'e4-1-novo');
    await g.click('.pri'); await ra(/gerar o link/); v(/R\$\s220/.test(await rn()) && /rascunho/.test(await rs()) && /Passar roupa/.test(await rc()) && /Sinal: R\$\s50/.test(await rc()) && /Gerar o link/.test(await g.innerText('.pri')), 'guardou como rascunho, com o item que ainda estava digitado', [await rs(), await rc()]); await rmede(g, 'diarista, rascunho');
    await c5.setOffline(true); await g.click('.pri'); await ra(/preciso internet/); v(/rascunho/.test(await rs()), 'sem internet não gera link, e o rascunho continua guardado'); await c5.setOffline(false);
    await g.click('.pri'); await g.waitForSelector('#comb-msg'); let cmsg = await g.innerText('#comb-msg'), link1 = (cmsg.match(/http\S+/) || [''])[0], zap5 = await g.getAttribute('a.pri', 'href');
    v(/Oi, Lúcia! Segue o nosso combinado \(Faxina completa\), no valor de R\$\s220/.test(cmsg) && UUID.test(link1) && /Li e aceito/.test(cmsg) && /esperando o aceite/.test(await rs()), 'gerou o link privado e a mensagem pronta', cmsg);
    v(/^https:\/\/wa\.me\/5511977776666\?text=/.test(zap5) && decodeURIComponent(zap5).includes(link1), 'um toque manda o link no WhatsApp da cliente', zap5); await rmede(g, 'diarista, mandar o combinado'); await foto(g, 'e4-2-mandar');
    await g.click('[data-a=combConfere]'); await ra(/Ainda não aceitou/);
    // --- a cliente abre o link: sem login, sem cadastro
    const abre = async u => { await cli.goto('about:blank'); await cli.goto(u); }, cli = await c5.newPage(), antes = await g.evaluate(() => Object.keys(localStorage).sort().join());
    await abre(link1); await cli.waitForSelector('#aceitar'); let tc = await cli.innerText('#view'), pix5 = (await cli.innerText('#pix')).trim();
    v(/Rosa Lima/.test(tc) && /Combinado para Lúcia Souza/.test(tc) && /R\$\s220/.test(await cli.innerText('.num')) && /Diária/.test(tc) && /Passar roupa/.test(tc) && /toda quarta/.test(tc) && /Incluído: limpeza/.test(tc) && /Li e aceito/.test(await cli.innerText('.pri')), 'a cliente vê quem mandou, os itens, o total, quando e as regras', tc);
    v(/540550\.00/.test(pix5) && /rosa@exemplo\.com/.test(pix5) && crc16(pix5.slice(0, -4)) === pix5.slice(-4) && /Chave: rosa@exemplo\.com/.test(tc), 'o sinal vem com o Pix copia e cola de R$ 50, com a conferência certa', pix5);
    v(!(await cli.$('.tabs')) && !(await cli.$('.prof')) && !/Dinheiro|Semana/.test(tc), 'a página da cliente não mostra nada do app de quem mandou'); await rmede(cli, 'página da cliente'); await foto(cli, 'e4-3-cliente');
    await cli.click('#aceitar'); await cli.waitForFunction(() => [...document.querySelectorAll('.aviso')].some(a => /seu nome/.test(a.innerText))); v(!!(await cli.$('#aceitar')), 'aceitar sem dizer o nome não passa');
    await cli.fill('#nome', '  Lúcia   Souza '); await cli.press('#nome', 'Enter'); await cli.waitForSelector('#feito'); v(/Aceito por Lúcia Souza em 30\/12\/2026 às 10:0\d/.test(await cli.innerText('#feito')) && !(await cli.$('#aceitar')), 'aceitou: ficam o nome, a data e a hora, e o botão some', await cli.innerText('#feito')); await cli.evaluate(() => document.querySelector('#feito').scrollIntoView({ block: 'center' })); await foto(cli, 'e4-4-aceito');
    await cli.reload(); await cli.waitForSelector('#feito'); v(!(await cli.$('#aceitar')), 'abrir o link de novo mostra que já foi aceito, sem deixar aceitar duas vezes');
    v(await g.evaluate(() => Object.keys(localStorage).sort().join()) === antes, 'a página da cliente não guarda nada no aparelho');
    await abre(U('combinado/#c=11111111-2222-4333-8444-555555555555')); await cli.waitForSelector('.cheia h1'); v(/não vale mais/.test(await cli.innerText('h1')), 'link que não existe não mostra combinado nenhum');
    await abre(U('combinado/#c=abc')); await cli.waitForSelector('.cheia h1'); v(/Link incompleto/.test(await cli.innerText('h1')), 'link cortado avisa em vez de quebrar');
    // --- o aceite chega para quem mandou
    await g.bringToFront(); await g.click('[data-a=combConfere]'); await ra(/Chegou um aceite/); v(/aceito por Lúcia Souza em 30\/12 às 10:0\d/.test(await rs()) && /Pôr um extra/.test(await g.innerText('.pri')) && !(await g.$('[data-a=combEditar]')), 'quem mandou vê quem aceitou e quando; o que foi aceito não se corrige mais', await rs()); await rmede(g, 'diarista, combinado aceito'); await foto(g, 'e4-5-chegou');
    // depois do aceite: um toque anota o sinal, outro põe na agenda
    const gt = tipo => g.evaluate(t => Object.values(JSON.parse(localStorage.getItem('lectnexbusiness.itens.v1')).itens).filter(x => x.tipo === t && !x.apagado).map(x => x.dados), tipo);
    let ta = await rc(); v(/Agora que aceitou/.test(ta) && /Anotar o sinal de R\$\s50 como recebido/.test(ta) && /Marcar em Semana/.test(ta) && await g.inputValue('#comb-mhora') === '08:00' && await g.inputValue('#comb-mdia') === '', 'aceito: oferece anotar o sinal e marcar na agenda, com a hora já lida do combinado', ta.slice(0, 400));
    await g.click('[data-a=combMarcar]'); await ra(/Diga o dia/); v((await gt('marc')).filter(x => x.prof === 'diarista').length === 0, 'sem dia, nada é marcado');
    await g.click('[data-a=combSinal]'); await ra(/Sinal anotado/); let sn = (await gt('cob')).filter(x => /^Sinal: /.test(x.motivo)); ta = await rc();
    v(sn.length === 1 && sn[0].valor === 5000 && sn[0].pago === true && sn[0].pagoDia === '2026-12-30' && /Sinal de R\$\s50 recebido em 30\/12\. Entra no fechar o dia/.test(ta) && !(await g.$('[data-a=combSinal]')), 'um toque anota o sinal como recebido hoje', sn);
    await g.fill('#comb-mdia', '2027-01-06'); await g.click('[data-a=combMarcar]'); await ra(/Marcado em Semana: qua 06\/01, às 8:00/); let mk = (await gt('marc')).filter(x => x.prof === 'diarista' && x.dia === '2027-01-06'); ta = await rc();
    v(mk.length === 1 && mk[0].hora === '08:00' && mk[0].valor === 17000 && /Lúcia/.test(mk[0].nome) && mk[0].min === 480 && /Já está em Semana: qua 06\/01, às 8:00, faltando R\$\s170/.test(ta) && !(await g.$('#comb-mdia')), 'um toque marca na agenda, já descontando o sinal recebido', [mk, ta.slice(0, 300)]); await rmede(g, 'diarista, depois do aceite'); await foto(g, 'e4-5b-depois-do-aceite');
    await g.click('[data-a=combSinalDesfaz]'); await ra(/Sinal desfeito/); mk = (await gt('marc')).filter(x => x.prof === 'diarista' && x.dia === '2027-01-06');
    v((await gt('cob')).filter(x => /^Sinal: /.test(x.motivo)).length === 0 && mk[0].valor === 22000 && !!(await g.$('[data-a=combSinal]')), 'desfazer o sinal tira o recebido e volta o valor inteiro para a agenda', mk);
    // --- extra: versão nova, link novo, novo aceite
    await g.click('.pri'); await g.waitForSelector('#comb-it'); await g.click('.pri'); await ra(/extra e quanto custa/); await g.fill('#comb-it', 'Limpar janelas'); await g.fill('#comb-iv', '60'); await rmede(g, 'diarista, extra'); await foto(g, 'e4-6-extra');
    await g.click('.pri'); await g.waitForSelector('#comb-msg'); cmsg = await g.innerText('#comb-msg'); const link2 = (cmsg.match(/http\S+/) || [''])[0];
    v(/Apareceu um extra: Limpar janelas, R\$\s60\. O total passa a R\$\s280/.test(cmsg) && UUID.test(link2) && link2 !== link1 && /esperando o aceite da versão 2/.test(await rs()) && /A versão 1 foi aceita por Lúcia Souza/.test(await rc()) && /R\$\s280/.test(await rn()), 'o extra vira versão 2, com link novo, e só vale depois de novo aceite', [cmsg, await rs()]); await foto(g, 'e4-7-extra-mandar');
    await abre(link1); await cli.waitForSelector('#velho'); v(/versão antiga, aceita em 30\/12\/2026/.test(await cli.innerText('#velho')) && !(await cli.$('#aceitar')) && /R\$\s220/.test(await cli.innerText('.num')), 'o link antigo continua mostrando o que foi aceito, e avisa que existe versão nova');
    await abre(link2); await cli.waitForSelector('#aceitar'); tc = await cli.innerText('#view'); v(/versão 2/.test(tc) && /Limpar janelas\s*extra/.test(tc) && /R\$\s280/.test(await cli.innerText('.num')), 'o link novo mostra o extra marcado e o total novo', tc); await foto(cli, 'e4-8-cliente-extra');
    await cli.fill('#nome', 'Lúcia Souza'); await cli.click('#aceitar'); await cli.waitForSelector('#feito');
    await g.bringToFront(); await g.click('[data-a=combConfere]'); await ra(/Chegou um aceite/); v(/aceito por Lúcia Souza/.test(await rs()) && /\(versão 2\)/.test(await rc()), 'o novo aceite também chega');
    await g.click('.volta'); await g.waitForSelector('[data-a=combNovo]'); v(/Lúcia Souza/.test(await rc()) && /aceito/.test(await g.innerText('.chip.ok')) && /^0$/.test(await rn()), 'a lista mostra quem já aceitou e quantos faltam', await rc()); await foto(g, 'e4-9-lista');
    // corrigir depois de enviado também pede novo aceite; apagar tira o link do ar
    await g.click('.pri'); await g.waitForSelector('#comb-nome'); await g.fill('#comb-nome', 'Seu Jorge'); await g.fill('#comb-titulo', 'Faxina pós-obra'); await g.fill('#comb-it', 'Dois dias'); await g.fill('#comb-iv', '500'); await g.click('.pri'); await ra(/gerar o link/);
    await g.click('.pri'); await g.waitForSelector('#comb-msg'); const link3 = ((await g.innerText('#comb-msg')).match(/http\S+/) || [''])[0];
    await g.click('[data-a=combEditar]'); await g.waitForSelector('#comb-nome'); v(/novo aceite/.test(await rs()), 'corrigir o que já foi enviado avisa que pede link novo'); await g.fill('#comb-quando', 'sábado e domingo'); await g.click('.pri'); await ra(/gerar o link/); v(/rascunho/.test(await rs()), 'corrigiu: volta a ser rascunho até gerar o link de novo');
    await abre(link3); await cli.waitForSelector('#aceitar'); v(!!(await cli.$('#aceitar')), 'enquanto não gera o novo, o link enviado continua valendo');
    await g.bringToFront(); await g.click('.pri'); await g.waitForSelector('#comb-msg'); const link4 = ((await g.innerText('#comb-msg')).match(/http\S+/) || [''])[0]; await abre(link3); await cli.waitForSelector('#velho'); v(link4 !== link3 && !(await cli.$('#aceitar')), 'gerou de novo: o link antigo não deixa mais aceitar');
    await g.bringToFront(); await g.click('[data-a=combApagar]'); await g.click('[data-a=combApagarSim]'); await ra(/Apagado/); await g.waitForTimeout(250); await abre(link4); await cli.waitForSelector('.cheia h1'); v(/não vale mais/.test(await cli.innerText('h1')), 'apagar o combinado tira o link do ar');
    // conta sem a tabela nova (antes da migração 0031): avisa e guarda o rascunho
    await g.bringToFront(); await g.goto(U('?semcomb=1')); await g.waitForSelector('.tabs'); await raba(2); await g.click('.pri'); await g.waitForSelector('#comb-nome'); await g.fill('#comb-nome', 'Dona Ana'); await g.fill('#comb-titulo', 'Faxina leve'); await g.click('.pri'); await ra(/gerar o link/); await g.click('.pri'); await ra(/ainda não foi ligado na conta/); v(/rascunho/.test(await rs()), 'conta sem a tabela nova: avisa com calma e o rascunho fica');
    await g.goto(U()); await g.waitForSelector('.tabs');
    // --- eletricista: orçamento, e o Extras do menu
    await rtrocar('eletricista'); await raba(2); await g.waitForSelector('[data-a=combNovo]'); v(/Orçamentos/.test(await g.innerText('.rot')) && /Novo orçamento/.test(await g.innerText('.pri')) && /Nenhum orçamento ainda/.test(await rs()), 'eletricista: aqui o combinado é orçamento'); await rmede(g, 'eletricista, orçamentos');
    await g.click('.pri'); await g.waitForSelector('#comb-nome'); v(/vira extra, com novo aceite/.test(await g.inputValue('#comb-regras')), 'o orçamento já vem com a regra do extra');
    await g.fill('#comb-nome', 'Paulo'); await g.fill('#comb-titulo', 'Troca do quadro de luz'); await g.fill('#comb-it', 'Quadro novo com 8 disjuntores'); await g.fill('#comb-iv', '650'); await g.click('.pri'); await ra(/gerar o link/); await g.click('.pri'); await g.waitForSelector('#comb-msg');
    cmsg = await g.innerText('#comb-msg'); v(/Segue o orçamento \(Troca do quadro de luz\), no valor de R\$\s650/.test(cmsg), 'a mensagem fala em orçamento', cmsg); const linkE = (cmsg.match(/http\S+/) || [''])[0];
    await abre(linkE); await cli.waitForSelector('#aceitar'); v(/Orçamento para Paulo/.test(await cli.innerText('.rot')) && (await cli.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--cor').trim().toLowerCase())) === (await g.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--cor').trim().toLowerCase())), 'o cliente vê "Orçamento" e as cores do eletricista'); await rmede(cli, 'página do cliente, eletricista'); await foto(cli, 'e4-10-orcamento');
    await g.bringToFront(); await raba(3); await g.waitForSelector('[data-a=combExtra]'); v(/Extras/.test(await g.innerText('.rot')) && /Paulo/.test(await rc()) && /pôr extra/.test(await rc()) && !/exemplo/i.test(await g.innerText('.topo')), 'eletricista: o Extras lista os orçamentos enviados', await rc()); await rmede(g, 'eletricista, extras'); await foto(g, 'e4-11-extras');
    await g.click('[data-a=combExtra]'); await g.waitForSelector('#comb-it'); await g.fill('#comb-it', 'Tomada nova na cozinha'); await g.fill('#comb-iv', '90'); await g.click('.pri'); await g.waitForSelector('#comb-msg');
    v(/Orçamentos/.test(await g.innerText('.tabs button.on')) && /Apareceu um extra: Tomada nova na cozinha, R\$\s90\. O total passa a R\$\s740/.test(await g.innerText('#comb-msg')), 'o extra do eletricista gera o link novo e volta para o orçamento', await g.innerText('#comb-msg'));
    // --- manicure: regras, sem valor
    await rtrocar('manicure'); await raba(2); await g.waitForSelector('[data-a=combNovo]'); v(/Regras/.test(await g.innerText('.rot')) && /Mandar as regras/.test(await g.innerText('.pri')), 'manicure: aqui são as regras');
    await g.click('.pri'); await g.waitForSelector('#comb-nome'); v(/Atraso: até 10 minutos/.test(await g.inputValue('#comb-regras')) && /Reparo: sem custo em até 7 dias/.test(await g.inputValue('#comb-regras')), 'atraso, falta e reparo já vêm com regra');
    await g.fill('#comb-nome', 'Bia'); await g.click('.pri'); await ra(/gerar o link/); v(/^Regras$/.test(await rn()), 'regras sem valor não mostram R$ 0', await rn()); await g.click('.pri'); await g.waitForSelector('#comb-msg'); cmsg = await g.innerText('#comb-msg'); v(/Oi, Bia! Seguem as minhas regras de atendimento\./.test(cmsg) && !/R\$/.test(cmsg), 'a mensagem das regras não fala em valor', cmsg); await rmede(g, 'manicure, regras'); await foto(g, 'e4-12-regras');
    await abre((cmsg.match(/http\S+/) || [''])[0]); await cli.waitForSelector('#aceitar'); v(/^Regras$/.test(await cli.innerText('.num')) && !/R\$/.test(await cli.innerText('#view')) && /Falta sem avisar/.test(await cli.innerText('#view')), 'a cliente da manicure vê só as regras', await cli.innerText('#view')); await rmede(cli, 'página da cliente, manicure');
    // --- cabeleireiro: o combinado entra pelo Dinheiro; e avisar as de amanhã
    await g.bringToFront(); await rtrocar('cabeleireiro'); await raba(4); await g.waitForSelector('[data-a=combAbrir]'); v(/Combinados/.test(await rc()) && /com o aceite do cliente/.test(await rc()), 'cabeleireiro: o combinado aparece no Dinheiro');
    await g.click('[data-a=combAbrir]'); await g.waitForSelector('[data-a=combNovo]'); v(/Dinheiro/.test(await g.innerText('.tabs button.on')) && /Dinheiro/.test(await g.innerText('.volta')), 'e abre dentro do Dinheiro, com volta'); await g.click('.volta'); await g.waitForSelector('[data-a=combAbrir]');
    await raba(1); await g.waitForSelector('.semana'); v(!/Amanhã ·/.test(await rc()), 'sem ninguém amanhã, o aviso não aparece');
    await g.click('[data-a=agIr][data-d="2026-12-31"]'); await g.waitForFunction(() => /quinta, 31\/12/.test(document.querySelector('.rot').innerText));
    for (const [n, h, t] of [['Marina Souza', '14:30', '11 98888-7777'], ['Carla', '09:00', '']]) { await g.click('.pri'); await g.waitForSelector('#ag-nome'); await g.fill('#ag-nome', n); await g.fill('#ag-hora', h); await g.fill('#ag-oque', 'Escova'); await g.fill('#ag-valor', '80'); await g.fill('#ag-tel', t); await g.click('.pri'); await g.waitForSelector('.semana'); }
    await g.click('[data-a=agIr][data-d="2026-12-30"]'); await g.waitForSelector('[data-a=agAvisou]'); let am = await g.innerText('section[aria-label="Amanhã"]');
    v(/Amanhã · 2 horários · avise com um toque/i.test(am) && /9:00 · Carla/.test(am) && /14:30 · Marina Souza/.test(am) && (am.match(/ainda sem aviso/g) || []).length === 2, 'hoje a agenda lista quem vem amanhã, na ordem, para avisar', am); await rmede(g, 'cabeleireiro, avisar as de amanhã');
    const hz = await g.getAttribute('[data-a=agAvisou]:nth-of-type(1) >> nth=1', 'href').catch(() => null), hz2 = hz || await g.evaluate(() => [...document.querySelectorAll('[data-a=agAvisou]')][1].href);
    v(/^https:\/\/wa\.me\/5511988887777\?text=/.test(hz2) && /Confirmando o seu horário amanhã às 14:30 \(Escova\)/.test(decodeURIComponent(hz2)), 'um toque abre o WhatsApp da cliente com a confirmação pronta', decodeURIComponent(hz2));
    await g.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('a[data-a=agAvisou]')) e.preventDefault(); }, true)); await g.evaluate(() => [...document.querySelectorAll('[data-a=agAvisou]')][1].click());
    await g.waitForSelector('[data-a=agConfirmou]'); am = await g.innerText('section[aria-label="Amanhã"]'); v(/aviso mandado/.test(am) && (am.match(/ainda sem aviso/g) || []).length === 1, 'quem já foi avisada fica marcada', am); await g.evaluate(() => document.querySelector('section[aria-label="Amanhã"]').scrollIntoView({ block: 'center' })); await foto(g, 'e4-13-amanha');
    await g.click('[data-a=agConfirmou]'); await g.waitForSelector('section[aria-label="Amanhã"] .chip.ok'); v(/confirmou/.test(await g.innerText('section[aria-label="Amanhã"] .chip.ok')), 'e dá para marcar quem confirmou');
    // sobe para a conta só o permitido, e sai no baixar
    await g.waitForTimeout(3300); const banco5 = await g.evaluate(async () => (await window.supabase.createClient().from('business_itens').select('*').eq('user_id', 'demo')).data.map(x => [x.tipo, JSON.stringify(x.dados || {})]));
    v(banco5.some(b => b[0] === 'comb') && !banco5.some(b => /cpf|cnpj|\d{3}\.\d{3}\.\d{3}-\d{2}/i.test(b[1])), 'os combinados sobem para a conta, sem número de documento', [...new Set(banco5.map(b => b[0]))]);
    const env = await g.evaluate(() => JSON.parse(localStorage.getItem('demo.business_combinados') || '[]')); v(env.length >= 5 && env.every(e => Object.keys(e.dados).sort().join() === 'chave,de,itens,para,pix,prof,quando,regras,sinal,titulo,total,um,v') && !env.some(e => /tel|whats|cpf|\d{10,11}/i.test(JSON.stringify(Object.assign({}, e.dados, { pix: '' })))), 'o que vai para o link é só o texto do combinado: nem telefone da cliente, nem documento', env.map(e => Object.keys(e.dados).sort().join())[0]);
    await g.click('.prof'); await g.waitForSelector('[data-a=baixar]'); const [dl5] = await Promise.all([g.waitForEvent('download'), g.click('[data-a=baixar]')]); const arq5 = JSON.parse(require('fs').readFileSync(await dl5.path(), 'utf8')), cb5 = arq5.registros.filter(x => x.tipo === 'comb');
    v(cb5.some(c => c.nome === 'Lúcia Souza' && c.versao === 2 && c.aceito && c.aceito.por === 'Lúcia Souza' && c.itens.length === 3) && cb5.some(c => c.nome === 'Paulo'), 'baixar meus dados traz os combinados, com quem aceitou e quando', cb5.map(c => [c.nome, c.versao]));
    await c5.close();

    // 11. ENTREGA 5 (primeira parte): o mínimo por km e o dia do motorista, o turno do entregador e a calculadora do frete
    const [c6, h] = await novo(() => { if (!localStorage.getItem('lectnexbusiness.v2')) localStorage.setItem('lectnexbusiness.v2', JSON.stringify({ v: 2, upd: 1, profs: ['motorista', 'entregador', 'frete'], ativa: 'motorista', din: {}, pix: { chave: 'ze@exemplo.com', nome: 'Ze Fretes', cidade: 'Sao Paulo' } })); }, '06:40');
    await h.goto(U()); await h.waitForSelector('.tabs');
    const hn = () => h.innerText('.num'), hs = () => h.innerText('.sub'), hc = () => h.innerText('.corpo'), hav = async re => { await h.waitForFunction(r => [...document.querySelectorAll('.aviso')].some(a => new RegExp(r).test(a.innerText)), re.source, { timeout: 6000 }); };
    const hmede = async rot => { const m = await h.evaluate(medir); v(m.sobra <= 1 && !m.ruim && m.priVisivel && !m.fracos.length && !m.baixo, rot + ': cabe na largura, botão principal à vista e letras com contraste', [m.sobra, m.ruim, m.priVisivel, m.fracos, m.baixo]); };
    const htrocar = async id => { await h.click('.prof'); await h.waitForSelector('.folha'); await h.click(`.folha [data-a=ativa][data-id=${id}]`); await h.waitForFunction(() => !document.querySelector('.folha')); };
    const haba = async n => { await h.click(`.tabs button:nth-of-type(${n})`); await h.waitForTimeout(60); };
    const entra = async (nome, valor, n) => { await h.click(`[data-a=rodApp][data-m=soma][data-n="${nome}"]`); await h.waitForSelector('#rod-valor'); await h.fill('#rod-valor', valor); if (n) await h.fill('#rod-n', n); await h.click('.pri'); await h.waitForSelector('[data-a=rodFechar]'); };
    const guardado = tipo => h.evaluate(t => Object.values(JSON.parse(localStorage.getItem('lectnexbusiness.itens.v1')).itens).filter(x => x.tipo === t && !x.apagado).map(x => x.dados), tipo);
    // motorista: começo de dois minutos, depois os números completos
    v(/Dois minutos/.test(await hn()) && /Cinco números/.test(await hs()) && (await h.$$('.cartao [data-f]')).length === 5, 'motorista: abre no começo de dois minutos, com cinco perguntas'); await hmede('começo do motorista'); await foto(h, 'e5-m1-comeco');
    await h.fill('#rod-litro', '6,19'); await h.fill('#rod-kml', '10'); await h.fill('#rod-parcela', '1320'); await h.fill('#rod-meta', '1650'); await h.fill('#rod-km', 'abc'); await h.click('.pri'); await hav(/Confira os números/); v(!!(await h.$('#rod-km')), 'letra no lugar de número não é guardada');
    await h.fill('#rod-km', '3000'); v(/R\$\s1,61/.test(await hn()), 'combustível, parcela e salário em 3.000 km: R$ 1,61 por km, enquanto digita', await hn());
    await h.press('#rod-km', 'Enter'); await h.waitForSelector('.cartao .barra'); await hav(/Seu mínimo: R\$\s1,61 por km/); v(/R\$\s1,61/.test(await hn()) && /Falta a manutenção e o seguro/.test(await hc()), 'Enter no último campo guarda e mostra o mínimo, com o aviso do que falta');
    await h.click('[data-a=rodNumeros]'); await h.waitForSelector('#rod-manut'); v((await h.$$('.cartao [data-f]')).length === 8 && (await h.inputValue('#rod-parcela')) === '1320' && (await h.inputValue('#rod-kml')) === '10', 'acertar os números: os oito campos, com o que já foi dito');
    await h.fill('#rod-manut', '780'); await h.fill('#rod-seguro', '390'); await h.fill('#rod-imp', '300'); v(/R\$\s2,10/.test(await hn()), 'com manutenção, seguro e imposto o mínimo sobe para R$ 2,10', await hn()); await hmede('acertar os números'); await foto(h, 'e5-m2-numeros');
    await h.click('.pri'); await h.waitForSelector('.cartao .barra'); let t6 = await hc();
    v(/R\$\s2,10/.test(await hn()) && /Combustível\s*0,62/.test(t6) && /Manutenção\s*0,26/.test(t6) && /Parcela\s*0,44/.test(t6) && /Seguro\s*0,13/.test(t6) && /Imposto e INSS\s*0,10/.test(t6) && /Meu salário\s*0,55/.test(t6) && !/Falta a manutenção/.test(t6) && /Feche o primeiro dia/.test(t6), 'tela inicial: R$ 2,10 por km e de onde vem cada centavo', t6.slice(0, 300));
    await hmede('mínimo do motorista');
    await haba(4); await h.waitForSelector('.mesnav'); await h.click('[data-t=guardar]'); await h.waitForSelector('#cfg-imp'); v((await h.inputValue('#cfg-imp')) === '300' && (await h.inputValue('#cfg-man')) === '2490' && (await h.inputValue('#cfg-meta')) === '1650', 'o Guardar e meta recebe sozinho o imposto, o carro e o salário ditos no mínimo', [await h.inputValue('#cfg-imp'), await h.inputValue('#cfg-man'), await h.inputValue('#cfg-meta')]);
    // meu dia: começa com um toque, anota por aplicativo e os km
    await haba(1); await h.waitForSelector('[data-a=rodComecar]'); await h.click('[data-a=rodComecar]'); await h.waitForSelector('#rod-km'); await hav(/Dia aberto às 6:40/);
    v(/Dia aberto desde as 6:40/.test(await h.innerText('.rot')) && (await h.$$eval('.tabs button.on', e => e[0].innerText.trim())) === 'Meu dia' && /R\$\s286 por dia/.test(await hc()), 'começar o dia abre o Meu dia, com quanto precisa entrar para fechar a conta do mês', (await hc()).slice(0, 200));
    await h.clock.fastForward('06:12:00'); await h.waitForFunction(() => document.querySelector('#rod-tempo').innerText === '6h12'); ok(nome + ': as horas do dia contam sozinhas');
    await entra('Uber', '100', '5'); await entra('Uber', '101', '6'); await entra('99', '117', '6');
    await h.click('[data-a=rodApp][data-m=soma][data-n=""]'); await h.waitForSelector('#rod-nome'); await h.click('.pri'); await hav(/Diga qual é o aplicativo/); await h.fill('#rod-nome', 'inDrive'); await h.fill('#rod-valor', '30'); await h.click('.pri'); await h.waitForSelector('[data-a=rodFechar]');
    t6 = await hc(); v(/Uber\s*11 corridas\s*R\$\s201/.test(t6) && /99\s*6 corridas\s*R\$\s117/.test(t6) && /inDrive\s*1 corrida\s*R\$\s30/.test(t6) && /R\$\s348/.test(await hn()), 'o que entra soma por aplicativo (duas somas na Uber viram 11 corridas e R$ 201)', t6.slice(0, 400));
    await h.click('[data-a=rodApp][data-m=total][data-n=inDrive]'); await h.waitForSelector('#rod-valor'); v((await h.inputValue('#rod-valor')) === '30' && /Acertar o total/.test(await h.innerText('.rot')), 'tocar no aplicativo abre o total para acertar'); await h.fill('#rod-valor', '0'); await h.fill('#rod-n', '0'); await h.click('.pri'); await h.waitForSelector('[data-a=rodFechar]'); v(!/inDrive/.test(await hc()), 'zerar o valor e a quantidade tira o aplicativo da lista');
    await h.fill('#rod-km', '142'); await h.press('#rod-km', 'Tab'); await h.waitForFunction(() => /2,24/.test(document.querySelector('.num').innerText)); t6 = await hc();
    v(/acima do seu mínimo/.test(await hs()) && /Combustível de hoje/.test(t6) && /142 km × R\$\s0,62/.test(t6) && /R\$\s88/.test(t6), 'com os km: R$ 2,24 por km, acima do mínimo, e o combustível do dia', [await hs(), t6.slice(0, 200)]); await hmede('meu dia aberto'); await foto(h, 'e5-m4-dia');
    await haba(1); await h.waitForSelector('.cartao .barra'); v(/Ver o meu dia/.test(await h.innerText('.pri')), 'com o dia aberto, a tela inicial leva para ele'); await h.click('.pri'); await h.waitForSelector('[data-a=rodFechar]');
    await h.click('[data-a=rodFechar]'); await h.waitForSelector('#din-ent');
    v((await h.inputValue('#din-ent')) === '318' && (await h.inputValue('#din-gas')) === '88' && (await h.inputValue('#din-qtd')) === '142' && /Já veio preenchido: 142 km e R\$\s318 do seu dia, combustível estimado em R\$\s88/.test(await h.innerText('#din-sabe')) && /R\$\s103,18/.test(await hn()), 'fechar o meu dia cai no fechar o dia já preenchido: entrou, combustível e km', [await h.inputValue('#din-ent'), await h.inputValue('#din-gas'), await h.inputValue('#din-qtd'), await hn()]);
    await foto(h, 'e5-m5-fechar'); await h.click('.pri'); await h.waitForSelector('.mesnav'); await haba(1); await h.waitForSelector('.cartao .barra'); t6 = await hc();
    v(/R\$\s2,10/.test(await hn()) && /R\$\s48 por hora/.test(await hs()) && /1 dia acima, 0 abaixo/.test(t6) && /qua\s*2,24/.test(t6) && /Começar o dia/.test(await h.innerText('.pri')) && /Hoje: 142 km/.test(await h.innerText('.hoje')), 'depois de fechar: o mínimo ganha o valor por hora e o dia aparece contra a linha', [await hs(), t6.slice(0, 300)]);
    await hmede('mínimo com um dia fechado'); await foto(h, 'e5-m3-inicio');
    await h.reload(); await h.waitForSelector('.cartao .barra'); v(/R\$\s2,10/.test(await hn()) && (await guardado('jor')).length === 1 && (await guardado('jor'))[0].fim > 0, 'fechou e abriu de novo: o mínimo e o dia continuam guardados');
    // o dia esquecido aberto pede a hora em que parou
    await h.click('[data-a=rodComecar]'); await h.waitForSelector('#rod-km'); await h.clock.fastForward('20:00:00'); await h.click('[data-a=rodFechar]'); await h.waitForSelector('#rod-hora'); v(/Que horas você parou/.test(await hn()), 'dia esquecido aberto de um dia para o outro: pergunta a hora em que parou');
    await h.click('.pri'); await hav(/Diga a hora/); await h.fill('#rod-hora', '19:30'); await h.click('.pri'); await h.waitForSelector('#din-ent'); const jf = (await guardado('jor')).sort((a, b) => a.ini - b.ini)[1];
    v(!!jf && jf.fim - jf.ini > 0 && jf.fim - jf.ini < 7 * 3600000 && /Corrigindo/.test(await h.innerText('.rot')), 'a hora dita fecha o dia esquecido e volta ao dia já fechado', jf && [(jf.fim - jf.ini) / 3600000]);

    // entregador: começo, turno aberto, parado e de volta, fechar o turno
    await htrocar('entregador'); await h.waitForSelector('#rod-meta');
    v(/Dois minutos/.test(await hn()) && (await h.$$('[data-a=rodAppEscolhe]')).length === 5 && !/exemplo/i.test(await h.innerText('.topo')), 'entregador: abre no começo de dois minutos, com os aplicativos e a meta'); await hmede('começo do entregador'); await foto(h, 'e5-e1-comeco');
    await h.click('[data-a=rodAppEscolhe][data-n=iFood]'); await h.click('[data-a=rodAppEscolhe][data-n="99Food"]'); await h.fill('#rod-meta', '200'); await h.click('.pri'); await h.waitForSelector('[data-a=rodComecar]');
    v(/Fechado/.test(await hn()) && /Começar o turno/.test(await h.innerText('.pri')) && /Hoje ainda não fechou/.test(await h.innerText('.hoje')), 'depois do começo: turno fechado, pronto para começar'); await hmede('turno fechado');
    await h.click('[data-a=rodComecar]'); await h.waitForSelector('[data-a=rodParei]'); v(/Turno aberto/.test(await h.innerText('.rot')) && /Rodando agora/.test(await hc()) && /\+ iFood\s*\+ 99Food\s*\+ Outro/.test(await hc()), 'começar o turno: rodando, com os botões dos aplicativos escolhidos', (await hc()).slice(0, 300));
    await h.clock.fastForward('01:30:00'); await entra('iFood', '86', '9');
    await h.click('[data-a=rodParei]'); await h.waitForSelector('[data-a=rodVoltei]'); await h.clock.fastForward('00:52:00'); await h.waitForFunction(() => document.querySelector('.num').innerText === '52 min');
    t6 = await hc(); v(/Parado desde as/.test(await h.innerText('.rot')) && /o turno continua contando/.test(await hs()) && /Esperando pedido/.test(t6) && /Rodando\s*1h30/.test(t6) && /Parado\s*52 min/.test(t6) && /Cada hora parado custa R\$\s57,3\d/.test(t6), 'parei um pouco: conta o tempo parado e mostra quanto custa cada hora', t6.slice(0, 400)); await hmede('turno parado'); await foto(h, 'e5-e3-parado');
    await h.click('[data-a=rodMotivo][data-m=a]'); await h.waitForSelector('[data-a=rodMotivo][data-m=a].on'); v((await guardado('jor')).some(j => !j.fim && j.pausas.length === 1 && j.pausas[0][2] === 'a'), 'o motivo da parada fica guardado com um toque');
    await h.click('[data-a=rodMotivo][data-m=e]'); await h.click('[data-a=rodVoltei]'); await h.waitForSelector('[data-a=rodParei]'); await h.clock.fastForward('01:20:00');
    await entra('99Food', '41', '4'); await h.click('[data-a=rodApp][data-m=soma][data-n=""]'); await h.waitForSelector('#rod-nome'); await h.fill('#rod-nome', 'Particular'); await h.fill('#rod-valor', '20'); await h.click('.pri'); await h.waitForSelector('[data-a=rodParei]');
    t6 = await hc(); v(/3h42/.test(await hn()) && /Rodando\s*2h50/.test(t6) && /Parado\s*52 min/.test(t6) && /R\$\s39,7\d\s*por hora de turno/.test(t6) && /R\$\s51,8\d\s*por hora rodando/.test(t6) && /14\s*entregas/.test(t6) && /Meta do dia: R\$\s200/.test(t6) && /R\$\s147 em 14 entregas/.test(await h.innerText('.hoje')), 'turno aberto: rodando e parado, ganho por hora de turno e por hora rodando, entregas e meta', t6.slice(0, 500));
    await hmede('turno aberto'); await foto(h, 'e5-e2-turno');
    await h.click('.hoje'); await h.waitForSelector('[data-a=rodDia]'); t6 = await hc();
    v(/R\$\s147/.test(await hn()) && /em 3h42 · R\$\s39,7\d por hora/.test(await hs()) && /iFood\s*9 entregas · R\$\s9,56 cada/.test(t6) && /Particular\s*1 entrega/.test(t6) && /23%\s*do turno parado/.test(t6) && /R\$\s51,8\d/.test(t6), 'fechar o turno: resumo por aplicativo, rodando e parado', t6.slice(0, 400)); await hmede('resumo do turno'); await foto(h, 'e5-e4-resumo');
    await h.click('[data-a=rodDia]'); await h.waitForSelector('#din-ent'); v((await h.inputValue('#din-ent')) === '147' && (await h.inputValue('#din-qtd')) === '14' && (await h.inputValue('#din-gas')) === '' && /14 entregas \(R\$\s147\) do turno/.test(await h.innerText('#din-sabe')), 'fechar o dia já vem com as entregas e o que entrou; só o gasto fica para completar', [await h.inputValue('#din-ent'), await h.inputValue('#din-qtd')]);
    await h.fill('#din-gas', '25'); await h.click('.pri'); await h.waitForSelector('.mesnav'); await haba(1); await h.waitForSelector('[data-a=rodVerTurno]');
    v(/Fechado/.test(await hn()) && /Último: .+ 3h42 · R\$\s39,7\d por hora/.test(await hs()) && (await h.$$('[data-a=rodVerTurno]')).length === 1, 'o turno fechado entra na lista dos últimos turnos', await hs());
    await h.click('[data-a=rodVerTurno]'); await h.waitForSelector('[data-a=rodReabrir]'); await h.click('[data-a=rodReabrir]'); await h.waitForSelector('[data-a=rodParei]'); v(/Turno aberto/.test(await h.innerText('.rot')), 'turno fechado sem querer pode ser reaberto');
    await h.click('.hoje'); await h.waitForSelector('[data-a=rodApagar]'); await h.click('[data-a=rodTurnoApps]').catch(() => { }); await h.click('.volta'); await h.waitForSelector('[data-a=rodComecar]');
    await h.click('[data-a=rodTurnoApps]'); await h.waitForSelector('#rod-meta'); v((await h.inputValue('#rod-meta')) === '200' && (await h.$$('[data-a=rodAppEscolhe].on')).length === 2, 'meus aplicativos e a meta do dia abrem com o que foi escolhido'); await h.click('.volta'); await h.waitForSelector('[data-a=rodComecar]');

    // frete: os preços uma vez, a calculadora, o orçamento com aceite e o frete marcado sozinho
    await htrocar('frete'); await h.waitForSelector('#frt-v0');
    v(/Dois minutos/.test(await hn()) && !/exemplo/i.test(await h.innerText('.topo')) && (await h.$$('.cartao [data-f]')).length === 8, 'frete: abre no começo de dois minutos, pedindo os preços uma vez'); await hmede('começo do frete'); await foto(h, 'e5-f1-comeco');
    await h.fill('#frt-v1', '120'); await h.click('.pri'); await hav(/saída para os três tamanhos/); v(!!(await h.$('#frt-v0')), 'sem a saída dos três tamanhos, os preços não são guardados');
    for (const [k, val] of [['v0', '80'], ['v2', '180'], ['km', '5'], ['andar', '50'], ['ajud', '120'], ['esp', '40'], ['custo', '1,20']]) await h.fill('#frt-' + k, val);
    await h.click('.pri'); await h.waitForSelector('#frt-dist'); v(/R\$\s170/.test(await hn()) && /meio baú · 10 km/.test(await hs()), 'a calculadora abre com meio baú e 10 km: R$ 170', [await hn(), await hs()]);
    await h.fill('#frt-dist', '18'); v(/R\$\s210/.test(await hn()) && /R\$\s5 por km · R\$\s90/.test(await hc()) && /36 km de ida e volta × R\$\s1,20/.test(await hc()), 'a distância digitada muda o preço e o custo na hora', [await hn()]);
    for (let i = 0; i < 3; i++) await h.click('[data-k=andar][data-d="1"]'); await h.click('[data-k=ajud][data-d="1"]'); t6 = await hc();
    v(/R\$\s480/.test(await hn()) && /meio baú · 18 km · 3º andar · 1 ajudante/.test(await hs()) && /sem elevador · R\$\s150/.test(t6) && /30 min grátis · depois R\$\s40 por hora/.test(t6) && /R\$\s43/.test(t6) && (await h.inputValue('#frt-dist')) === '18', 'meio baú, 18 km, 3º andar e 1 ajudante: R$ 480', [await hn(), await hs()]);
    await hmede('calculadora do frete'); await foto(h, 'e5-f2-calcular');
    await h.click('[data-k=vol][data-d="-1"]'); v(/R\$\s440/.test(await hn()) && /pequeno/.test(await hs()), 'trocar o volume troca a saída'); await h.click('[data-k=vol][data-d="1"]');
    await h.click('[data-a=frtPrecos]'); await h.waitForSelector('#frt-v0'); v((await h.inputValue('#frt-v2')) === '180' && /^1,20?$/.test(await h.inputValue('#frt-custo')) && /Uma vez só/.test(await hn()), 'meus preços abre com o que foi guardado'); await hmede('meus preços do frete'); await foto(h, 'e5-f3-precos'); await h.click('.volta'); await h.waitForSelector('#frt-dist'); v(/R\$\s480/.test(await hn()), 'voltar dos preços mantém o frete calculado');
    await h.click('[data-a=frtMandar]'); await h.waitForSelector('#frt-nome'); await h.click('.pri'); await hav(/Diga para quem é/);
    await h.fill('#frt-nome', 'Carla'); await h.fill('#frt-tel', '11988887777'); await h.fill('#frt-dia', '2027-01-09'); await h.click('.pri'); await hav(/Diga também a hora/);
    await h.fill('#frt-hora', '08:00'); await h.fill('#frt-local', 'Rua A, 10 para Rua B, 200'); await h.fill('#frt-sinal', '100'); await hmede('mandar o preço'); await foto(h, 'e5-f4-mandar');
    await h.click('.pri'); await h.waitForSelector('#comb-msg', { timeout: 8000 }); const msg6 = await h.innerText('#comb-msg'), link6 = (msg6.match(/http\S+/) || [''])[0];
    t6 = await hc(); v(/Oi, Carla! Segue o orçamento \(Frete: meio baú, 18 km, 3º andar, 1 ajudante\), no valor de R\$\s480/.test(msg6) && /#c=/.test(link6) && /esperando o aceite/.test(await hs()) && /Saída, meio baú\s*R\$\s120/.test(t6) && /18 km\s*R\$\s90/.test(t6) && /Quando: sábado, 09\/01, às 8h/.test(t6) && /Espera: 30 minutos grátis\. Depois, R\$\s40 por hora/.test(t6) && /Calcular/.test(await h.innerText('.volta')), 'o preço vira orçamento com link, itens, data e a regra da espera', [msg6, t6.slice(0, 300)]);
    await hmede('orçamento do frete'); await foto(h, 'e5-f5-orcamento');
    const cl6 = await c6.newPage(); await cl6.goto('about:blank'); await cl6.goto(link6); await cl6.waitForSelector('#aceitar'); const tc6 = await cl6.innerText('body');
    v(/Orçamento para Carla/.test(tc6) && /480/.test(tc6) && /sábado, 09\/01, às 8h/.test(tc6) && /ze@exemplo\.com/.test(tc6) && !/Rua A/.test(tc6) && !/98888/.test(tc6), 'a cliente vê o preço, a data e o Pix do sinal; o endereço e o telefone não vão no link', tc6.slice(0, 300));
    if (OUT) await cl6.screenshot({ path: `${OUT}/${nome}-e5-f6-cliente.png` });
    await cl6.fill('#nome', 'Carla Souza'); await cl6.click('#aceitar'); await cl6.waitForFunction(() => /aceit/i.test(document.body.innerText) && !document.querySelector('#aceitar:not([hidden])')).catch(() => { }); await cl6.waitForTimeout(400); await cl6.close();
    await h.bringToFront(); await h.click('[data-a=combConfere]', { timeout: 1500 }).catch(() => { });   // o app também percebe sozinho, ao voltar para ele
    await h.waitForFunction(() => /aceito por Carla Souza/.test(document.querySelector('.sub').innerText), null, { timeout: 8000 }); t6 = await hc();
    v(/aceito por Carla Souza/.test(await hs()) && /Já está em Fretes: sáb 09\/01, às 8:00/.test(t6), 'aceitou: o frete entra sozinho em Fretes, no dia e na hora combinados', t6.slice(0, 300)); await foto(h, 'e5-f7-aceito');
    const mc6 = (await guardado('marc')).filter(x => x.prof === 'frete');
    v(mc6.length === 1 && mc6[0].dia === '2027-01-09' && mc6[0].hora === '08:00' && mc6[0].valor === 48000 && mc6[0].nome === 'Carla' && mc6[0].tel === '11988887777' && /Rua A, 10/.test(mc6[0].local) && mc6[0].min === 120, 'o frete marcado guarda cliente, valor, duração e o endereço (só para quem faz o frete)', mc6);
    await h.waitForTimeout(3300); const banco6 = await h.evaluate(async () => (await window.supabase.createClient().from('business_itens').select('*')).data.map(x => [x.tipo, JSON.stringify(x.dados)]));
    const env6 = await h.evaluate(() => JSON.parse(localStorage.getItem('demo.business_combinados') || '[]'));
    v(['fer', 'jor', 'comb', 'marc', 'dia'].every(tp => banco6.some(b => b[0] === tp)) && env6.length === 1 && !/Rua A|98888/.test(JSON.stringify(env6[0].dados)), 'os números das ferramentas, os dias e os turnos sobem para a conta; no link do cliente não vai endereço nem telefone', [...new Set(banco6.map(b => b[0]))]);
    await h.reload(); await h.waitForSelector('.tabs'); await h.waitForTimeout(4500); v((await guardado('marc')).filter(x => x.prof === 'frete').length === 1, 'abrir de novo e conferir outra vez não marca o frete duas vezes');
    v(!!(await h.$('#frt-dist')), 'depois de abrir de novo, o Calcular volta para a calculadora');
    await haba(4); await h.waitForSelector('.mesnav'); v(/Orçamentos/.test(await hc()) && /1 no total/.test(await hc()), 'o orçamento do frete aparece na lista de orçamentos do Dinheiro', (await hc()).slice(-300)); await haba(1); await h.waitForSelector('#frt-dist');
    // conta, baixar e só olhar
    await h.click('.prof'); await h.waitForSelector('[data-a=baixar]'); const [dl6] = await Promise.all([h.waitForEvent('download'), h.click('[data-a=baixar]')]); const arq6 = JSON.parse(require('fs').readFileSync(await dl6.path(), 'utf8'));
    v(arq6.registros.filter(r => r.tipo === 'fer').length === 3 && arq6.registros.filter(r => r.tipo === 'jor').length === 3 && /fer = /.test(arq6.observacao) && /jor = /.test(arq6.observacao), 'baixar meus dados traz os números das ferramentas e cada dia ou turno', arq6.registros.map(r => r.tipo));
    await c6.close();
    const [c7, o] = await novo(); await o.goto(U('?p=frete')); await o.waitForSelector('#frt-v0'); for (const k of ['v0', 'v1', 'v2']) await o.fill('#frt-' + k, '100'); await o.click('.pri'); await o.waitForSelector('#frt-dist');
    v(/R\$\s100/.test(await o.innerText('.num')) && await o.evaluate(() => !localStorage.getItem('lectnexbusiness.itens.v1')), 'só olhando (?p=): a calculadora funciona e nada é gravado'); await c7.close();

    // 12. ENTREGA 5 (segunda parte): pontos que viram preço (eletricista), obra por etapa com foto (pedreiro), pedidos que viram compras (marmita) e sacolas para provar (roupas)
    const [c8, w] = await novo(() => { if (!localStorage.getItem('lectnexbusiness.v2')) localStorage.setItem('lectnexbusiness.v2', JSON.stringify({ v: 2, upd: 1, profs: ['eletricista', 'pedreiro', 'marmita', 'roupas'], ativa: 'eletricista', din: {}, pix: { chave: 'lu@exemplo.com', nome: 'Lu Servicos', cidade: 'Sao Paulo' } })); }, '15:10');
    await w.goto(U()); await w.waitForSelector('.tabs');
    const wn = () => w.innerText('.num'), ws = () => w.innerText('.sub'), wc = () => w.innerText('.corpo'), waba = async n => { await w.click(`.tabs button:nth-of-type(${n})`); await w.waitForTimeout(60); };
    const wmede = async rot => { const m = await w.evaluate(medir); v(m.sobra <= 1 && !m.ruim && m.priVisivel && !m.fracos.length && !m.baixo, rot + ': cabe na largura, botão principal à vista e letras com contraste', [m.sobra, m.ruim, m.priVisivel, m.fracos, m.baixo]); };
    const wtrocar = async id => { await w.click('.prof'); await w.waitForSelector('.folha'); await w.click(`.folha [data-a=ativa][data-id=${id}]`); await w.waitForFunction(() => !document.querySelector('.folha')); };
    const tem = tipo => w.evaluate(t => Object.values(JSON.parse(localStorage.getItem('lectnexbusiness.itens.v1') || '{"itens":{}}').itens).filter(x => x.tipo === t && !x.apagado).map(x => x.dados), tipo);
    const fundo = () => w.evaluate(() => { document.querySelector('main').scrollTop = 99999; });
    // --- eletricista: os pontos por cômodo viram preço e orçamento com aceite
    v(/Dois minutos/.test(await wn()) && (await w.$$('[id^=pnt-p]')).length === 4 && !/exemplo/i.test(await w.innerText('.topo')), 'eletricista: abre pedindo o preço por ponto, uma vez só'); await wmede('começo do eletricista'); await foto(w, 'e6-p1-comeco');
    await w.fill('#pnt-p0', '80'); await w.fill('#pnt-p1', '70'); await w.fill('#pnt-p2', '138'); await w.fill('#pnt-p3', '220'); await w.click('.pri'); await w.waitForSelector('#pnt-titulo');
    await w.fill('#pnt-titulo', 'Apartamento do Sr. Jorge'); await w.fill('#pnt-nome', 'Jorge Almeida'); await w.fill('#pnt-tel', '11966665555'); await w.click('.pri'); await w.waitForSelector('[data-a=pntPasso]');
    const marca = async (i, q) => { await w.click(`.comodos [data-i="${i}"]`); for (let t = 0; t < 4; t++) for (let k = 0; k < q[t]; k++) await w.click(`[data-a=pntPasso][data-t="${t}"][data-d="1"]`); };
    await marca(0, [4, 2, 1, 0]); await marca(1, [4, 1, 2, 0]); v(/7 pontos/.test(await wn()) && /R\$\s666 só neste cômodo/.test(await ws()), 'contar os pontos do cômodo já mostra quanto dá', [await wn(), await ws()]); await wmede('pontos do cômodo'); await foto(w, 'e6-p2-comodo');
    await marca(2, [3, 1, 1, 0]); await marca(3, [1, 2, 1, 0]); await w.click('.pri'); await w.waitForSelector('.planta');
    let t8 = await wc(); v(/23 pontos/.test(await wn()) && /dá R\$\s2\.070/.test(await ws()) && /12 tomadas × R\$\s80\s*R\$\s960/.test(t8) && /6 interruptores × R\$\s70\s*R\$\s420/.test(t8) && /5 pontos de luz × R\$\s138\s*R\$\s690/.test(t8) && (await w.$$('.planta rect, .planta .cm')).length >= 4, 'a planta desenha os cômodos e faz a conta: 23 pontos, R$ 2.070', t8.slice(0, 300));
    await w.click('[data-a=pntNovoComodo]'); await w.waitForSelector('#pnt-cm'); await w.click('[data-a=pntPorCm][data-n=Varanda]'); await w.waitForSelector('[data-a=pntPasso]'); await w.click('[data-a=pntPasso][data-t="3"][data-d="1"]'); await w.click('.pri'); await w.waitForSelector('.planta');
    v(/24 pontos/.test(await wn()) && /dá R\$\s2\.290/.test(await ws()) && /Virar orçamento/.test(await w.innerText('.pri')), 'cômodo novo entra na planta e no preço'); await wmede('planta com os pontos'); await foto(w, 'e6-p3-planta');
    await w.click('[data-a=pntOrcar]'); await w.waitForSelector('#pnt-sinal'); await w.fill('#pnt-quando', 'terça, 06/01'); await w.fill('#pnt-sinal', '400'); await wmede('virar orçamento'); await w.click('.pri'); await w.waitForSelector('#comb-msg', { timeout: 8000 });
    const msg8 = await w.innerText('#comb-msg'), link8 = (msg8.match(/http\S+/) || [''])[0]; t8 = await wc();
    v(/Oi, Jorge! Segue o orçamento \(Apartamento do Sr\. Jorge\), no valor de R\$\s2\.290/.test(msg8) && /#c=/.test(link8) && /12 tomadas\s*R\$\s960/.test(t8) && /1 chuveiro ou ar\s*R\$\s220/.test(t8) && /Quando: terça, 06\/01/.test(t8) && /Sinal: R\$\s400/.test(t8) && /Pontos/.test(await w.innerText('.volta')), 'os pontos viram orçamento com link, item por item, data e sinal', [msg8, t8.slice(0, 300)]); await foto(w, 'e6-p4-orcamento');
    const cl8 = await c8.newPage(); await cl8.goto('about:blank'); await cl8.goto(link8); await cl8.waitForSelector('#aceitar'); const tc8 = await cl8.innerText('body');
    v(/Jorge/.test(tc8) && /2\.290/.test(tc8) && /12 tomadas/.test(tc8) && /lu@exemplo\.com/.test(tc8) && !/96666/.test(tc8), 'o cliente vê os pontos, o preço e o Pix do sinal; o telefone não vai no link', tc8.slice(0, 300));
    await cl8.fill('#nome', 'Jorge Almeida'); await cl8.click('#aceitar'); await cl8.waitForFunction(() => /aceit/i.test(document.body.innerText) && !document.querySelector('#aceitar:not([hidden])')).catch(() => { }); await cl8.waitForTimeout(400); await cl8.close();
    await w.bringToFront(); await w.click('[data-a=combConfere]', { timeout: 1500 }).catch(() => { }); await w.waitForFunction(() => /aceito por Jorge Almeida/.test(document.querySelector('.sub').innerText), null, { timeout: 8000 });
    await w.click('.volta'); await w.waitForSelector('.planta'); v(/Orçamento aceito por Jorge Almeida/.test(await wc()) && /Ver o orçamento/.test(await w.innerText('.pri')), 'de volta à planta: o orçamento aparece como aceito', (await wc()).slice(-300));
    await waba(2); v(/1 no total/.test(await ws()) && /Jorge Almeida/.test(await wc()), 'o orçamento dos pontos está na lista de Orçamentos'); await waba(1); await w.waitForSelector('.planta');
    const pl8 = await tem('planta'), fe8 = (await tem('fer')).find(x => x.prof === 'eletricista');
    v(pl8.length === 1 && pl8[0].comodos.length === 5 && pl8[0].comodos[0].p.join() === '4,2,1,0' && !!pl8[0].orc && fe8.p.join() === '8000,7000,13800,22000', 'a planta guarda os pontos de cada cômodo e os preços por ponto', pl8);
    // --- esconder os valores (olho): borra todo "R$" da tela, só neste aparelho, sem mudar o texto
    await w.click('.olho'); const rs8 = await w.locator('.rs').count();
    v(rs8 >= 5 && await w.getAttribute('.olho', 'aria-pressed') === 'true' && /R\$\s2\.290/.test(await ws()) && await w.evaluate(() => localStorage.getItem('lectnexbusiness.olho') === '1' && getComputedStyle(document.querySelector('.rs')).filter.includes('blur')), 'olho fechado: os valores ficam borrados e o texto continua lá', rs8); await wmede('valores escondidos'); await foto(w, 'e6-olho');
    await waba(4); await w.waitForSelector('.mesnav'); v(await w.getAttribute('.olho', 'aria-pressed') === 'true', 'o olho continua fechado ao trocar de tela'); await waba(1); await w.waitForSelector('.planta');
    await w.click('.olho'); v(await w.locator('.rs').count() === 0 && await w.getAttribute('.olho', 'aria-pressed') === 'false' && await w.evaluate(() => !localStorage.getItem('lectnexbusiness.olho')), 'olho aberto: os valores voltam');
    // --- pedreiro: obra por etapa, foto só no aparelho e cobrança da etapa
    await wtrocar('pedreiro'); await w.waitForSelector('#obr-titulo');
    v(/Dois minutos/.test(await wn()) && !/exemplo/i.test(await w.innerText('.topo')), 'pedreiro: abre pedindo a obra e as etapas'); await wmede('começo do pedreiro'); await foto(w, 'e6-o1-comeco');
    await w.click('.pri'); v(/Diga qual é a obra/.test(await w.innerText('.aviso')), 'obra sem nome não é guardada');
    await w.fill('#obr-titulo', 'Banheiro da Dona Vera'); await w.fill('#obr-nome', 'Vera Lúcia'); await w.fill('#obr-tel', '11955554444'); await w.click('[data-a=obrLinha]');
    const et8 = [['Demolição', '800'], ['Hidráulica', '1200'], ['Revestimento', '1500'], ['Louças e metais', '1300'], ['Acabamento', '1100']]; for (let i = 0; i < 5; i++) { await w.fill('#obr-n' + i, et8[i][0]); await w.fill('#obr-v' + i, et8[i][1]); }
    await w.click('.pri'); await w.waitForSelector('.etapas'); t8 = await wc();
    v(/Etapa 1 de 5/.test(await wn()) && /Recebido R\$\s0 de R\$\s5\.900/.test(t8) && (await w.$$('.etapa')).length === 5 && /Cobrar a etapa 1/.test(await w.innerText('.pri')) && /Falta receber nesta obra: R\$\s5\.900/.test(await w.innerText('.hoje')), 'a obra abre com as 5 etapas e o que falta receber', t8.slice(0, 200)); await wmede('obra'); await foto(w, 'e6-o2-obra');
    await w.click('.pri'); await w.waitForSelector('#obr-msg'); const m81 = await w.innerText('#obr-msg');
    v(/Oi, Vera! Terminei a etapa 1 \(Demolição\) de Banheiro da Dona Vera\.\nEtapa 1 de 5: R\$\s800\.\nMeu Pix: lu@exemplo\.com \(Lu Servicos\)/.test(m81) && /wa\.me\/5511955554444/.test(await w.getAttribute('a.pri', 'href')) && /falta receber R\$\s5\.100/.test(await ws()), 'cobrar a etapa: mensagem pronta com o valor e o Pix, para o WhatsApp da cliente', m81);
    await w.evaluate(() => { const a = document.querySelector('a.pri'); a.removeAttribute('href'); a.click(); }); await w.waitForSelector('[data-a=obrRecebi]');
    let cb8 = (await tem('cob')).filter(x => x.prof === 'pedreiro'); v(cb8.length === 1 && cb8[0].valor === 80000 && !cb8[0].pago && /Banheiro da Dona Vera · etapa 1: Demolição/.test(cb8[0].motivo) && /cobrada, falta receber/.test(await ws()) && /Recebi a etapa 1/.test(await w.innerText('.pri')), 'mandou a cobrança: a etapa fica cobrada e entra em Receber', cb8);
    await waba(4); await w.waitForSelector('.mesnav'); v(/A receber/.test(await wc()) && /R\$\s800/.test(await wc()), 'a etapa cobrada aparece em Receber', (await wc()).slice(-400)); await waba(1); await w.waitForSelector('[data-a=obrRecebi]');
    await w.click('[data-a=obrRecebi]'); await w.waitForSelector('[data-a=obrCobrar]'); cb8 = (await tem('cob')).filter(x => x.prof === 'pedreiro'); t8 = await wc();
    v(cb8.length === 1 && cb8[0].pago === true && cb8[0].pagoDia === '2026-12-30' && /Etapa 2 de 5/.test(await wn()) && /Recebido R\$\s800 de R\$\s5\.900/.test(t8) && /14%/.test(t8) && (await w.$$('.etapa.ok')).length === 1, 'Recebi: a etapa fica paga, a barra anda e a etapa 2 vira a de agora', t8.slice(0, 200));
    // fotos da etapa: guardadas só no aparelho, entram na mensagem e dá para apagar
    await w.click('.etapa.agora'); await w.waitForSelector('.ft.mais'); const png8 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP8z4APMOGVHbHSAEEsAROxCnMTAAAAAElFTkSuQmCC', 'base64');
    for (let k = 0; k < 2; k++) { await w.setInputFiles('.obr-arq', { name: 'f' + k + '.png', mimeType: 'image/png', buffer: png8 }); await w.waitForFunction(n => document.querySelectorAll('.ft[data-a=obrFoto]').length === n, k + 1, { timeout: 8000 }); }
    await w.fill('#obr-feito', 'tubulação nova e registro'); await w.press('#obr-feito', 'Tab'); v(/Fotografe só a obra, sem pessoas/.test(await wc()) && /ficam neste aparelho e dá para apagar/.test(await wc()), 'a tela das fotos diz que é só a obra, que ficam no aparelho e que dá para apagar'); await wmede('etapa com fotos'); await foto(w, 'e6-o3-etapa');
    await w.click('.pri'); await w.waitForSelector('#obr-msg'); const m82 = await w.innerText('#obr-msg');
    v(/Terminei a etapa 2 \(Hidráulica\)/.test(m82) && /Seguem 2 fotos de como ficou\./.test(m82) && /Feito: tubulação nova e registro\./.test(m82) && /Etapa 2 de 5: R\$\s1\.200/.test(m82) && (await w.$$('.fotos.peqs .ft')).length === 2 && /Quando Vera pagar/.test(await wc()), 'a cobrança da etapa leva as fotos e o que foi feito', m82); await wmede('cobrar a etapa'); await foto(w, 'e6-o4-cobrar');
    await w.click('.volta'); await w.waitForSelector('.etapas'); v((await w.$$('.etapa.agora .mini')).length === 2 && /com as fotos/.test(await w.innerText('.pri')), 'a obra mostra as fotos da etapa de agora'); await foto(w, 'e6-o5-obra-fotos');
    await waba(2); await w.waitForSelector('.fotos'); v(/^2$/.test(await wn()) && /só neste aparelho/.test(await ws()) && (await w.$$('.ft[data-a=obrFoto]')).length === 2, 'a aba Fotos junta as fotos da obra, etapa por etapa'); await wmede('fotos da obra'); await foto(w, 'e6-o6-fotos');
    await w.click('.ft[data-a=obrFoto]'); await w.waitForSelector('.fotona'); await w.click('[data-a=obrFotoApagar]'); await w.click('[data-a=obrFotoApagarSim]'); await w.waitForFunction(() => document.querySelectorAll('.ft[data-a=obrFoto]').length === 1, null, { timeout: 8000 });
    const ob8 = await tem('obra'), cru8 = await w.evaluate(() => localStorage.getItem('lectnexbusiness.itens.v1'));
    v(ob8.length === 1 && ob8[0].etapas.length === 5 && ob8[0].etapas[0].s === 2 && ob8[0].etapas[1].feito === 'tubulação nova e registro' && !/blob:|data:image|"fotos?"/.test(cru8), 'a foto apagada some; a obra guarda as etapas, e nenhuma foto vai para os registros', ob8);
    await waba(4); await waba(5); await waba(1); await w.waitForSelector('.etapas');
    // --- marmita: os pedidos de amanhã viram a lista de compras
    await wtrocar('marmita'); await w.waitForSelector('#mar-n0'); v(/Dois minutos/.test(await wn()) && !/exemplo/i.test(await w.innerText('.topo')), 'marmita: abre pedindo os pratos e o preço'); await wmede('começo da marmita'); await foto(w, 'e6-m1-comeco');
    await w.fill('#mar-n0', 'Frango grelhado'); await w.fill('#mar-v0', '18'); await w.fill('#mar-n1', 'Carne de panela'); await w.fill('#mar-v1', '18'); await w.fill('#mar-n2', 'Vegetariana'); await w.fill('#mar-v2', '18'); await w.click('.pri'); await w.waitForSelector('[data-a=marNovo]');
    const ped8 = async (nm, q, conta, busca) => { await w.click('[data-a=marNovo]'); await w.waitForSelector('#mar-nome'); await w.fill('#mar-nome', nm); for (let i = 0; i < 3; i++) for (let k = 0; k < q[i]; k++) await w.click(`.passo:nth-of-type(${i + 1}) [data-d="1"]`); if (conta) await w.click('[data-k=pago][data-v=c]'); if (busca) await w.click('[data-k=entrega][data-v=b]'); };
    await ped8('Dona Cida', [2, 0, 1], true); v(/Guardar o pedido · R\$\s54/.test(await w.innerText('.pri')), 'o pedido soma sozinho: 3 marmitas, R$ 54'); await wmede('anotar pedido'); await foto(w, 'e6-m2-pedido'); await w.click('.pri'); await w.waitForSelector('[data-a=marNovo]');
    await ped8('Seu João', [10, 6, 0], false, true); await w.click('.pri'); await w.waitForSelector('[data-a=marNovo]'); await ped8('Escritório Lima', [10, 5, 4], true); await w.click('.pri'); await w.waitForSelector('[data-a=marNovo]');
    t8 = await wc(); v(/^38$/.test(await wn()) && /marmitas · fecha às 20:00/.test(await ws()) && /Dona Cida/.test(t8) && /Escritório Lima/.test(t8) && /Abrir a lista de compras/.test(await w.innerText('.pri')), 'os pedidos de amanhã somam 38 marmitas', t8.slice(0, 300)); await wmede('pedidos de amanhã'); await foto(w, 'e6-m3-pedidos');
    const pd8 = await tem('ped'), cc8 = (await tem('cob')).filter(x => x.prof === 'marmita');
    v(pd8.length === 3 && pd8.every(x => x.dia === '2026-12-31') && cc8.length === 2 && cc8.some(x => x.nome === 'Dona Cida' && x.valor === 5400 && x.conta === 1) && cc8.some(x => x.nome === 'Escritório Lima' && x.valor === 34200), 'pedido "na conta" vira uma conta só por cliente, em aberto', cc8);
    await waba(3); await w.click('[data-a=carAbrir] >> nth=0'); await w.waitForSelector('#car-n0'); await w.fill('#car-n0', 'Frango, peito'); await w.fill('#car-q0', '200'); await w.fill('#car-p0', '22'); await w.fill('#car-n1', 'Legumes'); await w.fill('#car-q1', '80'); await w.fill('#car-p1', '8'); await wmede('prato com ingredientes'); await foto(w, 'e6-m4-prato'); await w.click('.pri'); await w.waitForSelector('[data-a=carNovo]');
    await w.click('[data-a=carAbrir] >> nth=1'); await w.waitForSelector('#car-n0'); await w.fill('#car-n0', 'Carne, acém'); await w.fill('#car-q0', '200'); await w.fill('#car-p0', '30'); await w.click('.pri'); await w.waitForSelector('[data-a=carNovo]');
    await w.click('[data-a=carAbrir][data-id=base]'); await w.waitForSelector('#car-n0'); await w.fill('#car-n0', 'Arroz e feijão'); await w.fill('#car-q0', '250'); await w.fill('#car-p0', '7'); await w.fill('#car-n1', 'Embalagem'); await w.click('[data-a=carUn][data-i="1"]'); await w.fill('#car-q1', '1'); await w.fill('#car-p1', '0,90'); await w.click('.pri'); await w.waitForSelector('[data-a=carNovo]');
    v(/custo R\$\s/.test(await wc()) && /sobra R\$\s/.test(await wc()), 'o cardápio mostra o custo e quanto sobra por marmita', (await wc()).slice(0, 300)); await wmede('cardápio'); await foto(w, 'e6-m5-cardapio');
    await waba(2); await w.waitForSelector('[data-a=marTenho]'); t8 = await wc(); const zap8 = decodeURIComponent(await w.getAttribute('a.pri', 'href'));
    v(/Compras para 38 marmitas/.test(await w.innerText('.rot')) && /R\$\s278/.test(await wn()) && /R\$\s7,30 por marmita · você vende a R\$\s18,00/.test(await ws()) && /Frango, peito/.test(t8) && /4,4 kg/.test(t8) && /9,5 kg/.test(t8) && /38 un/.test(t8) && /Frango, peito/.test(zap8) && /Embalagem/.test(zap8), 'as compras saem dos pedidos: peso de cada item, custo e custo por marmita', [await wn(), await ws(), t8.slice(0, 300)]);
    await w.click('[data-a=marTenho] >> nth=1'); v(/R\$\s2\d\d/.test(await wn()) && !/R\$\s278/.test(await wn()), 'marcar "já tenho" tira o item da conta das compras', await wn()); await wmede('lista de compras'); await foto(w, 'e6-m6-compras');
    // pedido de hoje, pago: entra sozinho no fechar o dia
    await waba(1); await w.click('[data-a=marQuando][data-q="0"]'); await ped8('Balcão', [1, 1, 0]); await w.click('.pri'); await w.waitForSelector('[data-a=marNovo]');
    await waba(4); await w.waitForSelector('.mesnav'); await w.click('.pri'); await w.waitForSelector('#din-ent');
    v(await w.inputValue('#din-ent') === '36' && await w.inputValue('#din-qtd') === '2' && /2 marmitas dos pedidos/.test(await wc()), 'fechar o dia já vem com as marmitas pagas de hoje', [await w.inputValue('#din-ent'), await w.inputValue('#din-qtd')]); await waba(1);
    // --- roupas: sacola para provar, com a lista aceita pela cliente
    await wtrocar('roupas'); await w.waitForSelector('[data-a=sacMontar]'); v(/Montar sacola/.test(await w.innerText('.pri')) && !/exemplo/i.test(await w.innerText('.topo')), 'roupas: abre nas sacolas, sem exemplo'); await wmede('sacolas, vazio'); await foto(w, 'e6-r1-vazio');
    await waba(3); for (const [n, tm, vl] of [['Vestido midi floral', 'M', '129'], ['Calça wide preta', '38', '119'], ['Blusa de tricô', 'P', '79']]) { await w.click('[data-a=pecNova]'); await w.waitForSelector('#pec-nome'); await w.fill('#pec-nome', n); await w.fill('#pec-tam', tm); await w.fill('#pec-valor', vl); await w.click('.pri'); await w.waitForSelector('[data-a=pecNova]'); }
    v((await tem('peca')).length === 3 && /Vestido midi floral/.test(await wc()), 'as peças ficam guardadas com tamanho e preço'); await wmede('peças'); await foto(w, 'e6-r2-pecas'); await waba(1);
    await w.click('[data-a=sacMontar]'); await w.waitForSelector('#sac-nome'); await w.fill('#sac-nome', 'Ana Paula'); await w.fill('#sac-tel', '11977776666'); for (let i = 0; i < 3; i++) await w.click('[data-a=sacPoe]');
    await w.fill('#sac-pn', 'Saia jeans'); await w.fill('#sac-pt', '38'); await w.fill('#sac-pv', '89'); await w.press('#sac-pv', 'Enter'); await w.waitForTimeout(150); await wmede('montar sacola'); await foto(w, 'e6-r3-montar');
    await w.click('.pri'); await w.waitForSelector('#comb-msg', { timeout: 8000 }); const msg9 = await w.innerText('#comb-msg');
    v(/Oi, Ana! Segue a lista da sua sacola para provar, com 4 peças, para devolver até sábado, 02\/01\./.test(msg9) && /#c=/.test(msg9) && /Vestido midi floral/.test(await wc()), 'a sacola vira uma lista com link para a cliente aceitar', msg9); await foto(w, 'e6-r4-lista');
    await w.click('.volta'); await w.waitForSelector('.sac'); const pc9 = await tem('peca'), sc9 = await tem('sac');
    v(/R\$\s416/.test(await wn()) && /1 sacola · 4 peças/.test(await ws()) && sc9.length === 1 && sc9[0].pecas.length === 4 && !!sc9[0].comb && pc9.length === 4 && pc9.every(x => x.st === 'r'), 'na rua para provar: R$ 416 em 1 sacola, e as 4 peças saem do estoque', [await wn(), await ws()]); await wmede('sacolas na rua'); await foto(w, 'e6-r5-na-rua');
    // tudo isso sobe para a conta; as fotos não
    await w.waitForTimeout(3300); const banco8 = await w.evaluate(async () => (await window.supabase.createClient().from('business_itens').select('*')).data.map(x => x.tipo));
    v(['planta', 'obra', 'ped', 'peca', 'sac', 'fer', 'cob', 'comb'].every(tp => banco8.includes(tp)) && !banco8.some(tp => /foto/.test(tp)), 'plantas, obras, pedidos, peças e sacolas sobem para a conta; foto nenhuma sobe', [...new Set(banco8)]);
    await w.click('.prof'); await w.waitForSelector('[data-a=baixar]'); const [dl8] = await Promise.all([w.waitForEvent('download'), w.click('[data-a=baixar]')]); const arq8 = JSON.parse(require('fs').readFileSync(await dl8.path(), 'utf8'));
    v(['planta', 'obra', 'ped', 'peca', 'sac'].every(tp => arq8.registros.some(r => r.tipo === tp)) && /obra = /.test(arq8.observacao) && /fotos das obras ficam só no aparelho/.test(arq8.observacao) && !/blob:|data:image/.test(JSON.stringify(arq8)), 'baixar meus dados traz as quatro ferramentas e avisa que as fotos ficam no aparelho', arq8.registros.map(r => r.tipo)); await w.click('[data-a=fecha]');
    // quatro dias depois: a sacola venceu; a cliente ficou com duas peças, no fiado
    await w.clock.fastForward(96 * 3600000); await w.reload(); await w.waitForSelector('.sac');
    v(/Ana devolveu: conferir as peças/.test(await w.innerText('.pri')) && /Lembrar/.test(await wc()), 'sacola vencida: o botão vira "conferir as peças" e dá para lembrar a cliente', (await wc()).slice(0, 200)); await wmede('sacola vencida'); await foto(w, 'e6-r6-vencida');
    await w.click('.pri'); await w.waitForSelector('[data-a=sacFV]'); await w.click('[data-a=sacFV][data-v="1"] >> nth=0'); await w.click('[data-a=sacFV][data-v="1"] >> nth=2'); await w.click('[data-a=sacPago][data-p=f]'); await wmede('conferir a sacola'); await foto(w, 'e6-r7-conferir');
    await w.click('.pri'); await w.waitForTimeout(400); const pc10 = await tem('peca'), cb10 = (await tem('cob')).filter(x => x.prof === 'roupas'), sc10 = await tem('sac');
    v(pc10.filter(x => x.st === 'v' && x.pg === 'f').length === 2 && pc10.filter(x => x.st === 'e').length === 2 && cb10.length === 1 && cb10[0].valor === 20800 && cb10[0].nome === 'Ana Paula' && !!sc10[0].fim && sc10[0].fim.total === 20800, 'fechar a sacola: duas peças vendidas no fiado (R$ 208) e duas de volta ao estoque', [pc10.map(x => x.st + x.pg), cb10]);
    await waba(2); v(/Ana Paula/.test(await wc()) && /R\$\s208/.test(await wn()), 'o fiado da sacola aparece em Fiado', (await wc()).slice(0, 200)); await foto(w, 'e6-r8-fiado');
    await waba(4); await w.waitForSelector('.mesnav'); await w.click('.pri'); await w.waitForSelector('#din-ent'); v(await w.inputValue('#din-qtd') === '2' && /2 peças vendidas/.test(await wc()), 'fechar o dia já sabe das 2 peças vendidas hoje', await w.inputValue('#din-qtd'));
    // as fotos continuam no aparelho depois de abrir de novo; apagar tudo leva as fotos junto
    await wtrocar('pedreiro'); await w.waitForSelector('.etapas'); await w.waitForFunction(() => document.querySelectorAll('.etapa.agora .mini').length === 1, null, { timeout: 8000 }).catch(() => { });
    v((await w.$$('.etapa.agora .mini')).length === 1, 'depois de abrir de novo, a foto da etapa continua neste aparelho');
    const conta8 = () => w.evaluate(() => new Promise(ok => { const r = indexedDB.open('lectnexbusiness-fotos'); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains('fotos')) { d.close(); return ok(0); } const q = d.transaction('fotos').objectStore('fotos').count(); q.onsuccess = () => { d.close(); ok(q.result); }; q.onerror = () => { d.close(); ok(-1); }; }; r.onerror = () => ok(-1); }));
    const antes8 = await conta8(); await w.click('.prof'); await w.waitForSelector('[data-a=apagar]'); await w.click('[data-a=apagar]'); await w.click('[data-a=apagarSim]'); await w.waitForSelector('#busca'); await w.waitForTimeout(900);
    v(antes8 === 1 && await conta8() === 0 && await w.evaluate(() => !localStorage.getItem('lectnexbusiness.olho')), 'apagar todos os meus dados apaga também as fotos guardadas neste aparelho', [antes8, await conta8()]);
    await c8.close();
    const [c9, o9] = await novo(); await o9.goto(U('?p=pedreiro')); await o9.waitForSelector('#obr-titulo'); await o9.fill('#obr-titulo', 'Muro'); await o9.fill('#obr-n0', 'Fundação'); await o9.fill('#obr-v0', '900'); await o9.click('.pri'); await o9.waitForSelector('.etapas');
    v(/Etapa 1 de 1/.test(await o9.innerText('.num')) && await o9.evaluate(() => !localStorage.getItem('lectnexbusiness.itens.v1')), 'só olhando (?p=): a obra funciona e nada é gravado'); await c9.close();

    // 8. a entrada pelo menu "Mais" do PRO, ao lado do Fit: só o dono vê
    if (nome !== 'computador') for (const [q, deve] of [['', true], ['&papel=membro', false]]) {
        const [c3, p3] = await novo(); await p3.goto(`${BASE}/index.html?t=${Math.random()}${q}`); await p3.waitForSelector('[data-tb="mais"]', { timeout: 15000 }); await p3.waitForTimeout(700);
        await p3.click('[data-tb="mais"]'); await p3.waitForSelector('#mais-body .mais-fit');
        const tem = await p3.evaluate(() => { const a = document.querySelector('#mais-body .mais-biz'); return a ? a.getAttribute('href') : ''; });
        v(deve ? tem === 'business/' : !tem, deve ? 'menu do PRO: o dono vê a entrada do Business ao lado do Fit' : 'menu do PRO: outro membro não vê a entrada do Business', tem);
        if (deve) await foto(p3, '5-menu-pro'); await c3.close();
    }
    // no computador não existe o "Mais": o Fit fica na barra de cima, e a entrada do Business vai ao lado dele (só o dono vê)
    if (nome === 'computador') for (const [q, deve] of [['', true], ['&papel=membro', false]]) for (const larg of deve ? [1366, 1024, 1440] : [1366]) {
        const [c3, p3] = await novo(); await p3.setViewportSize({ width: larg, height: 768 }); await p3.goto(`${BASE}/index.html?t=${Math.random()}${q}`); await p3.waitForSelector('#areas a[href="fit/"]', { timeout: 15000 }); await p3.waitForTimeout(900);
        const b = await p3.evaluate(() => { const a = document.querySelector('#areas a.area-biz'), f = document.querySelector('#areas a[href="fit/"]'), r = a && a.getBoundingClientRect(), rf = f.getBoundingClientRect(), t = document.querySelector('.topbar');
            return { href: a ? a.getAttribute('href') : '', vis: !!a && r.width > 30 && r.height > 30, aoLado: !!a && f.nextElementSibling === a && Math.abs(r.top - rf.top) < 2, nome: a ? (a.getAttribute('aria-label') || '') + '|' + a.innerText.trim() : '', sobra: Math.max(document.documentElement.scrollWidth - innerWidth, t.scrollWidth - t.clientWidth), lado: (document.querySelector('#side .side-biz') || {}).href || '' }; });
        if (deve) v(b.href === 'business/' && b.vis && b.aoLado && /Lectnex Business/.test(b.nome) && b.sobra <= 0 && (larg < 1440 || /Business$/.test(b.nome)), `PRO no computador (${larg} px): o dono vê a entrada do Business ao lado do Fit, e a barra de cima cabe na largura`, b);
        else v(!b.href && !b.lado, 'PRO no computador: outro membro não vê a entrada do Business', b);
        if (deve && larg === 1366) await foto(p3, '5-menu-pro'); await c3.close();
    }
    await br.close();
}
Promise.all(PERFIS.filter(x => !SO || x[0] === SO).map(perfil)).then(() => { console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
