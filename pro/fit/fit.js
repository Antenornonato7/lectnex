/* Lectnex Fit · app de treino dentro do Lectnex PRO (/pro/fit/).
   Dados de treino ficam só neste aparelho (localStorage). O acesso usa o mesmo login privado do PRO. */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const KEY = 'lectnexfit.v1';
const EQN = {B:'Barra', H:'Halteres', M:'Máquina', P:'Polia', C:'Peso do corpo', K:'Kettlebell', E:'Aparelho de cardio', L:'Elástico', N:'Mochila', G:'Garrafas de água'};
const GROUPS = ['Peito','Costas','Ombros','Bíceps','Tríceps','Quadríceps','Posterior','Glúteos','Panturrilha','Abdômen','Cardio'];

/* ---------- biblioteca de exercícios ---------- */
const RAW = [
['supino-reto','Supino reto com barra','Peito','B',['Tríceps','Ombros'],'Deite com os olhos sob a barra e as escápulas juntas.|Desça a barra até a linha do peito, cotovelos a uns 45°.|Empurre sem tirar o quadril do banco.'],
['supino-incl','Supino inclinado com barra','Peito','B',['Ombros','Tríceps'],'Banco a 30°, barra sobre a parte alta do peito.|Desça controlando até encostar de leve no peito.|Empurre em linha reta, sem arquear demais as costas.',{av:['ombro']}],
['supino-halter','Supino reto com halteres','Peito','H',['Tríceps','Ombros'],'Halteres na linha do peito, punhos firmes.|Desça até sentir o peito alongar.|Suba aproximando os halteres, sem bater.'],
['supino-incl-halter','Supino inclinado com halteres','Peito','H',['Ombros','Tríceps'],'Banco a 30°, halteres na linha do peito.|Desça devagar até sentir o peito alongar.|Empurre para cima sem bater os halteres.'],
['supino-maquina','Supino na máquina','Peito','M',['Tríceps','Ombros'],'Ajuste o banco para as pegadas ficarem na altura do peito.|Empurre sem travar totalmente os cotovelos.|Volte devagar até sentir o alongamento.',{b:1}],
['crucifixo','Crucifixo com halteres','Peito','H',['Ombros'],'Cotovelos levemente dobrados o tempo todo.|Abra os braços até sentir o peito alongar.|Feche como se abraçasse uma árvore.',{av:['ombro']}],
['crossover','Crossover na polia','Peito','P',['Ombros'],'Um passo à frente, tronco levemente inclinado.|Traga as mãos para a frente e para baixo, cruzando no fim.|Volte devagar sem deixar os braços passarem da linha do corpo.'],
['voador','Voador (peck deck)','Peito','M',['Ombros'],'Ajuste o banco para os cotovelos ficarem na altura do peito.|Feche os braços contraindo o peito.|Abra devagar até sentir o alongamento.'],
['flexao','Flexão de braço','Peito','C',['Tríceps','Ombros','Abdômen'],'Mãos um pouco mais abertas que os ombros, corpo reto.|Desça até o peito quase tocar o chão.|Empurre o chão mantendo o abdômen firme.',{av:['punho']}],
['paralelas','Mergulho nas paralelas','Peito','C',['Tríceps','Ombros'],'Tronco levemente inclinado à frente.|Desça até os cotovelos chegarem a 90°.|Empurre até estender os braços.',{av:['ombro']}],
['puxada-frontal','Puxada frontal','Costas','P',['Bíceps'],'Pegada um pouco mais aberta que os ombros.|Puxe a barra até a parte alta do peito, peito para fora.|Suba devagar até esticar os braços.'],
['barra-fixa','Barra fixa','Costas','C',['Bíceps'],'Pendure-se com as palmas para a frente e os ombros firmes.|Puxe até o queixo passar a barra.|Desça controlando até esticar os braços.'],
['remada-curvada','Remada curvada com barra','Costas','B',['Bíceps','Lombar'],'Tronco inclinado a uns 45°, coluna neutra.|Puxe a barra até o umbigo, cotovelos perto do corpo.|Desça controlando sem arredondar as costas.',{av:['lombar']}],
['remada-unilateral','Remada unilateral com halter','Costas','H',['Bíceps'],'Apoie joelho e mão no banco, costas retas.|Puxe o halter em direção ao quadril.|Desça até esticar o braço, sem girar o tronco.'],
['remada-baixa','Remada baixa sentada','Costas','P',['Bíceps'],'Sente com os joelhos levemente dobrados e o peito alto.|Puxe o triângulo até o abdômen, juntando as escápulas.|Estique os braços devagar, sem curvar as costas.'],
['remada-cavalinho','Remada cavalinho','Costas','B',['Bíceps','Lombar'],'Pés firmes, tronco inclinado e coluna neutra.|Puxe a pegada até o peito.|Desça controlando.',{av:['lombar']}],
['remada-maquina','Remada na máquina','Costas','M',['Bíceps'],'Peito apoiado no encosto.|Puxe as pegadas juntando as escápulas.|Volte devagar até esticar os braços.'],
['pulldown','Pulldown com braços estendidos','Costas','P',[],'Em pé, de frente para a polia alta, braços quase retos.|Leve a barra até as coxas usando as costas.|Volte devagar até a altura dos olhos.'],
['terra','Levantamento terra','Costas','B',['Posterior','Glúteos'],'Barra sobre o meio do pé, coluna neutra.|Empurre o chão e estenda quadril e joelhos juntos.|Desça a barra rente às pernas.',{av:['lombar'],m:['Lombar','Costas']}],
['encolhimento','Encolhimento com halteres','Costas','H',[],'Braços esticados ao lado do corpo.|Suba os ombros em direção às orelhas.|Segure um segundo e desça devagar.',{m:['Trapézio']}],
['desenv-halter','Desenvolvimento com halteres','Ombros','H',['Tríceps'],'Sentado, halteres na altura das orelhas.|Empurre para cima sem bater os halteres.|Desça até os cotovelos passarem um pouco da linha dos ombros.'],
['desenv-militar','Desenvolvimento militar com barra','Ombros','B',['Tríceps','Abdômen'],'Em pé, barra na altura da clavícula, glúteos contraídos.|Empurre a barra acima da cabeça.|Desça controlando sem arquear a lombar.',{av:['ombro','lombar']}],
['desenv-maquina','Desenvolvimento na máquina','Ombros','M',['Tríceps'],'Ajuste o banco para as pegadas ficarem na altura dos ombros.|Empurre para cima sem travar os cotovelos.|Desça devagar.',{b:1}],
['elev-lateral','Elevação lateral com halteres','Ombros','H',[],'Cotovelos levemente dobrados.|Suba os braços até a linha dos ombros.|Desça devagar, sem balançar o corpo.'],
['elev-lateral-polia','Elevação lateral na polia','Ombros','P',[],'Polia baixa, cabo passando na frente do corpo.|Suba o braço até a linha do ombro.|Desça devagar, mantendo a tensão no cabo.'],
['elev-frontal','Elevação frontal','Ombros','H',[],'Halteres na frente das coxas.|Suba os braços à frente até a altura dos ombros.|Desça devagar.',{av:['ombro']}],
['crucifixo-inv','Crucifixo invertido','Ombros','H',['Costas'],'Tronco inclinado à frente, coluna neutra.|Abra os braços para os lados até a linha dos ombros.|Desça devagar.',{v:'b'}],
['face-pull','Face pull','Ombros','P',['Costas'],'Corda na polia alta, na altura do rosto.|Puxe a corda em direção à testa, abrindo os cotovelos.|Volte devagar.',{v:'b'}],
['rosca-direta','Rosca direta com barra','Bíceps','B',[],'Em pé, cotovelos colados ao corpo.|Suba a barra sem balançar o tronco.|Desça devagar até quase esticar os braços.',{av:['punho']}],
['rosca-alternada','Rosca alternada','Bíceps','H',[],'Em pé ou sentado, palmas viradas para o corpo.|Suba um halter girando a palma para cima.|Desça devagar e troque de braço.'],
['rosca-martelo','Rosca martelo','Bíceps','H',[],'Palmas viradas uma para a outra.|Suba o halter mantendo o cotovelo parado.|Desça devagar.'],
['rosca-scott','Rosca Scott','Bíceps','M',[],'Braços apoiados no banco Scott.|Suba até a contração total.|Desça devagar sem travar o cotovelo.'],
['rosca-concentrada','Rosca concentrada','Bíceps','H',[],'Sentado, cotovelo apoiado na parte interna da coxa.|Suba o halter até o ombro.|Desça devagar.'],
['rosca-polia','Rosca na polia','Bíceps','P',[],'Polia baixa com barra reta ou corda.|Suba mantendo os cotovelos colados ao corpo.|Desça devagar.'],
['triceps-corda','Tríceps na polia com corda','Tríceps','P',[],'Cotovelos colados ao corpo.|Estenda os braços abrindo a corda no fim.|Volte devagar até 90°.'],
['triceps-barra','Tríceps na polia com barra','Tríceps','P',[],'Cotovelos colados ao corpo, tronco firme.|Empurre a barra até esticar os braços.|Volte devagar.'],
['triceps-testa','Tríceps testa','Tríceps','B',[],'Deitado, barra acima do peito.|Dobre os cotovelos levando a barra até a testa.|Estenda os braços sem abrir os cotovelos.',{av:['punho','ombro']}],
['triceps-frances','Tríceps francês','Tríceps','H',[],'Sentado, halter atrás da cabeça com as duas mãos.|Estenda os braços para cima.|Desça devagar, cotovelos apontando para a frente.',{av:['ombro']}],
['triceps-banco','Mergulho no banco','Tríceps','C',['Peito'],'Mãos no banco atrás do corpo.|Desça dobrando os cotovelos até 90°.|Empurre até esticar os braços.',{av:['ombro','punho']}],
['supino-fechado','Supino com pegada fechada','Tríceps','B',['Peito'],'Mãos na largura dos ombros.|Desça a barra até a parte baixa do peito, cotovelos perto do corpo.|Empurre até esticar os braços.',{av:['punho']}],
['agachamento','Agachamento livre','Quadríceps','B',['Glúteos','Posterior'],'Barra apoiada no trapézio, pés na largura dos ombros.|Desça como se fosse sentar, joelhos na direção dos pés.|Suba empurrando o chão, peito alto.',{av:['joelho','lombar']}],
['agach-goblet','Agachamento goblet','Quadríceps','H',['Glúteos'],'Halter junto ao peito, cotovelos para baixo.|Desça entre as pernas mantendo o tronco alto.|Suba empurrando o chão.'],
['leg-press','Leg press 45°','Quadríceps','M',['Glúteos'],'Pés no meio da plataforma, na largura dos ombros.|Desça até os joelhos chegarem perto de 90°.|Empurre sem travar os joelhos.',{b:1}],
['hack','Agachamento hack','Quadríceps','M',['Glúteos'],'Costas apoiadas, pés à frente na plataforma.|Desça controlando até 90° ou um pouco mais.|Suba empurrando com o pé inteiro.',{av:['joelho']}],
['extensora','Cadeira extensora','Quadríceps','M',[],'Ajuste o encosto para o joelho ficar alinhado ao eixo da máquina.|Estenda as pernas e segure um segundo.|Desça devagar.',{b:1,av:['joelho']}],
['bulgaro','Agachamento búlgaro','Quadríceps','H',['Glúteos'],'Pé de trás apoiado no banco.|Desça até o joelho de trás quase tocar o chão.|Suba empurrando com a perna da frente.',{av:['joelho']}],
['afundo','Afundo (passada)','Quadríceps','H',['Glúteos'],'Dê um passo longo à frente.|Desça até os dois joelhos ficarem a 90°.|Volte empurrando com a perna da frente.',{av:['joelho']}],
['stiff','Stiff','Posterior','B',['Glúteos','Lombar'],'Joelhos levemente dobrados, barra perto das pernas.|Leve o quadril para trás até sentir alongar atrás da coxa.|Volte contraindo glúteos, coluna neutra.',{av:['lombar']}],
['terra-romeno','Terra romeno com halteres','Posterior','H',['Glúteos'],'Halteres na frente das coxas.|Leve o quadril para trás com a coluna neutra.|Volte contraindo os glúteos.'],
['flexora-mesa','Mesa flexora','Posterior','M',[],'Deitado, rolo logo acima dos calcanhares.|Dobre os joelhos levando o rolo ao glúteo.|Desça devagar.'],
['flexora-cadeira','Cadeira flexora','Posterior','M',[],'Sentado, rolo atrás dos tornozelos.|Puxe o rolo para baixo dobrando os joelhos.|Volte devagar.',{b:1}],
['hip-thrust','Elevação pélvica','Glúteos','B',['Posterior'],'Costas apoiadas no banco, barra sobre o quadril.|Suba o quadril até alinhar com o tronco.|Segure um segundo e desça devagar.'],
['ponte-gluteo','Ponte de glúteo','Glúteos','C',['Posterior'],'Deitado, pés no chão perto do glúteo.|Suba o quadril contraindo os glúteos.|Desça devagar.'],
['abdutora','Cadeira abdutora','Glúteos','M',[],'Sentado, costas apoiadas.|Abra as pernas contra a resistência.|Volte devagar.'],
['gluteo-polia','Glúteo na polia (coice)','Glúteos','P',['Posterior'],'Tornozeleira na polia baixa.|Leve a perna para trás sem arquear a lombar.|Volte devagar.'],
['panturrilha-pe','Panturrilha em pé','Panturrilha','M',[],'Ponta dos pés na plataforma.|Suba o máximo que puder e segure um segundo.|Desça até sentir alongar.',{b:1}],
['panturrilha-sentado','Panturrilha sentado','Panturrilha','M',[],'Joelhos sob o apoio, ponta dos pés na plataforma.|Suba o calcanhar o máximo possível.|Desça devagar até alongar.'],
['panturrilha-uni','Panturrilha unilateral com halter','Panturrilha','H',[],'Um pé num degrau, halter na mão do mesmo lado.|Suba na ponta do pé.|Desça devagar até alongar.'],
['prancha','Prancha','Abdômen','C',['Ombros'],'Antebraços no chão, corpo reto da cabeça aos pés.|Contraia abdômen e glúteos.|Respire normalmente e segure o tempo marcado.',{t:'t'}],
['abd-crunch','Abdominal crunch','Abdômen','C',[],'Deitado, joelhos dobrados.|Suba o tronco tirando as escápulas do chão.|Desça devagar sem puxar o pescoço.'],
['elev-pernas','Elevação de pernas','Abdômen','C',[],'Deitado, mãos ao lado do corpo.|Suba as pernas esticadas até 90°.|Desça devagar sem tirar a lombar do chão.'],
['abd-polia','Abdominal na polia','Abdômen','P',[],'Ajoelhado, corda na polia alta atrás da cabeça.|Enrole o tronco levando os cotovelos aos joelhos.|Volte devagar.'],
['bike','Bicicleta ergométrica','Cardio','E',['Panturrilha'],'Ajuste o banco na altura do quadril.|Pedale forte no tempo marcado.|Descanse pedalando leve.',{t:'t',m:['Quadríceps']}],
['esteira','Caminhada inclinada na esteira','Cardio','E',['Quadríceps'],'Inclinação alta, velocidade de caminhada rápida.|Não segure no apoio.|Mantenha o ritmo no tempo marcado.',{t:'t',m:['Glúteos','Panturrilha']}],
['remo','Remo ergômetro','Cardio','E',['Quadríceps','Bíceps'],'Empurre com as pernas primeiro.|Depois puxe com as costas e os braços.|Volte na ordem inversa.',{t:'t',m:['Costas']}],
['burpee','Burpee','Cardio','C',['Peito','Quadríceps'],'Agache e apoie as mãos no chão.|Jogue as pernas para trás e volte.|Suba com um salto.',{av:['joelho','punho'],m:['Quadríceps','Peito']}],
['escalador','Escalador (mountain climber)','Cardio','C',['Ombros'],'Posição de flexão, braços esticados.|Traga os joelhos ao peito alternando rápido.|Mantenha o quadril baixo.',{t:'t',av:['punho'],m:['Abdômen']}],
['polichinelo','Polichinelo','Cardio','C',['Ombros'],'Salte abrindo pernas e braços.|Volte fechando.|Ritmo constante no tempo marcado.',{t:'t',av:['joelho'],m:['Panturrilha']}],
['kb-swing','Swing com kettlebell','Cardio','K',['Lombar'],'Kettlebell entre as pernas, quadril para trás.|Projete o quadril à frente e balance o peso até o peito.|Deixe descer e repita.',{av:['lombar'],m:['Glúteos','Posterior']}],
['corda','Pular corda','Cardio','C',[],'Saltos baixos na ponta dos pés.|Gire a corda com os punhos.|Ritmo constante no tempo marcado.',{t:'t',m:['Panturrilha']}],
['supino-decl','Supino declinado com barra','Peito','B',['Tríceps','Ombros'],'Prenda as pernas no apoio e deite no banco declinado.|Desça a barra até a parte baixa do peito.|Empurre em linha reta sem tirar as costas do banco.'],
['flexao-incl','Flexão inclinada no banco','Peito','C',['Tríceps','Ombros','Abdômen'],'Mãos na borda do banco, corpo reto dos ombros aos pés.|Desça o peito até perto do banco.|Empurre mantendo o abdômen firme. É a flexão mais leve, boa para começar.',{av:['punho']}],
['barra-graviton','Barra fixa assistida (graviton)','Costas','M',['Bíceps'],'Escolha o peso de ajuda: quanto mais peso, mais fácil.|Joelhos na plataforma, puxe até o queixo passar a barra.|Desça devagar até esticar os braços.'],
['barra-supinada','Barra fixa supinada','Costas','C',['Bíceps'],'Pegada na largura dos ombros, palmas viradas para você.|Puxe até o queixo passar a barra.|Desça controlando até esticar os braços.'],
['puxada-triangulo','Puxada com triângulo','Costas','P',['Bíceps'],'Coxas presas no apoio, segure o triângulo.|Puxe até a parte alta do peito, tronco levemente para trás.|Suba devagar até esticar os braços.'],
['pullover-polia','Pullover na polia','Costas','P',[],'Polia alta com corda, tronco inclinado à frente.|Leve a corda até as coxas com os braços quase retos.|Volte devagar até sentir as costas alongarem.'],
['extensao-lombar','Extensão lombar 45°','Costas','C',['Glúteos','Posterior'],'Quadril apoiado na almofada, pés presos.|Desça o tronco com a coluna reta.|Suba até alinhar o corpo, sem passar da linha.',{m:['Lombar'],v:'b'}],
['desenv-arnold','Desenvolvimento Arnold','Ombros','H',['Tríceps'],'Sentado, halteres na frente do rosto, palmas para você.|Suba girando as palmas para a frente.|Desça fazendo o giro ao contrário.',{av:['ombro']}],
['elev-lateral-maq','Elevação lateral na máquina','Ombros','M',[],'Ajuste o banco para o ombro ficar no eixo da máquina.|Suba os braços até a linha dos ombros.|Desça devagar.'],
['crucifixo-inv-maq','Crucifixo inverso na máquina','Ombros','M',['Costas'],'Peito no encosto, pegadas na altura dos ombros.|Abra os braços para trás até a linha do corpo.|Volte devagar.',{v:'b'}],
['rosca-inclinada','Rosca inclinada com halteres','Bíceps','H',[],'Banco a 45°, braços pendurados para trás.|Suba os halteres sem levar os cotovelos à frente.|Desça devagar até esticar.'],
['triceps-acima-polia','Tríceps na polia acima da cabeça','Tríceps','P',[],'De costas para a polia, corda atrás da cabeça.|Estenda os braços para a frente e para cima.|Volte devagar até sentir o tríceps alongar.'],
['triceps-coice','Tríceps coice com halter','Tríceps','H',[],'Joelho e mão no banco, braço colado ao corpo.|Estenda o cotovelo levando o halter para trás.|Volte devagar sem mexer o braço.'],
['agach-smith','Agachamento no Smith','Quadríceps','M',['Glúteos'],'Barra no trapézio, pés um pouco à frente do corpo.|Desça até as coxas ficarem paralelas ao chão.|Suba empurrando o chão.',{b:1}],
['agach-frontal','Agachamento frontal','Quadríceps','B',['Glúteos','Abdômen'],'Barra na frente dos ombros, cotovelos altos.|Desça com o tronco bem ereto.|Suba empurrando o chão.',{av:['punho']}],
['subida-banco','Subida no banco','Quadríceps','H',['Glúteos'],'Pé inteiro em cima do banco, halteres ao lado do corpo.|Suba empurrando com a perna de cima.|Desça devagar e troque de perna.',{av:['joelho']}],
['flexora-pe','Flexora em pé','Posterior','M',[],'Rolo atrás do tornozelo, mãos no apoio.|Dobre o joelho levando o calcanhar ao glúteo.|Desça devagar e troque de perna.'],
['stiff-uni','Stiff unilateral com halter','Posterior','H',['Glúteos'],'Apoio numa perna, joelho levemente dobrado.|Incline o tronco levando a outra perna para trás.|Volte contraindo o glúteo.'],
['adutora','Cadeira adutora','Quadríceps','M',[],'Sentado, apoios na parte de dentro dos joelhos.|Feche as pernas contra a resistência.|Abra devagar. Trabalha a parte interna da coxa.'],
['hip-thrust-maq','Elevação pélvica na máquina','Glúteos','M',['Posterior'],'Costas no encosto e cinto sobre o quadril.|Suba o quadril até alinhar com o tronco.|Segure um segundo e desça devagar.'],
['pant-legpress','Panturrilha no leg press','Panturrilha','M',[],'Ponta dos pés na borda da plataforma, joelhos quase retos.|Empurre com a ponta dos pés o máximo que puder.|Volte devagar até sentir alongar.'],
['prancha-lateral','Prancha lateral','Abdômen','C',['Glúteos'],'Antebraço no chão embaixo do ombro.|Suba o quadril até o corpo ficar reto.|Segure respirando normalmente e troque de lado.',{t:'t'}],
['dead-bug','Dead bug','Abdômen','C',[],'Deitado, braços para o teto e joelhos a 90°.|Estique um braço e a perna oposta, lombar colada ao chão.|Volte e troque de lado.'],
['elev-pernas-barra','Elevação de pernas na barra','Abdômen','C',[],'Pendurado na barra, ombros firmes.|Suba as pernas até a altura do quadril ou mais.|Desça devagar sem balançar.',{av:['ombro']}],
['pallof','Pallof press','Abdômen','P',['Ombros'],'De lado para a polia, puxador junto ao peito.|Empurre os braços à frente sem deixar o tronco girar.|Volte devagar e troque de lado.'],
['eliptico','Elíptico (transport)','Cardio','E',['Quadríceps','Glúteos'],'Mãos nas alças, postura ereta.|Pedale empurrando com pernas e braços.|Mantenha o ritmo no tempo marcado.',{t:'t',m:['Quadríceps']}],
['casa-remada-elastico','Remada sentado com elástico','Costas','L',['Bíceps'],'Sentado no chão, pernas esticadas e o elástico passando na sola dos pés.|Puxe os pegadores até a cintura, juntando as escápulas.|Volte devagar até esticar os braços.',{ho:1}],
['casa-puxada-elastico','Puxada com elástico na porta','Costas','L',['Bíceps'],'Prenda o elástico no alto da porta fechada e ajoelhe de frente para ela.|Puxe os cotovelos para baixo até a altura das costelas.|Volte devagar com os braços esticados para cima.',{ho:1}],
['casa-remada-mesa','Remada invertida na mesa','Costas','C',['Bíceps'],'Deite embaixo de uma mesa firme e segure a borda.|Com o corpo reto, puxe o peito até perto da mesa.|Desça devagar. Teste antes se a mesa aguenta o seu peso.',{ho:1,nd:['mesa']}],
['casa-supino-elastico','Supino em pé com elástico','Peito','L',['Tríceps','Ombros'],'Passe o elástico atrás das costas, na altura das escápulas.|Empurre os pegadores à frente até esticar os braços.|Volte devagar com as mãos ao lado do peito.',{ho:1}],
['casa-flexao-diamante','Flexão diamante','Tríceps','C',['Peito'],'Mãos juntas embaixo do peito, formando um losango.|Desça com os cotovelos colados ao corpo.|Suba sem deixar o quadril cair.',{ho:1,av:['punho']}],
['casa-flexao-pes-cadeira','Flexão com os pés na cadeira','Peito','C',['Ombros','Tríceps'],'Mãos no chão e pés no assento de uma cadeira firme.|Desça o peito até perto do chão com o corpo reto.|Suba empurrando o chão. Trabalha a parte de cima do peito.',{ho:1,nd:['cadeira']}],
['casa-desenv-elastico','Desenvolvimento com elástico','Ombros','L',['Tríceps'],'Pise no meio do elástico e segure os pegadores na altura dos ombros.|Empurre para cima até esticar os braços.|Desça devagar até os ombros.',{ho:1,av:['ombro']}],
['casa-elev-lateral-elastico','Elevação lateral com elástico','Ombros','L',[],'Pise no meio do elástico, braços ao lado do corpo.|Abra os braços até a linha dos ombros, cotovelos levemente dobrados.|Desça devagar.',{ho:1}],
['casa-face-pull-elastico','Face pull com elástico','Ombros','L',['Costas'],'Prenda o elástico na porta, na altura do rosto.|Puxe em direção à testa abrindo os cotovelos.|Volte devagar com os braços esticados.',{ho:1,v:'b'}],
['casa-rosca-elastico','Rosca com elástico','Bíceps','L',[],'Pise no meio do elástico, palmas para a frente.|Suba os pegadores até os ombros com os cotovelos colados.|Desça devagar até esticar.',{ho:1}],
['casa-triceps-elastico','Tríceps com elástico acima da cabeça','Tríceps','L',[],'Prenda uma ponta embaixo do pé de trás e segure a outra atrás da cabeça.|Estique os braços para cima.|Volte devagar até os cotovelos apontarem para o teto.',{ho:1}],
['casa-bulgaro-cadeira','Búlgaro na cadeira','Quadríceps','C',['Glúteos'],'Pé de trás apoiado no assento de uma cadeira firme.|Desça até a coxa da frente ficar paralela ao chão.|Suba empurrando com a perna da frente e troque de lado.',{ho:1,nd:['cadeira'],av:['joelho']}],
['casa-afundo-reverso','Afundo para trás','Quadríceps','C',['Glúteos'],'Em pé, mãos na cintura.|Dê um passo longo para trás e desça até os dois joelhos ficarem a 90°.|Volte empurrando com a perna da frente e troque de lado.',{ho:1,av:['joelho']}],
['casa-ponte-uni','Ponte de glúteo com uma perna','Glúteos','C',['Posterior'],'Deitado, um pé no chão e a outra perna esticada no ar.|Suba o quadril até alinhar ombro e joelho.|Segure um segundo, desça devagar e troque de lado.',{ho:1}],
['casa-good-morning-elastico','Good morning com elástico','Posterior','L',['Glúteos'],'Pise no elástico e passe-o atrás do pescoço, sobre os ombros.|Leve o quadril para trás com a coluna reta e os joelhos levemente dobrados.|Volte contraindo o glúteo.',{ho:1,av:['lombar']}],
['casa-flexora-toalha','Flexora com toalha no chão','Posterior','C',['Glúteos'],'Deitado num chão liso, calcanhares sobre uma toalha e quadril subido.|Puxe a toalha com os calcanhares até perto do glúteo.|Estique as pernas devagar sem baixar o quadril.',{ho:1}],
['casa-panturrilha-degrau','Panturrilha no degrau','Panturrilha','C',[],'Ponta dos pés na borda de um degrau, mão apoiada.|Desça os calcanhares abaixo do degrau.|Suba na ponta dos pés o máximo que puder.',{ho:1}],
['casa-superman','Superman','Costas','C',['Glúteos'],'Deitado de bruços, braços esticados à frente.|Levante braços, peito e pernas ao mesmo tempo.|Segure um segundo e desça devagar.',{ho:1,av:['lombar'],m:['Costas']}],
['casa-remada-mochila','Remada curvada com mochila','Costas','N',['Bíceps','Lombar'],'Joelhos levemente dobrados, quadril para trás e tronco inclinado com as costas retas.|Segure a mochila pela alça e puxe até a barriga, com os cotovelos perto do corpo.|Desça devagar até esticar os braços, sem mexer o tronco.',{ho:1,av:['lombar']}],
['casa-desenv-mochila','Desenvolvimento com mochila','Ombros','N',['Tríceps'],'Em pé, segure a mochila deitada, uma mão de cada lado, na altura do peito.|Empurre para cima até esticar os braços, com o abdômen firme.|Desça devagar até o peito.',{ho:1,av:['ombro']}],
['casa-rosca-mochila','Rosca com mochila','Bíceps','N',[],'Segure a alça de cima com as duas mãos, palmas para a frente.|Suba a mochila até o peito com os cotovelos colados ao corpo.|Desça devagar até esticar os braços, sem balançar o tronco.',{ho:1}],
['casa-agach-mochila','Agachamento com mochila no peito','Quadríceps','N',['Glúteos'],'Abrace a mochila contra o peito, pés na largura dos ombros.|Desça com o tronco ereto até as coxas ficarem paralelas ao chão.|Suba empurrando o chão com o pé inteiro.',{ho:1}],
['casa-stiff-mochila','Stiff com mochila','Posterior','N',['Glúteos','Lombar'],'Em pé, segure a mochila pela alça na frente das coxas.|Leve o quadril para trás com as costas retas e a mochila perto das pernas.|Volte contraindo os glúteos.',{ho:1,av:['lombar']}],
['casa-ponte-mochila','Ponte de glúteo com mochila','Glúteos','N',['Posterior'],'Deitado, pés no chão e a mochila deitada sobre o quadril, segura com as mãos.|Suba o quadril até alinhar ombros, quadril e joelhos.|Segure um segundo e desça devagar.',{ho:1}],
['casa-supino-mochila','Supino no chão com mochila','Peito','N',['Tríceps','Ombros'],'Deitado, joelhos dobrados, segure a mochila deitada, uma mão de cada lado, sobre o peito.|Empurre para cima até esticar os braços.|Desça devagar até os braços encostarem de leve no chão.',{ho:1}],
['casa-elev-lateral-garrafa','Elevação lateral com garrafas','Ombros','G',[],'Uma garrafa cheia em cada mão, braços ao lado do corpo.|Abra os braços até a linha dos ombros, cotovelos levemente dobrados.|Desça devagar até as garrafas voltarem ao lado do corpo.',{ho:1}],
['casa-crucifixo-inv-garrafa','Crucifixo inverso com garrafas','Ombros','G',['Costas'],'Tronco inclinado com as costas retas, uma garrafa em cada mão embaixo do peito.|Abra os braços para os lados até a altura dos ombros, juntando as escápulas.|Desça devagar, sem balançar o tronco.',{ho:1,v:'b'}],
['casa-triceps-garrafa','Tríceps com garrafa acima da cabeça','Tríceps','G',[],'Segure uma garrafa grande com as duas mãos, atrás da cabeça, cotovelos para cima.|Estique os braços até a garrafa ficar acima da cabeça.|Desça devagar sem abrir os cotovelos.',{ho:1,av:['ombro']}],
/* 24 exercícios de dezembro de 2026, onde faltava opção: kettlebell (só havia o swing), elástico para pernas, glúteos,
   panturrilha e abdômen, halteres sem banco, ombro sem equipamento, e polias e máquinas sem alternativa na academia.
   so:1 = na academia aparece só na troca; a rotina automática não escolhe. */
['kb-agach','Agachamento goblet com kettlebell','Quadríceps','K',['Glúteos'],'Segure o kettlebell junto ao peito, pelas laterais da alça, cotovelos para baixo.|Desça com o peito alto e os calcanhares no chão, joelhos na direção dos pés.|Suba empurrando o chão com o pé inteiro.',{so:1}],
['kb-remada','Remada unilateral com kettlebell','Costas','K',['Bíceps'],'Um pé à frente, tronco inclinado com as costas retas e a mão livre apoiada na coxa.|Puxe o kettlebell até o quadril, cotovelo perto do corpo.|Desça devagar até esticar o braço, sem girar o tronco, e troque de lado.',{so:1,av:['lombar']}],
['kb-desenv','Desenvolvimento unilateral com kettlebell','Ombros','K',['Tríceps','Abdômen'],'Kettlebell apoiado no antebraço, mão na altura da clavícula e punho reto.|Empurre para cima até o braço ficar esticado ao lado da orelha.|Desça devagar até o ombro, sem inclinar o tronco, e troque de lado.',{so:1,av:['ombro','punho']}],
['kb-terra','Levantamento terra com kettlebell','Posterior','K',['Glúteos','Lombar'],'Kettlebell no chão entre os pés, na largura dos ombros.|Leve o quadril para trás, dobre pouco os joelhos e segure a alça com as costas retas.|Suba levando o quadril à frente e contraia os glúteos no fim.',{so:1,av:['lombar']}],
['kb-supino-chao','Supino no chão com kettlebell','Peito','K',['Tríceps','Ombros'],'Deitado, joelhos dobrados, kettlebell apoiado no antebraço e punho reto.|Empurre para cima até esticar o braço.|Desça até o braço encostar de leve no chão e troque de lado.',{so:1,av:['punho']}],
['kb-rosca','Rosca com kettlebell','Bíceps','K',[],'Segure as laterais da alça com as duas mãos, braços esticados na frente do corpo.|Suba o kettlebell até o peito com os cotovelos colados ao corpo.|Desça devagar até esticar os braços, sem balançar.',{so:1}],
['kb-triceps','Tríceps com kettlebell acima da cabeça','Tríceps','K',[],'Segure as laterais da alça com as duas mãos, kettlebell atrás da cabeça e cotovelos para cima.|Estique os braços até o kettlebell ficar acima da cabeça.|Desça devagar sem abrir os cotovelos.',{so:1,av:['ombro']}],
['supino-chao-halter','Supino no chão com halteres','Peito','H',['Tríceps','Ombros'],'Deitado no chão, joelhos dobrados, halteres sobre o peito.|Empurre até esticar os braços.|Desça até os braços encostarem de leve no chão. Dispensa banco.',{so:1}],
['ponte-halter','Ponte de glúteo com halter','Glúteos','H',['Posterior'],'Deitado, pés no chão na largura do quadril, halter sobre o quadril e seguro com as mãos.|Suba empurrando com os calcanhares até alinhar ombros, quadril e joelhos.|Segure um segundo e desça devagar.',{so:1}],
['pant-sentado-halter','Panturrilha sentado com halteres','Panturrilha','H',[],'Sentado, joelhos a 90°, um halter sobre cada coxa, perto do joelho.|Suba os calcanhares o máximo que puder e segure um segundo.|Desça devagar até o calcanhar encostar no chão.',{so:1}],
['flexao-pike','Flexão pike','Ombros','C',['Tríceps','Peito'],'Mãos e pés no chão, quadril alto, corpo em V invertido.|Dobre os cotovelos levando a cabeça para perto do chão, à frente das mãos.|Empurre até esticar os braços sem deixar o quadril cair.',{so:1,av:['ombro','punho']}],
['bird-dog','Bird dog','Abdômen','C',['Lombar','Glúteos'],'Em 4 apoios, mãos embaixo dos ombros e joelhos embaixo do quadril.|Estique um braço e a perna oposta, sem girar nem afundar a lombar.|Volte devagar e troque de lado.'],
['remada-apoiada','Remada com halteres apoiada no banco','Costas','H',['Bíceps'],'Banco inclinado, uns 30 a 45°, peito apoiado e pés no chão.|Puxe os halteres até as costelas, cotovelos perto do corpo, juntando as escápulas.|Desça devagar até esticar os braços. O apoio alivia a lombar.',{gy:1}],
['crossover-baixo','Crossover na polia baixa','Peito','P',['Ombros'],'Polias embaixo, um pé à frente e braços abertos para baixo.|Suba as mãos até elas se encontrarem na frente do peito alto, cotovelos levemente dobrados.|Volte devagar. Trabalha mais a parte de cima do peito.'],
['supino-incl-maq','Supino inclinado na máquina','Peito','M',['Ombros','Tríceps'],'Ajuste o banco para as pegadas ficarem na altura do peito alto.|Empurre para cima e para a frente sem travar os cotovelos.|Volte devagar, sem deixar o peso encostar.'],
['triceps-maq','Mergulho sentado na máquina','Tríceps','M',['Peito','Ombros'],'Costas no encosto, pés no chão e cotovelos dobrados a uns 90°, apontando para trás.|Empurre as pegadas para baixo até quase esticar os braços.|Volte devagar, sem deixar o peso encostar.',{av:['ombro']}],
['abd-maq','Abdominal na máquina','Abdômen','M',[],'Sentado, segure as pegadas e apoie os pés.|Enrole o tronco para a frente contraindo o abdômen.|Volte devagar, sem deixar o peso encostar.'],
['pull-through','Pull-through na polia','Posterior','P',['Glúteos'],'De costas para a polia baixa, corda passando entre as pernas, alguns passos à frente.|Leve o quadril para trás com as costas retas, deixando a corda ir entre as coxas.|Volte levando o quadril à frente e contraia os glúteos.',{av:['lombar']}],
['casa-agach-elastico','Agachamento com elástico','Quadríceps','L',['Glúteos'],'Pise no elástico com os dois pés, na largura dos ombros, pegadores na altura dos ombros.|Desça com o peito alto e os calcanhares no chão.|Suba empurrando o chão. Quanto mais curto o elástico, mais difícil.',{ho:1}],
['casa-coice-elastico','Coice em pé com elástico','Glúteos','L',['Posterior'],'Passe um pegador no tornozelo e pise no elástico com o outro pé. Apoie as mãos no encosto de uma cadeira ou na parede.|Leve a perna para trás, esticada, sem arquear a lombar.|Volte devagar e troque de perna.',{ho:1}],
['casa-flexora-elastico','Flexora em pé com elástico','Posterior','L',[],'Passe um pegador no tornozelo e pise no elástico com o outro pé. Apoie as mãos no encosto de uma cadeira ou na parede.|Dobre o joelho levando o calcanhar em direção ao glúteo, sem mexer a coxa.|Desça devagar e troque de perna.',{ho:1}],
['casa-pant-elastico','Panturrilha sentado com elástico','Panturrilha','L',[],'Sentado no chão, uma perna esticada, elástico na planta do pé e pegadores nas mãos.|Empurre a ponta do pé para longe de você.|Volte devagar, segurando a tensão, e troque de lado.',{ho:1}],
['casa-pallof-elastico','Pallof com elástico','Abdômen','L',['Ombros'],'Prenda o elástico na porta, na altura do peito, e fique de lado para ela.|Estique os braços à frente sem deixar o tronco girar.|Volte as mãos ao peito devagar e troque de lado.',{ho:1}],
['casa-pant-mochila','Panturrilha em pé com mochila','Panturrilha','N',[],'Mochila nas costas, mãos apoiadas na parede e ponta dos pés num degrau baixo.|Suba na ponta dos pés o máximo que puder e segure um segundo.|Desça devagar até sentir alongar.',{ho:1}],
];
const LIB = RAW.map(([id, n, g, e, s, d, o = {}]) => ({id, n, g, e, s, d, t: o.t || 'r', v: o.v, av: o.av || [], m: o.m || [g], b: o.b, ho: o.ho, gy: o.gy, so: o.so, nd: o.nd || []}));
/* rotina criada antes destes exercícios (sem lb:3) continua escolhendo só entre os antigos; os novos aparecem na troca */
const NOVO = new Set(['kb-agach','kb-remada','kb-desenv','kb-terra','kb-supino-chao','kb-rosca','kb-triceps','supino-chao-halter','ponte-halter','pant-sentado-halter','flexao-pike','bird-dog','remada-apoiada','crossover-baixo','supino-incl-maq','triceps-maq','abd-maq','pull-through','casa-agach-elastico','casa-coice-elastico','casa-flexora-elastico','casa-pant-elastico','casa-pallof-elastico','casa-pant-mochila']);
/* precisam de aparelho de academia (barra, paralelas, banco 45°): ficam fora do treino em casa */
for (const x of LIB) if (['paralelas','barra-fixa','barra-supinada','extensao-lombar','elev-pernas-barra'].includes(x.id)) x.gy = 1;
/* em casa, o banco vira uma cadeira firme */
for (const x of LIB) if (['triceps-banco','flexao-incl','pant-sentado-halter'].includes(x.id)) x.nd = ['cadeira'];

