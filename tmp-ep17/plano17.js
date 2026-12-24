// Nº 17 (a amiga do dólar): abre o arco do dólar (WDO) com a Duda. Padrão oficial (vozes, sem música, Lex lê os cartões, final Próximo + Siga a Lectnex).
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Essa é a Duda,',0]],[['ela só opera dólar',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['O meu negócio é o',0]],[['mini dólar',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Vou ter que comprar',0]],[['dólar de verdade?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['É um contrato',0]],[['na bolsa',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA', vozDe:10},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E quanto vale',0]],[['cada ponto?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Mini dólar: R$ 10',0]],[['Mini índice: R$ 0,20',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB', vozDe:10},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Cem reais com',0]],[['dez pontos?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['A perda anda igual.',0]],[['Stop sempre!',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['O que faz o dólar',0]],[['subir ou cair?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Isso eu te conto',0]],[['no próximo',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['o que mexe no dólar',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
