// Nº 14 (stop gain): padrão da prévia 3 do Nº 12 (vozes, sem música, Lex lê os cartões, final Próximo + Siga a Lectnex)
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['E quando der',0]],[['lucro?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Com o',0]],[['stop gain',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Tipo a linha',0]],[['de chegada?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Realiza o lucro',0]],[['sozinha',1]]]}]},
 {tipo:'card', nome:'animC.mp4', voz:'vozC'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E se passar',0]],[['do alvo?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Lucro no bolso',1]],[['vale mais',0]]]}]},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Afastar o alvo',0]],[['pra ganhar mais?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Aí quem decide',0]],[['é a ganância',1]]]}]},
 {tipo:'card', nome:'animD.mp4', voz:'vozD'},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Stop e alvo',0]],[['andam juntos',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Quantos',0]],[['contratos?',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['quantos contratos',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