/* ---------- figuras de músculos (desenho próprio) ---------- */
const BASE = '<circle cx="50" cy="13" r="9"/><rect x="45.5" y="20" width="9" height="8" rx="2"/><ellipse cx="22" cy="72" rx="4" ry="11" transform="rotate(8 22 72)"/><ellipse cx="78" cy="72" rx="4" ry="11" transform="rotate(-8 78 72)"/><circle cx="20" cy="86" r="3.6"/><circle cx="80" cy="86" r="3.6"/><path d="M40 75H60L63 87H37Z"/><ellipse cx="42" cy="146" rx="5.5" ry="2.6"/><ellipse cx="58" cy="146" rx="5.5" ry="2.6"/>';
const REG = {
  f: [
    ['Ombros', '<ellipse cx="31" cy="36" rx="7.5" ry="6.5"/><ellipse cx="69" cy="36" rx="7.5" ry="6.5"/>'],
    ['Peito', '<path d="M38.5 31H49V47Q41 50 36 45Q34.5 37 38.5 31Z"/><path d="M51 31H61.5Q65.5 37 64 45Q59 50 51 47Z"/>'],
    ['Abdômen', '<rect x="41" y="50" width="18" height="25" rx="5"/>'],
    ['Bíceps', '<ellipse cx="26.5" cy="51" rx="4.6" ry="9.5" transform="rotate(10 26.5 51)"/><ellipse cx="73.5" cy="51" rx="4.6" ry="9.5" transform="rotate(-10 73.5 51)"/>'],
    ['Quadríceps', '<ellipse cx="43.5" cy="102" rx="7" ry="15.5"/><ellipse cx="56.5" cy="102" rx="7" ry="15.5"/>'],
    ['Panturrilha', '<ellipse cx="43" cy="129" rx="4.5" ry="11.5"/><ellipse cx="57" cy="129" rx="4.5" ry="11.5"/>']
  ],
  b: [
    ['Trapézio', '<path d="M42 24H58L65 32L50 40L35 32Z"/>'],
    ['Ombros', '<ellipse cx="31" cy="36" rx="7.5" ry="6.5"/><ellipse cx="69" cy="36" rx="7.5" ry="6.5"/>'],
    ['Costas', '<path d="M37 39L50 43L63 39L60.5 61L50 65L39.5 61Z"/>'],
    ['Lombar', '<rect x="43.5" y="64" width="13" height="11" rx="3"/>'],
    ['Tríceps', '<ellipse cx="26.5" cy="51" rx="4.6" ry="9.5" transform="rotate(10 26.5 51)"/><ellipse cx="73.5" cy="51" rx="4.6" ry="9.5" transform="rotate(-10 73.5 51)"/>'],
    ['Glúteos', '<ellipse cx="44" cy="84" rx="7.5" ry="7"/><ellipse cx="56" cy="84" rx="7.5" ry="7"/>'],
    ['Posterior', '<ellipse cx="43.5" cy="106" rx="6.5" ry="13"/><ellipse cx="56.5" cy="106" rx="6.5" ry="13"/>'],
    ['Panturrilha', '<ellipse cx="43" cy="129" rx="5" ry="10.5"/><ellipse cx="57" cy="129" rx="5" ry="10.5"/>']
  ]
};
const BACKM = new Set(['Costas','Lombar','Trapézio','Tríceps','Glúteos','Posterior','Panturrilha']);
const sec2 = E => E.s.concat(E.g === 'Costas' ? ['Trapézio'] : []);
function fig(v, P, Q) {
  return `<svg viewBox="0 0 100 150" aria-hidden="true"><g fill="#2B3D66">${BASE}</g>${REG[v].map(([g, sh]) => `<g fill="${P.includes(g) ? '#FF7A2F' : Q.includes(g) ? '#F6B48C' : '#3B4F7D'}">${sh}</g>`).join('')}</svg>`;
}
const viewOf = E => E.v || (BACKM.has(E.m[0]) ? 'b' : 'f');
const thumbC = {};
const AN = () => window.LXFIT_ANIM;
const bkText = () => JSON.stringify({app:'lectnex-fit', v:1, unit:S.unit, rest:S.rest, prof:S.prof, plan:S.plan, custom:S.custom, sessions:S.sessions});
// ilustrações (Gemini, estilo Lectnex Fit): img/<id>.webp; sem ilustração, cai na animação desenhada
const IMGV = '20261221a';
const IMG = new Set(self.LXFIT_IMGS || []);
// animação (ChatGPT): duas poses por exercício em img/a/<id>-1 e -2, alternando; nas listas fica só a 1ª pose
const A2V = '20261223b', UIV = '20261223d', BV = '20261223e';
const A2 = new Set(self.LXFIT_A2 || []);
// figuras pequenas das respostas do questionário e das telas (ChatGPT): img/q/<resposta>.webp
const QV = '20261226a', QIM = new Set(['musculo','forca','gordura','cond','completa','pequena','casa','corpo','elastico','halteres','kettlebell','mochila','garrafa','cadeira','mesa','joelho','lombar','ombro','punho']);
const optIm = v => QIM.has(v) ? `<img src="img/q/${v}.webp?v=${QV}" alt="" width="64" height="64" decoding="async" draggable="false">` : '';
const optH = (act, v, t, s, on) => `<button class="opt${QIM.has(v) ? ' im' : ''}" data-a="${act}" data-v="${v}" aria-pressed="${on}">${optIm(v)}<span>${t}${s ? `<small>${s}</small>` : ''}</span></button>`;
const vazio = (t, p, b = '') => `<section class="card vz"><img class="cl" src="img/q/rotina-vazia.webp?v=${QV}" width="420" height="420" alt="" decoding="async"><b>${t}</b><p>${p}</p>${b}</section>`;
const fr = (id, k, c) => `<img${c ? ` class="${c}"` : ''} src="img/a/${id}-${k}.webp?v=${A2V}" alt="" loading="lazy" decoding="async" draggable="false">`;
const pic = (E, cls, mv) => A2.has(E.id) ? `<span class="duo ${cls}">${fr(E.id, 1)}${mv ? fr(E.id, 2, 'f2') : ''}</span>` : `<img class="${cls}" src="img/${E.id}.webp?v=${IMGV}" alt="" loading="lazy" decoding="async" draggable="false">`;
const thumb = (E, mv) => A2.has(E.id) || IMG.has(E.id) ? pic(E, 'ph', mv) : AN()?.has(E.id) ? AN().svg(E.id) : (thumbC[E.id] ??= fig(viewOf(E), E.m, sec2(E)));
const animate = r => { try { AN()?.start(r); } catch (e) {} };

/* ---------- rotina: modelos e geração ---------- */
const SL = {
  'peito-c': ['supino-chao-halter','supino-reto','supino-halter','supino-maquina','flexao','supino-decl','flexao-incl','kb-supino-chao','casa-supino-elastico','casa-flexao-pes-cadeira','casa-supino-mochila'],
  'peito-inc': ['supino-incl-halter','supino-incl','supino-incl-maq','supino-maquina','flexao','casa-flexao-pes-cadeira','casa-supino-elastico','casa-supino-mochila'],
  'peito-i': ['crossover','crucifixo','voador','paralelas','crossover-baixo','casa-supino-elastico','casa-supino-mochila'],
  'costas-v': ['puxada-frontal','barra-fixa','pulldown','remada-unilateral','puxada-triangulo','barra-graviton','barra-supinada','casa-puxada-elastico','kb-remada','casa-remada-mochila','casa-remada-mesa'],
  'costas-h': ['remada-curvada','remada-baixa','remada-unilateral','remada-maquina','remada-cavalinho','remada-apoiada','kb-remada','casa-remada-elastico','casa-remada-mochila','casa-remada-mesa'],
  'costas-i': ['pulldown','remada-unilateral','encolhimento','pullover-polia','extensao-lombar','kb-remada','casa-remada-mochila','casa-superman','casa-remada-elastico'],
  'ombro-c': ['desenv-halter','desenv-maquina','desenv-militar','desenv-arnold','kb-desenv','casa-desenv-elastico','casa-desenv-mochila','flexao-pike'],
  'ombro-l': ['elev-lateral','elev-lateral-polia','elev-lateral-maq','casa-elev-lateral-elastico','casa-elev-lateral-garrafa'],
  'ombro-p': ['face-pull','crucifixo-inv','crucifixo-inv-maq','casa-face-pull-elastico','casa-crucifixo-inv-garrafa'],
  'biceps': ['rosca-direta','rosca-alternada','rosca-martelo','rosca-scott','rosca-polia','rosca-concentrada','rosca-inclinada','kb-rosca','casa-rosca-elastico','casa-rosca-mochila'],
  'triceps': ['triceps-corda','triceps-acima-polia','triceps-testa','triceps-barra','triceps-frances','supino-fechado','triceps-banco','triceps-coice','triceps-maq','kb-triceps','casa-triceps-elastico','casa-triceps-garrafa','casa-flexao-diamante'],
  'quad-c': ['agachamento','leg-press','agach-goblet','hack','agach-smith','agach-frontal','kb-agach','casa-agach-mochila','casa-agach-elastico','casa-bulgaro-cadeira','casa-afundo-reverso'],
  'quad-u': ['bulgaro','afundo','leg-press','agach-goblet','subida-banco','casa-afundo-reverso','casa-bulgaro-cadeira','kb-agach','casa-agach-mochila','casa-agach-elastico'],
  'quad-i': ['extensora','agach-goblet','adutora','kb-agach','casa-agach-mochila','casa-agach-elastico','casa-afundo-reverso'],
  'post-c': ['stiff','terra-romeno','terra','stiff-uni','kb-terra','casa-good-morning-elastico','casa-stiff-mochila','casa-ponte-uni'],
  'post-i': ['flexora-cadeira','flexora-mesa','terra-romeno','flexora-pe','stiff-uni','pull-through','casa-flexora-elastico','casa-flexora-toalha','casa-good-morning-elastico','casa-stiff-mochila'],
  'gluteo': ['hip-thrust','gluteo-polia','abdutora','ponte-halter','casa-ponte-mochila','casa-coice-elastico','ponte-gluteo','hip-thrust-maq','casa-ponte-uni'],
  'pant': ['panturrilha-pe','panturrilha-sentado','panturrilha-uni','pant-legpress','casa-pant-mochila','pant-sentado-halter','casa-pant-elastico','casa-panturrilha-degrau'],
  'abd': ['abd-crunch','prancha','elev-pernas','abd-polia','prancha-lateral','dead-bug','pallof','elev-pernas-barra','abd-maq','bird-dog','casa-pallof-elastico'],
  'cardio': ['bike','remo','esteira','escalador','corda','polichinelo','burpee','kb-swing','eliptico']
};
const COMP = new Set(['peito-c','peito-inc','costas-v','costas-h','ombro-c','quad-c','quad-u','post-c']);
const TPL = {
  FA: {n:'Corpo inteiro · pernas e peito', sl:['quad-c','peito-c','costas-h','post-c','ombro-c','biceps','triceps','abd']},
  FB: {n:'Corpo inteiro · posterior e costas', sl:['post-c','costas-v','peito-inc','quad-u','ombro-l','triceps','biceps','pant']},
  FC: {n:'Corpo inteiro · glúteos e ombros', sl:['quad-c','costas-v','peito-c','gluteo','ombro-p','biceps','abd','triceps']},
  PU: {n:'Peito, ombros e tríceps', sl:['peito-c','ombro-c','peito-inc','ombro-l','peito-i','triceps','triceps','abd']},
  PL: {n:'Costas e bíceps', sl:['costas-v','costas-h','costas-h','ombro-p','biceps','biceps','costas-i','abd']},
  LG: {n:'Pernas e abdômen', sl:['quad-c','post-c','quad-u','post-i','gluteo','pant','abd','quad-i']},
  UP: {n:'Superior', sl:['peito-c','costas-h','ombro-c','costas-v','biceps','triceps','ombro-l','peito-i']},
  LO: {n:'Inferior', sl:['quad-c','post-c','quad-u','post-i','pant','abd','gluteo','quad-i']}
};
const FOC = {
  'Peito': {re:/peito/, sl:['peito-i']}, 'Costas': {re:/costas/, sl:['costas-h']}, 'Ombros': {re:/ombro/, sl:['ombro-l']},
  'Braços': {re:/biceps|triceps/, sl:['biceps','triceps']}, 'Pernas': {re:/quad|post/, sl:['quad-u']},
  'Glúteos': {re:/quad|post|gluteo/, sl:['gluteo']}, 'Abdômen': {re:/quad|post|abd/, sl:['abd']}
};
const ALLOW = {completa:'BHMPCKE', pequena:'BHMPCKE', casa:'HCK', corpo:'C'};
/* treino em casa: vale o que a pessoa disse que tem em casa (elástico, halteres, kettlebell, mochila, garrafa, cadeira, mesa).
   Perfis antigos sem essa resposta: "em casa" = halteres e cadeira; "peso do corpo" = só cadeira. */
