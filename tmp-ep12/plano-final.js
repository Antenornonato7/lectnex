// Nº 12 completo (quando o Gemini voltar): voz do Lex nos cartões e final igual ao Nº 11
window.PLANO = [
 {tipo:'cena', nome:'cena1b', dur:10, legendas:[
   {t0:0.5,t1:4.6,linhas:[[['E se o mercado',0]],[['for',0],['contra?',1]]]},
   {t0:5.0,t1:9.8,linhas:[[['Ué... é a',0]],[['corretora!',1]]]}]},
 {tipo:'cena', nome:'cena2', dur:10, legendas:[
   {t0:0.5,t1:4.6,linhas:[[['Chamada de',0]],[['margem?',1]]]},
   {t0:5.0,t1:9.8,linhas:[[['Pedido de',0]],[['mais garantia',1]]]}]},
 {tipo:'card', nome:'animA.mp4', voz:'vozA'},
 {tipo:'cena', nome:'cena3', dur:10, legendas:[
   {t0:0.5,t1:6.5,linhas:[[['Folga de só',0]],[['R$ 200',1]]]},
   {t0:6.8,t1:9.8,linhas:[[['E',0],['agora?',1]]]}]},
 {tipo:'cena', nome:'cena4', dur:10, legendas:[
   {t0:0.5,t1:4.0,linhas:[[['E se eu não',0]],[['fizer',0],['nada?',1]]]},
   {t0:4.3,t1:9.8,linhas:[[['A corretora',0]],[['zera',1],['sozinha',0]]]}]},
 {tipo:'card', nome:'animB.mp4', voz:'vozB'},
 {tipo:'cena', nome:'cena5b', dur:9.8, legendas:[
   {t0:0.8,t1:5.8,linhas:[[['Folga é o seu',0]],[['colchão',1]]]},
   {t0:6.0,t1:9.8,linhas:[[['Como limitar',0]],[['a',0],['perda?',1]]]}]},
 {tipo:'cena', nome:'fim2', dur:7, legendas:[
   {t0:0.3,t1:4.2,linhas:[[['Próximo:',0]],[['stop loss',1]]]},
   {t0:4.4,t1:7,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
