/* Lectnex Business · CONTAS DO MÊS e o painel da aba Dinheiro (prévia: barbeiro, pedreiro e confeitaria).
   Uma conta é um registro 'conta': {prof, nome, valor, dia: 1 a 31, de: 'AAAA-MM', ate: '' ou 'AAAA-MM', gua, pagos: {'AAAA-MM': {dia, v, antes, som}}, sep: 'AAAA-MM'}.
   gua = o valor já está no que a pessoa guarda por dia (imposto, INSS, manutenção): pagar não vira gasto outra vez.
   Pagou: entra no gasto daquele dia, uma vez só. Dia ainda aberto: o fechar o dia já vem preenchido. Dia já fechado: soma nele (som = 1).
   antes = a pessoa disse que já tinha pago quando anotou a conta: não mexe em nenhum dia.
   O app só anota: não paga, não separa nem movimenta dinheiro. Nenhum número de boleto, de conta ou de banco é pedido. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, D = L.mods.dinheiro, {fmt, lerDin, txtDin, hoje, deISO, iso, p2, sobra, idDia, guarda} = D.u, {campo, apagarBloco, so, novoId, doProf, ESTADOS, ddmm} = L.mods.receber.u;
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const esteMes = () => hoje().slice(0, 7), nDias = m => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(), mesAnt = m => iso(new Date(+m.slice(0, 4), +m.slice(5) - 2, 1)).slice(0, 7), nomeMes = m => MES[+m.slice(5) - 1];
const faltam = d => Math.round((deISO(d) - deISO(hoje())) / 864e5);
const st = () => ui.cta || (ui.cta = {tela: '', id: null, form: null, apagar: false});
ESTADOS.cta = () => ui.cta;

/* ---------- as contas de um mês ---------- */
const todas = f => doProf('conta', f).filter(c => c.nome && c.valor > 0 && c.dia >= 1);
// uma linha por conta e por mês; do mês passado só entra a que ficou sem pagar
function doMes(f, mes) { const um = m => todas(f).filter(c => c.de <= m && (!c.ate || m <= c.ate)).map(c => { const pg = (c.pagos || {})[m]; return {id: c.id, nome: c.nome, v: pg ? pg.v : c.valor, mes: m, vence: m + '-' + p2(Math.min(c.dia, nDias(m))), pago: pg ? pg.dia || '' : null, gua: !!c.gua, sep: c.sep === m}; });
  return um(mesAnt(mes)).filter(x => x.pago === null).concat(um(mes)).sort((a, b) => a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : a.nome < b.nome ? -1 : 1); }
function resumo(f) { const l = doMes(f, esteMes()), pg = l.filter(x => x.pago !== null), ab = l.filter(x => x.pago === null), soma = y => y.reduce((s, x) => s + x.v, 0); return {l, pg, ab, tot: soma(l), pago: soma(pg), falta: soma(ab), prox: ab[0] || null}; }
const quando = x => { const n = faltam(x.vence); return n < -1 ? 'venceu há ' + -n + ' dias' : n === -1 ? 'venceu ontem' : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : 'vence em ' + n + ' dias'; };