const KIT = {elastico:'L', halteres:'H', kettlebell:'K', mochila:'N', garrafa:'G'};
const homeKit = p => new Set(p.casa || (p.local === 'casa' ? ['halteres', 'cadeira'] : ['cadeira']));
const atHome = p => p.local === 'casa' || p.local === 'corpo';
function okHome(x, p) {
  if (!x || x.gy || x.av.some(j => (p.lim || []).includes(j))) return false;
  const k = homeKit(p), kit = p.local === 'corpo' ? new Set([...k].filter(n => !KIT[n])) : k;
  if (x.e !== 'C' && ![...kit].some(n => KIT[n] === x.e)) return false;
  return (x.nd || []).every(n => kit.has(n));
}
/* em casa sem equipamento não há exercício de ombro ou bíceps: usa o grupo mais próximo, depois abdômen e cardio,
   para o treino não encolher */
const REL = {'Ombros':['Peito','Tríceps'], 'Bíceps':['Costas'], 'Peito':['Tríceps'], 'Tríceps':['Peito'], 'Quadríceps':['Glúteos','Posterior'], 'Posterior':['Glúteos'], 'Glúteos':['Posterior','Quadríceps'], 'Panturrilha':['Quadríceps']};
const slotG = slot => (LIB.find(x => x.id === (SL[slot] || [])[0]) || {}).g;
/* exercício que a rotina automática pode escolher: fora os 'só na troca' (na academia), a flexão pike para iniciante
   (pede flexão comum firme antes) e, em rotina antiga, os novos */
const autoOk = (x, p, todos) => (atHome(p) || !x.so) && !(x.id === 'flexao-pike' && p.level === 'ini') && (todos || S.plan?.lb >= 3 || !NOVO.has(x.id));
function homeFill(g, p, used, todos) {
  for (const G of [g, ...(REL[g] || []), 'Abdômen', 'Cardio']) { const y = allEx().find(y => y.g === G && !used.has(y.id) && okHome(y, p) && autoOk(y, p, todos)); if (y) return y; }
  return null;
}
const okEx = (x, p) => atHome(p) ? okHome(x, p) : !!x && !x.ho && ALLOW[p.local].includes(x.e) && !(p.local === 'pequena' && x.e === 'M' && !x.b) && !x.av.some(j => p.lim.includes(j));
const cands = (slot, p) => (SL[slot] || []).map(id => LIB.find(x => x.id === id)).filter(x => okEx(x, p));
function scheme(slot, x, p) {
  const G = p.goal, lv = p.level;
  if (x.g === 'Cardio') return x.t === 't' ? {s:3, r:'40', rest:G === 'gordura' ? 20 : 30} : {s:3, r:'12-15', rest:30};
  if (x.t === 't') return {s:3, r:'30-45', rest:45};
  const c = COMP.has(slot);
  let a;
  if (G === 'forca') a = c ? (lv === 'ini' ? [3,'6-8',150] : [4,'4-6',180]) : [3,'8-12',75];
  else if (G === 'gordura') a = c ? [3,'10-12',75] : [3,'12-15',45];
  else if (G === 'cond') a = c ? [3,'8-12',90] : [2,'12-15',60];
  else a = c ? (lv === 'ini' ? [3,'8-12',90] : [3,'6-10',120]) : [3,'10-15',60];
  let [s, r, rest] = a;
  if (lv === 'ini' && !c) s = 2;
  if (lv === 'avc' && c) s = Math.min(5, s + 1);
  if (x.g === 'Abdômen' || x.g === 'Panturrilha') r = G === 'forca' ? '10-15' : '12-20';
  return {s, r, rest};
}
function gen(p, phase = 0) {
  const keys = p.days === 3 ? (p.level === 'ini' ? ['FA','FB','FC'] : ['PU','PL','LG'])
    : {2:['FA','FB'], 4:['UP','LO','UP','LO'], 5:['PU','PL','LG','UP','LO'], 6:['PU','PL','LG','PU','PL','LG']}[p.days];
  const N = {30:4, 45:5, 60:6, 75:7, 90:8}[p.min] || 6;
  const seen = {};
  const days = keys.map((k, i) => {
    const kk = seen[k] = (seen[k] ?? -1) + 1;
    const T = TPL[k];
    let sl = T.sl.slice();
    for (const f of p.focus) { const F = FOC[f]; if (F && F.re.test(sl.join(' '))) sl.splice(2, 0, ...F.sl); }
    sl = sl.slice(0, N);
    if ((p.goal === 'gordura' || p.goal === 'cond') && N >= 4) { sl = sl.slice(0, N - 1); sl.push('cardio'); }
    const used = new Set(), ex = [];
    for (const s of sl) {
      const c = cands(s, p).filter(x => !used.has(x.id) && autoOk(x, p, 1));
      if (!c.length && atHome(p)) { const y = homeFill(slotG(s), p, used, 1); if (y) c.push(y); }
      if (!c.length) continue;
      const x = c[(phase + kk) % c.length];
      used.add(x.id);
      ex.push({e:x.id, slot:s, ...scheme(s, x, p)});
    }
    return {id:uid(), l:'ABCDEF'[i], name:T.n, ex};
  });
  return {days, next:0, phase, gen:Date.now(), lb:3};
}

/* ---------- estado ---------- */
const defaults = () => ({v:1, unit:'kg', rest:90, sound:true, vib:true, prof:null, plan:null, custom:[], sessions:[], gone:[], delq:[], sq:[], sy:{}, aviso:null, cur:null, upd:0, hsw:{}, onde:null, meu:0});
let S;
try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
if (!S || typeof S !== 'object') S = defaults();
{ const D = defaults(); for (const k in D) if (!(k in S)) S[k] = D[k]; }
const ui = {tab:'treino', pick:null, exq:'', exg:'', exw:null, px:null, open:null, hn:15, q:null, sw:null, info:null};
let syncState = 'local', SB = null, syncBusy = false, syncT = 0, syncAgain = false;
function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function save(cfg) { if (cfg) S.upd = Date.now(); persist(); if (cfg || S.sq.length || S.delq.length) schedSync(); }
const markSes = s => { s.u = Date.now(); if (!S.sq.includes(s.id)) S.sq.push(s.id); };

