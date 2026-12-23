// Nº 16 (o diário do trader): padrão oficial (vozes, sem música, Lex lê os cartões, final Próximo + Siga a Lectnex). Fecha o arco de gestão de risco.
window.PLANO = [
 {tipo:'cena', nome:'c1', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Como sei se estou',0]],[['melhorando?',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['Anotando tudo num',0]],[['diário de trade',1]]]}]},
 {tipo:'cena', nome:'c2', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Eu lembro de tudo',0]],[['de cabeça!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['O caderno',0]],[['guarda tudo',1]]]}]},
 {tipo:'card', nome:'animE.mp4', voz:'vozE'},
 {tipo:'cena', nome:'c3', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Perdi seis de',0]],[['dez operações!',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Veja quanto ganhou',0]],[['nas outras quatro',1]]]}]},
 {tipo:'card', nome:'animF.mp4', voz:'vozF'},
 {tipo:'cena', nome:'c4', dur:10, legendas:[
   {t0:0.5,t1:4.5,linhas:[[['Errei mais vezes',0]],[['e ainda ganhei?',1]]]},
   {t0:4.8,t1:9.8,linhas:[[['Stop pequeno,',0]],[['alvo maior',1]]]}]},
 {tipo:'cena', nome:'c5', dur:10, legendas:[
   {t0:0.5,t1:5.0,linhas:[[['Agora eu tenho',0]],[['um plano!',1]]]},
   {t0:5.3,t1:9.8,linhas:[[['E esse tal de',0]],[['dólar?',1]]]}]},
 {tipo:'cena', nome:'fim', dur:6, legendas:[
   {t0:0.4,t1:3.7,linhas:[[['Próximo:',0]],[['a amiga do dólar',1]]]},
   {t0:3.8,t1:6,linhas:[[['Siga a',0]],[['Lectnex',1]]]}]}
];
window.PLANO.trilha = 0;
window.PLANO.vbps = 1.45e6;