/* ---------- a lista e o formulário ---------- */
const SUG = {mecanico: ['Aluguel da oficina', 'Luz', 'Peças', 'Internet'], sobrancelha: ['Aluguel da sala', 'Fios e cola', 'Luz', 'Internet'], pintor: ['Celular', 'Combustível', 'Parcela da ferramenta', 'INSS'], tecnico: ['Aluguel do ponto', 'Internet', 'Luz', 'Peças'], costureira: ['Luz', 'Parcela da máquina', 'Internet', 'Aviamentos'],
  encanador: ['Combustível', 'Celular', 'Parcela da ferramenta', 'INSS'], ar: ['Combustível', 'Parcela da ferramenta', 'Celular', 'INSS'], cuidador: ['INSS', 'Passagem', 'Celular', 'Curso'], cosmeticos: ['Boleto do pedido', 'Celular', 'Internet', 'Sacolas'], personal: ['Academia', 'Registro profissional', 'Celular', 'Internet'],
  barbeiro: ['Aluguel da cadeira', 'Luz', 'Internet', 'Produtos'], pedreiro: ['Aluguel do andaime', 'Parcela da ferramenta', 'Combustível', 'Celular'], confeitaria: ['Gás', 'Luz', 'Internet', 'Embalagens'],
  cabeleireiro: ['Aluguel do salão', 'Luz', 'Água', 'Produtos'], manicure: ['Aluguel do espaço', 'Esmaltes', 'Luz', 'Internet'], esteticista: ['Aluguel da sala', 'Produtos', 'Luz', 'Lavanderia'], motorista: ['Parcela do carro', 'Seguro', 'Celular', 'INSS'],
  entregador: ['Parcela da moto', 'Seguro', 'Celular', 'INSS'], frete: ['Parcela do caminhão', 'Seguro', 'Estacionamento', 'Celular'], eletricista: ['Celular', 'Parcela da ferramenta', 'Combustível', 'INSS'], diarista: ['INSS', 'Passagem', 'Celular', 'Produtos'],
  marmita: ['Gás', 'Luz', 'Embalagens', 'Celular'], roupas: ['Fornecedor', 'Internet', 'Celular', 'Embalagens'], professor: ['Internet', 'Aluguel da sala', 'Material', 'Celular'], salgados: ['Gás', 'Luz', 'Embalagens', 'Óleo'], lanches: ['Aluguel do ponto', 'Gás', 'Luz', 'Maquininha']};
function lista(f) { const r = resumo(f), m = esteMes();
  const lin = x => `<div class="dn-conta"><button class="lin dia" data-a="ctaAbre" data-id="${esc(x.id)}"><span><b>${esc(x.nome)}</b><small>${x.mes < m ? 'de ' + nomeMes(x.mes) + ' · ' : ''}${x.pago !== null ? 'paga' + (x.pago ? ' em ' + ddmm(x.pago) : '') : quando(x) + ' · dia ' + ddmm(x.vence)}${x.sep && x.pago === null ? ' · separado' : ''}</small></span><span class="v">${fmt(x.v)} ›</span></button>${x.pago === null ? `<button class="sec" data-a="ctaPagar" data-id="${esc(x.id)}" data-m="${x.mes}" aria-label="Paguei: ${esc(x.nome)}">Paguei</button>` : ''}</div>`;
  return {compacta: true, faixa: `<button class="volta" data-a="ctaSair">‹ ${esc(f.menu[f.din.tab][0])}</button><p class="rot">Falta pagar em ${nomeMes(m)}</p><p class="num">${fmt(r.falta)}</p><p class="sub">${r.l.length ? 'já pagou ' + fmt(r.pago) + ' de ' + fmt(r.tot) : 'aluguel, luz, parcela: anote uma vez e repete todo mês'}</p>`,
    corpo: `<div class="lado">${r.ab.length || !r.l.length ? `<section class="cartao" aria-label="A pagar"><h2>A pagar</h2>${r.ab.map(lin).join('') || '<p class="peq">Nenhuma conta anotada ainda.</p>'}</section>` : '<section class="cartao" aria-label="A pagar"><p>Tudo pago neste mês.</p></section>'}
      ${r.pg.length ? `<section class="cartao" aria-label="Pagas"><h2>Pagas</h2>${r.pg.map(lin).join('')}</section>` : ''}<p class="peq nota fora">O app só anota. Quem paga é você, no banco ou no boleto.</p></div><div class="acoes"><button class="pri" data-a="ctaNova">Anotar uma conta</button></div>`}; }
