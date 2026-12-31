/* Lectnex Business · Nota e imposto (a quinta aba de toda profissão: Nota, Fiscal ou Recibo).
   O que faz: mostra quanto já foi faturado no ano perto do limite que vale para a pessoa (teto do MEI ou limite do nanoempreendedor),
   responde "Preciso de nota?" em até três toques, guia a nota de serviço no emissor gratuito do governo e faz um recibo simples.
   O que NÃO faz: não emite nota, não pede a senha do gov.br, não guarda CPF nem CNPJ de ninguém e não substitui o contador.

   REGRAS FISCAIS: conferidas em 31/12/2026. Daqui não se alcançam os sites do governo: a conferência foi feita pelos trechos que a busca
   trouxe das páginas oficiais (planalto.gov.br, gov.br/receitafederal, cgibs.gov.br, gov.br/nfse), sem a leitura do texto inteiro.
   1. Teto do MEI: R$ 81.000 em 2026; R$ 110.000 em 2027 (LC 238/2026, art. 2º); R$ 140.000 a partir de 2028 (LC 238/2026, art. 1º).
   2. Nanoempreendedor: pessoa física sem MEI com receita bruta INFERIOR a 50% do teto do MEI (LC 214/2025, art. 26, IV):
      R$ 40.500 em 2026, R$ 55.000 em 2027, R$ 70.000 em 2028. Não paga CBS nem IBS; dispensado de CNPJ e de documento fiscal até
      31/12/2028 (Ato Conjunto RFB/CGIBS nº 6/2026 e Decreto 13.140/2026). Não vale para quem optou pelo regime regular.
   3. Motorista e entregador: para esse limite conta 25% do valor bruto recebido (LC 214/2025, art. 26, § 10, redação da LC 227/2026).
   4. MEI: dispensado de nota para consumidor pessoa física; obrigado quando o cliente tem CNPJ, salvo venda de mercadoria a quem emite
      nota de entrada (Resolução CGSN 140/2018, art. 106). Serviço: NFS-e pelo Emissor Nacional, obrigatório desde 01/09/2023 (art. 106-A).
   5. DAS do MEI vence no dia 20 (ou no dia útil seguinte); a declaração anual (DASN-SIMEI) vai até 31 de maio.
   6. MEI caminhoneiro (transportador autônomo de cargas): teto de R$ 251.600 por ano, R$ 20.966,67 por mês no ano da abertura
      (LC 123/2006, art. 18-F, incluído pela LC 188/2021). A LC 238/2026 não mexeu nesse valor. Só vale para quem tem o MEI só de
      transporte de carga: com outra ocupação no mesmo MEI, vale o teto geral. Por isso o app pergunta, e só a quem tem a profissão Frete.
      Conferido só em fontes contábeis, que concordam entre si; o texto oficial não foi lido.
   7. Venda de produto do MEI para empresa: a nota é obrigatória (item 4), mas o tipo de nota e o sistema são de cada estado.
   FICOU DE FORA, por não ter fonte oficial conferida: o valor do DAS de 2027, se o MEI destaca CBS/IBS na nota a partir de 01/03/2027
   e o que a Resolução CGSN 190/2026 e o Decreto 13.140/2026 mudam na nota do MEI para pessoa física em 2027 (as fontes se dividem). */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, ehData, deISO, iso} = U, R = L.mods.receber, {campo, so, zap, copiar, lerTel, telTxt, doProf, ESTADOS, ddmm} = R.u;
