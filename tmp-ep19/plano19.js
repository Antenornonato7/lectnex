// Nº 19 (o dia do payroll): terceiro do arco do dólar. Retoma o fim do Nº 18, fecha puxando o Nº 20 (o Copom e o dólar). Padrão oficial.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Que dia é esse',0]],[['do payroll?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['O relatório de emprego',0]],[['dos EUA',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E quando sai',0]],[['esse relatório?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Geralmente numa sexta,',0]],[['às 10h30',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E o que isso tem a ver',0]],[['com o meu dólar?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Emprego forte,',0]],[['dólar tende a subir',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Entro na hora',0]],[['e fico rico!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Espere acalmar',0]],[['e use stop',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['E o Copom',0]],[['mexe no dólar?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Mexe muito!',0]],[['Te conto no próximo',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['o Copom e o dólar',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
