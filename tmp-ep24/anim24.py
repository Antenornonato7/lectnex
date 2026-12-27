import sys, subprocess
from PIL import Image, ImageDraw, ImageFont
R='/home/claude/lectnex/scripts/fonts/'; REF='/home/claude/ep12/ref/'
W,H,FPS=1080,1920,30
F=lambda n,s: ImageFont.truetype(R+n,s)
NAVY=(12,22,38); TEAL=(0,153,136); TEAL2=(90,220,200); ORANGE=(243,146,0); INK=(20,24,32); GREY=(80,86,96)
ref=Image.open(REF+'cardB.png').convert('RGB')
bg=Image.new('RGB',(W,H))
col=[ref.getpixel((20,y)) for y in range(H)]
d=ImageDraw.Draw(bg)
for y,c in enumerate(col): d.line([(0,y),(W,y)],fill=c)
def owl(src,box):
    a=Image.open(REF+src).convert('RGB').crop(box)
    m=Image.new('L',a.size,0); md=ImageDraw.Draw(m)
    # máscara: pixels diferentes do fundo do mesmo y
    px=a.load(); mp=m.load()
    for y in range(a.size[1]):
        c=col[box[1]+y]
        for x in range(a.size[0]):
            p=px[x,y]; dd=abs(p[0]-c[0])+abs(p[1]-c[1])+abs(p[2]-c[2])
            mp[x,y]=255 if dd>18 else int(dd*14)
    return a,m
def ease(t): t=max(0,min(1,t)); return 1-(1-t)**3
def center(dr,y,txt,font,fill):
    w=dr.textlength(txt,font=font); dr.text(((W-w)/2,y),txt,font=font,fill=fill)
def layer(draw_fn, alpha, dy):
    L=Image.new('RGBA',(W,H),(0,0,0,0)); draw_fn(ImageDraw.Draw(L),dy)
    if alpha<1:
        a=L.split()[3].point(lambda v:int(v*alpha)); L.putalpha(a)
    return L
def render(elems, owlimg, dur, out, footer):
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
        '-c:v','libx264','-pix_fmt','yuv420p','-crf','18',out],stdin=subprocess.PIPE)
    base=bg.copy(); oi,om,ob=owlimg; base.paste(oi,ob[:2],om)
    bd=ImageDraw.Draw(base)
    for i,(t,f,c) in enumerate(footer): center(bd,1790+i*55,t,f,c)
    for fr in range(int(dur*FPS)):
        t=fr/FPS; im=base.copy().convert('RGBA')
        for t0,fn in elems:
            k=ease((t-t0)/0.45)
            if k<=0: continue
            im.alpha_composite(layer(fn,k,int((1-k)*40)))
        p.stdin.write(im.convert('RGB').tobytes())
    p.stdin.close(); p.wait()
def header(l1,l2,c1,c2,f1,f2,y=150):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+150+dy],radius=40,fill=NAVY)
        center(dr,y+30+dy,l1,f1,c1); center(dr,y+78+dy,l2,f2,c2)
    return fn
def row(y,h,label,val,vc,fill=(255,255,255),vf=None,sub=None):
    vf=vf or F('Inter-800.ttf',84)
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+h+dy],radius=34,fill=fill)
        dr.text((130,y+28+dy),label,font=F('Inter-400.ttf',34),fill=GREY)
        dr.text((130,y+78+dy),val,font=vf,fill=vc)
        if sub: dr.text((130,y+178+dy),sub,font=F('Inter-600.ttf',32),fill=GREY)
    return fn
def navybox(y,l1,l2):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+140+dy],radius=34,fill=NAVY)
        center(dr,y+24+dy,l1,F('Inter-800.ttf',44),(255,255,255)); center(dr,y+86+dy,l2,F('Inter-600.ttf',30),TEAL2)
    return fn
def item(y,n,txt):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+150+dy],radius=34,fill=(255,255,255))
        dr.ellipse([125,y+35+dy,205,y+115+dy],fill=ORANGE)
        nf=F('Inter-800.ttf',50); w=dr.textlength(str(n),font=nf); dr.text((165-w/2,y+43+dy),str(n),font=nf,fill=(255,255,255))
        dr.text((235,y+47+dy),txt,font=F('Inter-800.ttf',44),fill=INK)
    return fn
mono=F('JetBrainsMono-600.ttf',40)
foot=[('valores inventados · sem custos e impostos',F('Inter-400.ttf',30),GREY),
      ('exemplo ilustrativo · educacional, não é recomendação',F('JetBrainsMono-600.ttf',28),GREY)]


def grid(y0,row_i,cells):
    def fn(dr,dy):
        cw,ch,g=286,150,21
        for j,(L,m) in enumerate(cells):
            x=90+j*(cw+g); y=y0+row_i*(ch+20)+dy
            dr.rounded_rectangle([x,y,x+cw,y+ch],radius=30,fill=(255,255,255))
            lf=F('Inter-800.ttf',80); w=dr.textlength(L,font=lf); dr.text((x+30,y+22),L,font=lf,fill=ORANGE)
            mf=F('Inter-600.ttf',36); dr.text((x+30+w+22,y+56),m,font=mf,fill=INK)
    return fn
def code(y):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+190+dy],radius=40,fill=(255,255,255))
        parts=[('WDO',NAVY),('G',ORANGE),('27',TEAL)]
        f=F('Inter-800.ttf',120); tot=sum(dr.textlength(p,font=f) for p,_ in parts)+2*30
        x=(W-tot)/2
        for p,c in parts:
            dr.text((x,y+28+dy),p,font=f,fill=c); x+=dr.textlength(p,font=f)+30
    return fn
def leg(y,a,ac,b):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+120+dy],radius=30,fill=(255,255,255))
        dr.text((130,y+22+dy),a,font=F('Inter-800.ttf',64),fill=ac)
        dr.text((330,y+38+dy),b,font=F('Inter-600.ttf',44),fill=INK)
    return fn
OUT='/home/claude/ep24/build/'
if 'A' in sys.argv[1:]:
    o=owl('cardB.png',(365,1285,715,1695))
    rows=[[('F','jan'),('G','fev'),('H','mar')],[('J','abr'),('K','mai'),('M','jun')],
          [('N','jul'),('Q','ago'),('U','set')],[('V','out'),('X','nov'),('Z','dez')]]
    render([(0,header('LETRAS DOS MESES','código da B3',TEAL2,'#FFFFFF',F('JetBrainsMono-600.ttf',36),F('Inter-800.ttf',44),y=170))]+
           [(1.6+i*1.7,grid(390,i,r)) for i,r in enumerate(rows)],
           (o[0],o[1],(365,1285)),10.5,OUT+'animA.mp4',[('fonte: B3 · educacional, não é recomendação',F('JetBrainsMono-600.ttf',24),GREY)])
if 'B' in sys.argv[1:]:
    o=owl('cardA.png',(395,1325,690,1645))
    render([(0,header('COMO LER O CÓDIGO','mini dólar + mês + ano','#FFFFFF',TEAL2,F('JetBrainsMono-600.ttf',34),F('Inter-800.ttf',48))),
            (0.6,code(350)),
            (2.2,leg(570,'WDO',NAVY,'mini dólar')),
            (3.6,leg(710,'G',ORANGE,'fevereiro')),
            (5.0,leg(850,'27',TEAL,'ano de 2027')),
            (6.6,navybox(1000,'WDOG27','mini dólar de fevereiro de 2027'))],
           (o[0],o[1],(395,1325)),10.5,OUT+'animB.mp4',foot[1:])
