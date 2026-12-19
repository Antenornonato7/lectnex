EPS=[('pl','01','A padaria|está','cara?','P/L'),
('dy','02','15% ao ano|é uma','armadilha?','Dividend yield'),
('juros','03','A bola|de neve','do juro.','Juros compostos'),
('selic','04','6% é bom?|Depende da','régua.','Selic e CDI'),
('inflacao','05','Por que o|sorvete','subiu?','Inflação'),
('acao','06','Vire sócio|com uma','fatia.','O que é ação'),
('reserva','07','O estepe|do seu','dinheiro.','Reserva'),
('ibovespa','08','O termômetro','da bolsa.','Ibovespa'),
('oferta','09','A bolsa|é um','leilão.','Oferta e demanda'),
('mini-indice','10','Mini índice:|um Ibovespa','pequenininho?','Mini índice'),
('margem','11','A lupa|do seu','risco.','Margem e alavancagem')]
for slug,n,l1,brush,tema in EPS:
    linhas=l1.upper().split('|')
    tam=200 if max(len(x) for x in linhas)<=9 else (180 if max(len(x) for x in linhas)<=11 else 165)
    btam=150 if len(brush)<=8 else (120 if len(brush)<=11 else 100)
    html=f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:A;src:url(fontes/anton-latin-400-normal.woff2)}}
@font-face{{font-family:PM;src:url(fontes/permanent-marker-latin-400-normal.woff2)}}
@font-face{{font-family:M;src:url(fontes/jetbrains-mono-latin-wght-normal.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1080px;height:1920px;position:relative;overflow:hidden;background:#0B1626}}
.f{{position:absolute;inset:0;background:url({slug}.jpg) center/cover;filter:saturate(1.05) contrast(1.08)}}
.t{{position:absolute;inset:0;background:#0B3A4A;mix-blend-mode:color;opacity:.28}}
.g{{position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,22,38,.85) 0%,rgba(11,22,38,0) 22%,rgba(11,22,38,0) 40%,rgba(11,22,38,.78) 58%,rgba(11,22,38,.96) 78%,#0B1626 100%)}}
.top{{position:absolute;left:90px;right:90px;top:270px;display:flex;align-items:center;gap:22px;font:600 26px M;color:#F3EDE1;letter-spacing:.14em;text-transform:uppercase}}
.top i{{flex:1;height:2px;background:rgba(243,237,225,.55)}}
.tit{{position:absolute;left:86px;right:70px;bottom:{330}px}}
.l{{font:400 {tam}px/1.04 A;color:#F3EDE1;text-transform:uppercase;letter-spacing:-.005em;white-space:nowrap}}
.b{{font:400 {btam}px/1.15 PM;color:#00B4A2;transform:rotate(-4deg);transform-origin:left;margin-top:6px;margin-left:4px;white-space:nowrap}}
.rod{{position:absolute;left:90px;right:90px;bottom:250px;display:flex;align-items:center;justify-content:space-between;font:600 24px M;color:rgba(243,237,225,.75);letter-spacing:.14em;text-transform:uppercase}}
.rod img{{height:64px}} .rod b{{display:flex;align-items:center;gap:16px;font:400 40px A;color:#F3EDE1;letter-spacing:.06em}}
</style></head><body><div class="f"></div><div class="t"></div><div class="g"></div>
<div class="top"><span>Nº {n}</span><i></i><span>Lex e Tio Beto</span></div>
<div class="tit">{''.join(f'<div class="l">{x}</div>' for x in linhas)}<div class="b">{brush}</div></div>
<div class="rod"><b><img src="lectnex-logo-92.png">LECTNEX</b><span>{tema}</span></div>
<script>document.fonts.ready.then(()=>{{document.querySelectorAll('.l').forEach(e=>{{let t=parseFloat(getComputedStyle(e).fontSize);while(e.scrollWidth>924&&t>100){{t-=4;document.querySelectorAll('.l').forEach(x=>x.style.fontSize=t+'px')}}}})}})</script></body></html>'''
    open(f'capa-{slug}.html','w').write(html)