const exOf = id => LIB.find(x => x.id === id) || S.custom.find(x => x.id === id) || {id, n:'Exercício removido', g:'', e:'C', s:[], d:'', t:'r', av:[], m:[]};
const allEx = () => LIB.concat(S.custom);
const nf = (n, d = 1) => Number(n).toLocaleString('pt-BR', {maximumFractionDigits:d});
const toU = kg => S.unit === 'kg' ? kg : kg * 2.20462;
const fromU = v => S.unit === 'kg' ? v : v / 2.20462;
const fw = kg => kg == null || kg === '' ? '' : nf(Math.round(toU(kg) * 10) / 10);
const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };
const topR = r => { const m = String(r).match(/\d+/g); return m ? Math.max(...m.map(Number)) : 0; };
const e1 = (w, r) => w && r ? w * (1 + r / 30) : 0;
const hms = s => { s = Math.max(0, s | 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const dur = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
const dayStr = ts => new Date(ts).toLocaleDateString('pt-BR', {weekday:'short', day:'numeric', month:'short'}).replace('.', '');
const dstart = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const ago = ts => { const n = Math.round((dstart(Date.now()) - dstart(ts)) / 864e5); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : 'há ' + n + ' dias'; };
const monday = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
const hist = () => S.sessions.slice().sort((a, b) => b.date - a.date);
const vol = s => s.ex.reduce((a, x) => a + (exOf(x.e).t === 't' ? 0 : x.sets.reduce((b, t) => b + (t.w || 0) * (t.r || 0), 0)), 0);
const nsets = s => s.ex.reduce((a, x) => a + x.sets.length, 0);
const fvol = kg => { const v = toU(kg); return v >= 10000 ? nf(v / 1000, 1) + ' t' : nf(Math.round(v), 0) + ' ' + S.unit; };
const repU = E => E.t === 't' ? 's' : '';
const est = d => Math.round(d.ex.reduce((a, x) => a + x.s * ((exOf(x.e).t === 't' ? topR(x.r) : 35) + x.rest), 0) / 60 + d.ex.length * 1.5);
function lastSes(eid) { for (const s of hist()) { const x = s.ex.find(y => y.e === eid); if (x) return {s, x}; } return null; }
function prs(eid, skip) {
  let w = 0, e = 0, r = 0, best = null, n = 0;
  for (const s of S.sessions) { if (s.id === skip) continue; const x = s.ex.find(y => y.e === eid); if (!x) continue; n++;
    for (const t of x.sets) { if ((t.w || 0) > w) w = t.w || 0; const v = e1(t.w, t.r); if (v > e) { e = v; best = t; } if ((t.r || 0) > r) r = t.r || 0; } }
  return {w, e, r, best, n};
}
function sugg(eid, r) {
  const E = exOf(eid); if (E.t === 't' || E.e === 'G') return null;
  const L = lastSes(eid); if (!L) return null;
  const mw = Math.max(...L.x.sets.map(t => t.w || 0)); if (!mw) return null;
  const tp = topR(r); if (!tp) return null;
  if (!L.x.sets.filter(t => (t.w || 0) === mw).every(t => (t.r || 0) >= tp)) return null;
  if (L.s.rate === 'pesado') return null;
  if (E.e === 'N') { const n = mw + wStep(E); return n > MOCH + .01 ? null : n; }
  if (isKb(E)) return KBS.find(k => k > mw + .3) || null;
  const inc = S.unit === 'kg' ? (E.e === 'H' ? 2 : 2.5) : 5 / 2.20462;
  return mw + inc * (L.s.rate === 'facil' && COMP.has(slotOf(eid)) ? 2 : 1);
}
/* ---------- carga sugerida ----------
   Ordem: (1) progressão (bateu a meta, sobe); (2) carga que você escolheu na rotina; (3) a da última vez; (4) estimativa inicial.
   Estimativa inicial: 1RM estimado = peso do corpo × razão do exercício × nível × referência; a carga de trabalho sai da
   fórmula de Epley com 2 repetições de folga no topo da faixa: carga = 1RM / (1 + (reps + 2) / 30). Arredonda pelo equipamento.
   Razões: valores médios conservadores de iniciantes (1RM ÷ peso do corpo); halteres e polias por lado/mão quando é o caso. */
const R1 = {
  'supino-reto':.75,'supino-incl':.62,'supino-halter':.30,'supino-incl-halter':.26,'supino-maquina':.70,'crucifixo':.14,'crossover':.12,'voador':.45,
  'puxada-frontal':.70,'remada-curvada':.65,'remada-unilateral':.32,'remada-baixa':.70,'remada-cavalinho':.60,'remada-maquina':.70,'pulldown':.35,'terra':1.25,'encolhimento':.45,
  'desenv-halter':.20,'desenv-militar':.48,'desenv-maquina':.50,'elev-lateral':.08,'elev-lateral-polia':.07,'elev-frontal':.09,'crucifixo-inv':.07,'face-pull':.30,
  'rosca-direta':.35,'rosca-alternada':.15,'rosca-martelo':.16,'rosca-scott':.30,'rosca-concentrada':.13,'rosca-polia':.30,
  'triceps-corda':.32,'triceps-barra':.38,'triceps-testa':.30,'triceps-frances':.20,'supino-fechado':.62,
  'agachamento':1.0,'agach-goblet':.35,'leg-press':2.0,'hack':1.2,'extensora':.60,'bulgaro':.20,'afundo':.20,
  'stiff':.80,'terra-romeno':.30,'flexora-mesa':.40,'flexora-cadeira':.45,'hip-thrust':1.10,'abdutora':.65,'gluteo-polia':.15,
  'supino-decl':.78,'puxada-triangulo':.68,'pullover-polia':.30,'desenv-arnold':.18,'elev-lateral-maq':.30,'crucifixo-inv-maq':.35,'rosca-inclinada':.12,
  'triceps-acima-polia':.28,'triceps-coice':.07,'agach-smith':.95,'agach-frontal':.80,'subida-banco':.18,'flexora-pe':.18,'stiff-uni':.22,'adutora':.70,'hip-thrust-maq':1.0,'pant-legpress':1.6,'pallof':.15,
  'kb-agach':.35,'kb-remada':.30,'kb-desenv':.20,'kb-terra':.45,'kb-supino-chao':.26,'kb-rosca':.22,'kb-triceps':.18,
  'supino-chao-halter':.26,'ponte-halter':.45,'pant-sentado-halter':.18,'casa-pant-mochila':.35,'remada-apoiada':.24,'crossover-baixo':.10,'supino-incl-maq':.58,'triceps-maq':.55,'abd-maq':.40,'pull-through':.45,
  'panturrilha-pe':1.0,'panturrilha-sentado':.60,'panturrilha-uni':.20,'abd-polia':.45,'kb-swing':.20,
  'casa-remada-mochila':.40,'casa-desenv-mochila':.28,'casa-rosca-mochila':.22,'casa-agach-mochila':.35,'casa-stiff-mochila':.45,'casa-ponte-mochila':.60,'casa-supino-mochila':.45
};
/* mochila comum: o app nunca sugere passar de 15 kg, para não rasgar a alça; dali em diante, mais repetições */
const MOCH = 15;
/* kettlebell tem peso fixo: a sugestão usa os tamanhos que se vendem, e subir é ir para o próximo (o swing segue como era) */
const KBS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48];
const isKb = E => E.e === 'K' && NOVO.has(E.id);
const LVM = {ini:.85, int:1.2, avc:1.5};
const UPPER = new Set(['Peito','Costas','Ombros','Bíceps','Tríceps']);
function wStep(E) { const kg = S.unit === 'kg'; return E.e === 'B' ? (kg ? 2.5 : 5 / 2.20462) : 'HKN'.includes(E.e) ? (kg ? 1 : 2.5 / 2.20462) : (kg ? 2.5 : 5 / 2.20462); }
/* Teste de carga: uma série até a falha técnica dá a força máxima (1RM) pela fórmula de Epley: 1RM = carga × (1 + reps / 30).
   As outras cargas saem dessa força, na proporção entre as razões dos exercícios (o peso do corpo e o nível deixam de contar). */
const sxf = (E, p) => p?.sex === 'f' ? (UPPER.has(E.g) ? .55 : .7) : p?.sex === 'm' ? 1 : (UPPER.has(E.g) ? .78 : .85);
function estOne(eid, cal) {
  const E = exOf(eid), p = S.prof, k = R1[eid];
  if (!k || E.t === 't') return null;
  if (cal === undefined) cal = p?.cal;
  if (cal && R1[cal.e]) return cal.one * k * sxf(E, p) / (R1[cal.e] * sxf(exOf(cal.e), p));
  if (!p?.bw) return null;
  return p.bw * k * (LVM[p.level] || 1) * sxf(E, p);
}
function estLoad(eid, r, cal) {
  const E = exOf(eid), one = estOne(eid, cal);
  if (!one) return null;
  const reps = topR(r) || 10;
  let w = one / (1 + (reps + 2) / 30);
  const st = wStep(E);
  w = Math.max(st, Math.floor(w / st) * st);
  if (E.e === 'B') w = Math.max(w, /rosca|testa/.test(eid) ? (S.unit === 'kg' ? 10 : 25 / 2.20462) : (S.unit === 'kg' ? 20 : 45 / 2.20462));
  if (isKb(E)) w = KBS.filter(k => k <= one / (1 + (reps + 2) / 30)).pop() || KBS[0];
  if (E.e === 'N') w = Math.min(w, Math.floor((MOCH + .01) / st) * st);
  return w;
}
function loadFor(x, lite) {
  const E = exOf(x.e); if (E.t === 't' || E.e === 'C' || E.e === 'E' || E.e === 'L' || E.e === 'G') return null;
  const sg = lite ? null : sugg(x.e, x.r);
  const L = lastSes(x.e), lw = L ? Math.max(...L.x.sets.map(t => t.w || 0)) : 0;
  const cal = S.prof?.cal, fresh = cal && cal.e === x.e && (!L || cal.at > L.s.date);
  if (sg && !fresh) return {w:sg, src:'sobe'};
  if (x.w && (!L || (x.wAt || 0) > L.s.date) && !(fresh && cal.at > (x.wAt || 0))) return {w:x.w, src:'sua'};
  if (lw && !fresh) return {w:lw, src:'ult'};
  if (x.w && !fresh) return {w:x.w, src:'sua'};
  const e = estLoad(x.e, x.r); return e ? {w:e, src:cal && R1[cal.e] ? 'teste' : 'est'} : null;
}
/* ---------- evolução em casa ----------
   Garrafa não ganha peso, e a mochila para em 15 kg. Dali em diante a evolução vem em 4 níveis, pelo que foi registrado:
   1 meta normal · 2 mais repetições · 3 meta normal com a descida em 4 s · 4 descida em 4 s e mais repetições.
   Sobe: todas as séries (2 ou mais) no topo da meta e treino não marcado como pesado. Desce: dois treinos seguidos com a
   média abaixo do mínimo. Treino leve (semana leve ou volta de pausa) não conta. O nível fica gravado em cada treino
   (rb = meta normal, r = meta do dia, lv, lt = treino leve), então sincroniza junto e não precisa de tabela nova.
   Base: progredir por repetições com a mesma carga deu ganho de músculo parecido com progredir por carga em 8 semanas
   (Plotkin e cols., PeerJ 2022). A descida lenta entra para a mesma carga ficar mais difícil. */
const EVN = ['meta normal', 'mais repetições', 'descida em 4 s', 'descida em 4 s e mais repetições'];
const isEv = E => (E.e === 'N' || E.e === 'G') && E.t !== 't';
const atCap = w => w + wStep({e:'N'}) > MOCH + .01;
const lowR = r => { const m = String(r).match(/\d+/g); return m ? Math.min(...m.map(Number)) : 0; };
const upR = b => { b = Math.min(25, b); return b + '-' + ([10, 12, 15, 20, 25, 30].find(v => v >= b + 3) || 30); };
const mxW = x => Math.max(0, ...x.sets.map(t => t.w || 0));
const evMet = (x, s) => s.rate !== 'pesado' && x.sets.length > 1 && x.sets.every(t => (t.r || 0) >= topR(x.r));
/* histórico que conta para o nível: do mais novo ao mais antigo, com os campos de treinos antigos completados */
function evHist(E, base) {
  const out = [];
  for (const s of hist()) { const x = s.ex.find(y => y.e === E.id); if (!x || x.lt || !x.sets.length || (E.e === 'N' && !atCap(mxW(x)))) continue;
    const rb = x.rb || base; out.push({s, x:{...x, rb, r:x.r || rb, lv:x.lv || 0}}); if (out.length > 1) break; }
  return out;
}
/* meta de hoje: x = exercício da rotina, w = carga de hoje já ajustada, o = {dl: semana leve, adj: % de volta da pausa} */
function evo(x, w, o = {}) {
  const E = exOf(x.e); if (!isEv(E) || !topR(x.r) || (E.e === 'N' && (!w || !atCap(w)))) return null;
  const [a, b] = evHist(E, x.r), base = x.r, V = (lv, rr, k = {}) => ({lv, r:rr, rb:base, ...k});
  const goal = (lv, from) => lv % 2 ? upR(Math.max(topR(base), from || 0)) : base;
  if (!a) return V(0, base);
  const A = a.x, lv = A.lv, same = A.rb === base ? A.r : goal(lv);
  if (o.adj) { const l = Math.max(0, lv - 1); return V(l, goal(l)); }
  if (o.dl) return V(lv, same);
  if (evMet(A, a.s)) return lv < 3 ? V(lv + 1, goal(lv + 1, Math.min(...A.sets.map(t => t.r || 0))), {up:1}) : V(3, same, {full:1});
  if (E.e === 'G' && lv && b && mxW(b.x) > 0 && mxW(A) > mxW(b.x)) return V(0, base, {nova:1});   // garrafa maior: recomeça
  const low = o => o.x.sets.reduce((n, t) => n + (t.r || 0), 0) / o.x.sets.length < lowR(o.x.r);
  if (lv && b && b.x.lv === lv && low(a) && low(b)) return V(lv - 1, goal(lv - 1), {dn:1});
  return V(lv, same);
}
const deA = s => String(s).replace('-', ' a ');
function evTip(x) {
  const g = deA(x.r), pre = x.up ? 'Você bateu a meta na última vez. ' : x.dn ? 'Os últimos treinos ficaram pesados, então voltei um nível. ' : x.nova ? 'Garrafa maior: recomece pela meta normal. ' : '';
  const fim = x.full ? ` Você já passa desta meta. Para seguir evoluindo, use ${exOf(x.e).e === 'G' ? 'uma garrafa maior' : 'uma mochila mais resistente, com mais peso'} ou troque por halteres ou elástico.` : '';
  const m = [`Faça de ${g} repetições.`, `Mesma carga, mais repetições: hoje, de ${g}.`, `Agora desça em 4 segundos, contando até 4, e faça de ${g} repetições.`, `Desça em 4 segundos e faça de ${g} repetições.`][x.lv];
  return x.lv || pre ? `<div class="tip coach"><b>Nível ${x.lv + 1} de 4.</b> ${pre}${m}${fim}</div>` : '';
}
const evPill = V => V && V.lv ? `<span class="ld evo"><b>Nível ${V.lv + 1}</b><span>${EVN[V.lv]}</span></span>` : '';
/* carga e meta de hoje de um exercício do treino em andamento (usado ao começar, trocar e adicionar) */
function todayEx(x, o) {
  const ld = loadFor(x, o.back || o.dl || o.adj), w = ld ? (ld.src === 'ult' || ld.src === 'sua' ? pctW(ld.w, o.adj) : ld.w) : null, V = evo(x, w, o);
  return {w0:w, ...(isEv(exOf(x.e)) ? {rb:x.r, r:V ? V.r : x.r, lv:V ? V.lv : 0, up:V?.up, dn:V?.dn, nova:V?.nova, full:V?.full} : {rb:undefined, lv:undefined, up:undefined, dn:undefined, nova:undefined, full:undefined})};
}
const curO = c => ({back:c.back, dl:c.dl, adj:c.adj});
/* o que muda na próxima vez, no resumo do treino (muda se a pessoa marcar "Pesado") */
function evNews(s) {
  const L = s.ex.filter(x => x.rb && !x.lt).map(x => { const E = exOf(x.e), V = evo({e:x.e, r:x.rb}, mxW(x)); return V && V.up ? `<div>${esc(E.n)}: nível ${V.lv + 1}, ${V.lv % 2 ? 'de ' + deA(V.r) + ' repetições' : 'descendo em 4 segundos'}${V.lv === 3 ? ', descendo em 4 segundos' : ''}</div>` : ''; }).filter(Boolean);
  return L.length ? `<div class="card" style="border-color:var(--teal)"><b style="color:var(--tealD)">Na próxima vez em casa</b>${L.join('')}</div>` : '';
}
/* a escada dos 4 níveis na ficha do exercício */
function evLadder(E, x) {
  if (!isEv(E)) return '';
  const base = x?.rb || x?.r || evHist(E, '8-12')[0]?.x.rb || '8-12', ld = loadFor({e:E.id, r:base}), V = x?.rb ? x : evo({e:E.id, r:base}, ld?.w), lv = V ? V.lv : -1;
  const g = k => k === lv ? V.r : k % 2 ? upR(topR(base)) : base;
  return `<div><b>Evolução em casa</b><p class="sm mut" style="margin:4px 0 8px">${E.e === 'N' ? 'Até 15 kg, a evolução é pôr mais peso na mochila. Com 15 kg, ela segue pelos níveis.' : 'A garrafa não ganha peso, então a evolução segue pelos níveis.'} Você sobe quando faz o topo das repetições em todas as séries.</p>
  <ol class="evl">${EVN.map((n, k) => `<li${k === lv ? ' class="on" aria-current="step"' : ''}><b>${k + 1}</b><span>${n[0].toUpperCase() + n.slice(1)}<small>${deA(g(k))} repetições${k === lv ? ' · você está aqui' : ''}</small></span></li>`).join('')}</ol></div>`;
}
const SRCN = {sobe:'subir', sua:'sua escolha', ult:'última vez', est:'sugerida', teste:'do teste'};
const SRCL = {sobe:'o app sugere subir', sua:'sua escolha', ult:'a da última vez', est:'sugerida para você', teste:'calculada pelo seu teste de carga'};
/* exercícios que servem para o teste: os principais da sua rotina, com carga */
function ltList() { const seen = new Set(), out = []; for (const d of S.plan?.days || []) for (const x of d.ex) { const E = exOf(x.e); if (!seen.has(x.e) && R1[x.e] && E.t !== 't' && COMP.has(x.slot) && E.e !== 'C' && E.e !== 'N') { seen.add(x.e); out.push(x); } } return out; }
/* aviso do treino no celular: quem envia é o servidor (função resumo-mensal, tipo "treino", a cada 15 min pelo pg_cron),
   lendo esta configuração na conta (fit_dados). Não avisa se já houve treino no dia. */
const DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const avDef = () => ({on:false, dias:({1:[1], 2:[1, 4], 3:[1, 3, 5], 4:[1, 2, 4, 5], 5:[1, 2, 3, 4, 5], 6:[1, 2, 3, 4, 5, 6], 7:[0, 1, 2, 3, 4, 5, 6]})[S.prof?.days] || [1, 3, 5], hora:'07:00', tz:Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'});
const avGet = () => S.aviso || avDef();
function avSet(o) { S.aviso = Object.assign(avGet(), o, {tz:Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'}); save(true); }
function avCard() {
  const a = avGet(), semConta = !SB || syncState === 'semtabela';
  return `<section class="card" id="avcard"><h3>Aviso do treino</h3><p class="mut" style="margin:4px 0 10px">Nos dias marcados, chega uma notificação no celular com o nome do treino de hoje. Se você já treinou no dia, o aviso não vem.</p>
  <label class="tg"><input type="checkbox" data-f="avOn" ${a.on ? 'checked' : ''}> Avisar no celular</label>
  <p class="lbl" style="margin:8px 0 6px">Dias</p><div class="dsem">${DSEM.map((n, i) => `<button data-a="avDia" data-d="${i}" aria-pressed="${a.dias.includes(i)}">${n}</button>`).join('')}</div>
  <label class="lbl" for="avh" style="margin-top:10px">Horário</label><input type="time" id="avh" data-f="avHora" value="${esc(a.hora)}" step="300">
  <p class="sm mut" style="margin:10px 0 0">O aviso chega no aparelho em que você tocou em "Ativar neste aparelho", em Sinais no Lectnex PRO. <a href="../#/sinais">Abrir Sinais</a></p>
  ${semConta ? '<p class="sm" style="margin:8px 0 0">O aviso precisa da sincronização com a sua conta, que ainda não está ativa neste aparelho.</p>' : ''}</section>`;
}
function ltCard() {
  const c = S.prof?.cal;
  return `<section class="card"><h3>Teste de carga</h3><p class="mut" style="margin:4px 0 10px">Faça uma série até não conseguir mais uma repetição com boa técnica num exercício principal. O app usa o resultado para recalcular a carga sugerida de todos os outros.</p>${c ? `<p class="sm" style="margin:0 0 10px">Último teste: ${esc(exOf(c.e).n)}, ${fw(c.w)} ${S.unit} × ${c.r} em ${dayStr(c.at)}.</p>` : ''}<div class="row"><button class="btn" data-a="lt">${c ? 'Fazer outro teste' : 'Fazer teste de carga'}</button>${c ? '<button class="btn dk" data-a="ltDel">Apagar teste</button>' : ''}</div></section>`;
}
const slotOf = eid => { for (const d of S.plan?.days || []) for (const x of d.ex) if (x.e === eid) return x.slot; return ''; };

/* ---------- ícones ---------- */
const IC = {
  pen: '<svg class="pen" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  eq: '<svg class="eqi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/></svg>',
  swap: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
  chk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  up: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  x: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  hex: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2L35.6 11V29L20 38L4.4 29V11Z" fill="#14B3A6"/><g stroke="#0E1C3A" stroke-linecap="round"><path d="M11 20H29" stroke-width="2.6"/><path d="M13 14V26M27 14V26" stroke-width="3.4"/><path d="M9.5 17V23M30.5 17V23" stroke-width="2.6"/></g></svg>'
};
const hexDay = (txt, mode) => { const f = mode === 'on' ? '#14B3A6' : mode === 'today' ? 'none' : 'var(--field)'; const st = mode === 'on' ? 'none' : mode === 'today' ? '#FF7A2F' : 'var(--line)'; const tc = mode === 'on' ? '#fff' : mode === 'today' ? '#FF7A2F' : 'var(--mut)';
  return `<svg viewBox="0 0 46 46"><path d="M23 2.5L41 12.8V33.2L23 43.5L5 33.2V12.8Z" fill="${f}" stroke="${st}" stroke-width="2.5"/><text x="23" y="28.5" text-anchor="middle" font-family="Barlow" font-weight="700" font-size="15" fill="${tc}">${txt}</text></svg>`; };

/* ---------- questionário ---------- */
const CASAO = [['elastico','Elástico com pegadores','Com a peça de prender na porta'],['halteres','Halteres',''],['kettlebell','Kettlebell',''],['mochila','Mochila','Com livros, arroz ou garrafas dentro, vira peso'],['garrafa','Garrafas de água','Duas de 1,5 L ou 2 L, cheias'],['cadeira','Cadeira ou banco firme',''],['mesa','Mesa firme','Para a remada embaixo da mesa']];
const QS = [
  {k:'goal', t:'Qual é o seu objetivo principal?', o:[['musculo','Ganhar músculo','Hipertrofia, mais volume e definição'],['forca','Ficar mais forte','Cargas maiores, menos repetições'],['gordura','Perder gordura','Treinos mais rápidos, com cardio no fim'],['cond','Condicionamento geral','Saúde, disposição e resistência']]},
  {k:'level', t:'Há quanto tempo você treina?', o:[['ini','Menos de 6 meses','Iniciante'],['int','De 6 meses a 2 anos','Intermediário'],['avc','Mais de 2 anos','Avançado']]},
  {k:'days', t:'Quantos dias por semana você vai à academia?', o:[[2,'2 dias',''],[3,'3 dias',''],[4,'4 dias',''],[5,'5 dias',''],[6,'6 dias','']]},
  {k:'min', t:'Quanto tempo você tem por treino?', o:[[30,'30 minutos',''],[45,'45 minutos',''],[60,'1 hora',''],[75,'1 hora e 15',''],[90,'1 hora e meia','']]},
  {k:'local', t:'Onde você treina?', o:[['completa','Academia completa','Máquinas, polias, barras e halteres'],['pequena','Academia pequena','Halteres, barra e poucas máquinas'],['casa','Em casa','Com o que você tiver: elástico, halteres, mochila ou móveis'],['corpo','Só com o peso do corpo','']]},
  {k:'casa', m:1, t:'O que você tem em casa para treinar?', h:'Serve para os dias em que você treina em casa. Pode escolher mais de um, ou nenhum.', o:CASAO},
  {k:'focus', m:1, t:'Quer dar mais atenção a algum grupo?', h:'Pode escolher mais de um, ou nenhum.', o:[['Peito','Peito',''],['Costas','Costas',''],['Ombros','Ombros',''],['Braços','Braços',''],['Pernas','Pernas',''],['Glúteos','Glúteos',''],['Abdômen','Abdômen','']]},
  {k:'bw', n:1, t:'Quanto você pesa?', h:'Serve para sugerir a carga inicial de cada exercício. Você pode trocar qualquer carga depois.'},
  {k:'sex', t:'Para calcular a carga inicial, use a referência de…', h:'Homens e mulheres costumam começar com cargas diferentes nos exercícios de tronco.', o:[['m','Homem',''],['f','Mulher',''],['x','Prefiro não dizer','O app usa uma média e você ajusta']]},
  {k:'lim', m:1, t:'Tem alguma região que precisa poupar?', h:'O app evita exercícios que forçam essa região.', o:[['joelho','Joelho',''],['lombar','Lombar',''],['ombro','Ombro',''],['punho','Punho ou cotovelo','']]}
];
function vQuiz() {
  const q = ui.q, Q = QS[q.i], a = q.a[Q.k];
  const sel = v => Q.m ? (a || []).includes(v) : a === v;
  return `<div class="quiz"><div class="in">
  <div class="top"><div class="logo">${IC.hex}<span>LECTNEX <b>FIT</b></span></div>${S.prof ? '<button class="btn dk" data-a="quizCancel">Cancelar</button>' : ''}</div>
  <div class="qbar">${QS.map((_, k) => `<i class="${k <= q.i ? 'on' : ''}"></i>`).join('')}</div>
  ${q.i === 0 && !S.prof ? `<p class="eb">Vamos montar a sua rotina. São ${QS.length} perguntas rápidas.</p>` : `<p class="eb">Pergunta ${q.i + 1} de ${QS.length}</p>`}
  <h2 class="h1" style="font-size:clamp(30px,8vw,40px)">${Q.t}</h2>${Q.h ? `<p class="meta">${Q.h}</p>` : ''}
  ${Q.n ? `<div class="bwin"><input id="qbw" inputmode="decimal" placeholder="${S.unit === 'kg' ? '75' : '165'}" value="${a ? fw(a) : ''}" aria-label="Seu peso em ${S.unit}"><span>${S.unit}</span></div><button class="pri" data-a="qbw">Continuar</button><button class="btn dk" data-a="qbwSkip">Pular</button>`
    : Q.o.map(([v, t, s]) => optH('qopt', v, t, s, sel(v))).join('')}
  <div class="row" style="margin-top:6px">${q.i ? '<button class="btn dk" data-a="qback">Voltar</button>' : ''}<div style="flex:1">${Q.m ? `<button class="pri" data-a="qnext">${q.i === QS.length - 1 ? 'Montar minha rotina' : ((a || []).length ? 'Continuar' : 'Nenhum, continuar')}</button>` : ''}</div></div>
  </div></div>`;
}
const GOALN = {musculo:'Ganhar músculo', forca:'Ficar mais forte', gordura:'Perder gordura', cond:'Condicionamento'};
const LVN = {ini:'Iniciante', int:'Intermediário', avc:'Avançado'};
const LOCN = {completa:'Academia completa', pequena:'Academia pequena', casa:'Em casa', corpo:'Peso do corpo'};
const profLine = p => `${GOALN[p.goal]} · ${LVN[p.level]} · ${p.days}x por semana · ${p.min} min`;

/* ---------- treinador: sequência, volta após pausa, semana leve e variação ----------
   Regras (baseadas em referências de treino de força; ver a seção "Como seu treino se ajusta" em Ajustes):
   1. A rotina segue em SEQUÊNCIA, não pelo dia da semana: o treino de hoje é sempre o próximo pendente.
   2. Volta após pausa: 5 dias ou mais sem treinar, o primeiro treino é um corpo inteiro, com uma série a menos e carga
      sugerida 10% menor (14 dias ou mais: 20%, e os 2 treinos seguintes ainda 10% menor). A sequência não anda.
   3. Semana leve (deload reativo): dois treinos seguidos marcados como "pesado" fazem o app oferecer um ciclo com ~40%
      menos séries e a mesma carga.
   4. Variação sem repetir: os exercícios principais ficam (para dar para progredir carga); os auxiliares trocam
      sozinhos a cada ~4 semanas, ao fechar um ciclo da rotina. Exercícios que você escolheu à mão não mudam. */
const DAY = 864e5;
const BACK = 5, BACK2 = 14;
const gapDays = () => { const L = hist()[0]; return L ? Math.round((dstart(Date.now()) - dstart(L.date)) / DAY) : null; };
const planDay = di => di < 0 ? S.plan.back : S.plan.days[di];
const pctW = (w, pct) => { if (!w || !pct) return w; const st = S.unit === 'kg' ? 1 : 2.5 / 2.20462; return Math.max(st, Math.round(w * (1 - pct / 100) / st) * st); };
function backDay(gap) {
  const P = S.plan, key = dstart(Date.now());
  if (P.back && P.back.key === key) return P.back;
  const p = S.prof || {goal:'musculo', level:'ini', local:'completa', lim:[], focus:[], min:60};
  const N = {30:4, 45:5, 60:6, 75:7, 90:8}[p.min] || 6;
  const avoid = new Set((P.days[P.next] || {ex:[]}).ex.map(x => x.e));
  const used = new Set(), ex = [];
  for (const sl of TPL.FA.sl.slice(0, N)) {
    const c = cands(sl, p).filter(x => !used.has(x.id) && autoOk(x, p));
    if (!c.length) continue;
    const x = c.find(y => !avoid.has(y.id)) || c[0];
    used.add(x.id);
    const sc = scheme(sl, x, p);
    ex.push({e:x.id, slot:sl, ...sc, s:Math.max(2, sc.s - 1)});
  }
  P.back = {id:uid(), l:'V', name:'Volta · Corpo inteiro', key, gap, pct:gap >= BACK2 ? 20 : 10, ex};
  save();
  return P.back;
}
const heavyStreak = () => { const R = hist().filter(s => s.rate).slice(0, 2); return R.length === 2 && R.every(s => s.rate === 'pesado'); };
function todayInfo() {
  const P = S.plan; if (!P || !P.days.length) return null;
  const doneToday = hist().find(s => dstart(s.date) === dstart(Date.now()));
  const gap = gapDays();
  if (ui.pick == null && !doneToday && gap != null && gap >= BACK) { const d = backDay(gap); return {P, di:-1, d, doneToday, gap, back:d}; }
  const di = Math.min(ui.pick ?? P.next ?? 0, P.days.length - 1);
  const dl = ui.pick == null && P.deload?.n > 0;
  const ramp = P.ramp?.n > 0 ? P.ramp.pct : 0;
  return {P, di, d:P.days[di], doneToday, gap, dl, ramp};
}
function rotateAux() {
  const P = S.plan, p = S.prof; if (!P || !p) return false;
  let ch = 0;
  for (const d of P.days) {
    const inDay = new Set(d.ex.map(x => x.e));
    for (const x of d.ex) {
      if (!x.slot || COMP.has(x.slot) || x.man || x.slot === 'cardio') continue;
      const c = cands(x.slot, p).filter(y => y.id === x.e || autoOk(y, p)); if (c.length < 2) continue;
      const i = c.findIndex(y => y.id === x.e);
      for (let k = 1; k < c.length; k++) { const y = c[(i + k + c.length) % c.length]; if (!inDay.has(y.id)) { inDay.delete(x.e); inDay.add(y.id); x.e = y.id; ch++; break; } }
    }
  }
  P.phase = (P.phase || 0) + 1; P.gen = Date.now(); P.rotAt = Date.now();
  return ch > 0;
}
function seqCard(T) {
  const P = T.P, n = P.days.length, L = hist()[0];
  const q = [];
  if (T.back) q.push({t:'Hoje', d:T.back});
  const start = T.back ? (P.next || 0) : T.di;
  for (let k = 0; q.length < Math.min(3, n + (T.back ? 1 : 0)); k++) q.push({t:q.length ? (q.length === 1 ? 'Depois' : 'Em seguida') : (T.doneToday && ui.pick == null ? 'Próximo' : 'Hoje'), d:P.days[(start + k) % n]});
  return `<section class="card"><div class="row sp"><h3>Sua sequência</h3><span class="mut sm">segue a ordem, não o dia da semana</span></div>
  <div class="seq">${q.map((x, i) => `<div class="sq ${i === 0 ? 'on' : ''}"><span class="sl">${esc(x.d.l)}</span><span><small>${x.t}</small><b>${esc(x.d.name)}</b></span></div>`).join('')}</div>
  ${L ? `<p class="sm mut" style="margin-top:8px">Último feito: ${esc(L.l ? 'Treino ' + L.l + ' · ' : '')}${esc(L.name)}, ${ago(L.date)}.</p>` : ''}</section>`;
}
const dlS = s => Math.max(1, Math.round(s * 0.6));
function xrow(x, k, where, T) {
  const E = exOf(x.e), lite = T && (T.back || T.dl || T.ramp), sg = lite ? null : sugg(x.e, x.r);
  const ns = T?.dl ? dlS(x.s) : x.s;
  const ld = loadFor(x, lite), adj = T?.back ? T.back.pct : T?.ramp || 0;
  const lw = ld ? (ld.src === 'ult' || ld.src === 'sua' ? pctW(ld.w, adj) : ld.w) : null;
  const V = evo(x, lw, {dl:T?.dl, adj});
  return `<div class="xr"><button class="th" data-a="info" data-id="${esc(E.id)}" data-w="${where}" data-k="${k}" aria-label="Como fazer ${esc(E.n)}">${thumb(E)}<i>i</i></button>
  <div><b>${esc(E.n)}</b><span class="mut">${ns} × ${esc(V ? V.r : x.r)}${repU(E) ? ' s' : ''}</span><span class="eq sm">${IC.eq}${esc(EQN[E.e] || '')}</span>${lw ? where === 'home' ? `<span class="ld ${ld.src}"><b>${fw(lw)} ${S.unit}</b><span>${SRCN[ld.src]}</span></span>` : `<button class="ld ${ld.src}" data-a="setLoad" data-w="${where}" data-k="${k}" aria-label="Trocar a carga de ${esc(E.n)}"><b>${fw(lw)} ${S.unit}</b><span>${SRCN[ld.src]}</span>${IC.pen}</button>` : ''}${evPill(V)}</div>
  <button class="sw" data-a="swap" data-w="${where}" data-k="${k}" aria-label="Trocar exercício">${IC.swap}</button></div>`;
}
/* ---------- Academia ou Casa no treino de hoje ----------
   A rotina é uma só. Num dia em casa, cada exercício que precisa de academia vira o equivalente de casa do mesmo
   movimento (mesmo grupo da rotina), com as mesmas séries e repetições; a sequência anda igual. A escolha vale só
   para o dia. Trocas feitas no modo casa ficam guardadas por treino. */
const homeOnly = () => !!S.prof && atHome(S.prof);
const homeOn = () => homeOnly() || (S.onde && S.onde.d === dstart(Date.now()) && S.onde.v === 'casa');
const homeP = () => Object.assign({lim:[], focus:[]}, S.prof, {local:'casa'});
function homeEx(d, todos) {
  const p = homeP(), used = new Set(), out = [], sw = (S.hsw || {})[d.id] || {};
  d.ex.forEach((x, k) => {
    const E = exOf(x.e);
    let id = sw[k] && okHome(exOf(sw[k]), p) ? sw[k] : okHome(E, p) || E.c ? x.e : null;
    if (!id || used.has(id)) {
      const c = cands(x.slot || slotOf(x.e), p).concat(allEx().filter(y => y.g === E.g && okHome(y, p))).filter(y => autoOk(y, p, todos));
      id = (c.find(y => !used.has(y.id)) || homeFill(E.g, p, used, todos) || {}).id;
    }
    if (!id) return;
    used.add(id);
    const y = {...x, e:id, hk:k}; if (id !== x.e) { delete y.w; delete y.wAt; }
    out.push(y);
  });
  return out;
}
const viewEx = d => homeOn() ? homeEx(d) : d.ex;
function ondeBar() {
  if (homeOnly()) return '';
  const c = homeOn();
  return `<div class="onde" role="group" aria-label="Onde você treina hoje"><span>Hoje</span><button data-a="onde" data-v="academia" aria-pressed="${!c}">Academia</button><button data-a="onde" data-v="casa" aria-pressed="${c}">Casa</button></div>`;
}
function kitSheet(then) {
  ui.kit = {sel:(S.prof.casa || []).slice(), then};
  const b = () => CASAO.map(([v, t, h]) => optH('kitT', v, t, h, ui.kit.sel.includes(v))).join('');
  sheet(`<div><h3 style="font-size:21px">O que você tem em casa?</h3><p class="sm mut">Com isso o app troca os exercícios de academia por equivalentes que dá para fazer em casa. Pode escolher mais de um, ou nenhum.</p></div><div id="kitl" style="display:grid;gap:8px">${b()}</div><button class="pri" data-a="kitOk">Salvar</button><button class="btn" data-a="close">Cancelar</button>`);
  ui.kit.draw = () => { const el = document.getElementById('kitl'); if (el) el.innerHTML = b(); };
}

/* mochila e garrafa entraram depois (kv:2): quem já tinha respondido a pergunta é avisado até salvar a resposta de novo */
function kitTip() {
  const k = homeKit(S.prof), b = t => ` <button class="link" data-a="kit">${t}</button>`;
  if (!(S.plan.lb >= 3) && S.plan.days.some(d => { const a = homeEx(d), z = homeEx(d, 1); return a.length !== z.length || a.some((x, i) => x.e !== z[i].e); }))
    return `<div class="tip"><b>Novo:</b> há mais exercícios para o que você tem em casa. A sua rotina continua a mesma até você escolher. <button class="link" data-a="lb3">Usar nos dias em casa</button></div>`;
  if (S.prof.local === 'corpo') return '';
  if (!(S.prof.kv >= 2)) return `<div class="tip"><b>Novo:</b> mochila e garrafa de água agora valem como peso, com 10 exercícios.${b('Marcar o que tenho')}</div>`;
  if (!['elastico', 'halteres', 'mochila', 'garrafa'].some(x => k.has(x))) return `<div class="tip">Sem nenhum peso, costas, ombros e bíceps ficam com poucas opções. Uma mochila com livros e duas garrafas de água cheias já resolvem.${b('Marcar')}</div>`;
  return '';
}

function vHome() {
  const T = todayInfo();
  if (!T) return `<div class="band"><div class="in"><div class="top"><div class="logo">${IC.hex}<span>LECTNEX <b>FIT</b></span></div></div><h2 class="h1">Monte sua rotina</h2></div></div><div class="pad">${vazio('Você ainda não tem rotina', 'Responda algumas perguntas rápidas e o app monta os treinos para você.', '<button class="pri" data-a="quiz">Começar questionário</button>')}</div>`;
  const {P, di, d, doneToday} = T;
  const H = hist(), wk = monday(Date.now());
  const label = T.back ? 'Treino de volta' : doneToday && ui.pick == null ? 'Treino de hoje feito · próximo' : (ui.pick != null ? 'Treino escolhido' : 'Treino de hoje');
  const home = homeOn(), VX = viewEx(d);
  const nS = VX.reduce((a, x) => a + x.s, 0);
  const onDays = new Set(H.filter(s => s.date >= wk).map(s => (new Date(s.date).getDay() + 6) % 7));
  const tdy = (new Date().getDay() + 6) % 7;
  const cntW = H.filter(s => s.date >= wk).length;
  const L = H[0];
  // capa do dia: treino feito, semana completa ou dia de descanso; senão, a do treino
  const meta = S.prof.days, livre = ui.pick == null && !T.back, wkOk = meta > 0 && cntW >= meta;
  const capa = livre && doneToday ? (wkOk ? 'semana' : 'concluido') : livre && wkOk ? 'descanso' : capaOf(d, T.back, home, VX);
  const rotNew = P.rotAt && Date.now() - P.rotAt < 2 * DAY;
  const coach = T.back ? `<div class="tip coach"><b>${T.gap} dias sem treinar.</b> Hoje é um corpo inteiro para voltar com calma: uma série a menos e carga uns ${T.back.pct}% menor que a última vez. Depois a sequência continua no Treino ${esc(P.days[P.next || 0].l)}.</div>`
    : T.dl ? `<div class="tip coach"><b>Semana leve.</b> Menos séries e a mesma carga, para o corpo se recuperar. Faltam ${P.deload.n} ${P.deload.n === 1 ? 'treino' : 'treinos'}.</div>`
    : T.ramp && ui.pick == null ? `<div class="tip coach"><b>Ainda voltando da pausa.</b> Use carga uns ${T.ramp}% menor que antes da pausa.</div>`
    : !doneToday && ui.pick == null && T.gap >= 2 ? `<div class="tip coach">Faz ${T.gap} dias desde o último treino. Hoje segue o Treino ${esc(d.l)}, de onde você parou.</div>`
    : rotNew ? `<div class="tip coach"><b>Nova fase.</b> Os exercícios auxiliares mudaram para não repetir; os principais continuam para você progredir a carga.</div>` : '';
  const dlOffer = !T.back && !(P.deload?.n > 0) && heavyStreak() && !(P.deload?.at > Date.now() - 21 * DAY)
    ? `<section class="card"><h3>Seus dois últimos treinos foram pesados</h3><p class="mut sm" style="margin:4px 0 10px">Uma semana leve ajuda a recuperar: cerca de 40% menos séries, mesma carga, durante um ciclo da rotina.</p><button class="btn t" data-a="deload">Fazer semana leve</button></section>` : '';
  return `<div class="band capa" style="--capa:url('img/capa/${capa}.webp?v=${UIV}')"><div class="in">
   <div class="top"><div class="logo">${IC.hex}<span>LECTNEX <b>FIT</b></span></div><span class="meta sm">${esc(dayStr(Date.now()))}</span></div>
   <div class="eb">${label} · Treino ${esc(d.l)}</div>
   <h2 class="h1">${esc(d.name)}</h2>
   <div class="meta">${VX.length} exercícios · ${nS} séries · cerca de ${est({ex:VX})} min</div>
   ${musRow(VX)}
   ${ondeBar()}
   ${P.days.length > 1 || T.back ? `<div class="chips" style="margin-top:14px">${T.back ? `<button class="chip" aria-pressed="true" data-a="pickDay" data-k="-1">V · Volta</button>` : ''}${P.days.map((x, k) => `<button class="chip" aria-pressed="${k === di}" data-a="pickDay" data-k="${k}">${esc(x.l)} · ${esc((x.name.includes('·') ? x.name.split('·').pop() : x.name.split(',')[0]).trim())}</button>`).join('')}</div>` : ''}
  </div></div>
  <div class="pad">
   ${doneToday && ui.pick == null ? `<div class="tip">Você já treinou hoje (${esc(doneToday.name)}). Este é o próximo da sua rotina.${wkOk ? ` Semana completa: ${cntW} treinos.` : ''}</div>` : capa === 'descanso' ? `<div class="tip"><b>Semana completa: ${cntW} treinos.</b> Hoje pode ser dia de descanso. Se quiser treinar, este é o próximo da sua rotina.</div>` : ''}
   ${coach}
   ${home && !homeOnly() ? `<div class="tip coach"><b>Treino em casa.</b> Os exercícios que precisam de academia viraram equivalentes de casa, com as mesmas séries e repetições. <button class="link" data-a="kit">O que tenho em casa</button></div>` : ''}
   ${home ? kitTip() : ''}
   ${VX.map((x, k) => xrow(x, k, home ? 'home' : 'plan', T)).join('') || vazio('Este treino está vazio', 'Escolha os exercícios dele na aba Rotina.', '<button class="btn t" data-a="tab" data-t="rotina">Abrir a rotina</button>')}
   <p class="sm mut">Montado para você: ${esc(profLine(S.prof))}. Toque na figura para ver como fazer e na seta para trocar o exercício.</p>
   ${dlOffer}
   ${seqCard(T)}
   <section class="card"><div class="row sp"><h3>Esta semana</h3><span class="mut">${cntW} ${cntW === 1 ? 'treino' : 'treinos'}</span></div>
    <div class="wkd">${['S','T','Q','Q','S','S','D'].map((t, k) => `<span>${hexDay(t, onDays.has(k) ? 'on' : k === tdy ? 'today' : '')}</span>`).join('')}</div></section>
   ${L ? `<section class="card"><button class="hrow" style="padding:0;min-height:0" data-a="seeHist" data-id="${esc(L.id)}"><span><small>Último treino · ${ago(L.date)}</small><b style="font-size:17px">${esc(L.name)}</b><small>${dur(L.end - L.date)} · ${nsets(L)} séries · ${fvol(vol(L))}</small></span><span class="mut" aria-hidden="true">›</span></button></section>` : ''}
  </div>`;
}

/* ---------- treino em andamento ---------- */
function vWorkout() {
  const c = S.cur;
  const el = Math.floor((Date.now() - c.start) / 1000);
  return `<div class="band"><div class="in"><div class="row sp" style="flex-wrap:nowrap"><div><div class="eb">Treino ${esc(c.l || '')} · <span id="elapsed">${hms(el)}</span></div><h2 class="h2" style="margin-top:4px">${esc(c.name)}</h2></div><button class="btn t" data-a="finish">Finalizar</button></div></div></div>
  <div class="pad">${aqCard(c)}${c.ex.map((x, i) => exCard(x, i)).join('')}
  <button class="btn" data-a="addEx">+ Adicionar exercício</button>
  <label class="lbl" for="note">Anotações do treino</label><textarea id="note" data-f="note" placeholder="Como foi o treino, ajuste de máquina, dor…">${esc(c.note)}</textarea>
  <button class="ghost danger" data-a="cancelWk">Descartar este treino</button></div>`;
}
function exCard(x, i) {
  const E = exOf(x.e), isT = E.t === 't';
  const nd = x.sets.filter(t => t.done).length, all = nd === x.sets.length && nd > 0;
  const L = lastSes(x.e), prev = L ? L.x.sets : null;
  const head = `<div class="exh"><button class="th s" data-a="info" data-id="${esc(E.id)}" data-w="cur" data-k="${i}" aria-label="Como fazer">${thumb(E, 1)}</button><div><b>${esc(E.n)}</b><span class="sm mut">${esc(E.g)} · meta ${x.s} × ${esc(x.r)}${isT ? ' s' : ''} · descanso <button class="link" data-a="restCycle" data-i="${i}">${hms(x.rest)}</button></span></div></div>`;
  if (all && ui.exp !== i) return `<section class="card"><div class="dn"><div style="flex:1"><b>${esc(E.n)}</b><div class="sm mut">${nd} de ${x.sets.length} séries · ${x.sets.map(t => (t.w ? fw(t.w) + ' × ' : '') + t.r).join(', ')}</div></div><button class="link" data-a="expand" data-i="${i}">Editar</button><span class="okc">${IC.chk}</span></div></section>`;
  const adj = S.cur?.adj || 0;
  const sg = adj || S.cur?.dl ? null : sugg(x.e, x.r);
  const rows = x.sets.map((t, j) => {
    const p = prev?.[j];
    const pw = j > 0 && x.sets[j - 1].w != null ? x.sets[j - 1].w : (x.w0 ?? sg ?? pctW(p?.w ?? null, adj));
    const pr = j > 0 && x.sets[j - 1].r != null ? x.sets[j - 1].r : x.up || x.dn || x.nova ? lowR(x.r) : (p?.r ?? (topR(x.r) || ''));
    return `<div class="set ${t.done ? 'done' : ''}"><span class="n">${j + 1}</span><span class="pv">${p ? (p.w ? fw(p.w) + '×' : '') + p.r : '–'}</span>
    <input id="w-${i}-${j}" inputmode="decimal" data-f="w" data-i="${i}" data-j="${j}" value="${t.w != null ? fw(t.w) : ''}" placeholder="${pw ? fw(pw) : (isT ? '–' : '')}" aria-label="Carga da série ${j + 1}">
    <input id="r-${i}-${j}" inputmode="numeric" data-f="r" data-i="${i}" data-j="${j}" value="${t.r ?? ''}" placeholder="${esc(pr)}" aria-label="${isT ? 'Segundos' : 'Repetições'} da série ${j + 1}">
    <button class="ck" data-a="done" data-i="${i}" data-j="${j}" aria-label="Concluir série ${j + 1}">${IC.chk}</button></div>`;
  }).join('');
  const legTip = !nd && S.cur && S.cur.aq !== 2 && aqLegIdx(S.cur) === i ? `<div class="tip coach">Primeiro exercício de perna de hoje: antes da 1ª série, faça 1 série leve de 8 com cerca de metade da carga.</div>` : '';
  return `<section class="card ${nd < x.sets.length ? 'wk' : ''}">${head}${legTip}${x.rb ? evTip(x) : ''}
  ${sg ? `<div class="tip">Você bateu a meta na última vez. Tente ${fw(sg)} ${S.unit}.</div>` : !prev && x.w0 ? `<div class="tip">Carga sugerida para você: ${fw(x.w0)} ${S.unit}${exOf(x.e).e === 'H' ? ' em cada halter' : exOf(x.e).e === 'N' ? ' na mochila (1 litro de água ou 1 kg de arroz conta 1 kg)' : ''}. Se ficar leve ou pesada, ajuste na próxima série.</div>` : adj && prev?.some(t => t.w) ? `<div class="tip">Volta da pausa: a carga sugerida já está ${adj}% menor que a última vez.</div>` : ''}
  <div class="set hd"><span class="n">Série</span><span>Anterior</span><span style="text-align:center">${S.unit}</span><span style="text-align:center">${isT ? 'Seg' : 'Reps'}</span><span></span></div>${rows}
  <div class="row" style="margin-top:8px"><button class="btn" data-a="addSet" data-i="${i}">+ Série</button><button class="btn" data-a="rmSet" data-i="${i}">− Série</button><span style="flex:1"></span>
  <button class="sw" data-a="swap" data-w="cur" data-k="${i}" aria-label="Trocar exercício">${IC.swap}</button><button class="sw" data-a="mvEx" data-i="${i}" aria-label="Subir exercício">${IC.up}</button><button class="sw danger" data-a="rmEx" data-i="${i}" aria-label="Remover exercício">${IC.x}</button></div></section>`;
}

/* ---------- aquecimento antes do treino (5 a 8 min) ----------
   Base: cardio leve curto + movimentos dinâmicos do dia (Behm 2016: dinâmico, não alongamento parado);
   séries de aproximação no 1º exercício principal (40%×8, 60%×5, 80%×3 da carga de trabalho);
   1 série leve ao trocar para pernas no meio do treino (Neves e cols., Sports 2025). */
const AQ = {
  'aq-agach-livre': ['Agachamento sem peso', '10 repetições', 'Pés na largura dos ombros, braços à frente.|Desça devagar até onde for confortável.|Suba empurrando o chão.'],
  'aq-afundo-rot': ['Afundo com rotação', '6 por lado', 'Dê um passo à frente e desça.|Gire o tronco para o lado da perna da frente.|Volte e troque de lado.'],
  'aq-balanco-perna': ['Balanço de perna', '10 por perna', 'Apoie uma mão na parede ou num poste.|Balance a perna para a frente e para trás, sem forçar.|Aumente a amplitude aos poucos.'],
  'aq-joelho-peito': ['Joelho ao peito em pé', '8 por perna', 'Em pé, puxe um joelho até o peito com as mãos.|Segure 1 segundo.|Troque de perna.'],
  'aq-rot-toracica': ['Rotação torácica em 4 apoios', '8 por lado', 'Em 4 apoios, uma mão atrás da cabeça.|Gire abrindo o cotovelo para o teto.|Volte devagar e troque de lado.'],
  'aq-circulo-braco': ['Círculos de braço', '10 para a frente e 10 para trás', 'Braços abertos na linha dos ombros.|Faça círculos pequenos que vão crescendo.|Depois inverta o sentido.'],
  'aq-flexao-escapular': ['Flexão escapular', '10 repetições', 'Em prancha alta, braços retos.|Junte e afaste as escápulas sem dobrar os cotovelos.|Movimento curto e controlado.'],
  'aq-passa-bastao': ['Passagem de bastão', '10 repetições', 'Segure um bastão ou cabo de vassoura com as mãos bem abertas.|Leve os braços retos da frente até atrás do corpo.|Volte devagar; aproxime as mãos se ficar fácil.'],
  'aq-gato-camelo': ['Gato e camelo', '8 repetições', 'Em 4 apoios.|Arredonde as costas para cima e depois afunde soltando a barriga.|Movimento lento, junto com a respiração.']
};
const aqE = id => ({id, n:AQ[id][0], g:'Aquecimento', e:'C', s:[], d:AQ[id][2], t:'r', av:[], m:[]});
const LOWER = new Set(['Quadríceps','Posterior','Glúteos','Panturrilha']);
const LOMB = new Set(['terra','stiff','stiff-uni','terra-romeno','remada-curvada','remada-cavalinho','agachamento','agach-frontal','extensao-lombar','kb-swing','hip-thrust','casa-remada-mochila','casa-stiff-mochila','kb-remada','kb-terra','pull-through']);
// o 1º exercício principal com carga recebe as séries de aproximação
const aqMain = c => c.ex.findIndex(x => { const E = exOf(x.e); return (COMP.has(x.slot) || R1[x.e] >= .5) && E.t !== 't' && 'BHMPK'.includes(E.e) && !x.sets.some(t => t.done); });
// volta às pernas: 1º exercício de perna que vem depois de exercícios de tronco
function aqLegIdx(c) { let up = false; for (let i = 0; i < c.ex.length; i++) { const g = exOf(c.ex[i].e).g; if (UPPER.has(g)) up = true; else if (LOWER.has(g)) return up ? i : -1; } return -1; }
function aqMoves(c) {
  const gs = c.ex.map(x => exOf(x.e).g), up = gs.some(g => UPPER.has(g)), lo = gs.some(g => LOWER.has(g));
  const m = up && lo ? ['aq-agach-livre', 'aq-afundo-rot', 'aq-circulo-braco', 'aq-rot-toracica']
    : lo ? ['aq-agach-livre', 'aq-balanco-perna', 'aq-afundo-rot', 'aq-joelho-peito']
    : ['aq-circulo-braco', 'aq-passa-bastao', 'aq-flexao-escapular', 'aq-rot-toracica'];
  if (c.ex.some(x => LOMB.has(x.e))) m[3] = 'aq-gato-camelo';
  return m;
}
function aqRamp(x) {
  const E = exOf(x.e), base = x.sets.find(t => t.w)?.w ?? x.w0, st = wStep(E);
  return [[40, 8], [60, 5], [80, 3]].map(([p, r]) => ({p, r, w:base ? Math.max(st, Math.round(base * p / 100 / st) * st) : null}));
}
function aqCard(c) {
  if (c.aq === 2) return '';
  if (c.aq === 1) return `<section class="card aqd"><span class="okc">${IC.chk}</span><b style="flex:1">Aquecimento feito</b><button class="link" data-a="aqShow">Ver de novo</button></section>`;
  const mi = aqMain(c), mx = mi >= 0 ? c.ex[mi] : null, ME = mx && exOf(mx.e), un = ME?.e === 'H' ? ' em cada halter' : '';
  const row = (E, b, s, act) => `<div class="aqr"><button class="th s" data-a="${act}" data-id="${esc(E.id)}" aria-label="Como fazer ${esc(E.n)}">${thumb(E, 1)}</button><div><b>${esc(b)}</b><span class="sm mut">${esc(s)}</span></div></div>`;
  return `<section class="card aq"><div class="row sp" style="flex-wrap:nowrap"><div><div class="eb" style="color:var(--tealD)">Antes de começar · 5 a 8 min</div><h3 style="font-size:20px;margin-top:2px">Aquecimento</h3></div><button class="link" data-a="aqSkip">Pular</button></div>
  <ol class="aqs">
  <li><span class="aqn">1</span><div><b>Cardio leve</b><p class="sm mut">3 a 5 min de bicicleta, esteira ou elíptico, num ritmo em que dá para conversar.</p>${row(exOf('bike'), 'Bicicleta, esteira ou elíptico', '3 a 5 min, leve', 'info')}</div></li>
  <li><span class="aqn">2</span><div><b>Movimentos do dia</b><p class="sm mut">Uma rodada de cada, sem pressa. Toque na figura para ver como fazer.</p>${aqMoves(c).map(id => row(aqE(id), AQ[id][0], AQ[id][1], 'aqInfo')).join('')}</div></li>
  ${mx ? `<li><span class="aqn">3</span><div><b>Séries de aproximação · ${esc(ME.n)}</b><p class="sm mut">Não contam como séries do treino. Descanse cerca de 1 minuto entre elas.</p>
  <div class="ramp">${aqRamp(mx).map(s => `<div><span>${s.p}%</span><b>${s.w ? fw(s.w) + ' ' + S.unit : 'leve'}</b><span>× ${s.r}</span></div>`).join('')}</div>
  ${aqRamp(mx)[0].w ? (un ? `<p class="sm mut" style="margin-top:6px">Cargas${un}, calculadas a partir da carga de hoje.</p>` : '') : `<p class="sm mut" style="margin-top:6px">Ainda não há carga para este exercício. Comece bem leve e suba em 3 séries curtas (8, 5 e 3 repetições) até chegar na carga do treino.</p>`}</div></li>` : ''}
  </ol>
  <button class="pri" data-a="aqOk">Aquecimento feito</button></section>`;
}
function aqInfo(id) {
  const E = aqE(id), cues = String(E.d).split('|');
  sheet(`<div><h3 style="font-size:22px">${esc(E.n)}</h3><div class="row sm" style="margin-top:4px"><span class="tag">Aquecimento</span><span class="eq">${esc(AQ[id][1])}</span></div></div>
  <div class="stage ph">${pic(E, 'big', 1)}</div>
  <div><b>Como fazer</b><ol class="cues" style="margin-top:8px">${cues.map(c => `<li><span>${esc(c)}</span></li>`).join('')}</ol></div>
  <button class="btn" data-a="close">Fechar</button>`);
}

/* ---------- rotina ---------- */
function vRotina() {
  const P = S.plan;
  if (!P) return `<div class="band"><div class="in"><h2 class="h1">Minha rotina</h2></div></div><div class="pad">${vazio('Você ainda não tem rotina', 'Responda algumas perguntas rápidas e o app monta os treinos para você.', '<button class="pri" data-a="quiz">Começar questionário</button>')}</div>`;
  return `<div class="band"><div class="in"><h2 class="h1">Minha rotina</h2><div class="meta">${esc(profLine(S.prof))}</div><div class="meta sm" style="margin-top:2px">${esc(LOCN[S.prof.local])}${S.prof.focus.length ? ' · foco em ' + esc(S.prof.focus.join(', ').toLowerCase()) : ''}${S.prof.lim.length ? ' · poupando ' + esc(S.prof.lim.join(', ')) : ''} · fase ${P.phase + 1}</div>
  <div class="row" style="margin-top:14px"><button class="btn dk" data-a="quiz">Refazer questionário</button><button class="btn dk" data-a="newPhase">Variar exercícios</button><button class="btn dk" data-a="lt">Teste de carga</button></div></div></div>
  <div class="pad">${P.days.map((d, k) => `<section class="card" style="display:grid;gap:10px">
   <div class="row" style="flex-wrap:nowrap"><svg class="letter" viewBox="0 0 46 46" aria-hidden="true"><path d="M23 2.5L41 12.8V33.2L23 43.5L5 33.2V12.8Z" fill="#14B3A6"/><text x="23" y="29" text-anchor="middle" font-family="Anton" font-size="18" fill="#0E1C3A">${esc(d.l)}</text></svg>
   <input id="dn-${k}" class="dname" data-f="dname" data-k="${k}" value="${esc(d.name)}" aria-label="Nome do treino ${esc(d.l)}"></div>
   ${d.ex.map((x, m) => { const E = exOf(x.e); return `<div class="pe"><div class="tp"><button class="th s" data-a="info" data-id="${esc(E.id)}" data-w="rot" data-k="${k}" data-m="${m}" aria-label="Como fazer">${thumb(E)}</button><b style="font-size:16px">${esc(E.n)}</b><div class="row" style="flex-wrap:nowrap;gap:0"><button class="sw" data-a="swap" data-w="rot" data-k="${k}" data-m="${m}" aria-label="Trocar">${IC.swap}</button><button class="sw" data-a="mvPEx" data-k="${k}" data-m="${m}" aria-label="Subir">${IC.up}</button><button class="sw danger" data-a="rmPEx" data-k="${k}" data-m="${m}" aria-label="Remover">${IC.x}</button></div></div>
    <div class="ins"><label>Séries<input id="ps-${k}-${m}" inputmode="numeric" data-f="ps" data-k="${k}" data-m="${m}" value="${x.s}"></label><label>${E.t === 't' ? 'Segundos' : 'Repetições'}<input id="pr-${k}-${m}" data-f="pr" data-k="${k}" data-m="${m}" value="${esc(x.r)}"></label><label>Descanso (s)<input id="pt-${k}-${m}" inputmode="numeric" data-f="pt" data-k="${k}" data-m="${m}" value="${x.rest}"></label>${(() => { const ld = loadFor(x); return ld ? `<label>Carga (${S.unit})<input id="pw-${k}-${m}" inputmode="decimal" data-f="pw" data-k="${k}" data-m="${m}" value="${x.w ? fw(x.w) : ''}" placeholder="${fw(ld.w)}"></label>` : ''; })()}</div></div>`; }).join('')}
   <div class="row"><button class="btn" data-a="addPEx" data-k="${k}">+ Exercício</button><span style="flex:1"></span>${P.days.length > 1 ? `<button class="ghost danger" data-a="rmDay" data-k="${k}">Excluir treino ${esc(d.l)}</button>` : ''}</div></section>`).join('')}
   ${P.days.length < 6 ? '<button class="btn" data-a="addDay">+ Adicionar um treino</button>' : ''}</div>`;
}

/* ---------- exercícios ---------- */
/* ---------- filtro "Só o que eu tenho" ----------
   Só mostra ou esconde na biblioteca e no "Escolher exercício"; não muda rotina, treino nem perfil. Usa o que o perfil já
   guarda: o tipo de academia e o que a pessoa tem em casa. Em casa é mais rígido que a rotina: o que pede banco só aparece
   com "Cadeira ou banco firme" marcado, e o que pede banco inclinado ou corda de pular não aparece, porque o app não
   pergunta por eles. Na academia, exercício de casa entra quando usa só o corpo ou um banco. Ligado ou não, fica neste aparelho. */
const F_BANCO = new Set(['supino-halter','crucifixo','remada-unilateral','bulgaro','triceps-coice','subida-banco']);
const F_FORA = new Set(['supino-incl-halter','rosca-inclinada','corda']);
function tenho(x, casa) {
  const p = {...S.prof, lim:[]};
  if (casa) { const k = homeKit(S.prof); return okHome(x, {...p, local:'casa', casa:[...k]}) && !F_FORA.has(x.id) && (!F_BANCO.has(x.id) || k.has('cadeira')); }
  return !!x.c || okEx(x, p) || (!!x.ho && x.e === 'C' && x.nd.every(n => n === 'cadeira'));
}
const filOn = () => !!(S.meu && S.prof);
const filCasa = pk => pk ? !!ui.pk?.casa : homeOnly() || (ui.exw ? ui.exw === 'casa' : !!homeOn());
const passa = (x, act) => !filOn() || tenho(x, filCasa(act === 'pkSel'));
const lista = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0] || '';
const CASAC = {elastico:'elástico', halteres:'halteres', kettlebell:'kettlebell', mochila:'mochila', garrafa:'garrafas de água', cadeira:'cadeira ou banco', mesa:'mesa'};
const exN = () => { const L = allEx(); return filOn() ? `${L.filter(x => tenho(x, filCasa())).length} de ${L.length}` : `${L.length} na biblioteca`; };
function filBar(pk) {
  if (!S.prof) return '';
  const on = filOn(), c = filCasa(pk);
  let t = '', b = '';
  if (on && c) {
    const k = homeKit(S.prof), n = Object.keys(CASAC).filter(v => k.has(v)).map(v => CASAC[v]), falta = !S.prof.casa && !homeOnly();
    t = falta ? 'Você ainda não marcou o que tem em casa. Por enquanto, aparece só o que usa o corpo ou uma cadeira.' : n.length ? `Em casa: ${lista(n)}, além do peso do corpo.` : 'Em casa: só o peso do corpo.';
    if (!pk) b = `<button class="link" data-a="kit" aria-label="${falta ? 'Marcar' : 'Mudar'} o que tenho em casa">${falta ? 'Marcar' : 'Mudar'}</button>`;
  } else if (on) t = S.prof.local === 'pequena' ? 'Academia pequena: barras, halteres, polias, kettlebell, cardio e poucas máquinas.' : 'Academia completa: barras, halteres, máquinas, polias, kettlebell e cardio.';
  return `<button class="fsw" role="switch" aria-checked="${on}" data-a="fil"${pk ? ' data-pk="1"' : ''}><span>Só o que eu tenho</span><i aria-hidden="true"></i></button>
  ${on && !pk && !homeOnly() ? `<div class="fseg" role="group" aria-label="Equipamento de onde">${[['academia', 'Academia'], ['casa', 'Casa']].map(([v, n]) => `<button data-a="filW" data-v="${v}" aria-pressed="${(v === 'casa') === c}">${n}</button>`).join('')}</div>` : ''}
  ${t ? `<div class="ftx"><p class="sm mut">${t}</p>${b}</div>` : ''}`;
}
/* redesenha o filtro e a lista sem perder a busca, o grupo e o foco do teclado */
function filDraw(pk, foco) {
  const q = s => $(s);
  q(pk ? '#pkf' : '#exf').innerHTML = filBar(pk);
  if (pk) { q('#pkl').innerHTML = exList(ui.pk.q, ui.pk.g, 'pkSel'); animate(q('#pkl')); }
  else { q('#exl').innerHTML = exList(ui.exq, ui.exg, 'info'); q('#exn').textContent = exN(); animate(q('#exl')); }
  q((pk ? '#pkf ' : '#exf ') + foco)?.focus({preventScroll:true});
}
function exList(q, g, act) {
  q = norm(q);
  const T = allEx().filter(x => (!g || x.g === g) && (!q || norm(x.n).includes(q))), L = T.filter(x => passa(x, act)), fora = T.length - L.length;
  const nota = fora ? `<p class="mut fout">${L.length ? '' : `Nenhum exercício com o que você tem ${filCasa(act === 'pkSel') ? 'em casa' : 'na academia'}. `}${fora === 1 ? '1\u00a0exercício ficou' : fora + ' exercícios ficaram'} de fora por causa do equipamento. <button class="link" data-a="fil"${act === 'pkSel' ? ' data-pk="1"' : ''}>Mostrar todos</button></p>` : '';
  return L.map(x => `<button class="xr" style="width:100%;text-align:left;grid-template-columns:52px minmax(0,1fr) 20px;color:var(--ink)" data-a="${act}" data-id="${esc(x.id)}"><span class="th s">${thumb(x)}</span><span><b style="font-size:16px">${esc(x.n)}</b><span class="sm mut">${esc(x.g)} · ${esc(EQN[x.e] || x.e)}${x.c ? ' · criado por você' : ''}</span></span><span class="mut" aria-hidden="true">›</span></button>`).join('') + nota || '<p class="mut">Nenhum exercício encontrado.</p>';
}
/* ícones dos grupos musculares e capas dos treinos (ChatGPT, mesmo estilo 3D das animações) */
const GICO = {'Peito':'peito', 'Costas':'costas', 'Ombros':'ombros', 'Bíceps':'biceps', 'Tríceps':'triceps', 'Quadríceps':'quadriceps', 'Posterior':'posterior', 'Glúteos':'gluteos', 'Panturrilha':'panturrilha', 'Abdômen':'abdomen', 'Cardio':'cardio'};
const gIco = (g, c = 'gi') => GICO[g] ? `<img class="${c}" src="img/g/${GICO[g]}.webp?v=${UIV}" alt="" loading="lazy" decoding="async" draggable="false">` : '';
const CAPA_T = {FA:'agachamento', FB:'terra', FC:'hip-thrust', PU:'supino', PL:'barra-fixa', LG:'leg-press', UP:'remada', LO:'agachamento'};
const CAPA_G = {'Peito':'supino', 'Costas':'remada', 'Ombros':'desenvolvimento', 'Quadríceps':'agachamento', 'Posterior':'terra', 'Glúteos':'hip-thrust', 'Bíceps':'biceps', 'Tríceps':'triceps', 'Panturrilha':'panturrilha', 'Abdômen':'abdomen', 'Cardio':'cardio'};
/* em casa, a capa mostra o que mais aparece no treino: elástico, mochila ou halteres */
const CAPA_H = {L:'casa-elastico', N:'casa-mochila', H:'casa-halteres'};
function capaOf(d, back, home, ex) {
  if (home) { const n = {}; for (const x of ex || []) { const e = exOf(x.e).e; if (CAPA_H[e]) n[e] = (n[e] || 0) + 1; } const k = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return k ? CAPA_H[k] : 'casa'; }
  if (back) return 'volta';
  const k = Object.keys(TPL).find(k => TPL[k].n === d.name);
  return k ? CAPA_T[k] : CAPA_G[exOf(d.ex[0]?.e).g] || 'agachamento';
}
function musRow(ex) {
  const n = {}; for (const x of ex) { const g = exOf(x.e).g; if (g && g !== 'Cardio') n[g] = (n[g] || 0) + x.s; }
  const gs = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 5);
  return gs.length ? `<div class="mus" aria-label="Músculos de hoje">${gs.map(g => `<span>${gIco(g)}<small>${esc(g)}</small></span>`).join('')}</div>` : '';
}
const chipsG = (g, act) => `<button class="chip" aria-pressed="${!g}" data-a="${act}" data-g="">Todos</button>` + GROUPS.map(x => `<button class="chip gch" aria-pressed="${g === x}" data-a="${act}" data-g="${x}">${gIco(x)}${x}</button>`).join('');
function vEx() {
  return `<div class="band"><div class="in"><div class="row sp"><h2 class="h1">Exercícios</h2><span class="eb" id="exn" aria-live="polite">${exN()}</span></div></div></div>
  <div class="pad"><input id="exq" data-f="exq" type="search" placeholder="Buscar exercício" value="${esc(ui.exq)}" aria-label="Buscar exercício">
  ${S.prof ? `<div class="fil" id="exf">${filBar()}</div>` : ''}
  <div class="chips" id="exg">${chipsG(ui.exg, 'exG')}</div>
  <div id="exl" style="display:grid;gap:8px">${exList(ui.exq, ui.exg, 'info')}</div>
  <button class="btn" data-a="newEx">+ Criar exercício</button></div>`;
}

/* ---------- progresso ---------- */
function vProg() {
  const H = hist();
  if (!H.length) return `<div class="band"><div class="in"><h2 class="h1">Progresso</h2></div></div><div class="pad"><section class="card vz"><img src="img/vazio-progresso-240.webp" srcset="img/vazio-progresso-240.webp 240w, img/vazio-progresso-480.webp 480w" sizes="140px" width="480" height="480" alt="" decoding="async" onerror="this.remove()"><b>Seu progresso começa no primeiro treino</b><p>Gráficos, recordes, o boneco dos músculos e o histórico aparecem aqui depois do primeiro treino salvo.</p><button class="pri" data-a="tab" data-t="treino">Ver treino de hoje</button></section></div>`;
  const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(), wk = monday(Date.now());
  const month = H.filter(s => s.date >= m0).length;
  const wset = new Set(H.map(s => Math.round((wk - monday(s.date)) / 6048e5)));
  let streak = 0, k = wset.has(0) ? 0 : 1; while (wset.has(k)) { streak++; k++; }
  const wv = H.filter(s => s.date >= wk).reduce((a, s) => a + vol(s), 0);
  const cnt = Array.from({length:8}, (_, i) => { const n = 7 - i; const d = new Date(wk); d.setDate(d.getDate() - 7 * n); return {lab:d.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'}), v:H.filter(s => Math.round((wk - monday(s.date)) / 6048e5) === n).length}; });
  const mx = Math.max(1, ...cnt.map(c => c.v));
  const since = Date.now() - 7 * 864e5, grp = {};
  for (const s of H) if (s.date >= since) for (const x of s.ex) { const g = exOf(x.e).g || 'Outro'; grp[g] = (grp[g] || 0) + x.sets.length; }
  const ga = Object.entries(grp).sort((a, b) => b[1] - a[1]), gm = Math.max(1, ...ga.map(a => a[1]));
  const freq = {}; for (const s of H) for (const x of s.ex) freq[x.e] = (freq[x.e] || 0) + 1;
  const exs = Object.keys(freq).sort((a, b) => freq[b] - freq[a]);
  if (!ui.px || !freq[ui.px]) ui.px = exs[0];
  const E = exOf(ui.px), pr = prs(ui.px), useR = !pr.w;
  ui.pts = H.slice().reverse().map(s => { const x = s.ex.find(y => y.e === ui.px); if (!x) return null; const y = useR ? Math.max(...x.sets.map(t => t.r || 0)) : toU(Math.max(...x.sets.map(t => e1(t.w, t.r)))); return {t:s.date, y}; }).filter(Boolean);
  ui.unitLab = useR ? (E.t === 't' ? 's' : 'reps') : S.unit;
  const first = ui.pts[0]?.y, last = ui.pts[ui.pts.length - 1]?.y, diff = ui.pts.length > 1 ? last - first : 0;
  return `<div class="band"><div class="in"><div class="row sp"><h2 class="h1">Progresso</h2><span class="eb">${esc(now.toLocaleDateString('pt-BR', {month:'long', year:'numeric'}))}</span></div></div></div>
  <div class="pad"><div class="tiles"><div><div class="big">${month}</div><span>${month === 1 ? 'treino' : 'treinos'} neste mês</span></div><div><div class="big">${streak}</div><span>${streak === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div><div><div class="big">${fvol(wv)}</div><span>volume nesta semana</span></div></div>
  <section class="card"><label class="lbl" for="pgx">Evolução por exercício</label><select id="pgx" data-f="pgx">${exs.map(id => `<option value="${esc(id)}" ${id === ui.px ? 'selected' : ''}>${esc(exOf(id).n)}</option>`).join('')}</select>
   <div class="row sp" style="margin-top:12px"><b class="sm">${useR ? (E.t === 't' ? 'Maior tempo' : 'Máximo de repetições') : '1RM estimado'}</b>${ui.pts.length > 1 ? `<span class="sm" style="color:${diff >= 0 ? 'var(--tealD)' : 'var(--mut)'};font-weight:600">${diff >= 0 ? '+' : ''}${nf(diff)} ${esc(ui.unitLab)} desde o primeiro registro</span>` : ''}</div>
   <svg id="chart" role="img" aria-label="Gráfico de evolução"></svg>
   <div class="prs"><div><div class="big">${useR ? pr.r + (E.t === 't' ? ' s' : '') : fw(pr.w) + ' ' + S.unit}</div><span>${useR ? 'recorde' : 'maior carga'}</span></div><div><div class="big" style="color:var(--org)">${useR ? pr.n : fw(pr.e)}</div><span>${useR ? 'treinos' : '1RM estimado'}</span></div><div><div class="big">${!useR && pr.best ? fw(pr.best.w) + ' × ' + pr.best.r : pr.n}</div><span>${useR ? 'vezes feito' : 'melhor série'}</span></div></div></section>
  <section class="card"><h3>Treinos por semana</h3>${cnt.map(c => `<div class="bar"><span class="mut">${c.lab}</span><i><i style="width:${c.v / mx * 100}%"></i></i><b>${c.v}</b></div>`).join('')}</section>
  ${bodyCard()}
  <section class="card" id="histl"><h3>Histórico</h3>${H.slice(0, ui.hn).map(s => `<div class="hi"><button class="hrow" data-a="hOpen" data-id="${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${esc(dayStr(s.date))} · ${dur(s.end - s.date)} · ${nsets(s)} séries</small></span><span class="mut">${fvol(vol(s))}</span></button>${ui.open === s.id ? `<div class="hd2">${s.ex.map(x => `<div><b>${esc(exOf(x.e).n)}:</b> <span class="mut">${x.sets.map(t => (t.w ? fw(t.w) + ' × ' : '') + t.r + (exOf(x.e).t === 't' ? ' s' : '')).join(' · ')}</span></div>`).join('')}${s.note ? `<div class="mut">Nota: ${esc(s.note)}</div>` : ''}${s.rate ? `<div class="mut">Sensação: ${{facil:'fácil', ok:'na medida', pesado:'pesado'}[s.rate] || ''}</div>` : ''}<div><button class="ghost danger" style="padding:0" data-a="delSes" data-id="${esc(s.id)}">Apagar este treino</button></div></div>` : ''}</div>`).join('')}
  ${H.length > ui.hn ? '<button class="btn" data-a="more">Mostrar mais</button>' : ''}</section></div>`;
}
/* ---------- boneco de músculos da semana ----------
   Cada músculo é pintado pelas séries da semana (segunda a domingo): séries do exercício em que ele é o principal contam
   inteiras; nos exercícios em que só ajuda, contam pela metade. Faixas (séries/semana): 1-4, 5-9, 10-14, 15+ (10 a 20
   por semana é a faixa usual para crescer). Laranja: músculo que está na sua rotina e não foi o principal de nenhum
   treino nos últimos 7 dias (na semana atual, contando até hoje). Figuras e moldes feitos no ChatGPT. */
const BODY_G = [null, 'Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posterior', 'Glúteos', 'Panturrilha', 'Abdômen'];
const BODY_LV = [5, 10, 15];
function bodyWeek(w) {
  const start = monday(Date.now()) - w * 7 * DAY, end = start + 7 * DAY, ref = w ? end : Date.now();
  const dir = {}, help = {}, exs = {}, last = {};
  for (const s of S.sessions) {
    for (const x of s.ex) {
      const E = exOf(x.e), n = x.sets.length; if (!n || !E.g) continue;
      if (s.date < ref) last[E.g] = Math.max(last[E.g] || 0, s.date);
      if (s.date < start || s.date >= end) continue;
      dir[E.g] = (dir[E.g] || 0) + n; (exs[E.g] = exs[E.g] || new Set()).add(E.n);
      for (const g of E.s || []) help[g] = (help[g] || 0) + n / 2;
    }
  }
  const first = Math.min(...S.sessions.map(s => s.date));
  const inPlan = new Set((S.plan?.days || []).flatMap(d => d.ex.map(x => exOf(x.e).g)));
  const G = {};
  for (const g of BODY_G.slice(1)) {
    const sc = (dir[g] || 0) + (help[g] || 0);
    const lv = !sc ? 0 : sc < BODY_LV[0] ? 1 : sc < BODY_LV[1] ? 2 : sc < BODY_LV[2] ? 3 : 4;
    const gap = last[g] ? Math.floor((ref - last[g]) / DAY) : null;
    const stale = inPlan.has(g) && first < ref - 7 * DAY && (gap == null || gap >= 7);
    G[g] = {d:dir[g] || 0, h:Math.round((help[g] || 0) * 10) / 10, sc, lv, stale, gap, ex:[...(exs[g] || [])]};
  }
  return {start, end, G};
}
function bodyLabel(w, W) {
  if (!w) return 'Esta semana';
  if (w === 1) return 'Semana passada';
  const f = t => new Date(t).toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'});
  return f(W.start) + ' a ' + f(W.end - DAY);
}
function bodyInfo(g, x) {
  if (!g) return 'Toque num músculo, no boneco ou na lista, para ver as séries e os exercícios.';
  const nm = g.toLowerCase();
  let t = `<b>${esc(g)}:</b> ${x.d ? `${nf(x.d, 0)} ${x.d === 1 ? 'série' : 'séries'}` : 'nenhuma série direta'}`;
  if (x.h) t += `, mais ${nf(x.h)} ajudando em outros exercícios`;
  t += x.ex.length ? `. ${esc(x.ex.join(', '))}.` : '.';
  if (x.stale) t += ` <span class="org">${x.gap == null ? `Ainda sem treino de ${esc(nm)}.` : `Último treino de ${esc(nm)} há ${x.gap} dias.`}</span>`;
  return t;
}
function bodyCard() {
  const w = ui.bw || 0, W = bodyWeek(w); ui.bodyW = W;
  const sel = ui.bsel, rows = BODY_G.slice(1).map(g => [g, W.G[g]]).filter(([, x]) => x.sc || x.stale).sort((a, b) => b[1].sc - a[1].sc);
  return `<section class="card bodyc"><div class="row sp"><h3>Músculos da semana</h3><div class="wnav"><button data-a="bw" data-d="1" aria-label="Semana anterior">‹</button><span>${esc(bodyLabel(w, W))}</span><button data-a="bw" data-d="-1" aria-label="Semana seguinte" ${w ? '' : 'disabled'}>›</button></div></div>
  <div class="bfig"><canvas id="bodyF" width="360" height="623" data-side="frente" aria-label="Boneco de frente"></canvas><canvas id="bodyB" width="360" height="623" data-side="costas" aria-label="Boneco de costas"></canvas></div>
  <div class="bleg"><span><i style="background:#D4D4D4"></i>nada</span><span><i style="background:rgba(20,179,166,.35)"></i>1-4</span><span><i style="background:rgba(20,179,166,.6)"></i>5-9</span><span><i style="background:rgba(20,179,166,.8)"></i>10-14</span><span><i style="background:#14B3A6"></i>15+ séries</span><span><i style="background:#FF7A2F"></i>7+ dias sem treino</span></div>
  <p class="binfo" id="binfo">${bodyInfo(sel, sel && W.G[sel])}</p>
  <div class="blist">${rows.map(([g, x]) => `<button data-a="bsel" data-g="${esc(g)}" aria-pressed="${sel === g}">${gIco(g)}<span>${esc(g)}${x.stale ? '<i class="sdot" title="7 dias ou mais sem treino"></i>' : ''}</span><b>${nf(x.d + x.h)}</b></button>`).join('') || '<p class="mut sm">Nenhum treino nesta semana.</p>'}</div></section>`;
}
const bodyImg = {};
const loadImg = src => bodyImg[src] ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function drawBody() {
  const W = ui.bodyW; if (!W) return;
  for (const cv of [$('#bodyF'), $('#bodyB')]) {
    if (!cv) continue;
    const sd = cv.dataset.side;
    try {
      const [b, m] = await Promise.all([loadImg(`img/corpo/${sd}.webp?v=${BV}`), loadImg(`img/corpo/${sd}-mapa.png?v=${BV}`)]);
      if (!cv.isConnected) return;
      const c = cv.getContext('2d', {willReadFrequently:true}), w = cv.width, h = cv.height;
      c.drawImage(m, 0, 0, w, h); const L = c.getImageData(0, 0, w, h).data; cv._lab = L;
      c.drawImage(b, 0, 0, w, h); const im = c.getImageData(0, 0, w, h), P = im.data;
      const tint = BODY_G.map(g => { if (!g) return null; const x = W.G[g]; if (x.lv) return [20, 179, 166, [0, .38, .6, .78, .92][x.lv], g === ui.bsel]; if (x.stale) return [255, 122, 47, .8, g === ui.bsel]; return g === ui.bsel ? [14, 28, 58, .18, true] : null; });
      for (let i = 0; i < P.length; i += 4) {
        const id = Math.round(L[i] / 20), t = tint[id]; if (!t) continue;
        const a = t[4] ? Math.min(1, t[3] + .12) : t[3], sh = Math.min(1.15, (P[i] + P[i + 1] + P[i + 2]) / 3 / 200);
        for (let k = 0; k < 3; k++) P[i + k] = Math.min(255, P[i + k] * (1 - a) + t[k] * sh * a);
      }
      c.putImageData(im, 0, 0);
    } catch (e) {}
  }
}
function bodyTap(ev) {
  const cv = ev.target.closest('canvas[data-side]'); if (!cv || !cv._lab) return;
  const r = cv.getBoundingClientRect(), x = Math.floor((ev.clientX - r.left) / r.width * cv.width), y = Math.floor((ev.clientY - r.top) / r.height * cv.height);
  const id = Math.round(cv._lab[(y * cv.width + x) * 4] / 20), g = BODY_G[id];
  ui.bsel = g && g !== ui.bsel ? g : null; render();
}
document.addEventListener('click', e => { if (e.target.closest?.('.bfig canvas')) bodyTap(e); });

let roC = null;
function drawChart() {
  const svg = $('#chart'); if (!svg) return;
  const pts = ui.pts || [], W = svg.clientWidth || 320, H = 210, p = {l:40, r:14, t:16, b:26};
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (!pts.length) { svg.innerHTML = ''; return; }
  let lo = Math.min(...pts.map(q => q.y)), hi = Math.max(...pts.map(q => q.y));
  if (hi === lo) { lo -= 1; hi += 1; }
  const pd = (hi - lo) * .15; lo -= pd; hi += pd;
  const X = i => pts.length === 1 ? (p.l + W - p.r) / 2 : p.l + i * (W - p.l - p.r) / (pts.length - 1);
  const Y = v => p.t + (hi - v) * (H - p.t - p.b) / (hi - lo);
  const grid = [lo + pd, (lo + hi) / 2, hi - pd].map(v => `<path d="M${p.l} ${Y(v).toFixed(1)}H${W - p.r}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="${p.l - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="var(--mut)">${nf(v, 0)}</text>`).join('');
  const line = pts.map((q, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(q.y).toFixed(1)}`).join('');
  const area = pts.length > 1 ? `<path d="${line}L${X(pts.length - 1).toFixed(1)} ${H - p.b}L${X(0).toFixed(1)} ${H - p.b}Z" fill="#14B3A6" fill-opacity=".13"/>` : '';
  const bi = pts.reduce((b, q, i) => q.y >= pts[b].y ? i : b, 0);
  const dl = t => new Date(t).toLocaleDateString('pt-BR', {day:'numeric', month:'short'}).replace('.', '');
  svg.innerHTML = grid + area + `<path d="${line}" fill="none" stroke="#14B3A6" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
    pts.map((q, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(q.y).toFixed(1)}" r="${i === bi ? 7 : 3.6}" fill="${i === bi ? '#FF7A2F' : 'var(--card)'}" stroke="${i === bi ? 'var(--card)' : '#14B3A6'}" stroke-width="2.4"/>`).join('') +
    `<text x="${p.l}" y="${H - 6}" font-size="12" fill="var(--mut)">${esc(dl(pts[0].t))}</text>` + (pts.length > 1 ? `<text x="${W - p.r}" y="${H - 6}" text-anchor="end" font-size="12" fill="var(--mut)">${esc(dl(pts[pts.length - 1].t))}</text>` : '');
  if (!roC) { roC = new ResizeObserver(() => drawChart()); }
  roC.disconnect(); roC.observe(svg);
}

/* ---------- ajustes ---------- */
const syncText = () => ({
  ok: 'Seus treinos ficam salvos na sua conta do PRO e aparecem no celular e no computador.' + (S.sy.at ? ' Última sincronização: ' + new Date(S.sy.at).toLocaleString('pt-BR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}).replace('.', '') + '.' : ''),
  busy: 'Sincronizando com a sua conta do PRO…',
  off: 'Sem internet agora. Seus treinos ficam salvos neste aparelho e sobem para a sua conta quando a conexão voltar.',
  erro: 'Não consegui sincronizar agora. Seus treinos continuam salvos neste aparelho, e o app tenta de novo sozinho.',
  semtabela: 'A sincronização com a sua conta ainda não foi ativada. Por enquanto, seus treinos ficam salvos só neste aparelho.',
  local: 'Seus treinos ficam salvos neste aparelho, e o app funciona sem internet. Para não perder nada se trocar de celular, baixe um backup de vez em quando.'
})[syncState] || '';
const syncBtn = () => SB && syncState !== 'semtabela' ? `<button class="btn t" data-a="syncNow"${syncState === 'busy' ? ' disabled' : ''}>Sincronizar agora</button>` : '';
function vSet() {
  return `<div class="band"><div class="in"><h2 class="h1">Ajustes</h2></div></div><div class="pad">
  <section class="card"><h3>Como seu treino se ajusta</h3><ul class="rules">
   <li><b>Sequência:</b> a rotina segue a ordem A, B, C… Se você faltar um dia, o próximo treino é o que ficou pendente, não o do dia da semana.</li>
   <li><b>Volta após pausa:</b> com 5 dias ou mais sem treinar, o primeiro treino é um corpo inteiro com uma série a menos e carga uns 10% menor (20% depois de 2 semanas).</li>
   <li><b>Carga sugerida:</b> no começo, a carga sai do seu peso, do seu nível e do exercício, com 2 repetições de folga. Depois, vale a da última vez. Toque na carga para trocar quando quiser.</li>
   <li><b>Teste de carga:</b> uma série até a falha num exercício principal mostra sua força de verdade, e o app recalcula as cargas sugeridas a partir dela. Exercícios que você já registrou continuam com a carga da última vez.</li>
   <li><b>Progressão:</b> quando você faz o topo das repetições em todas as séries, o app sugere subir a carga no próximo treino.</li>
   <li><b>Evolução em casa:</b> com 15 kg na mochila, ou com garrafas, a evolução segue por 4 níveis: mais repetições, descida em 4 segundos e depois os dois juntos. O nível sobe pelas séries que você registra.</li>
   <li><b>Semana leve:</b> depois de dois treinos seguidos marcados como pesados, o app oferece um ciclo com menos séries e a mesma carga.</li>
   <li><b>Sem repetir:</b> a cada 4 semanas, os exercícios auxiliares trocam sozinhos; os principais ficam para você medir a evolução.</li>
  </ul></section>
  <section class="card"><h3>Seu perfil</h3><p class="mut" style="margin:4px 0 10px">${S.prof ? esc(profLine(S.prof)) + ' · ' + esc(LOCN[S.prof.local]) : 'Ainda sem perfil.'}</p><button class="btn" data-a="quiz">Refazer questionário</button>${S.prof ? '<button class="btn" data-a="kit" style="margin-top:8px">O que tenho em casa</button>' : ''}</section>
  ${S.plan ? ltCard() + avCard() : ''}
  <section class="card"><h3>Unidade de peso</h3><div class="seg">${['kg', 'lb'].map(u => `<button aria-pressed="${S.unit === u}" data-a="unit" data-u="${u}">${u}</button>`).join('')}</div></section>
  <section class="card"><h3>Descanso</h3><label class="lbl" for="rdef">Descanso para exercícios que você adicionar (segundos)</label><input id="rdef" inputmode="numeric" data-f="rdef" value="${S.rest}">
  <label class="tg"><input type="checkbox" id="snd" data-f="snd" ${S.sound ? 'checked' : ''}> Tocar um bipe no fim do descanso</label>
  <label class="tg"><input type="checkbox" id="vib" data-f="vib" ${S.vib ? 'checked' : ''}> Vibrar no fim do descanso</label></section>
  <section class="card"><h3>Seus dados</h3><p class="mut" id="synctxt" style="margin:4px 0 10px">${syncText()}</p><div class="row" id="syncrow">${syncBtn()}<button class="btn" data-a="dlBk">Baixar backup</button><button class="btn" data-a="copyBk">Copiar backup</button></div>
  <label class="lbl" for="rb" style="margin-top:12px">Restaurar de um backup</label><textarea id="rb" placeholder="Cole aqui o texto do backup"></textarea><label class="lbl" for="rbf">Ou escolha o arquivo do backup</label><input type="file" id="rbf" data-f="rbf" accept=".json,application/json"><div style="margin-top:8px"><button class="btn" data-a="restore">Restaurar</button></div></section>
  <section class="card"><h3>Atalho na tela inicial</h3><p class="mut" style="margin-top:4px">No Android, toque em Instalar quando o Chrome oferecer, ou no menu ⋮ e em Instalar app. No iPhone, use Compartilhar e Adicionar à Tela de Início. O ícone do Lectnex Fit abre direto no seu treino, mesmo sem internet.</p><div id="instw" style="margin-top:10px"></div>
  <p class="sm mut" style="margin-top:10px">As animações são desenhos próprios do Lectnex.</p></section></div>`;
}

/* ---------- render ---------- */
function render() {
  const quiz = !!ui.q || !S.prof;
  if (!S.prof && !ui.q) ui.q = {i:0, a:{focus:[], lim:[]}, auto:1};
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.t === ui.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#tabs').hidden = quiz;
  const V = quiz ? vQuiz : ({treino:() => S.cur ? vWorkout() : vHome(), rotina:vRotina, exercicios:vEx, progresso:vProg, ajustes:vSet}[ui.tab] || vHome);
  $('#view').innerHTML = V();
  $('#dock').hidden = quiz || ui.tab !== 'treino' || !!S.cur || !todayInfo() || !todayInfo().d.ex.length;
  if (!quiz && ui.tab === 'progresso') { drawChart(); drawBody(); }
  animate($('#view'));
}
function go(tab) { ui.tab = tab; ui.exp = null; render(); $('#view').scrollTop = 0; }

/* ---------- folha (sheet) ---------- */
let pend = null;
function sheet(h) { $('#shc').innerHTML = '<div class="grab"></div>' + h; $('#sheet').hidden = false; $('#shc').scrollTop = 0; animate($('#shc')); }
function close() { $('#sheet').hidden = true; $('#shc').innerHTML = ''; pend = null; ui.sw = null; ui.pk = null; }
function ask(msg, ok, fn) { sheet(`<p style="font-size:17px">${esc(msg)}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-a="close">Voltar</button><button class="btn t" data-a="ok">${esc(ok)}</button></div>`); pend = fn; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); }
function info(id, ctx) {
  const E = exOf(id), pr = prs(id), L = lastSes(id), Q = sec2(E);
  const cues = String(E.d || '').split('|').filter(Boolean);
  const anim = AN()?.has(E.id);
  ui.infoCtx = ctx || null;
  sheet(`<div><h3 style="font-size:22px">${esc(E.n)}</h3><div class="row sm" style="margin-top:4px"><span class="tag">${esc(E.g)}</span><span class="eq">${IC.eq}${esc(EQN[E.e] || '')}</span></div></div>
  ${A2.has(E.id) || IMG.has(E.id) ? `<div class="stage ph">${pic(E, 'big', 1)}</div>` : anim ? `<div class="stage">${AN().svg(E.id, 'big')}</div>` : ''}
  <div class="figs">${fig('f', E.m, Q)}${fig('b', E.m, Q)}<div class="figl"><b>Músculos</b><span><i style="background:#FF7A2F"></i>principal: ${esc(E.m.join(', '))}</span>${Q.filter(g => !E.m.includes(g)).length ? `<span><i style="background:#F6B48C"></i>ajudam: ${esc(Q.filter(g => !E.m.includes(g)).join(', '))}</span>` : ''}</div></div>
  ${cues.length ? `<div><b>Como fazer</b><ol class="cues" style="margin-top:8px">${cues.map(c => `<li><span>${esc(c)}</span></li>`).join('')}</ol></div>` : ''}
  ${evLadder(E, ctx?.w === 'cur' ? S.cur?.ex[+ctx.k] : ctx?.w === 'home' ? homeEx(planDay(todayInfo().di))[+ctx.k] : ctx?.w === 'plan' ? planDay(todayInfo().di)?.ex[+ctx.k] : ctx?.w === 'rot' ? S.plan.days[+ctx.k]?.ex[+ctx.m] : null)}
  ${ctx ? `<button class="btn" data-a="swapCtx">${IC.swap}<span>${isEv(E) || E.e === 'L' ? 'Sem' : 'Aparelho ocupado ou sem'} ${esc((EQN[E.e] || 'equipamento').toLowerCase())}? Trocar</span></button>` : ''}
  ${pr.n ? `<div class="rec"><span class="sm mut">${pr.w ? 'Seu recorde' : 'Seu melhor'}</span><div class="big">${pr.w ? fw(pr.best?.w ?? pr.w) + ' ' + S.unit + ' × ' + (pr.best?.r ?? '') : pr.r + (E.t === 't' ? ' s' : ' reps')}</div><span class="sm mut">${pr.n} ${pr.n === 1 ? 'treino' : 'treinos'} · última vez ${ago(L.s.date)}</span></div>` : '<p class="sm mut">Você ainda não registrou este exercício.</p>'}
  <a class="link" href="https://www.youtube.com/results?search_query=${encodeURIComponent(E.n + ' execução correta')}" target="_blank" rel="noopener">Ver também um vídeo no YouTube</a>
  ${E.c ? `<button class="ghost danger" data-a="delEx" data-id="${esc(E.id)}">Apagar este exercício</button>` : ''}
  <button class="btn" data-a="close">Fechar</button>`);
}
function swapSheet(where, k, m) {
  const x = where === 'cur' ? S.cur.ex[k] : where === 'plan' ? planDay(todayInfo().di).ex[k] : where === 'home' ? homeEx(planDay(todayInfo().di))[k] : S.plan.days[k].ex[m];
  ui.sw = {where, k, m, hk:x.hk};
  const E = exOf(x.e), slot = x.slot || slotOf(x.e);
  const p = where === 'home' || (where === 'cur' && S.cur.casa) ? homeP() : S.prof || {local:'completa', lim:[]};
  const fam = slot ? cands(slot, p).filter(y => y.id !== E.id) : [];
  const same = allEx().filter(y => y.g === E.g && y.id !== E.id && !fam.includes(y) && okEx(y, p));
  const all = fam.concat(same);
  const other = all.filter(y => y.e !== E.e), eqSame = all.filter(y => y.e === E.e);
  const row = y => `<button class="xr" style="width:100%;text-align:left;grid-template-columns:64px minmax(0,1fr) 20px;color:var(--ink)" data-a="swapTo" data-id="${esc(y.id)}"><span class="th m">${thumb(y)}</span><span><b style="font-size:16px">${esc(y.n)}</b><span class="eq sm">${IC.eq}${esc(EQN[y.e] || '')}${fam.includes(y) ? ' · mesmo movimento' : ''}</span></span><span class="mut">›</span></button>`;
  sheet(`<div><h3 style="font-size:21px">Trocar ${esc(E.n)}</h3><p class="sm mut">${where === 'cur' ? 'A troca vale só para este treino.' : where === 'home' ? 'A troca vale para os dias em que você fizer este treino em casa.' : 'A troca fica na sua rotina.'} Séries e repetições continuam as mesmas.</p></div>
  ${other.length ? `<b>Com outro equipamento</b><p class="sm mut" style="margin-top:-6px">${where === 'home' ? 'Com o que você tem em casa.' : `Para quando o ${esc((EQN[E.e] || 'aparelho').toLowerCase())} estiver ocupado ou não existir na sua academia.`}</p>${other.map(row).join('')}` : ''}
  ${eqSame.length ? `<b>Com o mesmo equipamento</b>${eqSame.map(row).join('')}` : ''}
  ${all.length ? '' : '<p class="mut">Não achei outro exercício parecido para o seu perfil. Você pode escolher qualquer um da biblioteca.</p>'}
  <button class="btn" data-a="swapAny">Escolher outro da biblioteca</button>
  <button class="btn" data-a="close">Cancelar</button>`);
}
function picker(cb, casa) {
  ui.pk = {cb, q:'', g:'', casa:casa || homeOnly()};
  sheet(`<h3 style="font-size:21px">Escolher exercício</h3><input id="pkq" data-f="pkq" type="search" placeholder="Buscar exercício" aria-label="Buscar exercício">${S.prof ? `<div class="fil" id="pkf">${filBar(1)}</div>` : ''}<div class="chips" id="pkg">${chipsG('', 'pkG')}</div><div id="pkl" style="display:grid;gap:8px">${exList('', '', 'pkSel')}</div><button class="btn" data-a="newEx">+ Criar exercício</button><button class="btn" data-a="close">Cancelar</button>`);
}
function newExSheet() {
  const keepPk = ui.pk; pend = null;
  sheet(`<h3 style="font-size:21px">Criar exercício</h3>
  <label class="lbl" for="nx-n">Nome</label><input id="nx-n" placeholder="Ex.: Remada na máquina articulada">
  <label class="lbl" for="nx-g">Grupo</label><select id="nx-g">${GROUPS.map(g => `<option>${g}</option>`).join('')}</select>
  <label class="lbl" for="nx-e">Equipamento</label><select id="nx-e">${Object.entries(EQN).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
  <label class="lbl" for="nx-t">Como contar</label><select id="nx-t"><option value="r">Repetições</option><option value="t">Tempo (segundos)</option></select>
  <label class="lbl" for="nx-d">Dicas de execução (opcional)</label><textarea id="nx-d" placeholder="Uma dica por linha"></textarea>
  <div class="row" style="justify-content:flex-end"><button class="btn" data-a="close">Cancelar</button><button class="btn t" data-a="saveEx">Salvar</button></div>`);
  ui.pk = keepPk;
}
function summary(s, news) {
  const nw = S.sessions.filter(y => y.date >= monday(Date.now())).length, full = S.prof?.days > 0 && nw >= S.prof.days;
  sheet(`<div class="fimb" style="--capa:url('img/capa/${full ? 'semana' : 'concluido'}.webp?v=${UIV}')"><h2 class="h2">Treino salvo</h2><p>${esc(s.name)}<br>${esc(dayStr(s.date))}</p>${full ? `<b>Semana completa: ${nw} treinos</b>` : ''}</div>
  <div class="tiles"><div><div class="big">${dur(s.end - s.date).replace(' min', '')}</div><span>${s.end - s.date >= 36e5 ? 'de treino' : 'minutos'}</span></div><div><div class="big">${nsets(s)}</div><span>séries</span></div><div><div class="big">${fvol(vol(s))}</div><span>de volume</span></div></div>
  ${news.length ? `<div class="card" style="border-color:var(--org)"><b style="color:var(--org)">${news.length === 1 ? 'Novo recorde' : 'Novos recordes'}</b>${news.map(n => `<div>${esc(n)}</div>`).join('')}</div>` : ''}
  <div id="evn">${evNews(s)}</div>
  <div><b>Como foi o treino?</b><p class="sm mut">Uso a sua resposta para sugerir as cargas do próximo.</p></div>
  <div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[['facil', 'Fácil'], ['ok', 'Na medida'], ['pesado', 'Pesado']].map(([v, t]) => `<button data-a="rate" data-id="${esc(s.id)}" data-v="${v}" aria-pressed="${s.rate === v}">${t}</button>`).join('')}</div>
  <button class="btn" data-a="close">Fechar</button>`);
}

/* ---------- descanso, som, tela ligada ---------- */
let rest = null, rt = null, ac = null, wl = null;
function unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
function alarm() {
  if (S.vib) try { navigator.vibrate?.([300, 150, 300]); } catch (e) {}
  if (S.sound && ac) try { [0, .28, .56].forEach(o => { const g = ac.createGain(), os = ac.createOscillator(), t = ac.currentTime + o; os.frequency.value = 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22); os.connect(g).connect(ac.destination); os.start(t); os.stop(t + .25); }); } catch (e) {}
}
function startRest(sec) { rest = {end:Date.now() + sec * 1000, tot:sec}; clearInterval(rt); rt = setInterval(tickRest, 250); tickRest(); }
function tickRest() {
  const el = $('#timer');
  if (!rest) { el.hidden = true; clearInterval(rt); return; }
  const left = Math.ceil((rest.end - Date.now()) / 1000);
  el.hidden = false;
  if (left <= 0) {
    if (!rest.fin) { rest.fin = true; alarm(); }
    $('#tm-l').textContent = 'Descanso acabou'; $('#tm-t').textContent = 'Próxima série'; $('#tm-p').style.width = '100%';
    if (Date.now() - rest.end > 5000) { rest = null; el.hidden = true; clearInterval(rt); }
    return;
  }
  $('#tm-l').textContent = 'Descanso'; $('#tm-t').textContent = hms(left); $('#tm-p').style.width = Math.min(100, 100 - left / rest.tot * 100) + '%';
}
async function wake() { try { if (S.cur && document.visibilityState === 'visible') wl = await navigator.wakeLock?.request('screen'); } catch (e) {} }

/* ---------- ações ---------- */
function startWorkout(di) {
  const T = todayInfo(); if (!T) return;
  const d = di == null ? T.d : planDay(di);
  const back = d === T.P.back, dl = !back && T.dl && d === T.d;
  const adj = back ? d.pct : T.ramp || 0;
  S.cur = {id:uid(), di:T.P.days.indexOf(d), l:d.l, name:d.name, start:Date.now(), note:'', back:back ? d.gap : 0, adj, dl, casa:homeOn() ? 1 : 0, ex:viewEx(d).map(x => { const n = dl ? dlS(x.s) : x.s; return {e:x.e, s:n, r:x.r, rest:x.rest, slot:x.slot, ...todayEx(x, {back, dl, adj}), sets:Array.from({length:n}, () => ({w:null, r:null, done:false}))}; })};
  ui.pick = null; ui.exp = null; save(); wake(); go('treino');
}
function finish(force) {
  const c = S.cur;
  const ex = c.ex.map(x => ({e:x.e, sets:x.sets.filter(t => t.done).map(t => ({w:t.w ?? 0, r:t.r})), ...(x.rb ? {rb:x.rb, r:x.r, lv:x.lv || 0, ...(c.dl || c.adj || c.back ? {lt:1} : {})} : {})})).filter(x => x.sets.length);
  const open = c.ex.reduce((n, x) => n + x.sets.filter(t => !t.done).length, 0);
  if (!ex.length) { ask('Nenhuma série foi marcada como feita. Quer descartar este treino?', 'Descartar', () => { S.cur = null; rest = null; tickRest(); save(); render(); }); return; }
  if (open && !force) { ask(`${open} ${open === 1 ? 'série ficou' : 'séries ficaram'} sem marcar. Salvar só o que foi feito?`, 'Salvar treino', () => finish(true)); return; }
  const s = {id:c.id, date:c.start, end:Date.now(), name:c.name, l:c.l, note:c.note || '', ex, ...(c.casa ? {casa:1} : {})};
  const news = [];
  for (const x of ex) {
    const p = prs(x.e), E = exOf(x.e); if (!p.n) continue;
    if (E.t === 't' || !Math.max(...x.sets.map(t => t.w || 0))) { const r = Math.max(...x.sets.map(t => t.r || 0)); if (r > p.r) news.push(`${E.n}: ${r}${E.t === 't' ? ' s' : ' repetições'}`); continue; }
    let bw = 0, be = 0, bs = null; for (const t of x.sets) { if (t.w > bw) bw = t.w; const v = e1(t.w, t.r); if (v > be) { be = v; bs = t; } }
    if (bw > p.w) news.push(`${E.n}: maior carga, ${fw(bw)} ${S.unit}`); else if (be > p.e + .01) news.push(`${E.n}: melhor série, ${fw(bs.w)} ${S.unit} × ${bs.r}`);
  }
  S.sessions.push(s); markSes(s); S.cur = null; rest = null; tickRest();
  const P = S.plan;
  if (P) {
    if (c.back) { P.back = null; if (c.back >= BACK2) P.ramp = {n:2, pct:10}; }
    else if (c.adj && P.ramp?.n > 0) P.ramp.n--;
    if (c.dl && P.deload?.n > 0) P.deload.n--;
    if (c.di >= 0) {
      P.next = (c.di + 1) % P.days.length;
      if (P.next === 0 && Date.now() - (P.gen || 0) > 28 * DAY && rotateAux()) setTimeout(() => toast('Nova fase: exercícios auxiliares trocados'), 2600);
    }
  }
  try { wl?.release(); } catch (e) {}
  save(true); go('treino'); summary(s, news);
}
const A = {
  tab: d => { close(); go(d.t); },
  close: () => close(),
  ok: () => { const f = pend; close(); f && f(); },
  quiz: () => { ui.q = {i:0, a:S.prof ? JSON.parse(JSON.stringify(S.prof)) : {focus:[], lim:[]}}; render(); $('#view').scrollTop = 0; },
  quizCancel: () => { ui.q = null; render(); },
  qopt: d => { const Q = QS[ui.q.i]; let v = d.v; if (Q.k === 'days' || Q.k === 'min') v = +v;
    if (Q.m) { const a = ui.q.a[Q.k] = ui.q.a[Q.k] || []; const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1); render(); }
    else { ui.q.a[Q.k] = v; A.qnext(); } },
  qback: () => { ui.q.i--; render(); },
  qbw: () => { const v = num($('#qbw')?.value); if (v == null || v < 30 || v > (S.unit === 'kg' ? 250 : 550)) { toast('Informe seu peso em ' + S.unit + ', ou toque em Pular'); return; } ui.q.a.bw = Math.round(fromU(v) * 10) / 10; A.qnext(); },
  qbwSkip: () => { ui.q.a.bw = null; A.qnext(); },
  qnext: () => {
    if (ui.q.i < QS.length - 1) { ui.q.i++; render(); $('#view').scrollTop = 0; return; }
    const a = ui.q.a, had = !!S.prof;
    S.prof = {goal:a.goal, level:a.level, days:a.days, min:a.min, local:a.local, casa:a.casa || [], kv:2, focus:a.focus || [], lim:a.lim || [], bw:a.bw || null, sex:a.sex || 'x', at:Date.now()};
    S.plan = gen(S.prof, 0); ui.q = null; ui.pick = null; save(true); go('treino');
    toast(had ? 'Rotina refeita com as novas respostas' : 'Sua rotina está pronta');
  },
  onde: d => { const set = () => { S.onde = {d:dstart(Date.now()), v:d.v}; save(); render(); };
    if (d.v === 'casa' && !S.prof.casa) kitSheet(set); else set(); },
  kit: () => kitSheet(),
  kitT: d => { const a = ui.kit.sel, i = a.indexOf(d.v); i < 0 ? a.push(d.v) : a.splice(i, 1); ui.kit.draw(); },
  lb3: () => { S.plan.lb = 3; save(true); render(); toast('Pronto, exercícios novos nos dias em casa'); },
  kitOk: () => { const k = ui.kit; S.prof.casa = k.sel.slice(); S.prof.kv = 2; save(true); close(); if (k.then) k.then(); else render(); toast('Salvo'); },
  pickDay: d => { const k = +d.k; ui.pick = k < 0 || (k === S.plan.next && !todayInfo()?.back) ? null : k; render(); },
  setLoad: d => { const T = todayInfo(); const x = d.w === 'plan' ? planDay(T.di).ex[+d.k] : null; if (!x) return; const E = exOf(x.e), ld = loadFor(x);
    ui.ld = {di:T.di, k:+d.k};
    sheet(`<div><h3 style="font-size:21px">Carga de ${esc(E.n)}</h3><p class="sm mut">${ld ? 'Agora: ' + fw(ld.w) + ' ' + S.unit + ' (' + SRCL[ld.src] + ').' : ''} A carga que você escolher fica salva para os próximos treinos até você registrar uma série nova.</p></div>
    <div class="bwin"><input id="ldv" inputmode="decimal" value="${ld ? fw(ld.w) : ''}" aria-label="Carga em ${S.unit}"><span>${S.unit}</span></div>
    ${E.e === 'H' ? '<p class="sm mut">Carga de cada halter.</p>' : ''}
    <button class="pri" data-a="ldSave">Salvar carga</button>${x.w ? '<button class="btn" data-a="ldReset">Voltar para a sugestão do app</button>' : ''}<button class="btn" data-a="close">Cancelar</button>`); },
  lt: d => { const L = ltList(); if (!L.length) { toast('Sua rotina não tem um exercício principal com carga para testar'); return; }
    const old = ui.lt || {}, e = $('#lte')?.value || (L.some(x => x.e === old.e) ? old.e : L[0].e);
    ui.lt = {e, w:$('#ltw')?.value ?? old.w ?? '', r:$('#ltr')?.value ?? old.r ?? ''};
    sheet(`<div><h3 style="font-size:21px">Teste de carga</h3><p class="sm mut">Escolha um exercício principal, aqueça com 2 séries leves e faça uma série até não conseguir mais uma repetição com boa técnica. O ideal é entre 3 e 10 repetições.</p></div>
    <ul class="rules sm" style="margin:0"><li>Pare antes de perder a forma do movimento.</li><li>No supino e no agachamento com barra, use as travas de segurança ou peça ajuda a alguém.</li><li>Não faça o teste com dor ou depois de uma pausa longa.</li></ul>
    <label class="lbl" for="lte" style="margin:4px 0 0">Exercício</label><select id="lte" class="ltsel">${L.map(x => `<option value="${x.e}"${x.e === e ? ' selected' : ''}>${esc(exOf(x.e).n)}</option>`).join('')}</select>
    <label class="lbl" for="ltw">Carga que você usou (nos halteres, a de cada um)</label><div class="bwin"><input id="ltw" inputmode="decimal" value="${esc(String(ui.lt.w))}" aria-label="Carga em ${S.unit}"><span>${S.unit}</span></div>
    <label class="lbl" for="ltr">Repetições que você conseguiu</label><div class="bwin"><input id="ltr" inputmode="numeric" value="${esc(String(ui.lt.r))}" aria-label="Repetições"><span>reps</span></div>
    <button class="pri" data-a="ltCalc">Calcular as cargas</button><button class="btn" data-a="close">Cancelar</button>`); },
  ltCalc: () => { const w = num($('#ltw')?.value), r = parseInt($('#ltr')?.value), s = ui.lt;
    s.w = $('#ltw').value; s.r = $('#ltr').value; s.e = $('#lte')?.value || s.e;
    if (w == null || w <= 0 || w > 999) { toast('Informe a carga em ' + S.unit); return; }
    if (!(r >= 1 && r <= 15)) { toast('Informe de 1 a 15 repetições'); return; }
    const kg = fromU(w), cal = {e:s.e, w:kg, r, one:r === 1 ? kg : kg * (1 + r / 30), at:Date.now()};
    s.cal = cal;
    const all = []; for (const d of S.plan.days) for (const x of d.ex) if (!all.some(y => y.e === x.e)) all.push(x);
    const prev = S.prof.cal, rows = [];
    for (const x of all) { const a = loadFor(x); S.prof.cal = cal; const b = loadFor(x); S.prof.cal = prev; if (b) rows.push({x, a, b}); }
    S.prof.cal = prev;
    const ch = rows.filter(o => o.b.src === 'teste' && (!o.a || Math.abs(o.a.w - o.b.w) > .01)), kept = rows.filter(o => o.b.src !== 'teste').length;
    sheet(`<div><h3 style="font-size:21px">Seu resultado</h3><p class="sm mut">${esc(exOf(s.e).n)}: ${fw(kg)} ${S.unit} × ${r}. Sua força máxima estimada para 1 repetição é ${fw(cal.one)} ${S.unit}.</p></div>
    ${ch.length ? `<p class="lbl" style="margin:0">Cargas sugeridas que mudam</p><div class="ltres">${ch.map(o => `<div><span>${esc(exOf(o.x.e).n)}</span><s>${o.a ? fw(o.a.w) + ' ' + S.unit : '—'}</s><b>${fw(o.b.w)} ${S.unit}</b></div>`).join('')}</div>` : '<p class="sm">Nenhuma carga sugerida muda com este resultado.</p>'}
    ${kept ? `<p class="sm mut" style="margin:0">${kept} exercício${kept > 1 ? 's continuam' : ' continua'} como ${kept > 1 ? 'estão' : 'está'}, porque já ${kept > 1 ? 'têm' : 'tem'} a carga da última vez ou a sua escolha.</p>` : ''}
    <button class="pri" data-a="ltSave">Usar estas cargas</button><button class="btn" data-a="lt">Voltar</button>`); },
  ltSave: () => { if (!ui.lt?.cal) return; S.prof.cal = ui.lt.cal; ui.lt = null; save(true); close(); render(); toast('Cargas recalculadas pelo teste'); },
  ltDel: () => ask('Apagar o teste de carga? As cargas sugeridas voltam a sair do seu peso e do seu nível.', 'Apagar teste', () => { delete S.prof.cal; save(true); render(); toast('Teste apagado'); }),
  avDia: d => { const a = avGet(), i = +d.d, dias = a.dias.includes(i) ? a.dias.filter(x => x !== i) : a.dias.concat(i).sort(); if (!dias.length) { toast('Deixe pelo menos um dia marcado'); return; } avSet({dias}); document.querySelectorAll('[data-a="avDia"]').forEach(b => b.setAttribute('aria-pressed', dias.includes(+b.dataset.d))); },
  ldSave: () => { const v = num($('#ldv')?.value), s = ui.ld; if (v == null || v <= 0 || v > 999) { toast('Informe a carga em ' + S.unit); return; } const x = planDay(s.di).ex[s.k]; x.w = fromU(v); x.wAt = Date.now(); save(true); close(); render(); toast('Carga salva'); },
  ldReset: () => { const s = ui.ld, x = planDay(s.di).ex[s.k]; delete x.w; delete x.wAt; save(true); close(); render(); toast('Voltou para a sugestão'); },
  deload: () => { S.plan.deload = {n:S.plan.days.length, at:Date.now()}; save(true); render(); toast('Semana leve ligada'); },
  start: () => startWorkout(ui.pick),
  newPhase: () => ask('Trocar as variações dos exercícios? A divisão dos treinos continua igual, e suas mudanças manuais na rotina serão substituídas.', 'Variar exercícios', () => { const ph = (S.plan.phase || 0) + 1, nx = S.plan.next; S.plan = gen(S.prof, ph); S.plan.next = nx % S.plan.days.length; save(true); render(); toast('Nova fase pronta'); }),
  info: d => info(d.id, d.w ? {w:d.w, k:d.k, m:d.m} : null),
  aqInfo: d => aqInfo(d.id),
  aqOk: () => { S.cur.aq = 1; save(); render(); },
  aqSkip: () => { S.cur.aq = 2; save(); render(); },
  aqShow: () => { S.cur.aq = 0; save(); render(); },
  swapCtx: () => { const c = ui.infoCtx; if (c) swapSheet(c.w, +c.k, +c.m); },
  swapAny: () => { const s = ui.sw; picker(id => { ui.sw = s; A.swapTo({id}); }, s.where === 'home' || (s.where === 'cur' && !!S.cur.casa)); },
  bw: d => { ui.bw = Math.max(0, (ui.bw || 0) + +d.d); ui.bsel = null; render(); },
  bsel: d => { ui.bsel = ui.bsel === d.g ? null : d.g; render(); },
  seeHist: d => { ui.open = d.id; go('progresso'); },
  swap: d => swapSheet(d.w, +d.k, +d.m),
  swapTo: d => { const s = ui.sw; if (!s) return; let x;
    if (s.where === 'cur') { x = S.cur.ex[s.k]; if (x.sets.some(t => t.done)) { toast('Este exercício já tem séries feitas'); close(); return; } x.r = x.rb || x.r; x.e = d.id; Object.assign(x, todayEx(x, curO(S.cur))); save(); }
    else if (s.where === 'home') { const dy = planDay(todayInfo().di); S.hsw = S.hsw || {}; (S.hsw[dy.id] = S.hsw[dy.id] || {})[s.hk] = d.id; save(true); }
    else { const di = s.where === 'plan' ? todayInfo().di : s.k; x = planDay(di).ex[s.where === 'plan' ? s.k : s.m]; x.e = d.id; if (di >= 0) x.man = 1; save(true); }
    close(); render(); toast('Exercício trocado'); },
  done: d => { const x = S.cur.ex[+d.i], t = x.sets[+d.j];
    if (t.done) { t.done = false; save(); render(); return; }
    if (t.w == null) { const v = num($(`#w-${d.i}-${d.j}`)?.placeholder); t.w = v == null ? null : fromU(v); }
    if (t.r == null) { const v = parseInt($(`#r-${d.i}-${d.j}`)?.placeholder); t.r = isFinite(v) ? v : null; }
    if (!t.r) { toast(exOf(x.e).t === 't' ? 'Informe os segundos' : 'Informe as repetições'); return; }
    t.done = true; t.at = Date.now(); save();
    const allDone = S.cur.ex.every(y => y.sets.every(z => z.done));
    if (!allDone) startRest(x.rest);
    if (ui.exp === +d.i && x.sets.every(z => z.done)) ui.exp = null;
    render(); if (allDone) toast('Tudo feito. Toque em Finalizar para salvar.'); },
  expand: d => { ui.exp = +d.i; render(); },
  addSet: d => { const x = S.cur.ex[+d.i]; x.sets.push({w:null, r:null, done:false}); ui.exp = +d.i; save(); render(); },
  rmSet: d => { const x = S.cur.ex[+d.i]; let j = -1; for (let k = x.sets.length - 1; k >= 0; k--) if (!x.sets[k].done) { j = k; break; } if (j < 0 || x.sets.length < 2) { toast('Não há série vazia para tirar'); return; } x.sets.splice(j, 1); save(); render(); },
  mvEx: d => { const i = +d.i; if (i < 1) return; const a = S.cur.ex; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); render(); },
  rmEx: d => { const x = S.cur.ex[+d.i]; ask(`Tirar ${exOf(x.e).n} deste treino?`, 'Tirar', () => { S.cur.ex.splice(+d.i, 1); save(); render(); }); },
  restCycle: d => { const x = S.cur.ex[+d.i], o = [45, 60, 90, 120, 150, 180, 240]; x.rest = o[(o.findIndex(v => v >= x.rest) + 1) % o.length] || 60; save(); render(); },
  rest: d => { if (!rest) return; const v = +d.d; if (!v) { rest = null; tickRest(); return; } rest.end += v * 1000; rest.tot = Math.max(5, rest.tot + v); rest.fin = false; tickRest(); },
  addEx: () => picker(id => { const x = {e:id, s:3, r:exOf(id).t === 't' ? '30-45' : '8-12', rest:S.rest}; S.cur.ex.push({...x, ...(isEv(exOf(id)) ? todayEx(x, curO(S.cur)) : {}), sets:[0, 1, 2].map(() => ({w:null, r:null, done:false}))}); save(); render(); }, !!S.cur.casa),
  cancelWk: () => ask('Descartar este treino? O que você marcou nele não será salvo.', 'Descartar', () => { S.cur = null; rest = null; tickRest(); save(); render(); }),
  finish: () => finish(false),
  rate: d => { const s = S.sessions.find(x => x.id === d.id); if (!s) return; s.rate = d.v; markSes(s); save(); { const el = $('#evn'); if (el) el.innerHTML = evNews(s); } document.querySelectorAll('[data-a=rate]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v)); toast('Anotado'); },
  addPEx: d => { const k = +d.k; picker(id => { const E = exOf(id); S.plan.days[k].ex.push({e:id, slot:'', man:1, s:3, r:E.t === 't' ? '30-45' : '8-12', rest:S.rest}); save(true); render(); }); },
  mvPEx: d => { const a = S.plan.days[+d.k].ex, i = +d.m; if (i < 1) return; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(true); render(); },
  rmPEx: d => { const a = S.plan.days[+d.k].ex; a.splice(+d.m, 1); save(true); render(); },
  addDay: () => { const P = S.plan; P.days.push({id:uid(), l:'ABCDEF'[P.days.length], name:'Novo treino', ex:[]}); save(true); render(); },
  rmDay: d => { const P = S.plan, k = +d.k; ask(`Excluir o treino ${P.days[k].l}?`, 'Excluir', () => { P.days.splice(k, 1); P.days.forEach((x, i) => x.l = 'ABCDEF'[i]); P.next = P.next % P.days.length; ui.pick = null; save(true); render(); }); },
  exG: d => { ui.exg = d.g; $('#exg').innerHTML = chipsG(ui.exg, 'exG'); $('#exl').innerHTML = exList(ui.exq, ui.exg, 'info'); animate($('#exl')); },
  pkG: d => { ui.pk.g = d.g; $('#pkg').innerHTML = chipsG(ui.pk.g, 'pkG'); $('#pkl').innerHTML = exList(ui.pk.q, ui.pk.g, 'pkSel'); animate($('#pkl')); },
  fil: d => { S.meu = S.meu ? 0 : 1; save(); filDraw(d.pk, '[data-a=fil]'); },
  filW: d => { ui.exw = d.v; filDraw(0, `[data-v="${d.v}"]`); },
  pkSel: d => { const cb = ui.pk?.cb; close(); cb && cb(d.id); },
  newEx: () => newExSheet(),
  saveEx: () => { const n = $('#nx-n').value.trim(); if (!n) { toast('Dê um nome ao exercício'); return; }
    const g = $('#nx-g').value, E = {id:'c-' + uid(), n, g, e:$('#nx-e').value, s:[], d:$('#nx-d').value.split('\n').map(s => s.trim()).filter(Boolean).join('|'), t:$('#nx-t').value, av:[], m:[g === 'Cardio' ? 'Quadríceps' : g], c:1};
    S.custom.push(E); save(true); const cb = ui.pk?.cb; close(); if (cb) cb(E.id); else render(); toast('Exercício criado'); },
  delEx: d => ask('Apagar este exercício da biblioteca? Os treinos antigos com ele continuam no histórico.', 'Apagar', () => { S.custom = S.custom.filter(x => x.id !== d.id); save(true); render(); }),
  hOpen: d => { ui.open = ui.open === d.id ? null : d.id; render(); },
  more: () => { ui.hn += 20; render(); },
  delSes: d => ask('Apagar este treino do histórico? Isso não pode ser desfeito.', 'Apagar', () => { S.sessions = S.sessions.filter(s => s.id !== d.id); S.gone.push(d.id); S.delq.push(d.id); S.sq = S.sq.filter(id => id !== d.id); save(true); render(); }),
  unit: d => { S.unit = d.u; save(true); render(); },
  dlBk: () => { const t = bkText(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], {type:'application/json'})); a.download = 'lectnex-fit-backup-' + new Date().toLocaleDateString('pt-BR').split('/').reverse().join('-') + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Backup baixado'); },
  copyBk: async () => { const t = bkText();
    try { await navigator.clipboard.writeText(t); toast('Backup copiado. Cole num lugar seguro.'); } catch (e) { $('#rb').value = t; toast('Não consegui copiar. O texto está na caixa abaixo.'); } },
  restore: () => { let o; try { o = JSON.parse($('#rb').value); } catch (e) { toast('Esse texto não é um backup válido'); return; } if (!o || o.app !== 'lectnex-fit') { toast('Esse texto não é um backup do Lectnex Fit'); return; }
    ask(`Restaurar o backup com ${(o.sessions || []).length} treinos? Treinos que já estão aqui continuam, e a rotina é trocada pela do backup.`, 'Restaurar', () => {
      const have = new Set(S.sessions.map(s => s.id)); for (const s of o.sessions || []) if (!have.has(s.id)) { S.sessions.push(s); markSes(s); }
      for (const k of ['unit', 'rest', 'prof', 'plan']) if (o[k] != null) S[k] = o[k];
      const hc = new Set(S.custom.map(x => x.id)); for (const x of o.custom || []) if (!hc.has(x.id)) S.custom.push(x);
      S.gone = S.gone.filter(id => !(o.sessions || []).some(s => s.id === id)); save(true); render(); toast('Backup restaurado'); }); }
};
const F = {
  w: (t, d) => { const s = S.cur.ex[+d.i].sets[+d.j], v = num(t.value); s.w = t.value.trim() === '' || v == null ? null : fromU(v); save(); },
  r: (t, d) => { const s = S.cur.ex[+d.i].sets[+d.j], v = parseInt(t.value); s.r = isFinite(v) ? v : null; save(); },
  note: t => { S.cur.note = t.value; save(); },
  dname: (t, d) => { S.plan.days[+d.k].name = t.value; save(true); },
  ps: (t, d) => { const v = parseInt(t.value); if (v > 0 && v < 13) { S.plan.days[+d.k].ex[+d.m].s = v; save(true); } },
  pr: (t, d) => { if (t.value.trim()) { S.plan.days[+d.k].ex[+d.m].r = t.value.trim(); save(true); } },
  pw: (t, d) => { const x = S.plan.days[+d.k].ex[+d.m], v = num(t.value); if (t.value.trim() === '') { delete x.w; delete x.wAt; save(true); return; } if (v != null && v > 0 && v < 1000) { x.w = fromU(v); x.wAt = Date.now(); save(true); } },
  pt: (t, d) => { const v = parseInt(t.value); if (v >= 0 && v < 900) { S.plan.days[+d.k].ex[+d.m].rest = v; save(true); } },
  exq: t => { ui.exq = t.value; $('#exl').innerHTML = exList(ui.exq, ui.exg, 'info'); animate($('#exl')); },
  pkq: t => { ui.pk.q = t.value; $('#pkl').innerHTML = exList(ui.pk.q, ui.pk.g, 'pkSel'); animate($('#pkl')); },
  rdef: t => { const v = parseInt(t.value); if (v > 0 && v < 900) { S.rest = v; save(true); } }
};
const C = {
  pgx: t => { ui.px = t.value; render(); },
  rbf: t => { const f = t.files && t.files[0]; if (!f) return; f.text().then(x => { $('#rb').value = x; A.restore(); }).catch(() => toast('Não consegui ler o arquivo')); },
  snd: t => { S.sound = t.checked; save(true); },
  avOn: t => { avSet({on:t.checked}); toast(t.checked ? 'Aviso do treino ligado' : 'Aviso do treino desligado'); },
  avHora: t => { if (/^\d{2}:\d{2}$/.test(t.value)) { avSet({hora:t.value}); toast('Horário do aviso: ' + t.value); } },
  vib: t => { S.vib = t.checked; save(true); }
};
document.addEventListener('click', e => {
  unlock();
  const b = e.target.closest('[data-a]'); if (!b) return;
  if (b.id === 'sheet' && e.target !== b) return;
  if (b.tagName === 'A') return;
  const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset, b); }
});
document.addEventListener('input', e => { const t = e.target, f = t.dataset?.f; if (f && F[f]) F[f](t, t.dataset); });
document.addEventListener('change', e => { const t = e.target, f = t.dataset?.f; if (f && C[f]) C[f](t, t.dataset); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) close(); });
setInterval(() => { const el = $('#elapsed'); if (el && S.cur) el.textContent = hms((Date.now() - S.cur.start) / 1000); }, 1000);

/* ---------- acesso (o mesmo login do Lectnex PRO) ---------- */
const OKK = 'lectnexfit.ok';
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
function gate(kind) {
  const M = {
    login: ['Entre pelo Lectnex PRO', 'O Lectnex Fit usa o mesmo acesso privado do PRO. Entre no PRO com a sua conta Google e toque em Lectnex Fit no menu.'],
    mfa: ['Falta o segundo fator', 'Abra o Lectnex PRO, digite o código do seu autenticador e volte pelo menu.'],
    negado: ['Acesso negado', 'Esta conta não está autorizada a usar o Lectnex Fit. A tentativa foi registrada.'],
    offline: ['Sem internet', 'Para abrir sem internet, o Lectnex Fit precisa ter sido aberto uma vez com internet neste aparelho nos últimos 30 dias.'],
    erro: ['Não consegui confirmar o acesso', 'Confira a internet e tente de novo em um minuto.']
  }[kind];
  $('#tabs').hidden = true; $('#dock').hidden = true;
  $('#view').innerHTML = `<div class="quiz"><div class="in"><div class="top"><div class="logo">${IC.hex}<span>LECTNEX <b>FIT</b></span></div></div><h2 class="h1" style="font-size:clamp(30px,8vw,40px)">${M[0]}</h2><p class="meta">${M[1]}</p>
  <a class="pri" style="display:grid;place-items:center;text-decoration:none" href="../">Abrir o Lectnex PRO</a>${kind === 'erro' || kind === 'offline' ? '<button class="btn dk" data-a="retry">Tentar de novo</button>' : ''}</div></div>`;
  return false;
}
A.retry = () => location.reload();
async function verify(sb) {
  const {data:{session}} = await T(sb.auth.getSession(), 9000);
  if (!session) return 'login';
  const aal = await T(sb.auth.mfa.getAuthenticatorAssuranceLevel(), 9000);
  if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') return 'mfa';
  const {data:ok, error} = await T(sb.rpc('lx_registrar_acesso', {p_evento:'fit', p_navegador:navigator.userAgent.slice(0, 300)}), 9000);
  if (error) return 'erro';
  return ok === true ? 'ok' : 'negado';
}
const T = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo')), ms))]);
async function access() {
  const recent = Date.now() - (+(lsGet(OKK) || 0)) < 30 * 864e5 && !!lsGet('lx-pro-auth');
  const cfg = window.LX_PRO_CONFIG || {};
  let sb = null;
  try { if (cfg.supabaseUrl && window.supabase?.createClient) sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {auth:{flowType:'pkce', persistSession:true, autoRefreshToken:true, detectSessionInUrl:false, storageKey:'lx-pro-auth'}}); } catch (e) {}
  const run = async () => { if (!sb) return 'erro'; try { return await verify(sb); } catch (e) { return 'erro'; } };
  if (recent) {
    // já confirmado neste aparelho: abre na hora (academia com sinal fraco) e confere em segundo plano
    if (navigator.onLine) run().then(r => { if (r === 'ok') { try { localStorage.setItem(OKK, String(Date.now())); } catch (e) {} startSync(sb); } else if (r !== 'erro') { try { localStorage.removeItem(OKK); } catch (e) {} close(); gate(r); } });
    return true;
  }
  if (!navigator.onLine) return gate('offline');
  $('#view').innerHTML = `<div class="quiz"><div class="in"><div class="logo">${IC.hex}<span>LECTNEX <b>FIT</b></span></div><p class="meta">Confirmando o acesso…</p></div></div>`;
  const r = await run();
  if (r === 'ok') { try { localStorage.setItem(OKK, String(Date.now())); } catch (e) {} startSync(sb); return true; }
  return gate(r);
}

/* ---------- sincronização com a conta do PRO ----------
   fit_dados: rotina, perfil, exercícios criados e preferências (vale a versão mais nova, pelo carimbo "upd").
   fit_sessoes: um treino por linha; apagar um treino marca "apagado" para o outro aparelho apagar também.
   Treino em andamento (S.cur) fica só neste aparelho. Sem internet, tudo fica na fila e sobe depois.
   O banco só deixa cada pessoa ler e gravar as próprias linhas (migração 0025). */
const CFGK = ['unit', 'rest', 'sound', 'vib', 'prof', 'plan', 'custom', 'aviso', 'hsw', 'upd'];
function setSync(st) {
  syncState = st;
  const t = $('#synctxt'); if (t) t.textContent = syncText();
  const r = $('#syncrow'); if (r) { const b = r.querySelector('[data-a="syncNow"]'); if (b) b.remove(); r.insertAdjacentHTML('afterbegin', syncBtn()); }
}
function schedSync(ms = 2500) { if (!SB) return; clearTimeout(syncT); syncT = setTimeout(sync, ms); }
function startSync(sb) { if (SB || !sb) return; SB = sb; sync(); }
const semTabela = e => e && (e.code === 'PGRST205' || e.code === '42P01' || /fit_(dados|sessoes)/.test(e.message || '') && /exist|schema cache/i.test(e.message || ''));
async function sync() {
  if (!SB) return;
  if (!navigator.onLine) { setSync('off'); return; }
  if (syncBusy) { syncAgain = true; return; }
  syncBusy = true; setSync('busy');
  let mudou = false;
  try {
    const {data:{session}} = await T(SB.auth.getSession(), 9000);
    if (!session) { setSync('local'); return; }
    const uid = session.user.id;
    // 1. rotina e preferências: vale a mais nova
    const r = await T(SB.from('fit_dados').select('dados').maybeSingle(), 12000);
    if (r.error) throw r.error;
    const rem = r.data?.dados;
    if (rem && (rem.upd || 0) > (S.upd || 0) && !S.cur) { const novo = !S.prof && rem.prof; for (const k of CFGK) if (k in rem) S[k] = rem[k]; mudou = true; if (novo && ui.q?.auto) { ui.q = null; toast('Sua rotina chegou da sua conta do PRO'); } }
    else if (!rem || (S.upd || 0) > (rem.upd || 0)) {
      const d = {}; for (const k of CFGK) d[k] = S[k];
      const w = await T(SB.from('fit_dados').upsert({user_id:uid, dados:d}, {onConflict:'user_id'}), 12000); if (w.error) throw w.error;
    }
    // 2. treinos novos ou mudados e treinos apagados neste aparelho
    const q = S.sq.slice(), dq = S.delq.slice();
    const rows = q.map(id => S.sessions.find(x => x.id === id)).filter(Boolean).map(x => ({user_id:uid, id:x.id, dados:x, apagado:false}))
      .concat(dq.map(id => ({user_id:uid, id, dados:null, apagado:true})));
    for (let i = 0; i < rows.length; i += 200) { const w = await T(SB.from('fit_sessoes').upsert(rows.slice(i, i + 200), {onConflict:'user_id,id'}), 15000); if (w.error) throw w.error; }
    S.sq = S.sq.filter(id => !q.includes(id)); S.delq = S.delq.filter(id => !dq.includes(id));
    // 3. o que chegou dos outros aparelhos (com 2 minutos de folga para não perder gravações simultâneas)
    let since = S.sy.pulled ? new Date(Date.parse(S.sy.pulled) - 12e4).toISOString() : '1970-01-01T00:00:00Z', max = S.sy.pulled || null;
    for (let page = 0; page < 20; page++) {
      const g = await T(SB.from('fit_sessoes').select('id, dados, apagado, atualizado_em').gt('atualizado_em', since).order('atualizado_em').limit(500), 15000);
      if (g.error) throw g.error;
      for (const o of g.data) {
        if (!max || o.atualizado_em > max) max = o.atualizado_em;
        const i = S.sessions.findIndex(x => x.id === o.id);
        if (o.apagado) { if (i >= 0) { S.sessions.splice(i, 1); mudou = true; } if (!S.gone.includes(o.id)) S.gone.push(o.id); continue; }
        if (!o.dados || S.gone.includes(o.id) || S.sq.includes(o.id)) continue;
        if (i < 0) { S.sessions.push(o.dados); mudou = true; }
        else if ((o.dados.u || 0) > (S.sessions[i].u || 0)) { S.sessions[i] = o.dados; mudou = true; }
      }
      if (g.data.length < 500) break;
      since = g.data[g.data.length - 1].atualizado_em;
    }
    S.sy.pulled = max; S.sy.at = Date.now(); persist();
    setSync('ok');
  } catch (e) {
    setSync(semTabela(e) ? 'semtabela' : navigator.onLine ? 'erro' : 'off');
    if (!semTabela(e)) { clearTimeout(syncT); syncT = setTimeout(sync, 60000); }
  } finally {
    syncBusy = false;
    if (mudou) { persist(); if (!S.cur && $('#sheet').hidden) render(); }
    if (syncAgain) { syncAgain = false; schedSync(800); }
  }
}
A.syncNow = () => sync();
addEventListener('online', () => schedSync(500));
addEventListener('offline', () => { if (SB) setSync('off'); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && SB && Date.now() - (S.sy.at || 0) > 6e4) schedSync(300); });

