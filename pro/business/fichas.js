/* Lectnex Business · fichas de profissão. Cada ficha é a interface inteira de uma profissão:
   tema (cores), palavras do menu, número grande, ferramenta principal, botão do dia e apelidos para a busca.
   Enquanto a ferramenta de verdade não chega, a tela inicial mostra DADOS DE EXEMPLO (marcados na tela).
   menu: [palavra, ícone, o que vai fazer, entrega em que chega]. */
window.LX_ICONES = {
  seta: '<path d="m6 9 6 6 6-6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  gota: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  capacete: '<path d="M4 16v-1a8 8 0 0 1 16 0v1M2.5 16h19v3h-19zM9.5 12V6.5h5V12"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  pessoas: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  dinheiro: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  nota: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  fila: '<circle cx="5.5" cy="6.5" r="2"/><circle cx="5.5" cy="17.5" r="2"/><path d="M11 6.5h10M11 17.5h10M11 12h6M4 12h3"/>',
  tesoura: '<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="M8.2 7.8 20 18M8.2 16.2 20 6"/>',
  etiqueta: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  carteira: '<path d="M5 7.5 16.5 3.5l1.3 4M3 9a2 2 0 0 1 2-1.5h13.5a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M20.5 12h-4a2.2 2.2 0 0 0 0 4.4h4"/>',
  caixa: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10.5h18M15.5 15h2.5"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  cadeado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/>',
  olhoNao: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="m4 4 16 16"/>',
  regra: '<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  reparo: '<path d="M14.5 6.5a4 4 0 0 0-5 5L3.5 17.5l3 3 6-6a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  sessoes: '<circle cx="5.5" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="18.5" cy="12" r="2.5"/>',
  evolucao: '<path d="M3 17l5-5 4 3 8-9"/><path d="M15 6h5v5"/>',
  ficha: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16a3 3 0 0 1 6 0M14 10h4M14 14h4"/>',
  medidor: '<path d="M4 17a8 8 0 0 1 16 0"/><path d="M12 17l4-6M4 17h16"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  carro: '<path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11"/><rect x="3" y="11" width="18" height="6" rx="2"/><path d="M6 17v2M18 17v2M7 14h.01M17 14h.01"/>',
  fiscal: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="m9 15 2 2 4-4.5"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5"/>',
  apps: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  moto: '<circle cx="5.5" cy="16.5" r="3"/><circle cx="18.5" cy="16.5" r="3"/><path d="M5.5 16.5 9 10h5l4.5 6.5M14 10l-1-3h-2.5M9 10l3 6.5h3"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
  caminhao: '<path d="M2.5 6h11v10h-11zM13.5 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  ampulheta: '<path d="M6 3h12M6 21h12M7 3c0 5 5 5.5 5 9s-5 4-5 9M17 3c0 5-5 5.5-5 9s5 4 5 9"/>',
  obra: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>',
  material: '<path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4z"/><path d="M3.5 8 12 12l8.5-4M12 12v8"/>',
  receber: '<circle cx="12" cy="12" r="9"/><path d="M12 7v9M8.5 12.5 12 16l3.5-3.5"/>',
  tomada: '<circle cx="12" cy="12" r="9"/><path d="M9 10v3M15 10v3"/>',
  orcamento: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  extra: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  semana: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14.5h.01M12 14.5h.01M16.5 14.5h.01"/>',
  combinado: '<path d="M6 3h12v18H6z"/><path d="m9 11 2 2 4-4.5M9 17h6"/>',
  casa: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  coxinha: '<path d="M12 3c2.4 4.2 7 7.4 7 12a7 7 0 0 1-14 0c0-4.6 4.6-7.8 7-12z"/><path d="M9 15.5a3 3 0 0 0 3 3"/>',
  lanche: '<path d="M4 10.5a8 6.5 0 0 1 16 0z"/><path d="M3 14.5h18M5 18h14v.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.500z"/>',
  pilha: '<rect x="3.500" y="13" width="7.5" height="7.5" rx="1.2"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.2"/><rect x="8.250" y="3.500" width="7.5" height="7.5" rx="1.2"/>',
  panela: '<path d="M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 11h20M9 7.5c0-1.6 1.4-1.6 1.4-3.2M13.6 7.5c0-1.6 1.4-1.6 1.4-3.2"/>',
  bolo: '<path d="M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c1.3 0 1.3-1 2.7-1s1.3 1 2.6 1 1.4-1 2.7-1 1.3 1 2.7 1 1.3-1 2.6-1 1.4 1 2.7 1M12 11V7.5M12 4.5v.5"/>',
  receita: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 8.5h6M9 12h6M5 17a3 3 0 0 1 3-3h11"/>',
  pedidos: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  carrinho: '<path d="M3 4h2.5l2.2 10.5h10L20 7H6.5"/><circle cx="9" cy="18.5" r="1.5"/><circle cx="16.5" cy="18.5" r="1.5"/>',
  talher: '<path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3v11"/>',
  sacola: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  caderno: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12.5 8h3.5M12.5 12h3.5"/>',
  camisa: '<path d="M8 3 3 6.5l2 3.5 2-1v12h10V9l2 1 2-3.5L16 3a4 4 0 0 1-8 0z"/>',
  livro: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 8h7"/>',
  saldo: '<rect x="3" y="8" width="16" height="8" rx="2"/><path d="M21 11v2M6.5 11v2M10 11v2"/>',
  resumo: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8.5 9h7M8.5 13h4"/>'
};

