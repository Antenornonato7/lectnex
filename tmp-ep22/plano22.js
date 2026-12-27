// Nº 22 (o horário do mini dólar): sexto do arco do dólar. Retoma o fim do Nº 21, fecha puxando o Nº 23 (o vencimento do mini dólar). Padrão oficial.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Quando o dólar',0]],[['se mexe mais?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['O mini dólar abre',0]],[['às 9h da manhã',1]]]}]},
 {tipo:'cena', nome:'c2', dur:8.4, legendas:[
   {t0:0.5,t1:3.8,linhas:[[['E fecha',0]],[['que horas?',1]]]},
   {t0:4.1,t1:8.2,linhas:[[['Às 18h30,',0]],[['horário de Brasília',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E quando ele',0]],[['se mexe mais?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Na abertura e',0]],[['em notícia forte',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Vou operar só',0]],[['na abertura!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Mais movimento,',0]],[['mais risco',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Esse contrato',0]],[['vale pra sempre?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Ele vence todo mês.',0]],[['Te conto no próximo',1]]]}]},
 {tipo:'cena', nome:'fim', dur:8.2, legendas:[
   {t0:0.4,t1:4.6,linhas:[[['Próximo:',0]],[['o vencimento do contrato',1]]]},
   {t0:4.7,t1:8.1,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