/* ---------- instalar na tela inicial e funcionar sem internet ---------- */
let evInst = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); evInst = e; const w = $('#instw'); if (w) w.innerHTML = '<button class="btn t" data-a="install">Instalar o Lectnex Fit</button>'; });
A.install = async () => { if (!evInst) return; evInst.prompt(); try { await evInst.userChoice; } catch (e) {} evInst = null; const w = $('#instw'); if (w) w.innerHTML = ''; };
if ('serviceWorker' in navigator && window.isSecureContext) addEventListener('load', () => { navigator.serviceWorker.register('sw.js', {scope:'./'}).then(reg => {
  const nova = () => { if ($('#pwa-nova')) return; const d = document.createElement('div'); d.id = 'pwa-nova'; d.className = 'nova'; d.innerHTML = '<span>Nova versão do Lectnex Fit pronta.</span><button class="btn t" data-a="upd">Atualizar</button>'; document.body.appendChild(d); A.upd = () => { if (reg.waiting) reg.waiting.postMessage('ATUALIZAR'); }; };
  if (reg.waiting && navigator.serviceWorker.controller && !S.cur) nova();
  reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller && !S.cur) nova(); }); });
}).catch(() => {}); });
let recarregou = false;
const tinhaSW = !!navigator.serviceWorker?.controller;  // na primeira instalação não recarrega (só quando é uma versão nova)
navigator.serviceWorker?.addEventListener('controllerchange', () => { if (recarregou || !tinhaSW || S.cur) return; recarregou = true; location.reload(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });

/* ---------- início ---------- */
if (location.hash === '#progresso' || location.hash === '#treino') ui.tab = location.hash.slice(1);  // atalhos do ícone instalado
access().then(ok => { if (ok) { render(); if (S.cur) wake(); } });
})();
