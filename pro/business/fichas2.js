/* Lectnex Business · mais dez profissões. Cada ficha já vem inteira (cores, menu, palavras do dinheiro, da agenda, do combinado):
   aqui não há tabela à parte para preencher. As ferramentas e as telas estão em novas.js; o visual, em novas.css.
   menu: [palavra, ícone, '', '', ferramenta]. 'nova' = a ferramenta da própria profissão; as outras são as que já existiam. */
(function () {
const I = window.LX_ICONES;
Object.assign(I, {
  engrenagem: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.100 2.100M16.400 16.400l2.100 2.100M5.500 18.500l2.100-2.100M16.400 7.600l2.100-2.100"/><circle cx="12" cy="12" r="6.400"/>',
  cilios: '<path d="M3 11c2.500 4 5.500 6 9 6s6.500-2 9-6"/><path d="m4.800 14-2 2M8.300 16.300l-1.200 2.700M12 17v3M15.700 16.300l1.200 2.700M19.200 14l2 2"/><path d="M4 7c4.500-3.500 11-3.500 16-.5"/>',
  retorno: '<path d="M4 12a8 8 0 1 0 2.600-5.900"/><path d="M3.500 4v4.500H8M12 8v4.500l3 1.800"/>',
  regua: '<path d="M3 15.500 15.500 3 21 8.500 8.500 21z"/><path d="m6.500 12 2 2M9.500 9l2 2M12.500 6l2 2"/>',
  lata: '<path d="M5 8h14v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><ellipse cx="12" cy="8" rx="7" ry="2.500"/><path d="M5 9C5 4 19 4 19 9"/>',
  rolo: '<rect x="3" y="4" width="14" height="6" rx="1.500"/><path d="M17 7h3.500v5H12v3"/><rect x="10.500" y="15" width="3" height="6" rx="1"/>',
  ferramentas: '<path d="M14.500 6.500a4 4 0 0 1 5-3.800l-2.300 2.300.3 1.700 1.700.3 2.300-2.300a4 4 0 0 1-5.300 4.600L8 17.500a2 2 0 1 1-2.800-2.800l8.600-8.200z"/><path d="m3.500 4 2-1.500L8 5l-.5 1.800L13 12M15 14l5 5-1.500 1.500-5-5"/>',
  celular: '<rect x="7" y="2.500" width="10" height="19" rx="2.200"/><path d="M11 18.500h2"/>',
  chip: '<rect x="6.500" y="6.500" width="11" height="11" rx="1.500"/><path d="M9.500 3v3.500M14.500 3v3.500M9.500 17.500V21M14.500 17.500V21M3 9.500h3.500M3 14.500h3.500M17.500 9.500H21M17.500 14.500H21"/>',
  certo: '<circle cx="12" cy="12" r="9"/><path d="m8 12.300 2.800 2.800 5.200-6"/>',
  vestido: '<path d="M9 3v3.500L7.500 10 10 12l-4.500 9h13L14 12l2.500-2L15 6.500V3"/><path d="M9 5c1.500 2 4.500 2 6 0"/>',
  fita: '<circle cx="9.500" cy="10" r="6.500"/><circle cx="9.500" cy="10" r="2"/><path d="M9.500 16.500H21v4H8M13 16.500v2M17 16.500v2"/>',
  alfinete: '<circle cx="16.500" cy="7" r="3.200"/><path d="M14.200 9.300 4 20"/>',
  telefone: '<path d="M5 3.500h4l1.600 4.700L8.300 10a12 12 0 0 0 5.700 5.700l1.800-2.300 4.700 1.600v4A1.800 1.800 0 0 1 18.500 21 15.500 15.500 0 0 1 3 5.500a1.900 1.900 0 0 1 2-2z"/>',
  cano: '<path d="M3 6h9a6 6 0 0 1 6 6v9"/><path d="M3 11h7.500a2.500 2.500 0 0 1 2.500 2.500V21M3 4v9M11 21h9"/>',
  ar: '<rect x="3" y="4" width="18" height="8" rx="2"/><path d="M6.500 9.300h11M7 15.500c0 2-1.500 2-1.500 4M12 15.500c0 2-1.500 2-1.500 4M17 15.500c0 2-1.500 2-1.500 4"/>',
  floco: '<path d="M12 2.500v19M3.800 7.300l16.400 9.400M20.200 7.300 3.800 16.700M9.500 4.300 12 6.600l2.500-2.300M9.500 19.700l2.500-2.300 2.500 2.300M4 11l3.200-1.100L6.500 6.600M20 13l-3.200 1.100.7 3.300M20 11l-3.200-1.100.7-3.300M4 13l3.200 1.100-.7 3.300"/>',
  lista: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.500 10l1 1 1.800-2M8.500 15l1 1 1.800-2M13.500 10.500h2.500M13.500 15.500h2.500"/>',
  batom: '<path d="M9 12V6.500L14.500 3v9"/><rect x="7.500" y="12" width="8.500" height="9" rx="1.200"/><path d="M7.500 15h8.500"/>',
  halter: '<path d="M2.500 12h1.500M20 12h1.500M8 12h8"/><rect x="4" y="8.500" width="2" height="7" rx=".8"/><rect x="6" y="6.500" width="2.500" height="11" rx=".8"/><rect x="15.500" y="6.500" width="2.500" height="11" rx=".8"/><rect x="18" y="8.500" width="2" height="7" rx=".8"/>'
});
const ORC = {o: 'o', um: 'orçamento', uns: 'orçamentos', titulo: 'Orçamentos', novo: 'Novo orçamento', vazio: 'Nenhum orçamento ainda.'}, CMB = {o: 'o nosso', um: 'combinado', uns: 'combinados', titulo: 'Combinados', novo: 'Novo combinado', vazio: 'Nenhum combinado ainda.'};
const servico = 'Peça e material só os que estão escritos aqui.\nO que aparecer fora deste orçamento vira extra, com novo aceite antes de fazer.';
const CLI = {um: 'cliente', uns: 'clientes', novo: 'Novo cliente', obs: 'Anotação', dica: 'Sem documento nem dado de saúde.'};
const din = (qtd, dica, man, mais) => Object.assign({tab: 3, qtd, ent: 'Quanto entrou', gas: 'Quanto gastou', dica, acao: 'Fechar o dia', man}, mais);
const L = [
{id: 'mecanico', nome: 'Mecânico', apelidos: 'mecanica oficina carro auto center funileiro eletrica automotiva motor freio',
  tema: {fundo: '#F1F2F4', cor: '#F1F2F4', cartao: '#FFFFFF', ink: '#1C1D20', tinta: '#1C1D20', num: '#1C1D20', mut: '#55585E', line: '#D9DBDF', forte: '#B80F0A', btn: '#C4100B', btnTinta: '#FFFFFF'},
  menu: [['Carros', 'carro', 'nova'], ['Peças', 'engrenagem', 'nova'], ['Preços', 'etiqueta', 'servicos'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Carros entregues', 'carro', 'carros'], 'peça, óleo, guincho, lanche', 'Ferramentas e elevador'), cob: 'conserto do carro', comb: [ORC, {ex: 'revisão do carro', exItem: 'troca de óleo e filtro', exQuando: 'pronto na sexta, 09/01', regras: servico}]},
{id: 'sobrancelha', nome: 'Sobrancelha e cílios', apelidos: 'designer de sobrancelhas sombrancelha cilios lash extensão alongamento henna micropigmentação brow',
  tema: {fundo: '#F9EFE7', cor: '#F9EFE7', cartao: '#FFFAF6', ink: '#3A2116', tinta: '#3A2116', num: '#3A2116', mut: '#75574A', line: '#E6D2C3', forte: '#8A4B22', btn: '#42241A', btnTinta: '#FFF6EE'},
  menu: [['Agenda', 'cal', 'agenda'], ['Mapas', 'cilios', 'nova'], ['Retornos', 'retorno', 'nova'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Clientes atendidas', 'cliente', 'clientes'], 'cola, fios, henna, descartável', 'Material: fios, cola, pinça'), cob: 'manutenção dos cílios',
  ag: {tab: 0, rot: 'Próxima cliente', agora: 'Atendendo agora', um: 'horário', uns: 'horários', novo: 'Marcar horário', quem: 'Cliente', oque: 'Serviço', ex: 'volume brasileiro', conf: 'o seu horário', vazio: 'Nenhum horário marcado', dur: 90, durs: [30, 60, 90, 120, 180]},
  comb: [CMB, {ex: 'extensão de cílios', exItem: 'volume brasileiro', exQuando: 'sábado, 10/01, às 14h', regras: 'Sinal: reserva o horário e não é devolvido se desmarcar com menos de 24 horas.\nManutenção: até o dia combinado. Depois disso, é uma nova aplicação.'}]},
{id: 'pintor', nome: 'Pintor', apelidos: 'pintura parede tinta pintora residencial predial textura grafiato',
  tema: {fundo: '#FFFFFF', cor: '#FFFFFF', cartao: '#FFFFFF', ink: '#12352A', tinta: '#12352A', num: '#006B48', mut: '#4D6A60', line: '#D5E4DD', forte: '#006B48', btn: '#00704A', btnTinta: '#FFFFFF'},
  menu: [['Medidas', 'regua', 'nova'], ['Tintas', 'lata', 'nova'], ['Obras', 'rolo', 'nova'], ['Receber', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Dias de pintura', 'dia', 'dias'], 'tinta, lixa, fita, passagem', 'Rolos, pincéis e escada', {acao: 'Anotar o dia', ent: 'Recebeu hoje', gas: 'Gastou do seu bolso'}), cob: 'pintura da sala', comb: [ORC, {ex: 'pintura da sala', exItem: 'mão de obra da sala', exQuando: 'começa 05/01, termina 08/01', regras: 'Tinta e material por conta do cliente, salvo o que está escrito aqui.\nConserto de parede (infiltração, buraco, massa) fora deste orçamento vira extra, com novo aceite.\nPagamento: conforme o combinado.'}]},
{id: 'tecnico', nome: 'Técnico de celular e computador', apelidos: 'assistencia tecnica conserto celular computador notebook informatica tela manutenção formatação smartphone',
  tema: {fundo: '#130B22', cor: '#130B22', cartao: '#1F1433', ink: '#F4EEFF', tinta: '#F4EEFF', num: '#4BE3AC', mut: '#BDB0DA', line: '#3E2E60', forte: '#4BE3AC', btn: '#7A2BE8', btnTinta: '#FFFFFF'},
  menu: [['Bancada', 'celular', 'nova'], ['Peças', 'chip', 'nova'], ['Prontos', 'certo', 'nova'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Aparelhos entregues', 'aparelho', 'aparelhos'], 'tela, bateria, cola, frete da peça', 'Ferramentas da bancada'), cob: 'troca da tela', comb: [ORC, {ex: 'conserto do celular', exItem: 'troca da tela', exQuando: 'pronto em 2 dias', regras: servico + '\nFaça uma cópia das suas fotos e conversas antes de deixar o aparelho.'}]},
{id: 'costureira', nome: 'Costureira', apelidos: 'costura costureiro atelie ajuste barra ziper vestido alfaiate conserto de roupa modista',
  tema: {fundo: '#F8F0E3', cor: '#F8F0E3', cartao: '#FFFBF4', ink: '#43302B', tinta: '#43302B', num: '#8C2F4B', mut: '#765F57', line: '#E5D5C2', forte: '#8C2F4B', btn: '#9A3653', btnTinta: '#FFFFFF'},
  menu: [['Peças', 'vestido', 'nova'], ['Medidas', 'fita', 'nova'], ['Provas', 'alfinete', 'nova'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Peças entregues', 'peça', 'peças'], 'tecido, linha, zíper, passagem', 'Máquina e aviamentos'), cob: 'ajuste do vestido', comb: [CMB, {ex: 'vestido de festa', exItem: 'vestido sob medida', exQuando: 'prova 05/01, entrega 12/01', regras: 'O sinal cobre o corte do tecido e não é devolvido depois dele.\nMudança de modelo depois da primeira prova é cobrada à parte.\nO restante é pago na entrega.'}]},
{id: 'encanador', nome: 'Encanador', apelidos: 'encanamento hidraulico bombeiro hidraulica vazamento desentupidor desentupimento cano torneira',
  tema: {fundo: '#06282B', cor: '#06282B', cartao: '#0D373B', ink: '#F7F0E8', tinta: '#F7F0E8', num: '#F2A871', mut: '#B7CBCA', line: '#2A585B', forte: '#F2A871', btn: '#E08B50', btnTinta: '#221005'},
  menu: [['Chamados', 'telefone', 'nova'], ['Preços', 'etiqueta', 'servicos'], ['Peças', 'cano', 'nova'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Chamados atendidos', 'chamado', 'chamados'], 'peça, cola, combustível', 'Ferramentas e transporte'), cob: 'conserto da pia', comb: [ORC, {ex: 'troca do encanamento da pia', exItem: 'troca do sifão', exQuando: 'terça, 06/01', regras: servico + '\nQuebra e acabamento de parede não estão incluídos, salvo se escritos aqui.'}]},
{id: 'ar', nome: 'Instalador de ar-condicionado', apelidos: 'ar condicionado refrigeração climatização split limpeza de ar higienização refrigerista',
  tema: {fundo: '#E9F5FF', cor: '#E9F5FF', cartao: '#FFFFFF', ink: '#0A2A5E', tinta: '#0A2A5E', num: '#0B57C9', mut: '#45618A', line: '#CBE2F5', forte: '#0B57C9', btn: '#0E5BD0', btnTinta: '#FFFFFF'},
  menu: [['Limpezas', 'floco', 'nova'], ['Aparelhos', 'ar', 'nova'], ['Agenda', 'cal', 'agenda'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Aparelhos atendidos', 'aparelho', 'aparelhos'], 'gás, suporte, cano de cobre, combustível', 'Ferramentas, bomba de vácuo e escada'), cob: 'limpeza do ar',
  ag: {tab: 2, fem: 1, rot: 'Próxima visita', agora: 'Visita de agora', um: 'visita', uns: 'visitas', novo: 'Marcar visita', quem: 'Cliente', oque: 'O que vai fazer', ex: 'limpeza do ar do quarto', local: 'Endereço', conf: 'a visita', vazio: 'Nenhuma visita marcada', dur: 120, durs: [60, 120, 180, 240]},
  comb: [ORC, {ex: 'instalação no quarto', exItem: 'instalação do aparelho', exQuando: 'terça, 06/01, às 9h', regras: servico + '\nPonto de energia e quebra de parede não estão incluídos, salvo se escritos aqui.'}]},
{id: 'cuidador', nome: 'Cuidador de idosos', apelidos: 'cuidadora idoso acompanhante plantão plantonista home care',
  tema: {fundo: '#FEF2E8', cor: '#FEF2E8', cartao: '#FFFBF7', ink: '#34286B', tinta: '#34286B', num: '#34286B', mut: '#5F5688', line: '#E8DAD9', forte: '#5A3FA8', btn: '#4A3A9C', btnTinta: '#FFFFFF'},
  menu: [['Turno', 'lista', 'nova'], ['Plantões', 'cal', 'nova'], ['Famílias', 'pessoas', 'clientes'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Plantões feitos', 'plantão', 'plantões'], 'passagem, lanche, uniforme', 'Uniforme e transporte'), cli: {tab: 2, um: 'família', uns: 'famílias', novo: 'Nova família', obs: 'Dias e valor do plantão', dica: 'Ex.: segundas e quartas, 12 horas, R$ 200. Nada de doença, remédio nem documento.'},
  cob: 'plantões do mês', comb: [CMB, {ex: 'plantões de janeiro', exItem: 'plantão de 12 horas', exQuando: 'segundas e quartas, das 7h às 19h', regras: 'Plantão desmarcado com menos de 24 horas: cobro metade.\nTroca de dia: avisar com 2 dias.\nHora a mais é cobrada à parte.'}]},
{id: 'cosmeticos', nome: 'Revendedora de cosméticos', apelidos: 'revendedor consultora beleza maquiagem perfume catalogo revista revenda consultor',
  tema: {fundo: '#FDEEF4', cor: '#FDEEF4', cartao: '#FFFFFF', ink: '#4A0A2C', tinta: '#4A0A2C', num: '#A50250', mut: '#7F4D67', line: '#F2CFDF', forte: '#A50250', btn: '#A50250', btnTinta: '#FFFFFF'},
  menu: [['Pedido', 'batom', 'nova'], ['Clientes', 'pessoas', 'clientes'], ['Estoque', 'caixa', 'nova'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Nota', 'nota', 'nota']],
  din: din(['Produtos entregues', 'produto', 'produtos'], 'boleto do pedido, sacola, frete', 'Amostras e embalagens'), cli: {tab: 1, um: 'cliente', uns: 'clientes', novo: 'Nova cliente', obs: 'Do que gosta', dica: 'Ex.: perfume doce, batom vermelho. Sem documento nem dado de saúde.'},
  cob: 'batom e perfume', comb: [CMB, {ex: 'pedido da revista', exItem: 'perfume', exQuando: 'entrega em 10 dias', regras: 'Troca: só com o produto fechado, até 7 dias depois da entrega.\nPagamento: na entrega, salvo outra data combinada aqui.'}]},
{id: 'personal', nome: 'Personal trainer', apelidos: 'personal treinador academia treino musculação funcional educador fisico',
  tema: {fundo: '#0A0C0D', cor: '#0A0C0D', cartao: '#16191B', ink: '#F3F6F0', tinta: '#F3F6F0', num: '#B8F53A', mut: '#AEB7B1', line: '#2F3538', forte: '#B8F53A', btn: '#B4F02C', btnTinta: '#10160A'},
  menu: [['Treinos', 'halter', 'agenda'], ['Alunos', 'pessoas', 'nova'], ['Pacotes', 'saldo', 'saldo'], ['Dinheiro', 'dinheiro', 'dinheiro'], ['Recibo', 'orcamento', 'nova']],
  din: din(['Treinos dados', 'treino', 'treinos'], 'academia, passagem, material', 'Material e espaço'), cob: 'treinos de janeiro',
  ag: {tab: 0, rep: 1, rot: 'Próximo treino', agora: 'Treino de agora', um: 'treino', uns: 'treinos', novo: 'Marcar treino', quem: 'Aluno', oque: 'Treino', ex: 'pernas', conf: 'o treino', vazio: 'Nenhum treino marcado', dur: 60, durs: [30, 60, 90]},
  comb: [CMB, {ex: 'pacote de 10 treinos', exItem: 'pacote de 10 treinos', exQuando: 'segundas e quartas, às 7h', regras: 'Treino desmarcado com menos de 12 horas conta como dado.\nReposição: em até 30 dias, em horário a combinar.'}]}
];
L.forEach(f => {
  const ob = f.comb; f.cara = f.id; f.menu = f.menu.map(m => [m[0], m[1], '', 0, m[2]]); f.cli = f.cli || Object.assign({}, CLI);
  f.cob = {titulo: 'A receber', novo: 'Anotar quem deve', motivo: 'Do quê', ex: f.cob}; f.comb = Object.assign({}, ob[0], ob[1]);
  f.rot = f.nome; f.num = ''; f.sub = ''; f.ferramenta = ''; f.acao = ''; f.hoje = ['', '']; window.LX_FICHAS.push(f);
});
const JA = ['Mecânico', 'Sobrancelha e cílios', 'Pintor', 'Técnico de celular e computador', 'Costureira', 'Encanador', 'Instalador de ar-condicionado', 'Cuidador de idosos', 'Revendedor de cosméticos', 'Personal trainer'];
window.LX_EM_BREVE = window.LX_EM_BREVE.filter(n => !JA.includes(n));
})();