const seg = (rot, k, v, ops) => `<div class="campo" role="group" aria-label="${esc(rot)}">${esc(rot)}<div class="seg n2">${ops.map(o => `<button data-a="ctaSeg" data-k="${k}" data-v="${o[0]}"${v === o[0] ? ' class="on" aria-pressed="true"' : ''}>${esc(o[1])}</button>`).join('')}</div></div>`;
function form(f) { const s = st(), fo = s.form, c = s.id ? itens.pega(s.id) : null, m = esteMes(), pg = c && (c.pagos || {})[m];
  return {compacta: true, faixa: `<button class="volta" data-a="ctaLista">‹ Contas do mês</button><p class="rot">${c ? 'Conta' : 'Anotar uma conta'}</p><p class="num txt">${esc(so(fo.nome, 22)) || 'Que conta é?'}</p><p class="sub">${fo.rep === 's' ? 'repete todo mês, sozinha' : 'só neste mês'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A conta">${c ? '' : `<div class="rapido dn-rap">${(SUG[f.id] || ['Aluguel', 'Luz', 'Internet']).map(n => `<button class="sec" data-a="ctaNome" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>`}
      ${campo('cta', 'nome', 'Nome', fo.nome, {txt: 1, ex: 'Luz'})}${campo('cta', 'valor', 'Valor', fo.valor, {modo: 'decimal', ex: '0'})}${campo('cta', 'dia', 'Vence todo dia', fo.dia, {modo: 'numeric', ex: '10', fim: 1, dica: 'só o número do dia, de 1 a 31'})}
      ${seg('Repete?', 'rep', fo.rep, [['s', 'Todo mês'], ['n', 'Só este mês']])}${c ? '' : seg('A de ' + nomeMes(m) + ' já foi paga?', 'paga', fo.paga, [['n', 'Ainda não'], ['s', 'Já paguei']])}
      ${guarda(f) || fo.gua === 's' ? seg('Este valor já está no que você guarda por dia?', 'gua', fo.gua, [['n', 'Não'], ['s', 'Já está']]) + '<p class="peq nota">Se já está (imposto, INSS, manutenção), pagar não desconta de novo.</p>' : ''}
      <p class="peq nota">Não escreva número de boleto nem de conta.</p>${pg ? `<p class="estado">A de ${nomeMes(m)} está paga${pg.dia ? ', em ' + ddmm(pg.dia) : ''}.</p><button class="link" data-a="ctaNaoPaguei" data-id="${esc(c.id)}">Não paguei ainda</button>` : ''}${c ? apagarBloco(s, 'esta conta', 'ctaApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="ctaSalvar">Guardar a conta</button></div>`}; }
const vai = (tela, id, fo, msg) => { const s = st(); s.tela = tela; s.id = id || null; s.form = fo || null; s.apagar = false; ui.ocupado = tela === 'form'; L.render(); topo(); if (msg) L.aviso(msg); };

/* ---------- uma sugestão por vez, com botão ---------- */
const H = () => L.mods.parahoje.u;
const artigo = n => { const p = n.split(' ')[0].toLowerCase(), m = /^.[A-ZÀ-Ú]/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1); return /^(aluguel|boleto|g[aá]s|seguro|imposto|condom[ií]nio|iptu|das|inss|celular|combust[ií]vel)$/.test(p) ? 'o ' + m : /^(luz|[aá]gua|internet|parcela|conta|mensalidade|presta[cç][aã]o|maquininha|energia)$/.test(p) ? 'a ' + m : 'para ' + m; };
function sugere(f) { const r = resumo(f), livre = x => x && !H().adiado(f, x.k) ? x : null;
  const conta = (ate, x) => { if (!x) return null; const n = faltam(x.vence); return n > ate || (x.sep && n >= 0) ? null : {k: 'ct-' + x.id + '-' + x.mes, adia: 1, tit: n < 0 ? 'Pagou ' + artigo(x.nome).replace(/^para /, '') + '?' : 'Separe ' + artigo(x.nome), txt: quando(x).replace(/^v/, 'V') + (n < 0 ? ' e está sem pagar.' : '.'), bt: n < 0 ? 'Já paguei ' + fmt(x.v) : 'Separar ' + fmt(x.v), a: n < 0 ? 'ctaPagar' : 'ctaSeparar', id: x.id, m: x.mes}; };
  const primeira = ate => r.ab.map(x => livre(conta(ate, x))).find(Boolean) || null;
  const obra = () => { const x = f.cara === 'pedreiro' && L.mods.obra.u.cobravel(f); return x ? livre({k: 'et-' + x.o.id + '-' + x.e.id, adia: 7, tit: 'Cobre a etapa ' + x.e.n, txt: x.o.titulo + '. Já ficou pronta? É só mandar.', bt: 'Cobrar ' + fmt(x.e.v), a: 'ctaObra', id: x.o.id, i: x.i}) : null; };
  const preco = () => { const l = f.cara === 'confeitaria' ? L.mods.encomendas.u.subiram(f) : []; return l.map(x => livre({k: 'pr-' + x.id + '-' + x.alvo, adia: 30, tit: x.nome + ' subiu', txt: 'Passe ' + x.prato + ' de ' + fmt(x.valor) + ' para ' + fmt(x.alvo) + ' e sobra o mesmo.', bt: 'Aceitar o novo preço', a: 'recCobrar', i: x.i, id: x.id})).find(Boolean) || null; };
  return primeira(-1) || obra() || preco() || primeira(5); }

/* ---------- a linha do ritmo ---------- */
// pontos: o que já tinha sobrado no fim de cada dia fechado. Cada profissão liga os pontos do seu jeito; os valores são sempre os dos dias.
// o traço do gráfico é de cada uma: degrau de obra, onda de cobertura, reta de giz
const TRACO = {mecanico: 'H', pintor: 'H', encanador: 'H', tecnico: 'H', sobrancelha: 'C', costureira: 'C', ar: 'C', cuidador: 'C', cosmeticos: 'C', pedreiro: 'H', entregador: 'H', frete: 'H', salgados: 'H', confeitaria: 'C', cabeleireiro: 'C', manicure: 'C', esteticista: 'C', motorista: 'C', marmita: 'C', roupas: 'C'};
function grafico(f, mes, dias, meta, ref) {
  const N = nDias(mes), W = 320, H2 = 132, x0 = 6, x1 = 314, y0 = 116, y1 = 30; let ac = 0;
  const pt = [[0, 0]].concat(dias.slice().sort((a, b) => a.dia < b.dia ? -1 : 1).map(d => [+d.dia.slice(8), ac += sobra(d)])); if (pt[pt.length - 1][0] < ref) pt.push([ref, ac]);
  const mx = Math.max(meta, ...pt.map(p => p[1]), 1), mn = Math.min(0, ...pt.map(p => p[1])), X = d => +(x0 + d / N * (x1 - x0)).toFixed(1), Y = v => +(y0 - (v - mn) / (mx - mn) * (y0 - y1)).toFixed(1), q = pt.map(p => [X(p[0]), Y(p[1])]), u = q[q.length - 1];
  const liga = q.slice(1).map((p, i) => { const a = q[i]; if (TRACO[f.cara] === 'H') return 'H' + p[0] + 'V' + p[1]; if (TRACO[f.cara] === 'C') { const m = ((a[0] + p[0]) / 2).toFixed(1); return 'C' + m + ' ' + a[1] + ' ' + m + ' ' + p[1] + ' ' + p[0] + ' ' + p[1]; } return 'L' + p[0] + ' ' + p[1]; }).join('');
  const dia = pt[pt.length - 1][0], acima = f.cara === 'barbeiro' && u[1] > 50, ponta = f.cara === 'confeitaria' ? `<image href="img/confeitaria-dinheiro-cereja.webp" x="${u[0] - 15}" y="${u[1] - 20}" width="31" height="31"/>` : `<circle class="p" cx="${u[0]}" cy="${u[1]}" r="6.5"/>`, ladoD = TRACO[f.cara] === 'H' && u[0] < 255, pos = ladoD ? (u[0] + 10) / W * 100 : Math.max(9, Math.min(91, u[0] / W * 100));   // pedreiro: ao lado, para não cobrir o degrau
  return `<div class="dn-graf" role="img" aria-label="${dia ? 'Até o dia ' + dia + (ac < 0 ? ', faltou ' : ', sobrou ') + fmt(Math.abs(ac)) : 'Nenhum dia fechado'}. A meta do mês é ${fmt(meta)}."><svg viewBox="0 0 ${W} ${H2}" aria-hidden="true"><path class="b" d="M${x0} ${Y(0)}H${x1}"/><path class="m" d="M${x0} ${Y(0)}L${x1} ${Y(meta)}"/>${q.length > 1 ? `<path class="l" d="M${q[0][0]} ${q[0][1]}${liga}"/>${ponta}` : ''}</svg>
    <span class="dn-meta" aria-hidden="true">Meta ${fmt(meta)}</span>${dia ? `<span class="dn-dia${ladoD ? ' lado-d' : ''}" aria-hidden="true" style="left:${pos.toFixed(1)}%;top:${((acima ? u[1] - 27 : ladoD ? u[1] - 4 : u[1] + 10) / H2 * 100).toFixed(1)}%">dia ${dia}</span>` : ''}</div>`;
}
function ritmo(f, d) {
  const {c, mes, dias, total, este, fechouHoje} = d, N = nDias(mes), ref = este ? +hoje().slice(8) - (fechouHoje ? 0 : 1) : N, falta = c.meta - total;
  if (!c.meta) return `<section class="cartao dn-ritmo" aria-label="Ritmo do mês"><h2>Ritmo do mês</h2><p>Diga quanto quer que sobre no mês. Eu mostro se você está no ritmo e quanto falta por dia.</p><button class="sec larga" data-a="dinTela" data-t="guardar">Dizer a minha meta</button></section>`;
  const cal = N - ref, util = c.dias - dias.length, resta = este ? util > 0 ? Math.min(util, cal) : cal : 0;
  const tag = falta <= 0 ? ['ok', 'Meta batida'] : !este ? ['al', 'Não chegou'] : !dias.length ? null : total >= Math.round(c.meta * ref / N) ? ['ok', 'No ritmo'] : ['al', 'Abaixo do ritmo'];
  const n = (rot, v) => `<div><small>${rot}</small><b>${v}</b></div>`;
  return `<section class="cartao dn-ritmo" aria-label="Ritmo do mês"><div class="dn-cab"><h2>Ritmo do mês</h2>${tag ? `<span class="dn-tag ${tag[0]}">${tag[1]}</span>` : ''}</div>${grafico(f, mes, dias, c.meta, dias.length ? ref : 0)}
    <div class="dn-par">${falta > 0 ? n(este ? 'Falta para a meta' : 'Faltou para a meta', fmt(falta)) + (resta > 0 ? n(resta === 1 ? 'No dia que falta' : 'Por dia, em ' + resta + ' dias', fmt(Math.ceil(falta / resta / 100) * 100)) : '') : n('Passou da meta', fmt(-falta))}</div></section>`;
}

/* ---------- o painel: sobrou, ritmo, contas e a sugestão ---------- */
const img = (n, cls) => `<img class="${cls}" src="img/${n}.webp" alt="" decoding="async">`;
// por profissão: [a figura do alto, a da sugestão, quando a conta tem figura própria, qual é]
const FIG = {mecanico: ['dinheiro-chaves-e-engrenagem', 'bateria', /pe[cç]a|[oó]leo|filtro/i, 'filtro-de-oleo'], sobrancelha: ['dinheiro-espelho', 'escovinha-e-pincel', /fio|cola|c[ií]lio|produto|material/i, 'pinca-com-cilios'], pintor: ['dinheiro-latas', 'rolo', /tinta|material|pincel/i, 'pincel'], tecnico: ['dinheiro-chip', 'chave-e-pinca', /pe[cç]a|ferrament|tela/i, 'chave-e-pinca'],
  costureira: ['dinheiro-maquina-de-costura', 'carretel', /tecido|linha|aviament|z[ií]per/i, 'ziper'], encanador: ['dinheiro-torneira', 'registro', /pe[cç]a|ferrament|cano/i, 'chave-grifo'], ar: ['dinheiro-floco', 'unidade-externa', /g[aá]s|aparelho|ferrament/i, 'unidade-externa'], cuidador: ['dinheiro-hortensias', 'xicara', /uniforme|roupa/i, 'cesto-de-roupas'],
  cosmeticos: ['dinheiro-sacola-de-presente', 'pincel-e-batom', /boleto|pedido|produto/i, 'po-compacto'], personal: ['dinheiro-kettlebell', 'garrafa-e-toalha', /academia|material/i, 'halteres'],
  barbeiro: ['dinheiro-poste', 'dinheiro-lampada', /cadeira/i, 'dinheiro-cadeira'], pedreiro: ['dinheiro-tijolos', 'dinheiro-colher', /andaime/i, 'dinheiro-andaime'], confeitaria: ['dinheiro-fatia', 'dinheiro-brigadeiro', /g[aá]s|botij/i, 'dinheiro-botijao'],
  cabeleireiro: ['dinheiro-secador', 'tesoura-e-pente', /tinta|produto|cor/i, 'tinta-vinho'], manicure: ['dinheiro-esmalte', 'tres-esmaltes', /esmalte|produto|material/i, 'lixa-e-alicate'], esteticista: ['dinheiro-pote-de-creme', 'ramo-de-folhas', /produto|creme|toalha|lavand/i, 'toalhas'],
  motorista: ['dinheiro-volante', 'pneu', /pneu/i, 'pneu'], entregador: ['dinheiro-capacete', 'mochila', /mochila|bag|ba[uú]/i, 'mochila'], frete: ['dinheiro-carrinho', 'caixa-aberta', /caixa|embala/i, 'caixa-aberta'], eletricista: ['dinheiro-lampada', 'alicate-e-fio', /disjunt|material|luz/i, 'disjuntor'],
  diarista: ['dinheiro-balde', 'ferro-e-toalhas', /luva|produto|material/i, 'luvas'], marmita: ['dinheiro-panela', 'cesto-de-legumes', /embala|marmit/i, 'pilha-de-marmitas'], roupas: ['dinheiro-arara', 'sacola-coral', /fornec|pe[cç]a|roupa/i, 'vestido'], professor: ['dinheiro-livros-e-maca', 'lapis', /material|livro|papel/i, 'lapis'],
  salgados: ['dinheiro-cone-de-coxinha', 'panela-de-fritura', /[oó]leo|g[aá]s/i, 'panela-de-fritura'], lanches: ['dinheiro-carrinho-de-lanches', 'batata-frita', /p[aã]o|fornec/i, 'pao']};
const figConta = (f, nome) => FIG[f.cara][2].test(nome) ? img(f.cara + '-' + FIG[f.cara][3], 'dn-fig') : `<span class="dn-fig">${svg('nota')}</span>`;
function cartaoContas(f) { const r = resumo(f), x = r.prox;
  if (!r.l.length) return `<section class="cartao dn-contas" aria-label="Contas do mês"><h2>Contas do mês</h2><p>Aluguel, luz, parcela: anote uma vez. Eu mostro o que já pagou e o que vence primeiro.</p><button class="sec larga" data-a="ctaNova">Anotar a primeira conta</button></section>`;
  return `<section class="cartao dn-contas" aria-label="Contas do mês"><div class="dn-cab"><h2>Contas do mês</h2><b class="dn-tot">${fmt(r.tot)}</b></div><div class="dn-barra" role="img" aria-label="${Math.round(r.pago / r.tot * 100)}% pago"><i style="width:${(r.pago / r.tot * 100).toFixed(1)}%"></i></div>
    <p class="dn-pf"><span>Pago ${fmt(r.pago)}</span><span>Falta ${fmt(r.falta)}</span></p><button class="dn-prox" data-a="ctaAbrir">${x ? `${figConta(f, x.nome)}<span class="cr-t"><small>${faltam(x.vence) < 0 ? 'Venceu dia ' + ddmm(x.vence) : 'Vence primeiro: dia ' + +x.vence.slice(8)}${x.sep ? ' · separado' : ''}</small><b>${esc(x.nome)}</b></span><b class="v">${fmt(x.v)}</b>` : `<span class="dn-fig">${svg('nota')}</span><span class="cr-t"><b>Tudo pago neste mês</b><small>ver as contas</small></span><b class="v">›</b>`}</button></section>`; }
function cartaoSugere(f) { const x = sugere(f); return !x ? '' : `<section class="cartao dn-sug" aria-label="Sugestão"><div class="dn-sug-t">${img(f.cara + '-' + FIG[f.cara][1], 'dn-fig')}<span class="cr-t"><b>${esc(x.tit)}</b><small>${esc(x.txt)}</small></span></div>
    <div class="dn-bts"><button class="dn-sim" data-a="${x.a}" data-id="${esc(x.id)}" data-i="${x.i == null ? '' : x.i}" data-m="${x.m || ''}">${esc(x.bt)}</button><button class="sec" data-a="ctaAgoraNao" data-k="${esc(x.k)}" data-d="${x.adia}">Agora não</button></div></section>`; }
// d: {c: a configuração, mes, dias, total, este, fechouHoje, hoje, resto, pri}
function painel(f, d) {
  const soma = k => d.dias.reduce((s, x) => s + (x[k] || 0), 0), gua = soma('gua'), t = fmt(d.total), seta = (c, p) => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
  return {painel: true, faixa: `<section class="dn-sobrou${t.length > 9 ? ' longo' : ''}" aria-label="Sobrou"><p class="rot">Sobrou em ${nomeMes(d.mes)}${d.mes.slice(0, 4) !== hoje().slice(0, 4) ? ' de ' + d.mes.slice(0, 4) : ''}</p><p class="num">${t}</p>${img(f.cara + '-' + FIG[f.cara][0], 'dn-enf')}
      <p class="dn-es"><span>${seta('sobe', 'M12 20V5M5.5 11.5 12 5l6.5 6.5')}Entrou <b>${fmt(soma('ent'))}</b></span><span>${seta('desce', 'M12 4v15M5.5 12.5 12 19l6.5-6.5')}Gastou <b>${fmt(soma('gas'))}</b></span></p>${gua ? `<p class="dn-gua">Guardou <b>${fmt(gua)}</b> para imposto e manutenção</p>` : ''}<p class="sub">${d.dias.length ? d.dias.length + (d.dias.length === 1 ? ' dia fechado' : ' dias fechados') : d.novo ? 'Feche o primeiro dia. Leva menos de 15 segundos.' : 'nenhum dia fechado neste mês'}</p></section>`,
    corpo: `<div class="dn-esq">${ritmo(f, d)}</div><div class="dn-dir">${d.este ? cartaoContas(f) + cartaoSugere(f) : ''}<div class="lado">${d.resto}</div></div><div class="acoes">${d.pri}</div>`};
}

/* ---------- ações ---------- */
let desfazer = null;
const muda = (id, m) => { const c = itens.pega(id); if (c) itens.poe(id, 'conta', Object.assign({}, c, m)); };
Object.assign(A, {
  ctaAbrir: () => { const f = L.ficha(); if (!f.cara) return; if (ui.tab !== f.din.tab) A.tab({dataset: {i: String(f.din.tab)}}); vai('lista'); },
  ctaSair: () => { ui.cta = null; ui.ocupado = false; L.render(); topo(); },
  ctaLista: () => vai('lista'),
  ctaNova: () => { vai('form', null, {nome: '', valor: '', dia: '', rep: 's', paga: 'n', gua: 'n'}); const e = L.$('#cta-nome'); if (e) e.focus({preventScroll: true}); },
  ctaAbre: el => { const c = itens.pega(el.dataset.id); if (c) vai('form', c.id, {nome: c.nome, valor: txtDin(c.valor), dia: String(c.dia), rep: c.ate ? 'n' : 's', gua: c.gua ? 's' : 'n', paga: 'n'}); },
  ctaNome: el => { st().form.nome = el.dataset.n; redesenha(); const e = L.$('#cta-valor'); if (e) e.focus({preventScroll: true}); },
  ctaSeg: el => { const s = st(); if (s.form) { s.form[el.dataset.k] = el.dataset.v; redesenha(); } },
  ctaSalvar: () => { const f = L.ficha(), s = st(), fo = s.form, nome = so(fo.nome, 40), valor = lerDin(fo.valor), dia = /^\d{1,2}$/.test(fo.dia.trim()) ? +fo.dia : 0, m = esteMes(), c = s.id ? itens.pega(s.id) : null, foco = (i, t) => { const e = L.$('#cta-' + i); if (e) e.focus(); L.aviso(t); };
    if (!nome) return foco('nome', 'Diga que conta é.');
    if (/\d{7,}/.test(nome.replace(/[\s.\-\/]/g, ''))) return foco('nome', 'Escreva só o nome, sem número de boleto.');
    if (!valor) return foco('valor', 'Diga o valor da conta.');
    if (dia < 1 || dia > 31) return foco('dia', 'O dia vai de 1 a 31.');
    const id = s.id || novoId('conta', f), base = c || {id, prof: f.id, de: m, pagos: {}, sep: ''};
    itens.poe(id, 'conta', Object.assign({}, base, {nome, valor, dia, gua: fo.gua === 's' ? 1 : 0, ate: fo.rep === 's' ? '' : c && c.ate ? c.ate : m}, !c && fo.paga === 's' ? {pagos: {[m]: {dia: '', v: valor, antes: 1}}} : {}));
    vai('lista', null, null, 'Conta guardada'); },
  // pagou: vira gasto de hoje uma vez só. Dia aberto: entra quando fechar. Dia já fechado: soma agora.
  ctaPagar: el => { const f = L.ficha(), c = itens.pega(el.dataset.id), m = /^\d{4}-\d{2}$/.test(el.dataset.m || '') ? el.dataset.m : esteMes(); if (!c || (c.pagos || {})[m]) return; const som = !c.gua && !!itens.pega(idDia(f, hoje()));
    desfazer = itens.anota(() => { muda(c.id, {pagos: Object.assign({}, c.pagos, {[m]: {dia: hoje(), v: c.valor, som: som ? 1 : 0}})}); if (som) D.lanca(f, hoje(), {ent: 0, gas: c.valor, qtd: 0}); });
    redesenha(); L.aviso(c.nome + ': paga.' + (c.gua ? '' : som ? ' Somei no gasto de hoje.' : ' Entra no gasto de hoje quando fechar o dia.'), 'Desfazer', 'ctaDesfaz', 9000); },
  ctaDesfaz: () => { const l = desfazer; desfazer = null; const ok = l && itens.desfaz(l); redesenha(); L.aviso(ok ? 'Desfeito: a conta voltou para a pagar.' : 'Não deu para desfazer: abra a conta e toque em Não paguei ainda.'); },
  ctaNaoPaguei: el => { const f = L.ficha(), m = esteMes(), c = itens.pega(el.dataset.id), pg = c && (c.pagos || {})[m]; if (!pg) return; const pagos = Object.assign({}, c.pagos), d = pg.dia && itens.pega(idDia(f, pg.dia)); delete pagos[m]; muda(c.id, {pagos});
    const tira = pg.som && d; if (tira) itens.poe(idDia(f, pg.dia), 'dia', Object.assign({}, d, {gas: Math.max(0, d.gas - pg.v)}));
    vai('lista', null, null, 'Voltou para a pagar.' + (tira ? ' Tirei do gasto do dia ' + ddmm(pg.dia) + '.' : d && !pg.antes && !c.gua ? ' Confira o gasto do dia ' + ddmm(pg.dia) + '.' : '')); },
  ctaSeparar: el => { const c = itens.pega(el.dataset.id); if (!c) return; muda(c.id, {sep: el.dataset.m}); redesenha(); L.aviso('Anotado. Deixe ' + fmt(c.valor) + ' à parte: o app não mexe no seu banco.'); },
  ctaObra: el => { const f = L.ficha(), i = f.menu.findIndex(m => m[4] === 'obra'); if (i < 0) return; A.tab({dataset: {i: String(i)}}); L.mods.obra.u.cobra(el.dataset.id, el.dataset.i); },
  ctaAgoraNao: el => { H().adia(L.ficha(), el.dataset.k, +el.dataset.d || 1); redesenha(); },
  ctaApagar: () => { st().apagar = true; redesenha(); }, ctaApagarNao: () => { st().apagar = false; redesenha(); },
  ctaApagarSim: () => { const s = st(); if (s.id) itens.tira(s.id); vai('lista', null, null, 'Conta apagada'); }
});

return {nome: 'contas', ativo: () => !!(ui.cta && ui.cta.tela), entrar: () => { ui.cta = null; }, tela: f => st().tela === 'form' && st().form ? form(f) : lista(f),
  doDia: (f, dia) => { const l = todas(f).filter(c => !c.gua).flatMap(c => Object.values(c.pagos || {})).filter(p => p.dia === dia && !p.antes && !p.som), g = l.reduce((s, p) => s + p.v, 0); return g ? {ent: 0, qtd: 0, gas: g, txt: l.length + (l.length === 1 ? ' conta paga (' : ' contas pagas (') + fmt(g) + ')'} : null; },
  u: {painel, resumo, paraHoje: f => f.cara ? resumo(f).ab.filter(x => faltam(x.vence) <= 1 && !(x.sep && faltam(x.vence) > 0)).slice(0, 3).map(x => ({g: 'Pagar', t: x.nome + ' · ' + fmt(x.v), s: quando(x), rot: 'Ver', a: 'ctaAbrir', id: x.id})) : []}};
});