const CONFERIDO = '31/12/2026', EMISSOR = 'https://www.nfse.gov.br/EmissorNacional';
const TETO = {2026: 8100000, 2027: 11000000, 2028: 14000000}, TETO_CAM = 25160000;   // o do MEI caminhoneiro não muda com o ano
const RODA = {motorista: 1, entregador: 1};                                   // conta 25% do bruto para o limite do nanoempreendedor
const st = () => ui.nf || (ui.nf = {tela: '', quem: '', oque: '', form: null});
ESTADOS.nf = () => ui.nf;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const ano = () => +hoje().slice(0, 4);
const temMei = () => L.S.mei === 's' || L.S.mei === 'c', cam = () => L.S.mei === 'c';   // 'c' = MEI caminhoneiro: só transporte de carga
const teto = a => TETO[a] || (a < 2026 ? TETO[2026] : TETO[2028]);
const real = c => 'R$ ' + Math.round(c / 100).toLocaleString('pt-BR');
const nomeAba = f => f.menu[ui.tab][0];
// o que entrou no ano, por profissão, somando os dias fechados
function doAno() { const a = String(ano()), m = {}; itens.lista('dia').forEach(d => { if (ehData(d.dia || '') && d.dia.slice(0, 4) === a && d.ent > 0) m[d.prof] = (m[d.prof] || 0) + d.ent; }); return m; }
function conta() { const m = doAno(), mei = temMei(), a = ano(), bruto = Object.values(m).reduce((s, v) => s + v, 0), roda = Object.keys(m).filter(p => RODA[p]).reduce((s, p) => s + m[p], 0);
  const vale = mei ? bruto : bruto - roda + Math.round(roda * 0.25), lim = cam() ? TETO_CAM : mei ? teto(a) : teto(a) / 2, ini = new Date(a, 0, 1), dias = Math.max(1, Math.round((deISO(hoje()) - ini) / 864e5) + 1), noAno = Math.round((new Date(a + 1, 0, 1) - ini) / 864e5);
  return {mei, cam: cam(), outras: Object.keys(m).some(p => p !== 'frete'), a, bruto, roda, vale, lim, pct: Math.min(100, vale / lim * 100), proj: dias >= 30 && itens.lista('dia').length >= 5 ? Math.round(vale / dias * noAno) : 0, fim: dias >= noAno - 45}; }
// o próximo dia 20 e o próximo 31 de maio
function datas() { const h = deISO(hoje()), d20 = new Date(h.getFullYear(), h.getMonth() + (h.getDate() > 20 ? 1 : 0), 20), d31 = new Date(h.getFullYear() + (h > new Date(h.getFullYear(), 4, 31) ? 1 : 0), 4, 31), n = d => Math.round((d - h) / 864e5);
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], ant = new Date(d20.getFullYear(), d20.getMonth() - 1, 1);
  return [{nome: 'DAS de ' + MES[ant.getMonth()], sub: 'vence em ' + ddmm(iso(d20)) + ', ou no dia útil seguinte', n: n(d20)}, {nome: 'Declaração anual do MEI', sub: 'DASN-SIMEI de ' + (d31.getFullYear() - 1) + ', até ' + ddmm(iso(d31)), n: n(d31)}]; }
const chip = n => `<span class="chip ${n <= 7 ? 'al' : 'ok'}">${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'em ' + n + ' dias'}</span>`;
const fonte = t => `<p class="peq nota fonte">${esc(t)} Conferido em ${CONFERIDO}.</p>`;
const volta = f => `<button class="volta" data-a="nfInicio">‹ ${esc(nomeAba(f))}</button>`;

