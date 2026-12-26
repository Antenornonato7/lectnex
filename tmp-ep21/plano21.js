// Nº 21 (quanto vale um ponto do mini dólar): quinto do arco do dólar. Retoma o fim do Nº 20, fecha puxando o Nº 22 (o horário do mini dólar). Padrão oficial.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Quanto vale cada ponto',0]],[['do mini dólar?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Cada ponto vale',0]],[['R$ 10 por contrato',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:3.8,linhas:[[['Dez reais?',0]],[['Só isso?',1]]]},
   {t0:4.1,t1:9.8,linhas:[[['O dólar anda',0]],[['muitos pontos num dia',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E se andar 20 pontos',0]],[['contra mim?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['1 contrato: R$ 200.',0]],[['5 contratos: R$ 1.000',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Mais contratos,',0]],[['mais ganho!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['E mais perda também!',0]],[['Comece pequeno',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Tem hora certa pro',0]],[['dólar se mexer mais?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Tem sim!',0]],[['Te conto no próximo',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['o horário do mini dólar',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
