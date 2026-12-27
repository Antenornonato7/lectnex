// Nº 24 (as letras do contrato): oitavo do arco do dólar. Retoma o fim do Nº 23, fecha puxando o Nº 25 (o ajuste diário). Padrão oficial.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Que letras são',0]],[['essas no contrato?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Cada mês do ano',0]],[['tem a sua letra',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Janeiro é A,',0]],[['fevereiro é B?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Não! Janeiro é F,',0]],[['fevereiro é G',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.8,linhas:[[['E o número no',0]],[['fim do código?',1]]]},
   {t0:5.1,t1:9.8,linhas:[[['É o ano:',0]],[['27 é 2027',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Em janeiro opero',0]],[['o de fevereiro?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Isso! O de janeiro',0]],[['vence no 1º dia útil',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Por que meu',0]],[['saldo mudou?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['É o ajuste diário.',0]],[['Te conto no próximo',1]]]}]},
 {tipo:'cena', nome:'fim', dur:8.2, legendas:[
   {t0:0.4,t1:4.6,linhas:[[['Próximo:',0]],[['o ajuste diário',1]]]},
   {t0:4.7,t1:8.1,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