/* ---------- telas ---------- */
function perguntaMei(f) {
  return {faixa: `<p class="rot">${esc(nomeAba(f))}</p><p class="num txt">Você tem MEI?</p><p class="sub">Uma pergunta só. Com ela, a conta do imposto e da nota fica certa para você.</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O que é"><p>MEI é o CNPJ de quem trabalha por conta própria, com um boleto fixo por mês (o DAS).</p><p class="peq nota">Aqui não se pede CPF, CNPJ nem senha do gov.br: só a resposta sim ou não.</p></section></div>
      <div class="acoes"><button class="sec larga alta" data-a="nfMei" data-m="n">Não tenho MEI</button><button class="pri" data-a="nfMei" data-m="s">Tenho MEI</button></div>`};
}
function inicio(f) {
  if (!L.S.mei) return perguntaMei(f);
  const c = conta(), passou = c.vale >= c.lim, perto = !passou && (c.pct >= 80 || (c.proj >= c.lim && !c.fim));
  const oTeto = c.cam ? 'teto do MEI caminhoneiro' : 'teto do MEI', doFrete = L.S.profs.includes('frete');
  const sub = c.mei ? (passou ? 'passou do ' + oTeto + ' de ' + real(c.lim) : 'de ' + real(c.lim) + ' · ' + Math.round(c.pct) + '% do ' + oTeto) : passou ? 'passou do limite de ' + real(c.lim) + ' do nanoempreendedor' : 'abaixo de ' + real(c.lim) + ': nanoempreendedor';
  const como = c.mei
    ? `<p>${passou ? 'Pelo que você fechou aqui, o faturamento de ' + c.a + ' passou do ' + oTeto + '. Fale com um contador sobre o desenquadramento.' : perto ? 'Você está perto do ' + oTeto + '. Vale acompanhar de perto até o fim do ano.' : 'Você está dentro do ' + oTeto + ' de ' + c.a + '.'}</p>
       ${c.proj && !c.fim && !passou ? `<p class="peq nota">No ritmo de agora, o ano fecha em ${real(c.proj)}.</p>` : ''}<p class="peq nota">Se o MEI foi aberto neste ano, o teto é proporcional aos meses${c.cam ? ': R$ 20.966,67 por mês' : ''}.</p>
       ${c.cam && c.outras ? `<p class="peq nota" id="nf-outras">Você fechou dias em outra profissão neste ano. Se ela está no mesmo MEI, vale o teto geral de ${real(teto(c.a))}: veja com um contador.</p>` : ''}
       ${fonte(c.cam ? 'Teto de R$ 251.600 por ano do MEI caminhoneiro, o transportador autônomo de cargas: Lei Complementar 123/2006, art. 18-F.' : 'Teto de ' + real(teto(c.a)) + ' em ' + c.a + (c.a >= 2027 ? ': Lei Complementar 238/2026.' : ': Lei Complementar 123/2006; em 2027 sobe para R$ 110.000 (LC 238/2026).'))}
       ${doFrete ? `<div class="lin sep" id="nf-cam"><span><b>${c.cam ? 'Você é MEI caminhoneiro' : 'É MEI caminhoneiro?'}</b><small>${c.cam ? 'com outra ocupação no mesmo MEI, vale o teto geral' : 'MEI só de transporte de carga tem outro teto: R$ 251.600 por ano'}</small></span><button class="sec" data-a="nfCam">${c.cam ? 'Não sou' : 'Sou'}</button></div>` : ''}`
    : `<p>${passou ? 'Pelo que você fechou aqui, você passou do limite do nanoempreendedor em ' + c.a + '. Acima dele, pode haver CBS e IBS a pagar e cadastro a fazer: veja com um contador ou abra o MEI.' : 'Abaixo do limite, você é nanoempreendedor: não paga CBS nem IBS e está dispensado de CNPJ e de nota fiscal até 31/12/2028.'}</p>
       ${c.roda ? `<div class="lin sep"><span><b>Entrou rodando: ${real(c.roda)}</b><small>para o limite, conta 25% disso</small></span><span class="v">${real(c.roda * 0.25)}</span></div>` : ''}
       ${c.proj && !c.fim && !passou ? `<p class="peq nota">No ritmo de agora, o ano fecha em ${real(c.proj)} para o limite.</p>` : ''}${fonte('Limite de 50% do teto do MEI' + (c.roda ? ' e 25% para motorista e entregador' : '') + ': Lei Complementar 214/2025, art. 26. Dispensa de CNPJ e de nota: Ato Conjunto RFB/CGIBS nº 6/2026.')}`;
  return {faixa: `<p class="rot">${c.mei ? 'Faturado em ' + c.a : 'Conta para o limite em ' + c.a}</p><p class="num">${real(c.vale)}</p><p class="sub">${sub}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Como está"><h2>${c.cam ? 'Teto do MEI caminhoneiro' : c.mei ? 'Teto do MEI' : 'Limite do nanoempreendedor'}${passou ? ' <span class="chip neg">passou</span>' : perto ? ' <span class="chip al">perto</span>' : ' <span class="chip ok">dentro</span>'}</h2>
        <div class="prog" role="img" aria-label="${Math.round(c.pct)}% do limite"><i style="width:${c.pct.toFixed(1)}%"></i></div>${como}
        <p class="peq nota">A conta usa os dias que você fechou em ${esc(f.menu[f.din.tab][0])}${Object.keys(doAno()).length > 1 ? ', somando as suas profissões' : ''}.</p></section>
      ${c.mei ? `<section class="cartao" aria-label="Datas do MEI"><h2>Datas do MEI</h2>${datas().map(d => `<div class="lin"><span><b>${esc(d.nome)}</b><small>${esc(d.sub)}</small></span>${chip(d.n)}</div>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Mais"><div class="atalhos"><button class="sec" data-a="nfRecibo">Fazer um recibo</button><button class="sec" data-a="nfTrocaMei">${c.mei ? 'Não tenho mais MEI' : 'Abri o MEI'}</button></div>
        <p class="peq nota">Isto é uma ajuda para se organizar, feita com as regras conferidas em ${CONFERIDO}. As regras mudam: antes de decidir, confira no Portal do Empreendedor ou com um contador.</p></section></div>
      <div class="acoes"><button class="pri" data-a="nfPreciso">Preciso de nota?</button>${L.tira(f)}</div>`};
}
function precisa(f) {
  const s = st(), q = !s.quem ? ['Quem pagou?', 'quem', [['p', 'Uma pessoa', 'pessoas'], ['e', 'Uma empresa (tem CNPJ)', 'caixa']]] : ['Foi serviço ou venda de produto?', 'oque', [['s', 'Serviço', 'reparo'], ['v', 'Venda de produto', 'sacola']]];
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Preciso de nota? · ${!s.quem ? '1' : '2'} de 2</p><p class="num txt">${q[0]}</p><p class="sub">${temMei() ? 'Você tem MEI.' : 'Você não tem MEI.'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Ajuda"><p>${!s.quem ? 'Empresa é quem tem CNPJ: loja, condomínio, escritório, outro MEI.' : 'Serviço é o seu trabalho. Produto é mercadoria que você vende.'}</p></section></div><div class="acoes"><button class="sec larga alta" data-a="nfDiz" data-k="${q[1]}" data-v="${q[2][1][0]}">${svg(q[2][1][2], 'ic24')}${q[2][1][1]}</button><button class="pri" data-a="nfDiz" data-k="${q[1]}" data-v="${q[2][0][0]}">${q[2][0][1]}</button></div>`};
}
function resposta(f) {
  const s = st(), mei = temMei(), c = conta(), emp = s.quem === 'e', serv = s.oque === 's'; let num, sub, txt, src, acao;
  if (mei && emp) { num = 'Precisa'; sub = 'MEI que atende empresa emite nota.';
    txt = serv ? 'É nota de serviço (NFS-e). Ela sai de graça no Emissor Nacional do governo, pelo site ou pelo aplicativo NFS-e Mobile.' : 'É nota de produto. O tipo de nota e o lugar de emitir mudam de estado para estado: o mais comum é a NF-e, pelo sistema da Secretaria da Fazenda (Sefaz) do seu estado. Veja no site da Sefaz ou no Sebrae do seu estado qual vale para o MEI. Só não precisa se a empresa que comprou emitir nota de entrada.';
    src = 'Resolução CGSN 140/2018, art. 106' + (serv ? ' e 106-A.' : '.'); acao = serv ? '<button class="pri" data-a="nfGuia">Fazer a nota passo a passo</button>' : '<button class="pri" data-a="nfRecibo">Fazer um recibo enquanto isso</button>'; }
  else if (mei) { num = 'Não precisa'; sub = 'Para pessoa física, o MEI é dispensado de nota.'; txt = 'Se a pessoa quiser um comprovante, um recibo simples resolve.' + (serv ? ' Se preferir dar a nota mesmo assim, ela sai de graça no Emissor Nacional.' : '');
    src = 'Resolução CGSN 140/2018, art. 106.'; acao = '<button class="pri" data-a="nfRecibo">Fazer um recibo</button>' + (serv ? '<button class="hoje" data-a="nfGuia"><span>Quero dar a nota mesmo assim</span><b>Passo a passo ›</b></button>' : ''); }
  else if (c.vale < c.lim) { num = 'Não precisa'; sub = 'Nanoempreendedor é dispensado de nota até 31/12/2028.';
    txt = emp ? 'A lei não obriga você a emitir. Mas a empresa pode pedir um documento para pagar: um recibo costuma servir. Se ela exigir nota, veja na prefeitura da sua cidade ou abra o MEI, que é gratuito.' : 'Um recibo simples serve de comprovante para quem pagou.';
    src = 'Lei Complementar 214/2025, art. 26; Ato Conjunto RFB/CGIBS nº 6/2026.'; acao = '<button class="pri" data-a="nfRecibo">Fazer um recibo</button>'; }
  else { num = 'Veja com um contador'; sub = 'Você passou do limite do nanoempreendedor.'; txt = 'Acima do limite, a pessoa física pode ter de se cadastrar e emitir documento fiscal. Isso depende do seu caso: um contador ou o Sebrae orientam. Abrir o MEI costuma ser o caminho mais simples.';
    src = 'Lei Complementar 214/2025, art. 26.'; acao = '<button class="pri" data-a="nfRecibo">Fazer um recibo enquanto isso</button>'; }
  return {compacta: true, faixa: `${volta(f)}<p class="rot">${emp ? 'Empresa' : 'Pessoa'} · ${serv ? 'serviço' : 'venda de produto'} · ${mei ? 'com MEI' : 'sem MEI'}</p><p class="num txt">${num}</p><p class="sub">${sub}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Por quê"><p>${txt}</p>${fonte(src)}<button class="link" data-a="nfPreciso">Perguntar de novo</button></section></div><div class="acoes">${acao}</div>`};
}
// a nota de serviço, guiada: o app deixa o texto e o valor prontos; a emissão é no site do governo
function guia(f) {
  const s = st(), fo = s.form || (s.form = {desc: '', valor: ''}), v = lerDin(fo.valor), passo = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Nota de serviço (NFS-e)</p><p class="num txt">Passo a passo</p><p class="sub">A nota sai no Emissor Nacional, do governo. É gratuito.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Deixe pronto"><h2>Deixe pronto para colar</h2>${campo('nf', 'desc', 'O que foi feito', fo.desc, {txt: 1, ex: f.comb && f.comb.exItem ? f.comb.exItem : 'o serviço prestado'})}${campo('nf', 'valor', 'Valor do serviço', fo.valor, {modo: 'decimal', ex: '0', fim: 1})}
        <div class="atalhos"><button class="sec" data-a="nfCopia" data-k="desc">Copiar o texto</button><button class="sec" data-a="nfCopia" data-k="valor">Copiar o valor</button></div></section>
      <section class="cartao" aria-label="No emissor"><h2>No emissor</h2><ol class="passos n">${passo(1, 'Entre com a sua conta gov.br. A senha é digitada lá, nunca aqui.')}${passo(2, 'Escolha emitir uma nova NFS-e.')}${passo(3, 'Em quem contratou, digite o CNPJ da empresa. Esse número não fica guardado no Lectnex.')}${passo(4, 'No serviço, cole o texto. No valor, cole o valor' + (v ? ' (' + fmt(v) + ')' : '') + '.')}${passo(5, 'Confira e emita. Baixe o PDF e mande para o cliente.')}</ol>
        <p class="peq nota">Na primeira vez, o emissor pede para configurar os seus dados e o tipo de serviço. Isso é feito uma vez só.</p>${fonte('NFS-e do MEI pelo Emissor Nacional: Resolução CGSN 140/2018, art. 106-A.')}</section></div>
      <div class="acoes"><a class="pri" href="${EMISSOR}" target="_blank" rel="noopener">Abrir o emissor do governo</a></div>`};
}
function reciboTxt(fo, f) { const v = lerDin(fo.valor), quem = L.S.assina || (L.S.pix ? L.S.pix.nome : ''), d = ehData(fo.dia || '') ? fo.dia : hoje();
  return `RECIBO\n\nRecebi de ${so(fo.nome, 60) || '________'} a quantia de ${v ? fmt(v) : 'R$ ____'}${so(fo.motivo, 80) ? ', referente a ' + so(fo.motivo, 80) : ''}.\n\n${ddmm(d)}/${d.slice(0, 4)}${quem ? '\n' + quem : ''}`; }
function recibo(f) {
  const s = st(), fo = s.form, pagos = doProf('cob', f).filter(c => c.pago && c.valor > 0).sort((a, b) => (a.pagoDia || '') < (b.pagoDia || '') ? 1 : -1).slice(0, 4), msg = reciboTxt(fo, f), tel = lerTel(fo.tel || '');
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Recibo simples</p><p class="num txt">${esc(so(fo.nome, 20)) || 'Para quem?'}</p><p class="sub">Um comprovante de que você recebeu. Não é nota fiscal.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Recibo">${pagos.length ? `<p class="sub2">Quem pagou há pouco</p><div class="rapido col">${pagos.map(c => `<button data-a="nfDoPago" data-id="${esc(c.id)}">${esc(c.nome)} · ${fmt(c.valor)}</button>`).join('')}</div>` : ''}
        ${campo('nf', 'nome', 'Recebi de', fo.nome, {txt: 1, ex: 'nome de quem pagou'})}${campo('nf', 'valor', 'Quanto', fo.valor, {modo: 'decimal', ex: '0'})}${campo('nf', 'motivo', 'Referente a', fo.motivo, {txt: 1, ex: f.comb && f.comb.exItem ? f.comb.exItem : 'o serviço'})}${campo('nf', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: 'pode ficar em branco', fim: 1})}
        <p class="peq nota">Sem CPF e sem CNPJ: o recibo leva só o nome, o valor e o motivo.</p></section>
      <section class="cartao" aria-label="Como fica"><h2>Como fica</h2><p class="msg" id="nf-msg">${esc(msg)}</p><button class="sec larga" data-a="nfCopia" data-k="recibo">Copiar o recibo</button></section></div>
      <div class="acoes"><a class="pri" id="nf-zap" href="${esc(zap(tel || '', msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Mandar no WhatsApp</a></div>`};
}
// o recibo se refaz enquanto a pessoa digita, sem perder o campo em que está
document.addEventListener('input', ev => { const e = ev.target, s = ui.nf; if (!s || s.tela !== 'recibo' || !e.id || !/^nf-/.test(e.id)) return; setTimeout(() => { const f = L.ficha(), m = L.$('#nf-msg'), z = L.$('#nf-zap'); if (!f || !m || !s.form) return; const msg = reciboTxt(s.form, f); m.textContent = msg; if (z) z.href = zap(lerTel(s.form.tel || '') || '', msg.replace(/\u00A0/g, ' ')); }, 0); });

const vai = t => { const s = st(); s.tela = t; ui.ocupado = t === 'guia' || t === 'recibo'; L.render(); topo(); };
Object.assign(A, {
  nfInicio: () => { ui.nf = null; ui.ocupado = false; L.render(); topo(); },
  nfMei: el => { L.S.mei = el.dataset.m === 's' ? 's' : 'n'; L.save(); ui.nf = null; L.render(); topo(); },
  nfTrocaMei: () => { L.S.mei = temMei() ? 'n' : 's'; L.save(); ui.nf = null; L.render(); topo(); L.aviso(L.S.mei === 's' ? 'Anotado: você tem MEI.' : 'Anotado: você não tem MEI.'); },
  nfCam: () => { if (!temMei()) return; L.S.mei = cam() ? 's' : 'c'; L.save(); redesenha(); L.aviso(cam() ? 'Anotado: MEI caminhoneiro, teto de R$ 251.600 por ano.' : 'Anotado: vale o teto geral do MEI.'); },
  nfPreciso: () => { const s = st(); s.quem = ''; s.oque = ''; vai('precisa'); },
  nfDiz: el => { const s = st(); s[el.dataset.k === 'quem' ? 'quem' : 'oque'] = el.dataset.v; vai(s.quem && s.oque ? 'resposta' : 'precisa'); },
  nfGuia: () => { const s = st(); s.form = {desc: '', valor: ''}; vai('guia'); },
  nfRecibo: () => { const s = st(); s.form = {nome: '', valor: '', motivo: '', tel: '', dia: hoje()}; vai('recibo'); },
  nfDoPago: el => { const c = itens.pega(el.dataset.id), s = st(); if (!c) return; s.form = {nome: c.nome, valor: txtDin(c.valor), motivo: c.motivo || '', tel: telTxt(c.tel || ''), dia: ehData(c.pagoDia || '') ? c.pagoDia : hoje()}; redesenha(); },
  nfCopia: el => { const s = st(), fo = s.form || {}, k = el.dataset.k, v = lerDin(fo.valor);
    if (k === 'recibo') return copiar(reciboTxt(fo, L.ficha()).replace(/\u00A0/g, ' '), 'Recibo copiado');
    if (k === 'desc') return so(fo.desc, 200) ? copiar(so(fo.desc, 200), 'Texto copiado') : L.aviso('Escreva o que foi feito.');
    return v ? copiar((v / 100).toFixed(2).replace('.', ','), 'Valor copiado') : L.aviso('Diga o valor do serviço, só com números e vírgula.'); }
});
return {nome: 'nota', entrar: () => { ui.nf = null; }, tela: f => { const s = st(); return s.tela === 'precisa' ? precisa(f) : s.tela === 'resposta' && s.quem && s.oque ? resposta(f) : s.tela === 'guia' ? guia(f) : s.tela === 'recibo' && s.form ? recibo(f) : inicio(f); }, u: {conta, CONFERIDO}};
});
