// Nº 18 (o que mexe no dólar): segundo do arco do dólar. Retoma o fim do Nº 17, fecha puxando o Nº 19 (o dia do payroll). Padrão oficial.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['O que faz o dólar',0]],[['subir ou cair?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['É oferta',0]],[['e procura',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['E quem é que',0]],[['quer dólar?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Importador, viajante',0]],[['e investidor com medo',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vA'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['O que juros têm a ver',0]],[['com dólar?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Juro alto aqui',0]],[['atrai dólar',1]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vB'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['É só olhar os juros',0]],[['e acertar!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['É tendência,',0]],[['não certeza',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Que notícia',0]],[['muda tudo?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['O payroll,',0]],[['o emprego americano',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['o dia do payroll',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
