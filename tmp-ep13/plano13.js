// Nº 13 (stop loss): padrão da prévia 3 do Nº 12 (vozes, sem música, Lex lê os cartões, final Próximo + Siga a Lectnex)
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Como limitar',0]],[['a',0],['perda?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Com o',0]],[['stop loss',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Tipo o',0]],[['freio',1],['do carro?',0]]]},
   {t0:4.8,t1:9.8,linhas:[[['Uma ordem que',0]],[['sai sozinha',1]]]}]},
 {tipo:'card', nome:'animC.mp4', voz:'vozC'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E se o preço',0]],[['passar direto?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Limita, mas não é',0]],[['preço garantido',1]]]}]},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Tirar o stop',0]],[['só dessa vez?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['A perda fica',0]],[['sem freio',1]]]}]},
 {tipo:'card', nome:'animD.mp4', voz:'vozD'},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['O meu cinto de',0]],[['segurança',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['E quando der',0]],[['lucro?',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['stop gain',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
