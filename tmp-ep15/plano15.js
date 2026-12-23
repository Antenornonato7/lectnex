// Nº 15 (quantos contratos): padrão oficial (vozes, sem música, Lex lê os cartões, final Próximo + Siga a Lectnex)
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Quantos contratos',0]],[['eu posso operar?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Depende de quanto',0]],[['você aceita perder',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Dez contratos e',0]],[['fico rico logo!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Primeiro a conta,',0]],[['depois a mão',1]]]}]},
 {tipo:'card', nome:'animC.mp4', voz:'vozC'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E quando a conta',0]],[['crescer?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['A mão cresce',0]],[['devagar',1]]]}]},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Dobrar a mão',0]],[['para recuperar?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Caminho mais rápido',0]],[['para zerar a conta',1]]]}]},
 {tipo:'card', nome:'animD.mp4', voz:'vozD'},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Primeiro a conta,',0]],[['depois a mão',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Como sei se estou',0]],[['melhorando?',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['o diário do trader',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
