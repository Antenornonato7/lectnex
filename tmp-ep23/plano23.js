// Nº 23 (o vencimento do mini dólar): sétimo do arco do dólar. Retoma o fim do Nº 22, fecha puxando o Nº 24 (as letras do contrato). Padrão oficial.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['O contrato',0]],[['vence todo mês?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Vence no 1º',0]],[['dia útil do mês',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Alguém me',0]],[['entrega dólar?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Não! A conta é',0]],[['acertada em dinheiro',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.8,linhas:[[['E se eu quiser',0]],[['continuar?',1]]]},
   {t0:5.1,t1:9.8,linhas:[[['Fecha este e abre',0]],[['o do mês seguinte',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Nem vou ligar',0]],[['pra data!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Confira sempre',0]],[['o mês do contrato',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['E essas letras',0]],[['no nome?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Cada letra é um mês.',0]],[['Te conto no próximo',1]]]}]},
 {tipo:'cena', nome:'fim', dur:8.2, legendas:[
   {t0:0.4,t1:4.6,linhas:[[['Próximo:',0]],[['as letras do contrato',1]]]},
   {t0:4.7,t1:8.1,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
