// Lectnex Business, na prévia: entrada só de quem pode, busca da profissão por apelido, as 13 telas iniciais (largura, leitura,
// contraste, botão do dia à vista), menu, troca de profissão, dados guardados, baixar, apagar e abrir sem internet.
// Dinheiro: fechar o dia em três campos, sobrou de verdade, guardar e meta, corrigir, apagar, outro aparelho e as 13 línguas.
// O relógio começa em 30/12/2026, 10h de Brasília, para o teste dar o mesmo resultado em qualquer dia.
// Uso: node tests/pro/business.cjs http://localhost:8770 [pasta-prints] [computador|android|iphone]
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3], SO = process.argv[4];
// o alto da tela, num texto só: cada profissão tem o seu desenho, sem rótulo, número e linha no mesmo lugar
const alto = async p => (await p.innerText('.faixa')).replace(/\s+/g, ' ').replace(/ ?Pôr a minha(?= |$)/, '').trim();
const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); }, ver = (c, m, d) => c ? ok(m) : erro(m + (d !== undefined ? ': ' + JSON.stringify(d).slice(0, 400) : ''));
const IDS = ['cabeleireiro', 'barbeiro', 'manicure', 'esteticista', 'motorista', 'entregador', 'frete', 'pedreiro', 'eletricista', 'diarista', 'marmita', 'roupas', 'professor'];
const PERFIS = [['computador', 'chromium', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
// profissões em que a ferramenta da tela inicial ainda é exemplo: nenhuma das 13
const EXEMPLO = [];
// as duas em que a faixa de baixo da tela inicial é da própria ferramenta, e não o "Hoje"
const FAIXA = { pedreiro: /^Falta receber nesta obra: R\$\s3\.900/, eletricista: /^Hoje: \d+ horas · sobrou R\$\s/ };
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
    const pri = document.querySelector('.pri'), rp = pri && pri.getBoundingClientRect(), tabs = [...document.querySelectorAll('.tabs button')], rt = document.querySelector('.tabs') && document.querySelector('.tabs').getBoundingClientRect(), chao = rt && rt.top > innerHeight / 2 ? rt.top : innerHeight;   // no celular, atrás do menu não vale como à vista
    return { sobra: document.documentElement.scrollWidth - innerWidth, ruim: (document.body.innerText.match(/undefined|NaN|\bnull\b|Infinity|\[object/) || [])[0] || '', tabs: tabs.map(b => b.innerText.trim()),
        baixo: tabs.filter(b => b.getBoundingClientRect().height < 44).length + [...document.querySelectorAll('.sec,.pm button,.prof')].filter(b => b.getBoundingClientRect().height < 32).length,
        priVisivel: !!rp && rp.top >= 0 && rp.bottom <= chao + 1 && rp.height >= 48, fracos: [...new Set(fracos)].slice(0, 8), num: (document.querySelector('.num') || {}).innerText };
};

async function perfil([nome, motor, opt]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit' || !/Executable doesn't exist/.test(e.message)) throw e; console.log('AVISO iphone: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); opt = Object.assign({}, opt, { defaultBrowserType: undefined }); motor = 'chromium'; }
    const v = (x, m, d) => ver(x, `${nome}: ${m}`, d);
    const novo = async (semente, hora = '10:00') => { const c = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', acceptDownloads: true }, opt)); if (semente) await c.addInitScript(semente); c.setDefaultTimeout(6000); const p = await c.newPage(); await p.clock.install({ time: new Date(hora.length > 5 ? hora : `2026-12-30T${hora}:00-03:00`) }); p.on('pageerror', e => erro(`${nome}: erro na página: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) erro(`${nome}: console: ${m.text()}`); }); return [c, p]; };
    const foto = async (p, n) => { if (!OUT) return; await p.waitForTimeout(350); await p.evaluate(() => document.querySelectorAll('.aviso').forEach(x => x.remove())); await p.screenshot({ path: `${OUT}/${nome}-${n}.png` }); };
    const txt = p => p.evaluate(() => document.body.innerText);

    // 19 a 21. PRÉVIA das três funções novas: "Para hoje" na tela inicial, "Falar" e o link para o cliente marcar pelo WhatsApp
    {
    const SEM19 = ativa => {
      const itens = {}; const poe = (id, tipo, prof, d) => { itens[id] = { id, tipo, apagado: false, sujo: 1, dados: Object.assign({ id, prof, upd: 1 }, d) }; };
      const m = (prof, id, dia, hora, nome, oque, valor, st, x) => poe('marc-' + prof + id, 'marc', prof, Object.assign({ dia, hora, min: prof === 'diarista' ? 480 : 60, nome, tel: '11911110000', oque, local: '', valor, st: st || '', pago: st === 'feito', cob: '' }, x));
      const C = 'cabeleireiro';
      m(C, 1, '2026-12-30', '14:00', 'Marina Alves', 'Raiz e mechas', 28000); m(C, 2, '2026-12-30', '16:00', 'Bia Lima', 'Escova', 8000);
      m(C, 3, '2026-12-31', '09:00', 'Carla Dias', 'Corte', 9000); m(C, 4, '2026-12-31', '11:00', 'Duda Reis', 'Escova', 8000);
      m(C, 5, '2026-11-15', '10:00', 'Paula Souza', 'Corte', 9000, 'feito'); m(C, 6, '2026-12-29', '10:00', 'Rita Melo', 'Escova', 8000, 'feito'); m(C, 7, '2026-12-29', '15:00', 'Lia Costa', 'Corte', 9000, 'feito');
      m(C, 8, '2026-12-10', '10:00', 'Bia Lima', 'Escova', 8000, 'feito'); m(C, 9, '2026-12-03', '10:00', 'Carla Dias', 'Escova', 8000, 'feito');
      poe('cob-1', 'cob', C, { nome: 'Vera Nunes', tel: '11922220000', valor: 18000, motivo: 'mechas', dia: '2026-12-22', pago: false, pagoDia: '' });
      poe('cob-2', 'cob', C, { nome: 'Gabi', tel: '', valor: 5000, motivo: 'escova', dia: '2026-12-29', pago: false, pagoDia: '' });   // de ontem: ainda é cedo para cobrar
      poe('cor-1', 'cor', C, { nome: 'Joana Prado', tel: '11933330000', tons: [{ t: '7.1', g: 40 }], ox: 20, oxml: 60, age: 35, sem: 5, dia: '2026-11-24', ini: 0 });
      poe('doc-1', 'doc', C, { nome: 'Alvará', vence: '2027-01-04' }); poe('doc-2', 'doc', C, { nome: 'Seguro', vence: '2027-06-30' });
      poe('sac-1', 'sac', 'roupas', { nome: 'Lu Prado', tel: '11944440000', pecas: [], volta: '2026-12-29', comb: '', fim: null }); poe('cob-r', 'cob', 'roupas', { nome: 'Nanda Reis', tel: '11944441111', valor: 12900, motivo: 'vestido', dia: '2026-12-20', pago: false, pagoDia: '' });
      poe('fer-marmita', 'fer', 'marmita', { pratos: [{ id: 'p1', nome: 'Frango grelhado', valor: 1800, ing: [] }], base: [] });
      poe('ped-1', 'ped', 'marmita', { dia: '2026-12-31', nome: 'Dona Cida', tel: '', itens: [['p1', 7]], total: 12600, entrega: 'e', pago: 'p', cob: '' });
      poe('obra-1', 'obra', 'pedreiro', { titulo: 'Banheiro da Vera', nome: 'Vera', tel: '', etapas: [{ id: 'e1', n: 'Demolição', v: 80000, s: 0, cob: '', feito: '' }] });
      poe('mat-1', 'mat', 'pedreiro', { obra: 'obra-1', nome: 'Cimento', qtd: '10 sacos', valor: 0, st: 0, quem: '', cob: '' }); poe('mat-2', 'mat', 'pedreiro', { obra: 'obra-1', nome: 'Areia', qtd: '1 m', valor: 0, st: 0, quem: '', cob: '' });
      poe('pac-1', 'pac', 'professor', { nome: 'Léo Dias', tel: '11955550000', n: 4, valor: 32000, dia: '2026-12-01', pago: true, cob: '' });
      [['2026-12-08', 1], ['2026-12-15', 2], ['2026-12-22', 3]].forEach(x => m('professor', x[1], x[0], '16:00', 'Léo Dias', 'Matemática', 0, 'feito'));
      poe('fila-1', 'fila', 'barbeiro', { dia: '2026-12-02', nome: 'Tiago', oque: 'Corte', valor: 4000, st: 'feito' }); poe('cli-b1', 'cli', 'barbeiro', { nome: 'Tiago', tel: '11966660000', obs: '' });
      m('diarista', 1, '2027-01-04', '08:00', 'Casa da Sônia', 'Diária completa', 18000); m('diarista', 2, '2026-12-22', '08:00', 'Casa da Lia', 'Diária completa', 18000, 'feito');
      if (!localStorage.getItem('lectnexbusiness.v2')) { localStorage.setItem('lectnexbusiness.v2', JSON.stringify({ v: 2, upd: 1, profs: ativa === 'cabeleireiro' ? ['cabeleireiro', 'barbeiro'] : [ativa], ativa, din: { cabeleireiro: { imp: 8000, man: 20000, dias: 22, meta: 400000 } }, pix: { chave: 'ana@studio.com.br', nome: 'ANA STUDIO', cidade: 'SAO PAULO' }, assina: 'Studio da Ana' }));
        localStorage.setItem('lectnexbusiness.itens.v1', JSON.stringify({ puxado: 0, itens })); }
    };
    const semente = (ativa, voz) => `try { (${SEM19})(${JSON.stringify(ativa)}); } catch (e) {}` + (voz === undefined ? '' : voz ? `window.SpeechRecognition = function () { this.start = () => Promise.resolve().then(() => { this.onresult({ results: [[{ transcript: ${JSON.stringify(voz)} }]] }); this.onend(); }); this.stop = () => {}; };` : 'try { delete window.SpeechRecognition; } catch (e) {} window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined;');
    const util = p => ({ n: () => p.innerText('.num'), s: () => p.innerText('.sub'), r: () => p.innerText('.rot'), c: async () => (await p.innerText('.corpo')).replace(/\s+/g, ' '),
      av: async re => { await p.waitForFunction(x => [...document.querySelectorAll('.aviso')].some(a => new RegExp(x).test(a.innerText)), re.source, { timeout: 6000 }); await p.evaluate(() => document.querySelectorAll('.aviso').forEach(x => x.remove())); },
      mede: async rot => { const k = await p.evaluate(medir); v(k.sobra <= 1 && !k.ruim && k.priVisivel && !k.fracos.length && !k.baixo, rot + ': cabe na largura, botão principal à vista e letras com contraste', [k.sobra, k.ruim, k.priVisivel, k.fracos, k.baixo]); },
      tem: tipo => p.evaluate(t => Object.values(JSON.parse(localStorage.getItem('lectnexbusiness.itens.v1') || '{"itens":{}}').itens).filter(x => x.tipo === t && !x.apagado).map(x => x.dados), tipo),
      semLink: () => p.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('a[href^="https://wa.me"]')) e.preventDefault(); }, true)) });
    const dec = async (p, s) => decodeURIComponent(await p.getAttribute(s, 'href'));

    // 46. OS CARTÕES DO WHATSAPP de marcar horário e do Combinado: etiquetas e imagem de cada profissão, o endereço que o app monta e os links antigos
    {
    const [cc, k] = await novo(semente('diarista', '')), raiz = new URL(BASE).origin; await k.goto(U()); await k.waitForSelector('.tabs');
    const lista = await k.evaluate(() => { const C = { marcar: ['cabeleireiro', 'manicure', 'esteticista', 'professor', 'diarista'], combinado: [], orcamento: [] }; window.LX_FICHAS.forEach(f => C[f.comb.um === 'orçamento' ? 'orcamento' : 'combinado'].push(f.id)); return C; });
    v(lista.combinado.length === 18 && lista.orcamento.length === 8, 'cartões: 18 profissões mandam combinado e 8 mandam orçamento', lista);
    const tit = { marcar: /^(Horário|Dia) para /, combinado: /^(Combinado d|Regras do)/, orcamento: /^Orçamento d/ };
    if (nome === 'android') for (const pasta of Object.keys(lista)) await Promise.all(lista[pasta].map(async id => {
      const rp = await k.request.get(`${raiz}/${pasta}/${id}/`), h = await rp.text(), og = x => (h.match(new RegExp('<meta property="og:' + x + '" content="([^"]*)"')) || [])[1] || '', arq = (pasta === 'marcar' ? 'marcar-' : 'combinado-') + id + '.jpg', img = og('image');
      v(rp.ok() && h.indexOf('og:image:alt') > 0 && h.indexOf('og:image:alt') < h.indexOf('</head>') && tit[pasta].test(og('title')) && og('title').length <= 40 && /^Toque para .{10,40}\.$/.test(og('description')) && og('url') === `https://lectnex.com.br/${pasta}/${id}/` && img.startsWith(`https://lectnex.com.br/assets/og/business/${arq}?v=`) && /noindex/.test(h) && !/R\$|Lectnex PRO/.test(h), `cartão, ${pasta}/${id}: título, texto e imagem, sem nome nem valor`, [rp.status(), og('title'), og('description'), og('url'), img]);
      const im = await k.request.get(raiz + new URL(img || raiz).pathname), b = await im.body(); let w = 0, a = 0; for (let i = 2; i < b.length - 9;) { const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xC0 && m <= 0xC2) { a = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; } i += 2 + n; } v(im.ok() && w === 1200 && a === 630 && b.length < 300000, `cartão, ${pasta}/${id}: a imagem abre, tem 1200 por 630 e é leve`, [im.status(), w, a, b.length]); }));
    // o código curto vai e volta igual, nas pontas também
    v(await k.evaluate(() => ['00000000-0000-4000-8000-000000000001', 'ffffffff-ffff-4fff-bfff-ffffffffffff', ...Array.from({ length: 200 }, () => crypto.randomUUID())].every(x => { const c = window.LX_CODIGO.curto(x); return /^[0-9A-Za-z]{22}$/.test(c) && window.LX_CODIGO.longo(c) === x; })), 'cartões: o código curto volta sempre ao código do banco');
    // as duas telas do cliente, pelo endereço curto e pelo antigo, em cada profissão. A resposta do banco é de exemplo
    const ID = '7c4beab1-482d-1058-8bcc-91fd9b8260ee', C22 = await k.evaluate(x => window.LX_CODIGO.curto(x), ID), dd = {}; for (let i = 1; i < 6; i++) dd['2026-12-3' + i] = [[540, 1080]];
    await cc.clock.install({ time: new Date('2026-12-30T10:00:00-03:00') }); const abreCli = async (url, prof, tela) => { const g = await cc.newPage(); g.on('pageerror', e => erro(`${nome}: ${prof}: erro na página do cliente: ${e.message}`)); g.on('response', x => { if (x.status() > 399) erro(`${nome}: ${prof}: ${x.status()} ${x.url()}`); });
      await g.addInitScript(([prof, tela, dias]) => { window.pediu = [];   // tudo dentro da página: uma ponte com o teste às vezes não fica pronta a tempo no Safari
        Object.defineProperty(window, 'supabase', { configurable: true, get: () => ({ createClient: () => ({ rpc: async (n, a) => { window.pediu.push(n + ' ' + a.p_id); return { data: tela === 'marcar' ? { ativo: true, ocupados: [], dados: { v: 1, prof, de: 'Negócio de exemplo', tel: '11977776666', um: prof === 'diarista' ? 'dia' : 'horário', modo: prof === 'diarista' ? 'dia' : 'hora', srv: [['Serviço', 60, 5000], ['Outro', 60, 7000]], dias, passo: 30, antes: 120 } } : { versao: 1, atual: true, dados: { prof, de: 'Negócio de exemplo', para: 'Ana', titulo: 'Exemplo', um: 'combinado', itens: [['Item', 5000]], total: 5000 } } }; } }) }), set: () => { } }); }, [prof, tela, dd]);
      await g.goto(url); await g.waitForSelector('.app,.cheia h1'); await g.waitForTimeout(150); return [g, await g.evaluate(() => window.pediu), (await g.innerText('body')).replace(/\s+/g, ' '), await g.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--cor').trim())]; };
    const fila = Object.keys(lista).flatMap(pasta => lista[pasta].map(id => [pasta, id])), anda = async () => { for (let x; (x = fila.shift());) { const [pasta, id] = x, tela = pasta === 'marcar' ? 'marcar' : 'combinado', cor = [];
      for (const [q, u] of [['curto', `${raiz}/${pasta}/${id}/#${C22}`], ['antigo', U(tela + (tela === 'marcar' ? '/#l=' : '/#c=') + ID)]]) { const [g, pd, t, c] = await abreCli(u, id, tela); cor.push(c); v(pd.length === 1 && pd[0].endsWith(' ' + ID) && /Negócio de exemplo/.test(t) && /R\$\s50/.test(t) && g.url() === u, `${pasta}/${id}: o endereço ${q} abre a tela certa`, [pd, t.slice(0, 120), g.url()]); if (q === 'curto') { const m = await g.evaluate(medir); v(m.sobra <= 1 && !m.ruim, `${pasta}/${id}: a tela cabe na largura`, [m.sobra, m.ruim]); const de = await g.evaluate(() => { const e = [...document.querySelectorAll('.topo .marca span,.num')].find(x => /Negócio de exemplo/.test(x.innerText)), r = e && e.getBoundingClientRect(); return e ? [parseFloat(getComputedStyle(e).fontSize), Math.round(r.width), Math.round(r.height)] : []; }); v(de[0] >= 17 && de[1] > 60 && de[2] > 15, `${pasta}/${id}: o nome de quem mandou aparece na tela`, de); } await g.close(); }
      v(cor[0] && cor[0] === cor[1], `${pasta}/${id}: a mesma cor nos dois endereços`, cor); } }; await Promise.all([anda(), anda(), anda()]);
    for (const q of ['marcar/diarista/', 'combinado/diarista/#abc', 'orcamento/frete/#zzzzzzzzzzzzzzzzzzzzzz']) { const [g, pd, t] = await abreCli(`${raiz}/${q}`, 'diarista', 'x'); v(!pd.length && /Link incompleto Volte ao WhatsApp e toque no endereço escrito/.test(t), `endereço curto sem o código certo (${q}): explica o que fazer`, t); await g.close(); }
    await cc.close();
    }

    }

    await br.close();
}
Promise.all(PERFIS.filter(x => !SO || x[0] === SO).map(perfil)).then(() => { console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
