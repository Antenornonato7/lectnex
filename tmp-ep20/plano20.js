// Nº 20 (o Copom e o dólar): quarto do arco do dólar. Retoma o fim do Nº 19, fecha puxando o Nº 21 (quanto vale um ponto do mini dólar). Padrão oficial.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Como o Copom mexe',0]],[['no meu dólar?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Ele decide os juros',0]],[['do Brasil: a Selic',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.0,linhas:[[['De quanto em quanto',0]],[['tempo ele decide?',1]]]},
   {t0:4.3,t1:9.8,linhas:[[['A cada',0]],[['45 dias',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Por que os juros daqui',0]],[['mexem no dólar?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Juros altos atraem',0]],[['dinheiro de fora',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.3,linhas:[[['É só ver se a Selic',0]],[['subiu ou caiu!',1]]]},
   {t0:4.6,t1:9.8,linhas:[[['Pesa a surpresa',0]],[['e o recado',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Quanto vale cada ponto',0]],[['do mini dólar?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Boa pergunta!',0]],[['Te conto no próximo',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['o ponto do mini dólar',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