window.LX_FICHAS = (function () {
const sacola = '<svg viewBox="0 0 24 24" aria-hidden="true">' + window.LX_ICONES.sacola + '</svg>';
return [
{ id: 'cabeleireiro', nome: 'Cabeleireiro', cara: 'cabeleireiro',
  tema: { cartao: "#FFFFFF", ink: "#4A0A1F", mut: "#7A4452", line: "#F0CBD1", cor: "#FBE3E6", tinta: "#5C0A23", num: "#6B0A26", forte: "#7A0C2E", fundo: "#FBE3E6", btn: "#650A24", btnTinta: "#FFFFFF" },
  apelidos: "cabeleireira salão salao cabelo hair colorista escova tintura",
  rot: 'Próxima cor', num: '14:30', sub: 'Marina · raiz e mechas',
  menu: [["Agenda", "cal", "", 5], ["Cores", "gota", "A fórmula de cada cliente, o tempo da tinta e a data do retoque.", 5], ["Clientes", "pessoas", "Quem vem, quando veio e o que fez por último.", 3], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<h2>Fórmula da Marina · a mesma de outubro</h2>
    <div class="tons"><span style="background:#5B3A29">7.1<small>40 g</small></span><span style="background:#7A5237">7.0<small>20 g</small></span><span style="background:#E9DCC3;color:#3B2A14">Ox 20<small>90 ml</small></span></div>
    <h2>Tempo da tinta</h2>
    <div class="tempo"><span>aplicar 20</span><span class="age">a tinta age 35 min</span><span>lavar</span></div>
    <div class="lin"><span><b>Encaixe às 14:55</b><small>Cabe uma escova de 30 min enquanto a tinta age</small></span><button class="sec">Encaixar</button></div>
    <div class="lin"><span><b>Retoque em 10 de fevereiro</b><small>Aviso a Marina uma semana antes</small></span></div>`,
  acao: 'Começar a cor da Marina', hoje: ['Hoje: 5 clientes · R$ 610', 'Fechar o dia'] },

{ id: 'barbeiro', nome: 'Barbeiro', cara: 'barbeiro',
  tema: { ink: "#EEF3F7", mut: "#A3AFBB", cor: "#0B0B0D", tinta: "#F7F3EA", num: "#E6BE63", forte: "#E6BE63", fundo: "#0B0B0D", cartao: "#151619", line: "#2E2F34", btn: "#DDB052", btnTinta: "#161003" },
  apelidos: "barbearia barba corte masculino barber",
  rot: 'Na fila agora', num: '4', sub: 'espera de uns 35 minutos',
  menu: [["Fila", "pessoas", "", 5], ["Cortes", "tesoura", "Os serviços que você faz e quanto tempo cada um leva.", 3], ["Preços", "etiqueta", "Sua tabela, pronta para mostrar ou mandar.", 3], ["Dinheiro", "carteira", "Fechar o caixa do dia e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<div class="cadeira"><span><b>Na cadeira: Diego</b><small class="peq">Degradê · faltam uns 8 min</small></span><span class="chip">R$ 45</span></div>
    <div class="lin"><span class="esq"><i class="pos">1</i><span><b>João</b><small>Corte e barba</small></span></span><span class="v">R$ 70</span></div>
    <div class="lin"><span class="esq"><i class="pos">2</i><span><b>Seu Antônio</b><small>Corte</small></span></span><span class="v">R$ 45</span></div>
    <div class="lin"><span class="esq"><i class="pos">3</i><span><b>Caio</b><small>Barba</small></span></span><span class="v">R$ 30</span></div>
    <div class="lin"><span class="esq"><i class="pos">4</i><span><b>Rafa</b><small>Corte infantil</small></span></span><button class="sec">+ Chegou alguém</button></div>`,
  acao: 'Chamar o próximo: João', hoje: ['Caixa de hoje: 11 cortes · R$ 495', 'Fechar o caixa'] },

{ id: 'manicure', nome: 'Manicure', cara: 'manicure',
  tema: { cartao: "#FFFFFF", ink: "#3B0F52", mut: "#6A4A80", line: "#DCCBEF", cor: "#F3EBFB", tinta: "#3B0F52", num: "#B8003F", forte: "#B8003F", fundo: "#F3EBFB", btn: "#C4003F", btnTinta: "#FFFFFF" },
  apelidos: "pedicure unha unhas nail esmalteria alongamento",
  rot: 'Atraso agora', num: '12 min', sub: 'Carla, das 15:00',
  menu: [["Horários", "relogio", "", 5], ["Regras", "regra", "Atraso, falta e reparo com a sua regra, prontas para mandar à cliente.", 4], ["Reparos", "reparo", "Quem tem conserto dentro do prazo e quando encaixar.", 5], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<div class="lin"><span><span class="chip al">Atraso</span> <b>Carla · 15:00</b><small>Sua regra: espero 15 min. Depois, só esmaltação.</small></span></div>
    <div class="lin"><span><span class="chip neg">Falta</span> <b>Bia · 13:00</b><small>Sua regra: falta sem aviso paga metade, R$ 25.</small></span><button class="sec">Cobrar</button></div>
    <div class="lin"><span><span class="chip ok">Reparo</span> <b>Lu · unha quebrada</b><small>Sua regra: até 7 dias é grátis. Hoje é o dia 5.</small></span><button class="sec">16:40</button></div>`,
  acao: 'Avisar a Carla da regra', hoje: ['Hoje: 6 atendidas · R$ 330', 'Fechar o dia'] },

{ id: 'esteticista', nome: 'Esteticista', cara: 'esteticista',
  tema: { cartao: "#FFFFFF", ink: "#1E3A1C", mut: "#4F6650", line: "#DDE5D6", cor: "#FBFBF8", tinta: "#1E3A1C", num: "#2F5A2B", forte: "#3B6335", fundo: "#FBFBF8", btn: "#3B6335", btnTinta: "#FFFFFF" },
  apelidos: "estética estetica limpeza de pele drenagem depilação depiladora",
  rot: 'Sessão de agora', num: '4 de 10', sub: 'Paula · pacote de drenagem',
  menu: [["Sessões", "sessoes", "", 5], ["Evolução", "evolucao", "Fotos de antes e depois, só com autorização da cliente e com botão de apagar.", 5], ["Fichas", "ficha", "Pacote, procedimento e próxima data de cada cliente. Sem dado de saúde.", 3], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<h2>Pacote da Paula · pago até a 10ª</h2>
    <div class="bolas"><i class="f"></i><i class="f"></i><i class="f"></i><i class="a"></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <h2>Evolução · fotos que ela autorizou</h2>
    <div class="fotos"><div class="foto">Sessão 1 · 02/12</div><div class="foto">Sessão 3 · 23/12</div></div>
    <div class="lin" style="border-top:0;padding-top:10px"><span><b>Próxima: quinta, 16:00</b><small>O horário dela já está guardado</small></span></div>`,
  acao: 'Concluir a sessão 4', hoje: ['Hoje: 4 sessões feitas, 2 por fazer', 'Fechar o dia'] },

{ id: 'motorista', nome: 'Motorista de aplicativo', cara: 'motorista',
  tema: { ink: "#F2F8FA", mut: "#A7B4BD", cor: "#030507", tinta: "#FFFFFF", num: "#00F0FF", forte: "#00F0FF", fundo: "#030507", cartao: "#0D1318", line: "#26313A", btn: "#00F0FF", btnTinta: "#001518" },
  apelidos: "uber 99 indrive motorista de app aplicativo corrida",
  rot: 'Meu mínimo', num: 'R$ 2,10', sub: 'por km rodado · R$ 38 por hora',
  menu: [["Mínimo", "medidor", "", 5], ["Meu dia", "sol", "Começar e parar com um toque: horas, km e ganho por hora do dia.", 5], ["Carro", "carro", "Combustível, pneu, óleo, parcela e documentos que vencem.", 5], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Fiscal", "fiscal", "Quanto do ganho conta para o imposto e se você precisa de cadastro.", 7]],
  ferramenta: `<h2>De onde vem cada centavo</h2>
    <div class="barra"><i style="width:29.5%;background:#22D3EE"></i><i style="width:12.4%;background:#0E94A8"></i><i style="width:21%;background:#A5F0FA"></i><i style="width:6.2%;background:#F39200"></i><i style="width:4.7%;background:#F87171"></i><i style="width:26.2%;background:#34D399"></i></div>
    <div class="leg"><span><i style="background:#22D3EE"></i>Combustível<b>0,62</b></span><span><i style="background:#0E94A8"></i>Manutenção<b>0,26</b></span>
      <span><i style="background:#A5F0FA"></i>Parcela<b>0,44</b></span><span><i style="background:#F39200"></i>Seguro<b>0,13</b></span>
      <span><i style="background:#F87171"></i>Imposto e INSS<b>0,10</b></span><span><i style="background:#34D399"></i>Meu salário<b>0,55</b></span></div>
    <div class="lin" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px"><span><b>Abaixo disso, você paga para trabalhar.</b><small>Ontem você fez R$ 2,24 por km</small></span><span class="chip ok">acima</span></div>`,
  acao: 'Fechar o meu dia', hoje: ['Hoje: 142 km · R$ 318', 'Ver o dia'] },

{ id: 'entregador', nome: 'Entregador', cara: 'entregador',
  tema: { ink: "#FFFFFF", mut: "#B9B9B9", cor: "#0B0B0B", tinta: "#FFFFFF", num: "#FFE600", forte: "#FFE600", fundo: "#0B0B0B", cartao: "#181818", line: "#333333", btn: "#FFE600", btnTinta: "#0B0B0B" },
  apelidos: "motoboy ifood rappi entrega delivery bike motofrete",
  rot: 'Turno aberto', num: '3h42', sub: 'desde as 11:05',
  menu: [["Turno", "timer", "", 5], ["Apps", "apps", "Quanto cada aplicativo rende por hora, contando o tempo parado.", 5], ["Moto", "moto", "Combustível, relação, pneu, óleo e documentos que vencem.", 5], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Fiscal", "fiscal", "Quanto do ganho conta para o imposto e se você precisa de cadastro.", 7]],
  ferramenta: `<h2>Rodando e parado</h2>
    <div class="barra" style="height:22px"><i style="width:76.6%;background:#FFD400"></i><i style="width:23.4%;background:#5A5A5A"></i></div>
    <div class="leg" style="margin-bottom:10px"><span><i style="background:#FFD400"></i>Rodando<b>2h50</b></span><span><i style="background:#5A5A5A"></i>Parado<b>52 min</b></span></div>
    <div class="lin"><span><b>iFood</b><small>9 entregas</small></span><span class="v">R$ 86</span></div>
    <div class="lin"><span><b>99Food</b><small>4 entregas</small></span><span class="v">R$ 41</span></div>
    <div class="lin"><span><b>Particular</b><small>1 entrega</small></span><span class="v">R$ 20</span></div>`,
  acao: 'Parei um pouco', hoje: ['Até agora: R$ 147 · R$ 39,70 por hora', 'Encerrar'] },

{ id: 'frete', nome: 'Frete e mudança', cara: 'frete',
  tema: { cartao: "#FFFFFF", ink: "#111B5E", mut: "#4B5580", line: "#DEE3F6", cor: "#FFFFFF", tinta: "#111B5E", num: "#2230C8", forte: "#2230C8", fundo: "#FFFFFF", btn: "#FF7A12", btnTinta: "#1E0D00" },
  apelidos: "carreto mudança mudanca fretista kombi caminhonete",
  rot: 'Este frete', num: 'R$ 480', sub: 'preço que cobre o seu custo',
  menu: [["Calcular", "calc", "", 5], ["Fretes", "caminhao", "Os fretes marcados, com endereço, data e valor combinado.", 3], ["Espera", "ampulheta", "Relógio da hora parada, para cobrar a espera sem discussão.", 5], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<div class="passo"><span><b>Volume</b><small class="peq">saída R$ 120</small></span><span class="pm"><button aria-label="Menos volume">−</button><b>Meio baú</b><button aria-label="Mais volume">+</button></span></div>
    <div class="passo"><span><b>Distância</b><small class="peq">R$ 5 por km</small></span><span class="pm"><button aria-label="Menos km">−</button><b>18 km</b><button aria-label="Mais km">+</button></span></div>
    <div class="passo"><span><b>Andares</b><small class="peq">sem elevador</small></span><span class="pm"><button aria-label="Menos andares">−</button><b>3º andar</b><button aria-label="Mais andares">+</button></span></div>
    <div class="passo"><span><b>Ajudante</b><small class="peq">R$ 120 cada</small></span><span class="pm"><button aria-label="Menos ajudante">−</button><b>1</b><button aria-label="Mais ajudante">+</button></span></div>`,
  acao: 'Mandar o preço para o cliente', hoje: ['Hoje: 2 fretes · R$ 760', 'Fechar o dia'] },

{ id: 'pedreiro', nome: 'Pedreiro', cara: 'pedreiro',
  tema: { cartao: "#FCF5E9", ink: "#3A1D14", mut: "#6B4B3C", line: "#DCC5A6", cor: "#F5E6CF", tinta: "#3A1D14", forte: "#A83A0A", fundo: "#F5E6CF", btn: "#CF4408", btnTinta: "#FFFFFF" },
  apelidos: "obra reforma construção mestre de obras azulejista servente",
  rot: 'Banheiro da Dona Vera', num: 'Etapa 3 de 5', txt: true, sub: 'Revestimento pronto, falta cobrar',
  menu: [["Obra", "capacete", "", 6], ["Fotos", "camera", "Foto de cada etapa pronta, para mostrar e cobrar.", 6], ["Material", "material", "A lista do que comprar e do que o cliente já pagou.", 6], ["Dinheiro", "carteira", "O que falta receber de cada obra, com a cobrança pronta.", 3], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<div class="etapa ok"><i class="n">✓</i><span><b>Demolição</b><small class="peq">2 fotos · paga</small></span><span class="v">R$ 800</span></div>
    <div class="etapa ok"><i class="n">✓</i><span><b>Hidráulica</b><small class="peq">3 fotos · paga</small></span><span class="v">R$ 1.200</span></div>
    <div class="etapa agora"><i class="n">3</i><span><b>Revestimento</b><small class="peq"><i class="mini"></i><i class="mini"></i>2 fotos de hoje</small></span><span class="chip al">cobrar R$ 1.500</span></div>
    <div class="etapa"><i class="n">4</i><span><b>Louças e metais</b><small class="peq">começa segunda</small></span><span class="v">R$ 1.300</span></div>
    <div class="etapa"><i class="n">5</i><span><b>Acabamento</b></span><span class="v">R$ 1.100</span></div>`,
  acao: 'Cobrar a etapa 3 com as fotos', hoje: ['Falta receber nesta obra: R$ 3.900', 'Receber'] },

{ id: 'eletricista', nome: 'Eletricista', cara: 'eletricista',
  tema: { ink: "#F2F8FC", mut: "#A9C0CF", cor: "#02141F", tinta: "#FFFFFF", num: "#FFD800", forte: "#FFD800", fundo: "#02141F", cartao: "#06202F", line: "#1D4E6B", btn: "#FFD800", btnTinta: "#10130A" },
  apelidos: "elétrica eletrica instalação luz tomada",
  rot: 'Apartamento do Sr. Jorge', num: '23 pontos', sub: 'dá R$ 2.070',
  menu: [["Pontos", "tomada", "", 6], ["Orçamentos", "orcamento", "Cada orçamento enviado e o que o cliente aceitou.", 4], ["Extras", "extra", "O que aparece na obra vira extra, com novo aceite do cliente.", 4], ["Receber", "receber", "O que falta receber de cada serviço, com a cobrança pronta.", 3], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<svg class="planta" viewBox="0 0 320 170" role="img" aria-label="Planta com os pontos marcados em cada cômodo">
      <g fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 6h308v158H6z"/><path d="M178 6v96M178 126v38M6 100h112M142 100h36M178 84h66M268 84h46"/></g>
      <g font-family="Inter,sans-serif" font-size="11" font-weight="700" fill="var(--mut)"><text x="14" y="22">SALA</text><text x="14" y="116">COZINHA</text><text x="186" y="22">QUARTO</text><text x="186" y="100">BANHEIRO</text></g>
      <g fill="var(--forte)" stroke="var(--cartao)" stroke-width="1.8"><circle cx="24" cy="60" r="6.5"/><circle cx="92" cy="90" r="6.5"/><circle cx="166" cy="40" r="6.5"/><circle cx="140" cy="16" r="6.5"/><circle cx="20" cy="150" r="6.5"/><circle cx="64" cy="154" r="6.5"/><circle cx="108" cy="154" r="6.5"/><circle cx="166" cy="140" r="6.5"/><circle cx="190" cy="60" r="6.5"/><circle cx="302" cy="40" r="6.5"/><circle cx="302" cy="70" r="6.5"/><circle cx="300" cy="150" r="6.5"/></g>
      <g fill="currentColor"><rect x="52" y="10" width="11" height="11" rx="2"/><rect x="160" y="62" width="11" height="11" rx="2"/><rect x="124" y="104" width="11" height="11" rx="2"/><rect x="184" y="34" width="11" height="11" rx="2"/><rect x="250" y="88" width="11" height="11" rx="2"/><rect x="184" y="146" width="11" height="11" rx="2"/></g>
      <g fill="var(--cartao)" stroke="currentColor" stroke-width="1.8"><circle cx="92" cy="52" r="8"/><circle cx="92" cy="134" r="8"/><circle cx="246" cy="46" r="8"/><circle cx="246" cy="128" r="8"/><circle cx="40" cy="128" r="8"/></g>
      <g stroke="currentColor" stroke-width="1.8"><path d="M86.5 46.5l11 11M97.5 46.5l-11 11M86.5 128.5l11 11M97.5 128.5l-11 11M240.5 40.5l11 11M251.5 40.5l-11 11M240.5 122.5l11 11M251.5 122.5l-11 11M34.5 122.5l11 11M45.5 122.5l-11 11"/></g>
    </svg>
    <div class="conta"><svg class="sim" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="var(--forte)"/></svg><span>12 tomadas × R$ 80</span><b>R$ 960</b>
      <svg class="sim" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor"/></svg><span>6 interruptores × R$ 70</span><b>R$ 420</b>
      <svg class="sim" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5"/></svg><span>5 pontos de luz × R$ 138</span><b>R$ 690</b></div>`,
  acao: 'Virar orçamento', hoje: ['Falta receber: R$ 1.450 em 2 serviços', 'Receber'] },

{ id: 'diarista', nome: 'Diarista', cara: 'diarista',
  tema: { cartao: "#FFFFFF", ink: "#0D1F4F", mut: "#47587F", line: "#D5E3F5", cor: "#F1F7FE", tinta: "#0D1F4F", num: "#0D1F4F", forte: "#1660C9", fundo: "#F1F7FE", btn: "#1F6FE0", btnTinta: "#FFFFFF" },
  apelidos: "faxineira faxina limpeza doméstica domestica",
  rot: 'Hoje, quarta', num: 'Casa da Lúcia', txt: true, sub: 'das 8:00 às 16:00 · R$ 180',
  menu: [["Semana", "semana", "", 6], ["Combinado", "combinado", "O que está incluído e o que é extra em cada casa, com o aceite da cliente.", 4], ["Casas", "casa", "Endereço, dia e valor de cada casa.", 3], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<div class="dias"><span>SEG<b>Ana</b></span><span class="lv">TER<b>livre</b></span><span class="hj">QUA<b>Lúcia</b></span><span>QUI<b>Marta</b></span><span>SEX<b>Ana</b></span><span class="lv">SÁB<b>livre</b></span><span>DOM<b>·</b></span></div>
    <div class="duas"><div><h2>Incluído na Lúcia</h2><ul><li>Limpeza geral</li><li>2 banheiros</li><li>Cozinha</li><li>Trocar a cama</li></ul></div>
      <div><h2>Extra, com preço</h2><ul><li>Passar roupa<b>+ 40</b></li><li>Janelas<b>+ 50</b></li><li>Geladeira<b>+ 30</b></li></ul></div></div>`,
  acao: 'Pediu extra? Combinar agora', hoje: ['Esta semana: 4 casas · R$ 720', 'Fechar o dia'] },

{ id: 'marmita', nome: 'Marmita', cara: 'marmita',
  tema: { cartao: "#FFFAEC", ink: "#173A1B", mut: "#55614A", line: "#E6D9BC", cor: "#B5121B", tinta: "#173A1B", num: "#A90F17", forte: "#2B6A1E", fundo: "#FFF6E0", btn: "#B5121B", btnTinta: "#FFFFFF" },
  apelidos: "marmitex quentinha comida marmiteiro refeição",
  rot: 'Pedidos de amanhã', num: '38', sub: 'marmitas · fecha às 20:00',
  menu: [["Pedidos", "pedidos", "", 6], ["Compras", "carrinho", "A lista de compras que sai sozinha dos pedidos.", 6], ["Cardápio", "talher", "Os pratos da semana e o custo de cada um.", 6], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<div class="barra" style="height:22px"><i style="width:57.9%;background:#B3261E"></i><i style="width:28.9%;background:#E08A2B"></i><i style="width:13.2%;background:#3F7D20"></i></div>
    <div class="leg" style="grid-template-columns:1fr;margin-bottom:10px"><span><i style="background:#B3261E"></i>Frango grelhado<b>22</b></span><span><i style="background:#E08A2B"></i>Carne de panela<b>11</b></span><span><i style="background:#3F7D20"></i>Vegetariana<b>5</b></span></div>
    <h2>Viram estas compras</h2>
    <ul class="ck"><li class="f">Arroz e feijão<b>tenho</b></li><li>Frango<b>4,4 kg</b></li><li>Carne<b>2,2 kg</b></li><li>Embalagens<b>faltam 18</b></li></ul>`,
  acao: 'Abrir a lista de compras', hoje: ['Hoje: 34 entregues · R$ 612', 'Fechar o dia'] },

{ id: 'roupas', nome: 'Vendedor de roupas', cara: 'roupas',
  tema: { cartao: "#FFFFFF", ink: "#111D42", mut: "#4E587A", line: "#ECDCDD", cor: "#FFFFFF", tinta: "#111D42", num: "#D9363A", forte: "#C22C33", fundo: "#FCFAFC", btn: "#D3343A", btnTinta: "#FFFFFF" },
  apelidos: "sacoleira moda loja de roupa brechó revendedora",
  rot: 'Na rua para provar', num: 'R$ 1.240', sub: '3 sacolas · 14 peças',
  menu: [["Sacolas", "sacola", "", 6], ["Fiado", "caderno", "Quem deve, quanto e desde quando, com a cobrança pronta.", 3], ["Peças", "camisa", "O que você tem, o que está na rua e o que vendeu.", 6], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<div class="sac hj"><span class="ic">${sacola}</span><span><b>Sacola da Rê</b><small class="peq">5 peças · R$ 430</small></span><span class="chip">volta hoje</span></div>
    <div class="sac"><span class="ic">${sacola}</span><span><b>Sacola da Ana</b><small class="peq">6 peças · R$ 540</small></span><span class="chip ok">sexta</span></div>
    <div class="sac"><span class="ic">${sacola}</span><span><b>Sacola da Cida</b><small class="peq">3 peças · R$ 270</small></span><span class="chip neg">2 dias atrasada</span></div>`,
  acao: 'A Rê devolveu: conferir as peças', hoje: ['Fiado a receber: R$ 860', 'Ver o fiado'] },

{ id: 'professor', nome: 'Professor particular', cara: 'professor',
  tema: { cartao: "#FFFDF6", ink: "#0E3A24", mut: "#4F6252", line: "#E8DCC0", cor: "#FBF3E2", tinta: "#0E3A24", num: "#0E3A24", forte: "#0F6B35", fundo: "#FBF3E2", btn: "#FFCB1F", btnTinta: "#0E3A24" },
  apelidos: "aula particular reforço reforco explicador professora tutor",
  rot: 'Aula de agora', num: '37 min', sub: 'Pedro · Matemática · 9º ano',
  menu: [["Aulas", "livro", "", 6], ["Saldo", "saldo", "Quantas aulas cada aluno ainda tem e as reposições.", 6], ["Resumos", "resumo", "O resumo da aula, pronto para mandar aos pais.", 6], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Recibo", "orcamento", "Recibo da aula com os dados já preenchidos.", 7]],
  ferramenta: `<h2>Saldo do Pedro · pacote de 8 aulas</h2>
    <div class="bolas" style="grid-template-columns:repeat(8,1fr)"><i class="f"></i><i class="f"></i><i class="f"></i><i class="f"></i><i class="a"></i><i></i><i></i><i></i></div>
    <div class="lin"><span><b>Hoje: equações do 2º grau</b><small>Na última ficou de rever a fórmula de Bhaskara</small></span></div>
    <div class="lin"><span><b>16:00 · Júlia · Redação</b><small>Resta 1 aula no pacote dela</small></span><button class="sec">Avisar</button></div>
    <div class="lin"><span><b>Reposição do Léo</b><small>Faltou dia 18 com aviso. Repor até 31/01.</small></span><button class="sec">Marcar</button></div>`,
  acao: 'Terminar e mandar o resumo', hoje: ['Este mês: 31 aulas · R$ 2.170', 'Fechar o dia'] },

{ id: 'confeitaria', nome: 'Confeitaria', cara: 'confeitaria',
  tema: { cartao: "#FFFBF3", ink: "#44200F", mut: "#73523F", line: "#EADBC5", cor: "#FDF7F0", tinta: "#44200F", forte: "#076B66", fundo: "#FBF2E4", btn: "#087F79", btnTinta: "#FFFFFF" },
  apelidos: "confeiteira confeiteiro bolo bolos boleira doce doces doceira brigadeiro torta festa encomenda",
  rot: 'Encomendas da semana', num: '6', sub: 'R$ 1.080 · 2 sem sinal',
  menu: [["Pedidos", "sacola", "", 6], ["Receitas", "receita", "O custo de cada receita, o preço e quanto sobra.", 6], ["Compras", "carrinho", "A lista de compras que sai sozinha das encomendas.", 6], ["Dinheiro", "carteira", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<h2>Bolo de cenoura com chocolate</h2><div class="barra" style="height:22px"><i style="width:52%;background:#0B7A75"></i><i style="width:9%;background:#D99A2B"></i><i style="width:39%;background:#5A2E1B"></i></div>
    <div class="leg" style="grid-template-columns:1fr;margin-bottom:10px"><span><i style="background:#0B7A75"></i>Ingredientes<b>R$ 52</b></span><span><i style="background:#D99A2B"></i>Embalagem<b>R$ 9</b></span><span><i style="background:#5A2E1B"></i>Gás e tempo<b>R$ 39</b></span></div>
    <div class="lin"><span><b>Custa R$ 100, você cobra R$ 180</b><small>Sobra R$ 80 · 20 fatias de R$ 9</small></span></div>`,
  acao: 'Mandar preço e pedir sinal', hoje: ['Hoje: 2 entregues · R$ 360', 'Fechar o dia'] },

{ id: 'salgados', nome: 'Salgados', cara: 'salgados',
  tema: { cartao: "#FFFFFF", ink: "#17117A", mut: "#4B4B85", line: "#DCDFF1", cor: "#F7F8FD", tinta: "#17117A", num: "#17117A", forte: "#1F1AA0", fundo: "#F7F8FD", btn: "#FFCB0A", btnTinta: "#17117A" },
  apelidos: "salgadeira salgadeiro salgadinho salgadinhos coxinha risole empada festa cento buffet",
  rot: 'Comece a fritar às', num: '12:54', sub: '600 salgados · entrega às 15h',
  menu: [["Pedidos", "coxinha", "", 6], ["Produção", "panela", "A que horas começar a fritar para entregar no horário.", 6], ["Compras", "carrinho", "A lista de compras que sai sozinha dos pedidos.", 6], ["Dinheiro", "dinheiro", "Fechar o dia em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<h2>Festa da Vera · sábado, às 15h</h2><div class="lin"><span><b>300 coxinhas + 200 bolinhas + 100 risoles</b><small>600 salgados · 6 centos de R$ 85 = R$ 510</small></span></div>
    <div class="lin"><span><b>12 fritadas de 8 min</b><small>50 por vez · 1h36 de fritura + 30 min para embalar</small></span></div>`,
  acao: 'Começar a produção', hoje: ['Hoje: 1 entregue · R$ 510', 'Fechar o dia'] },

{ id: 'lanches', nome: 'Lanches', cara: 'lanches',
  tema: { cartao: "#1B1A19", ink: "#FFF0D2", mut: "#CBBFA6", line: "#4A443B", cor: "#121211", tinta: "#FFF0D2", num: "#FF9100", forte: "#FF9100", fundo: "#121211", btn: "#FF9100", btnTinta: "#161008" },
  apelidos: "lanchonete lanche hambúrguer hamburgueria x-tudo x-salada cachorro-quente hot dog trailer food truck pastel",
  rot: 'Vendas de hoje', num: 'R$ 528', sub: '22 lanches · sobram R$ 286',
  menu: [["Pedidos", "lanche", "", 6], ["Cardápio", "talher", "Quanto sobra em cada lanche.", 6], ["Estoque", "pilha", "O pão e o hambúrguer contados, com aviso antes de acabar.", 6], ["Caixa", "dinheiro", "Fechar o caixa em três campos e ver quanto sobrou de verdade.", 2], ["Nota", "nota", "Preciso de nota? Três perguntas e os dados prontos para emitir.", 7]],
  ferramenta: `<h2>X-Tudo</h2><div class="lin"><span><b>Vende a R$ 24, custa R$ 11</b><small>sobra R$ 13 em cada um</small></span></div>
    <div class="lin"><span><b>Pão está acabando</b><small>dá para mais 6 lanches</small></span></div>`,
  acao: 'Anotar venda', hoje: ['Hoje: 22 lanches · R$ 528', 'Fechar o caixa'] }
];
})();

/* As outras profissões: entram em levas de 13. Na busca aparecem como "em breve". */
window.LX_EM_BREVE = ['Taxista', 'Mototaxista', 'Caminhoneiro', 'Transporte escolar', 'Maquiador', 'Sobrancelha e cílios', 'Massagista', 'Tatuador', 'Babá', 'Cuidador de idosos', 'Banho e tosa', 'Adestrador', 'Personal trainer',
  'Instrutor', 'Psicólogo', 'Dentista', 'Fisioterapeuta', 'Nutricionista', 'Encanador', 'Pintor', 'Gesseiro', 'Marceneiro', 'Serralheiro', 'Jardineiro', 'Instalador de ar-condicionado', 'Montador de móveis',
  'Mecânico', 'Técnico de celular e computador', 'Técnico de eletrodomésticos', 'Fotógrafo', 'Designer', 'Programador', 'Social media', 'Músico e DJ', 'Decorador de festas', 'Advogado',
  'Ambulante', 'Feirante', 'Revendedor de cosméticos', 'Loja online', 'Costureira', 'Artesão', 'Produtor rural', 'Pescador', 'Corretor de imóveis', 'Corretor de seguros', 'Representante comercial', 'Promotor de vendas', 'Quem aluga imóvel'];
window.LX_ENTREGAS = { 2: 'Dinheiro', 3: 'Agenda, clientes e cobrança', 4: 'Combinado com aceite', 5: 'Ferramentas de beleza e de quem roda', 6: 'Ferramentas de obra, casa, venda e aula', 7: 'Nota e imposto' };

/* Dinheiro na língua de cada profissão (Entrega 2). tab = em qual item do menu o dinheiro mora;
   qtd = [nome do campo, singular, plural]; ent/gas = como a pessoa fala do que entrou e do que saiu; dica = gastos típicos;
   acao = o botão de fechar; man = o que ela guarda além do imposto; pri = o botão do dia da tela inicial já é o de fechar. */
(function () {
  const D = {
    cabeleireiro: { qtd: ['Clientes atendidas', 'cliente', 'clientes'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'produto, lanche, passagem', acao: 'Fechar o dia', man: 'Produtos e manutenção do salão' },
    barbeiro: { qtd: ['Cortes', 'corte', 'cortes'], ent: 'Entrou no caixa', gas: 'Saiu do caixa', dica: 'lâmina, produto, lanche', acao: 'Fechar o caixa', man: 'Produtos e manutenção das máquinas' },
    manicure: { qtd: ['Clientes atendidas', 'cliente', 'clientes'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'esmalte, material, passagem', acao: 'Fechar o dia', man: 'Material: esmalte, lixa, alicate' },
    esteticista: { qtd: ['Sessões feitas', 'sessão', 'sessões'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'produto, descartável, passagem', acao: 'Fechar o dia', man: 'Produtos e aparelhos' },
    motorista: { qtd: ['Km rodados', 'km', 'km'], ent: 'Entrou nos apps', gas: 'Gastou na rua', dica: 'combustível, lanche, lavagem', acao: 'Fechar o meu dia', man: 'Carro: manutenção, pneu, seguro e parcela', pri: true },
    entregador: { qtd: ['Entregas', 'entrega', 'entregas'], ent: 'Entrou nos apps', gas: 'Gastou na rua', dica: 'combustível, lanche', acao: 'Fechar o dia', man: 'Moto: manutenção, pneu, seguro e parcela' },
    frete: { qtd: ['Fretes feitos', 'frete', 'fretes'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'combustível, pedágio, ajudante', acao: 'Fechar o dia', man: 'Veículo: manutenção, pneu, seguro e parcela' },
    pedreiro: { qtd: ['Horas de obra', 'hora', 'horas'], ent: 'Recebeu hoje', gas: 'Gastou do seu bolso', dica: 'material, ajudante, passagem', acao: 'Anotar o dia', man: 'Ferramentas e equipamento', nota: 'A lista do que falta receber de cada obra, com a cobrança pronta, chega na Entrega 3.' },
    eletricista: { qtd: ['Horas de serviço', 'hora', 'horas'], ent: 'Recebeu hoje', gas: 'Gastou do seu bolso', dica: 'material, passagem, almoço', acao: 'Anotar o dia', man: 'Ferramentas e equipamento', nota: 'A lista do que falta receber de cada serviço, com a cobrança pronta, chega na Entrega 3.' },
    diarista: { qtd: ['Casas feitas', 'casa', 'casas'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'passagem, lanche, produto', acao: 'Fechar o dia', man: 'Produtos e material de limpeza' },
    marmita: { qtd: ['Marmitas entregues', 'marmita', 'marmitas'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'compras, embalagem, gás, entrega', acao: 'Fechar o dia', man: 'Gás, embalagens e equipamento' },
    roupas: { qtd: ['Peças vendidas', 'peça', 'peças'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'compra de peças, sacola, passagem', acao: 'Fechar o dia', man: 'Reposição e embalagens' },
    professor: { qtd: ['Aulas dadas', 'aula', 'aulas'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'material, passagem, internet', acao: 'Fechar o dia', man: 'Material, internet e plataforma' },
    confeitaria: { qtd: ['Encomendas entregues', 'encomenda', 'encomendas'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'ingredientes, embalagem, gás', acao: 'Fechar o dia', man: 'Gás, embalagens e equipamento' },
    salgados: { qtd: ['Pedidos entregues', 'pedido', 'pedidos'], ent: 'Quanto entrou', gas: 'Quanto gastou', dica: 'ingredientes, óleo, embalagem, gás', acao: 'Fechar o dia', man: 'Óleo, gás, embalagens e fritadeira' },
    lanches: { qtd: ['Lanches vendidos', 'lanche', 'lanches'], ent: 'Entrou no caixa', gas: 'Saiu do caixa', dica: 'pão, carne, gás, embalagem', acao: 'Fechar o caixa', man: 'Gás, chapa e equipamento' }
  };
  window.LX_FICHAS.forEach(f => { const d = D[f.id]; d.tab = 3; f.din = d; f.menu[3][4] = 'dinheiro'; });
})();

/* Clientes, serviços e cobrança na língua de cada profissão (Entrega 3).
   cli = como a profissão chama quem ela atende (tab = item do menu onde a lista mora, quando há);
   cob = o "a receber": título, botão, o que perguntar e um exemplo; tab quando tem lugar próprio no menu (Fiado). */
(function () {
  const C = {
    cabeleireiro: { tab: 2, um: 'cliente', uns: 'clientes', novo: 'Nova cliente', obs: 'Anotação', dica: 'O que fez por último, do que gosta. Sem documento nem dado de saúde.' },
    esteticista: { tab: 2, um: 'ficha', uns: 'fichas', novo: 'Nova ficha', obs: 'Pacote e procedimento', dica: 'Ex.: drenagem, 10 sessões. Sem dado de saúde.' },
    diarista: { tab: 2, um: 'casa', uns: 'casas', novo: 'Nova casa', obs: 'Endereço, dia e valor', dica: 'Ex.: Rua das Flores, 120 · quartas · R$ 180' }
  };
  const R = {
    cabeleireiro: 'escova e hidratação', barbeiro: 'corte e barba', manicure: 'pé e mão', esteticista: 'pacote de 10 sessões', motorista: 'corrida particular de sábado', entregador: 'entregas da semana',
    frete: 'frete de sábado', pedreiro: 'etapa 3 do banheiro', eletricista: 'troca do quadro', diarista: 'diária de quarta', marmita: 'marmitas da semana', roupas: '3 peças', professor: 'aulas de dezembro', confeitaria: 'bolo de aniversário', salgados: '6 centos da festa', lanches: 'lanches da semana'
  };
  window.LX_FICHAS.forEach(f => {
    f.cli = C[f.id] || { um: 'cliente', uns: 'clientes', novo: 'Novo cliente', obs: 'Anotação', dica: 'Sem documento nem dado de saúde.' };
    if (f.cli.tab != null) f.menu[f.cli.tab][4] = 'clientes';
    f.cob = { titulo: 'A receber', novo: 'Anotar quem deve', motivo: 'Do quê', ex: R[f.id] };
    if (f.id === 'roupas') { Object.assign(f.cob, { tab: 1, titulo: 'Fiado', novo: 'Anotar fiado', motivo: 'O que levou' }); f.menu[1][4] = 'receber'; }
    if (f.id === 'pedreiro') Object.assign(f.cob, { novo: 'Anotar o que falta receber', motivo: 'De qual obra ou etapa' });
    if (f.id === 'eletricista') Object.assign(f.cob, { novo: 'Anotar o que falta receber', motivo: 'De qual serviço' });
    if (f.id === 'barbeiro') { f.menu[1][4] = 'servicos'; f.menu[2][4] = 'precos'; }
    if (f.din.nota) delete f.din.nota;
  });
})();

/* Agenda e fila na língua de cada profissão (Entrega 3). Só entra onde combina: quem roda por aplicativo não tem agenda.
   ag = palavras da agenda; dur = tempo padrão em minutos; durs = as opções de tempo; rep = pode repetir toda semana. */
(function () {
  const G = {
    cabeleireiro: { tab: 0, rot: 'Próxima cliente', agora: 'Atendendo agora', um: 'horário', uns: 'horários', novo: 'Marcar horário', quem: 'Cliente', oque: 'Serviço', ex: 'escova', conf: 'o seu horário', vazio: 'Nenhum horário marcado', dur: 60, durs: [30, 60, 90, 120, 180] },
    manicure: { tab: 0, rot: 'Próxima cliente', agora: 'Atendendo agora', um: 'horário', uns: 'horários', novo: 'Marcar horário', quem: 'Cliente', oque: 'Serviço', ex: 'pé e mão', conf: 'o seu horário', vazio: 'Nenhum horário marcado', dur: 60, durs: [30, 60, 90, 120] },
    esteticista: { tab: 0, fem: 1, rep: 1, rot: 'Próxima sessão', agora: 'Sessão de agora', um: 'sessão', uns: 'sessões', novo: 'Marcar sessão', quem: 'Cliente', oque: 'Procedimento', ex: 'drenagem', conf: 'a sua sessão', vazio: 'Nenhuma sessão marcada', dur: 60, durs: [30, 60, 90, 120] },
    diarista: { tab: 0, fem: 1, rep: 1, rot: 'Próxima casa', agora: 'Casa de hoje', um: 'casa', uns: 'casas', novo: 'Marcar casa', quem: 'Casa', oque: 'O que foi combinado', ex: 'diária completa', conf: 'a faxina', vazio: 'Nenhuma casa marcada', dur: 480, durs: [240, 480] },
    professor: { tab: 0, fem: 1, rep: 1, rot: 'Próxima aula', agora: 'Aula de agora', um: 'aula', uns: 'aulas', novo: 'Marcar aula', quem: 'Aluno', oque: 'Matéria', ex: 'matemática', conf: 'a aula', vazio: 'Nenhuma aula marcada', dur: 60, durs: [60, 90, 120] },
    frete: { tab: 1, rot: 'Próximo frete', agora: 'Frete de agora', um: 'frete', uns: 'fretes', novo: 'Marcar frete', quem: 'Cliente', oque: 'O que vai levar', ex: 'geladeira e fogão', local: 'De onde para onde', conf: 'o frete', vazio: 'Nenhum frete marcado', dur: 120, durs: [60, 120, 180, 240] }
  };
  window.LX_FICHAS.forEach(f => {
    if (G[f.id]) { f.ag = G[f.id]; f.menu[f.ag.tab][4] = 'agenda'; }
    if (f.id === 'barbeiro') { f.fila = { tab: 0 }; f.menu[0][4] = 'fila'; }
  });
})();

/* Combinado com aceite na língua de cada profissão (Entrega 4): combinado, orçamento ou regras.
   tab = item do menu onde ele mora; sem tab, entra pelo Dinheiro. regras = texto que já vem pronto e a pessoa muda. */
(function () {
  const ORC = { o: 'o', um: 'orçamento', uns: 'orçamentos', titulo: 'Orçamentos', novo: 'Novo orçamento', vazio: 'Nenhum orçamento ainda.' };
  const CMB = { o: 'o nosso', um: 'combinado', uns: 'combinados', titulo: 'Combinados', novo: 'Novo combinado', vazio: 'Nenhum combinado ainda.' };
  const sinal = 'Sinal: reserva o horário e não é devolvido se desmarcar com menos de 24 horas.\nAtraso: até 15 minutos de tolerância.';
  const obra = 'Material por conta do cliente, salvo o que está escrito aqui.\nO que aparecer fora deste orçamento vira extra, com novo aceite antes de fazer.\nPagamento: conforme as etapas combinadas.';
  const P = {
    cabeleireiro: [CMB, { ex: 'coloração e corte', exItem: 'coloração', exQuando: 'sábado, 10/01, às 14h', regras: sinal }],
    barbeiro: [CMB, { ex: 'dia do noivo', exItem: 'corte e barba', exQuando: 'sábado, 10/01, às 9h', regras: sinal }],
    manicure: [CMB, { tab: 1, titulo: 'Regras', novo: 'Mandar as regras', segue: 'Seguem as minhas regras de atendimento', vazio: 'Nenhuma regra enviada ainda.', ex: 'unhas em gel', exItem: 'pé e mão', exQuando: 'vale a partir de janeiro',
      regras: 'Atraso: até 10 minutos de tolerância. Depois disso, o horário pode ser remarcado.\nFalta sem avisar: cobro metade do valor no próximo horário.\nReparo: sem custo em até 7 dias. Depois, é cobrado.' }],
    esteticista: [CMB, { ex: 'pacote de 10 sessões', exItem: 'drenagem, 10 sessões', exQuando: 'toda terça, às 15h', regras: sinal + '\nSessão do pacote desmarcada com menos de 24 horas conta como feita.' }],
    motorista: [CMB, { ex: 'viagem para o aeroporto', exItem: 'ida ao aeroporto', exQuando: 'sexta, 09/01, às 5h', regras: 'Espera acima de 15 minutos é cobrada à parte.\nPedágio e estacionamento por conta do passageiro.' }],
    entregador: [CMB, { ex: 'entregas da semana', exItem: 'entrega no bairro', exQuando: 'de segunda a sexta', regras: 'Espera acima de 10 minutos é cobrada à parte.\nNão levo o que não cabe no baú.' }],
    frete: [ORC, { ex: 'mudança de apartamento', exItem: 'frete até 10 km', exQuando: 'sábado, 10/01, às 8h', regras: 'Espera acima de 30 minutos é cobrada à parte.\nEscada, desmontagem e ajudante só se estiverem neste orçamento.\nO que aparecer fora deste orçamento vira extra, com novo aceite.' }],
    pedreiro: [ORC, { ex: 'reforma do banheiro', exItem: 'revestimento', exQuando: 'começa 05/01, termina 20/01', regras: obra }],
    eletricista: [ORC, { tab: 1, ex: 'troca do quadro de luz', exItem: 'tomada nova', exQuando: 'terça, 06/01', regras: obra }],
    diarista: [CMB, { tab: 1, titulo: 'Combinado', ex: 'faxina completa', exItem: 'diária', exQuando: 'toda quarta, das 8h às 16h', regras: 'Incluído: limpeza de todos os cômodos, banheiros, cozinha e chão.\nExtra, a combinar antes: janelas, passar roupa, geladeira e forno por dentro.\nDesmarcar com menos de 24 horas: cobro metade da diária.' }],
    marmita: [CMB, { ex: 'marmitas do mês', exItem: '20 marmitas', exQuando: 'de segunda a sexta, entrega às 11h30', regras: 'Pedido fecha às 20h do dia anterior.\nCancelar depois disso não devolve o valor do dia.' }],
    roupas: [CMB, { ex: 'sacola para provar', exItem: 'vestido', exQuando: 'devolver até sexta', regras: 'Peça devolvida precisa estar com etiqueta e sem uso.\nO que ficar com você depois do prazo é cobrado.' }],
    professor: [CMB, { ex: 'aulas de matemática', exItem: 'pacote de 8 aulas', exQuando: 'terças e quintas, às 16h', regras: 'Aula desmarcada com menos de 12 horas é cobrada.\nReposição: em até 30 dias, em horário a combinar.' }],
    confeitaria: [CMB, { ex: 'bolo de aniversário', exItem: 'bolo de 20 fatias', exQuando: 'sábado, 10/01, às 15h', regras: 'Sinal de 50% reserva a data e não é devolvido se cancelar com menos de 3 dias.\nO restante é pago na entrega ou na retirada.\nMudança de sabor ou de tamanho: até 5 dias antes.' }],
    salgados: [CMB, { ex: 'salgados da festa', exItem: '6 centos de salgados', exQuando: 'sábado, 10/01, às 15h', regras: 'Sinal de 50% reserva a data e não é devolvido se cancelar com menos de 3 dias.\nO restante é pago na entrega ou na retirada.\nMudança de quantidade ou de sabor: até 3 dias antes.' }],
    lanches: [CMB, { ex: 'lanches para a festa', exItem: '30 lanches', exQuando: 'sábado, 10/01, às 19h', regras: 'Sinal de 50% reserva a data e não é devolvido se cancelar com menos de 3 dias.\nO restante é pago na entrega.' }]
  };
  window.LX_FICHAS.forEach(f => {
    f.comb = Object.assign({}, P[f.id][0], P[f.id][1]);
    if (f.comb.tab != null) f.menu[f.comb.tab][4] = 'combinado';
    if (f.id === 'eletricista') f.menu[2][4] = 'extras';
  });
})();

/* Ferramentas de quem roda e carrega (Entrega 5, primeira parte): a tela inicial do motorista, do entregador e do frete
   deixa de ser exemplo. Na primeira vez, cada uma faz poucas perguntas (o começo de dois minutos) e abre com os números da pessoa. */
(function () {
  const M = { motorista: ['minimo', 'jornada', 'veiculo'], entregador: ['turno', 'apps', 'veiculo'], frete: ['frete', , 'espera'], roupas: ['sacolas', , 'pecas'], marmita: ['pedidos', 'compras', 'cardapio'], eletricista: ['pontos'], pedreiro: ['obra', 'fotos', 'material'], professor: [, 'saldo', 'resumos'], cabeleireiro: [, 'cores'], manicure: [, , 'reparos'], esteticista: [, 'saldo'], confeitaria: ['encomendas', 'receitas', 'aComprar'], salgados: ['encomendas', 'producao', 'aComprar'], lanches: ['vendas', 'receitas', 'estoque'] };
  window.LX_FICHAS.forEach(f => (M[f.id] || []).forEach((m, i) => { if (m) f.menu[i][4] = m; }));
  window.LX_FICHAS.forEach(f => { f.menu[4][4] = 'nota'; });
  // cozinha por encomenda: as palavras do cardápio (marmita.js) e das encomendas (cozinha.js) na língua de cada uma
  const Z = { confeitaria: { um: 'receita', uns: 'receitas', este: 'esta receita', novo: 'Receita nova', corrigir: 'Corrigir a receita', qual: 'Qual é a receita?', secNome: 'A receita', rotNome: 'Receita', exNome: 'Bolo de cenoura com chocolate', rotPreco: 'Quanto você cobra', exPreco: '180',
    cada: 'O que vai na receita', exIng: ['Farinha de trigo', 'Chocolate', 'Ovos'], exIng2: 'Manteiga', notaIng: 'Em gramas (ou ml), diga o preço do quilo (ou do litro). Toque em “g” para trocar por unidades (ovo, lata, caixa).', guardar: 'Guardar a receita', guardado: 'Receita guardada', apagado: 'Receita apagada',
    nomeFalta: 'Diga o nome da receita.', precoFalta: 'Diga quanto você cobra por ela.', quantoFalta: 'Diga quanto vai na receita.', cheio: 'Cabem até 30 receitas.', max: 12, maxP: 30, extra: 1, rende: ['fatia', 'fatias'],
    cRot: 'Suas encomendas', cSub: 'Diga o que você faz e por quanto. As encomendas, o custo e a lista de compras saem daí.', cTit: 'O que você faz', cEx: ['Bolo de cenoura', 'Torta de limão', 'Cento de brigadeiro'],
    cNota: 'Uma receita já basta para começar. Depois, em Receitas, diga o que vai em cada uma e eu mostro o custo e quanto sobra.', cBtn: 'Guardar e anotar encomendas', cPreco: 'Diga quanto você cobra, só com números e vírgula.', cUm: 'Diga pelo menos uma receita e o preço.', cOk: 'Receitas guardadas. Agora é só anotar as encomendas.',
    enc: ['encomenda', 'encomendas'], cara: ['ficou mais cara', 'ficaram mais caras'], partes: ['Ingredientes', 'Embalagem', 'Gás e tempo'], cores: ['#0B7A75', '#D99A2B', '#5A2E1B'] },
    // salgados: o preço é do cento e o pedido é em unidades (por: 100); os salgados e os preços moram dentro da Produção
    salgados: { masc: 1, por: 100, lote: 'o cento', lotes: ['cento', 'centos'], unid: ['salgado', 'salgados'], um: 'salgado', uns: 'salgados', este: 'este salgado', novo: 'Salgado novo', corrigir: 'Corrigir o salgado', qual: 'Qual é o salgado?', secNome: 'O salgado', rotNome: 'Salgado', exNome: 'Coxinhas', rotPreco: 'Preço do cento', exPreco: '85',
    cada: 'O que vai num cento', exIng: ['Frango', 'Farinha de trigo', 'Farinha de rosca'], exIng2: 'Óleo', notaIng: 'Diga quanto vai em 100 salgados. Em gramas, com o preço do quilo (óleo: o litro). Toque em “g” para trocar por unidades.', guardar: 'Guardar o salgado', guardado: 'Salgado guardado', apagado: 'Salgado apagado',
    nomeFalta: 'Diga o nome do salgado.', precoFalta: 'Diga o preço do cento.', quantoFalta: 'Diga quanto vai num cento.', cheio: 'Cabem até 30 salgados.', max: 12, maxP: 30, extra: 1, dicas: ['caixa, bandeja, saquinho', 'o gás, a luz e as suas horas, por cento'],
    cRot: 'Seus pedidos', cSub: 'Diga os salgados que você faz e o preço do cento. Os pedidos, a hora de fritar e as compras saem daí.', cTit: 'Os salgados que você faz', cEx: ['Coxinhas', 'Bolinhas de queijo', 'Risoles'],
    cNota: 'Um salgado já basta para começar. Depois, em Produção, diga o que vai num cento e eu mostro o custo e quanto sobra.', cBtn: 'Guardar e anotar pedidos', cPreco: 'Diga o preço do cento, só com números e vírgula.', cUm: 'Diga pelo menos um salgado e o preço do cento.', cOk: 'Salgados guardados. Agora é só anotar os pedidos.',
    enc: ['pedido', 'pedidos'], cara: ['ficou mais caro', 'ficaram mais caros'], partes: ['Ingredientes', 'Embalagem', 'Gás e tempo'], cores: ['#0A3FA8', '#F2B705', '#7C8DAA'], listaTit: 'Salgados e preço do cento', listaVolta: 'Salgados' },
    // lanches: a venda é na hora (módulo 'vendas'); o Cardápio é a lista de receitas e o que vai em unidades vira o Estoque
    lanches: { masc: 1, unPad: 1, um: 'lanche', uns: 'lanches', este: 'este lanche', novo: 'Lanche novo', corrigir: 'Corrigir o lanche', qual: 'Qual é o lanche?', secNome: 'O lanche', rotNome: 'Lanche', exNome: 'X-Tudo', rotPreco: 'Preço do lanche', exPreco: '24',
    cada: 'O que vai no lanche', exIng: ['Pão', 'Hambúrguer', 'Queijo'], exIng2: 'Bacon', notaIng: 'O que você conta vai em unidades (pão, hambúrguer, salsicha) e entra no Estoque. O resto vai em gramas, com o preço do quilo: toque em “un” ou “g” para trocar.', guardar: 'Guardar o lanche', guardado: 'Lanche guardado', apagado: 'Lanche apagado',
    nomeFalta: 'Diga o nome do lanche.', precoFalta: 'Diga o preço do lanche.', quantoFalta: 'Diga quanto vai no lanche.', cheio: 'Cabem até 30 lanches.', max: 12, maxP: 30, extra: 1, dicas: ['papel, saquinho, guardanapo', 'o gás, a luz e as suas horas, por lanche'],
    cRot: 'Suas vendas', cSub: 'Diga os lanches que você vende e o preço. As vendas, quanto sobra em cada um e o estoque saem daí.', cTit: 'Os lanches que você vende', cEx: ['X-Tudo', 'X-Salada', 'Cachorro-quente'],
    cNota: 'Um lanche já basta para começar. Depois, no Cardápio, diga o que vai em cada um e eu mostro quanto sobra.', cBtn: 'Guardar e anotar vendas', cPreco: 'Diga o preço do lanche, só com números e vírgula.', cUm: 'Diga pelo menos um lanche e o preço.', cOk: 'Cardápio guardado. Agora é só anotar as vendas.',
    enc: ['venda', 'vendas'], cara: ['ficou mais caro', 'ficaram mais caros'], partes: ['Ingredientes', 'Embalagem', 'Gás e tempo'], cores: ['#F47B20', '#161616', '#B9AFA4'] } };
  window.LX_FICHAS.forEach(f => { if (Z[f.id]) f.coz = Z[f.id]; });   // a quinta aba de toda profissão: Nota, Fiscal ou Recibo
})();
