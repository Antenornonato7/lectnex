"""render24.py [preview t]: monta o Nº 24 (9:16) com desenhos, vozes, cartões e legendas."""
import sys,json,re,subprocess,os,numpy as np
sys.path.insert(0,'/mnt/project-files/lectnex-videos/short-24/ferramentas')
from pecas import *
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
from concurrent.futures import ProcessPoolExecutor
W,H_=1080,1920;FPS=30;S='/home/user/s24/'
TL=json.load(open(S+'tl.json'));T={d['k']:d for d in TL['T']};TOT=TL['tot']+1.6
NAVY=(12,22,38);TEAL2=(90,220,200);ORANGE=(243,146,0);INK=(20,24,32);GREY=(80,86,96)
R='/home/claude/lectnex/scripts/fonts/';REF='/home/claude/ep12/ref/'
FF=lambda n,s: ImageFont.truetype(R+n,s)
# ---------- imagens ----------
IMG={}
def img(k):
    if k not in IMG:
        im=Image.open(S+f'q/{k}.jpg').convert('RGB');s=max(W/im.width,H_/im.height)*1.12
        im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(2,60,2))
        IMG[k]=ImageEnhance.Color(im).enhance(1.05)
    return IMG[k]
def ken(k,p,mv):
    im=img(k);z0,z1,x0,x1,y0,y1=mv;e=p*p*(3-2*p);z=z0+(z1-z0)*e;cx=x0+(x1-x0)*e;cy=y0+(y1-y0)*e
    w=im.width/z*(W/ (im.width/1.12/ (max(W/ (im.width/1.12), H_/(im.height/1.12))) ) ) if False else None
    cw=W/ (z*W/ (im.width/1.12*1.0)) if False else None
    # recorte: a imagem ja cobre a tela com folga de 12%; z=1 mostra a tela inteira coberta
    base=min(im.width/W,im.height/H_)/1.12
    cw,ch=W*base*1.12/z,H_*base*1.12/z
    l=cx*im.width-cw/2;t=cy*im.height-ch/2;l=max(0,min(im.width-cw,l));t=max(0,min(im.height-ch,t))
    return im.resize((W,H_),Image.BILINEAR,box=(l,t,l+cw,t+ch))
IN_=(1.0,1.08,.5,.5,.5,.48);OUT_=(1.09,1.0,.5,.5,.48,.5);PL=(1.07,1.07,.45,.55,.5,.5);PR=(1.07,1.07,.55,.45,.5,.5)
# ---------- cartões ----------
ref=Image.open(REF+'cardB.png').convert('RGB');col=[ref.getpixel((20,y)) for y in range(H_)]
BG=Image.new('RGB',(W,H_));d=ImageDraw.Draw(BG)
for y,c in enumerate(col): d.line([(0,y),(W,y)],fill=c)
def owl(src,box):
    a=Image.open(REF+src).convert('RGB').crop(box);m=Image.new('L',a.size,0);px=a.load();mp=m.load()
    for y in range(a.size[1]):
        c=col[box[1]+y]
        for x in range(a.size[0]):
            p=px[x,y];dd=abs(p[0]-c[0])+abs(p[1]-c[1])+abs(p[2]-c[2]);mp[x,y]=255 if dd>18 else int(dd*14)
    return a,m
def center(dr,y,txt,font,fill): w=dr.textlength(txt,font=font);dr.text(((W-w)/2,y),txt,font=font,fill=fill)
def header(l1,l2,c1,c2,f1,f2,y=150):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+150+dy],radius=40,fill=NAVY);center(dr,y+30+dy,l1,f1,c1);center(dr,y+78+dy,l2,f2,c2)
    return fn
def grid(y0,i,L,m):
    def fn(dr,dy):
        cw,ch,g=286,150,21;x=90+(i%3)*(cw+g);y=y0+(i//3)*(ch+20)+dy
        dr.rounded_rectangle([x,y,x+cw,y+ch],radius=30,fill=(255,255,255));lf=FF('Inter-800.ttf',80);w=dr.textlength(L,font=lf)
        dr.text((x+30,y+22),L,font=lf,fill=ORANGE);dr.text((x+30+w+22,y+56),m,font=FF('Inter-600.ttf',36),fill=INK)
    return fn
def code(y):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+190+dy],radius=40,fill=(255,255,255));parts=[('WDO',NAVY),('G',ORANGE),('27',(0,153,136))]
        f=FF('Inter-800.ttf',120);tot=sum(dr.textlength(p,font=f) for p,_ in parts)+60;x=(W-tot)/2
        for p,c in parts: dr.text((x,y+28+dy),p,font=f,fill=c);x+=dr.textlength(p,font=f)+30
    return fn
def leg(y,a,ac,b):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+120+dy],radius=30,fill=(255,255,255));dr.text((130,y+22+dy),a,font=FF('Inter-800.ttf',64),fill=ac);dr.text((330,y+38+dy),b,font=FF('Inter-600.ttf',44),fill=INK)
    return fn
def navybox(y,l1,l2):
    def fn(dr,dy):
        dr.rounded_rectangle([90,y+dy,990,y+140+dy],radius=34,fill=NAVY);center(dr,y+24+dy,l1,FF('Inter-800.ttf',44),(255,255,255));center(dr,y+86+dy,l2,FF('Inter-600.ttf',30),TEAL2)
    return fn
def cardframe(elems,owlimg,foot,t):
    im=BG.copy();oi,om,ob=owlimg;im.paste(oi,ob,om);bd=ImageDraw.Draw(im);center(bd,1790,foot,FF('JetBrainsMono-600.ttf',26),GREY);im=im.convert('RGBA')
    for t0,fn in elems:
        k=ease((t-t0)/.45)
        if k<=0: continue
        L=Image.new('RGBA',(W,H_),(0,0,0,0));fn(ImageDraw.Draw(L),int((1-k)*40))
        if k<1: L.putalpha(L.split()[3].point(lambda v:int(v*k)))
        im.alpha_composite(L)
    return im.convert('RGB')
A7=T['l07']['a'];A10=T['l10']['a']
SEG7=[0.02,2.6,3.86,4.44,5.18,5.76,6.62,7.3,8.1,8.7,9.4,9.98,10.68,11.22,12.04,12.58,13.28,13.8,14.6,15.02,15.9,16.4,17.26,17.8,18.56,19.14]
MESES=[('F','jan'),('G','fev'),('H','mar'),('J','abr'),('K','mai'),('M','jun'),('N','jul'),('Q','ago'),('U','set'),('V','out'),('X','nov'),('Z','dez')]
OWLA=None;OWLB=None
def cardA(t):
    global OWLA
    if OWLA is None: o=owl('cardB.png',(365,1285,715,1695));OWLA=(o[0],o[1],(365,1285))
    tl=t-A7;el=[(2.45,header('LETRAS DOS MESES','código da B3',TEAL2,'#FFFFFF',FF('JetBrainsMono-600.ttf',36),FF('Inter-800.ttf',44),y=170))]
    el+=[(SEG7[2+2*i]-.12,grid(390,i,L,m)) for i,(L,m) in enumerate(MESES)]
    return cardframe(el,OWLA,'fonte: B3 · educacional, não é recomendação',tl)
def cardB(t):
    global OWLB
    if OWLB is None: o=owl('cardA.png',(395,1325,690,1645));OWLB=(o[0],o[1],(395,1325))
    tl=t-A10
    el=[(-.2,header('COMO LER O CÓDIGO','mini dólar + mês + ano','#FFFFFF',TEAL2,FF('JetBrainsMono-600.ttf',34),FF('Inter-800.ttf',48))),(.3,code(350)),
        (2.6,leg(570,'WDO',NAVY,'mini dólar')),(3.7,leg(710,'G',ORANGE,'fevereiro')),(4.4,leg(850,'27',(0,153,136),'ano de 2027')),(7.6,navybox(1000,'WDOG27','mini dólar de fevereiro de 2027'))]
    return cardframe(el,OWLB,'exemplo ilustrativo · educacional, não é recomendação',tl)
# ---------- plano: (inicio, tipo, dados) ----------
def a(k,dx=0): return T[k]['a']+dx
SH=[(0,'q01',IN_),(a('l01',3.6),'q01',(1.1,1.22,.5,.5,.42,.4)),(a('b02',-.1),'q02',IN_),(a('d03',-.1),'q03',PL),(a('b04',-.1),'q04',IN_),(a('d05',-.1),'q05',OUT_),(a('b06',-.1),'q06',(1.0,1.1,.5,.5,.45,.42)),
    (a('l07',-.1),'q07',IN_),(a('l07',2.45),'A',None),(a('b08',-.1),'q09',IN_),(a('d09',-.1),'q10',PR),(a('l10',-.15),'B',None),(a('b11',-.1),'q11',IN_),(a('d12',-.1),'q12',OUT_),
    (a('l13',-.1),'q13',(1.0,1.12,.5,.5,.55,.5)),(a('b14',-.1),'q14',IN_),(a('d15',-.1),'q15',PL),(a('l16',-.1),'q16',IN_)]
# ---------- textos por cima ----------
def pill(txt,c=T_ if False else (0,140,126),s=46):
    ft=fit(txt,'Inter-ExtraBold',s,900);w=int(tw(txt,ft))+80;h=96;im=card(w,h,c,48);ImageDraw.Draw(im).text((20+w/2,20+h/2+1),txt,font=ft,fill=(255,255,255),anchor='mm');return im
def codebig():
    im=card(760,230,(255,255,255),40);d=ImageDraw.Draw(im);f_=f('A',170);parts=[('WDO',N),('G',(226,122,0)),('27',(0,140,126))]
    tot=sum(tw(p,f_) for p,_ in parts)+40;x=20+(760-tot)/2
    for p,c in parts: d.text((x,20+118),p,font=f_,fill=c,anchor='lm');x+=tw(p,f_)+20
    return im
OV=[(a('l01',.15),T['l01']['b']+.2,codebig(),(540,330)),
    (a('d05',.9),T['d05']['b']+.3,pill('Janeiro = F   ·   Fevereiro = G',(226,122,0)),(540,300)),
    (a('d09',.8),T['d09']['b']+.3,pill('27 = ano de 2027'),(540,300)),
    (a('d12',.5),T['d12']['b']+.3,pill('O de janeiro vence no 1º dia útil'),(540,300)),
    (a('l13',.2),T['l13']['b']+.3,pill('Confira o mês do contrato',(226,122,0)),(540,300)),
    (a('l16',.1),TOT+1,pill('Próximo: o ajuste diário',N),(540,300)),
    (a('l16',2.4),TOT+1,pill('Siga a Lectnex'),(540,430))]
# ---------- legendas ----------
TXT={'l01':'W, D, O, G, 27. Parece senha de wi-fi... mas é o nome de um *contrato*.',
'b02':'Duda, você prometeu! Que *letras* são essas no contrato?','d03':'Cada mês do ano tem a sua *letra*, tio.',
'b04':'Fácil! Janeiro é *A*, fevereiro é *B*...','d05':'Não! Janeiro é *F*. Fevereiro é *G*.','b06':'F de fevereiro?! Quem *inventou* isso?',
'b08':'E esse *número* no fim?','d09':'É o *ano*. 27 é 2027.',
'b11':'Então, em janeiro, eu opero o de *fevereiro*?','d12':'Isso! O de janeiro vence logo no *primeiro dia útil* do mês.',
'l13':'Antes de operar, *confira* se o código é o do mês que você quer.','b14':'Ué... por que o meu *saldo* mudou de um dia pro outro, se eu nem mexi?',
'd15':'É o *ajuste diário*. Te conto no próximo!','l16':'No próximo episódio: o *ajuste diário*. Siga a *Lectnex*!',
'l07a':'É um *código* padrão dos contratos futuros.'}
def sil(t): return max(1,len(re.findall(r'[aeiouáéíóúâêôãõà]+',t.lower().replace('*',''))))
def chunks(t,mx=34):
    ws=t.split();out=[];cur=''
    for w in ws:
        x=(cur+' '+w).strip()
        if len(x.replace('*',''))>mx*2 or (cur and cur.replace('*','')[-1] in '.!?' and len(cur)>14): out.append(cur);cur=w
        else: cur=x
    return out+[cur]
LEGS=[]
def addleg(k,a0,b0,txt):
    cs=chunks(txt);tot=sum(sil(c) for c in cs);t=a0
    for c in cs:
        d=(b0-a0)*sil(c)/tot
        # fecha asteriscos abertos
        if c.count('*')%2: c=c.replace('*','')
        LEGS.append((t-.05,t+d,legenda(c,900,74)));t+=d
for k,txt in TXT.items():
    if k=='l07a': addleg(k,T['l07']['a'],T['l07']['a']+2.38,txt);continue
    addleg(k,T[k]['a'],T[k]['b'],txt)
LEGS.sort(key=lambda x:x[0])
# ---------- quadro ----------
def quadro(n):
    t=n/FPS;s=[x for x in SH if x[0]<=t][-1];i=SH.index(s);t1=SH[i+1][0] if i+1<len(SH) else TOT
    if s[1]=='A': return cardA(t)
    if s[1]=='B': return cardB(t)
    p=(t-s[0])/max(.1,t1-s[0]);fr=ken(s[1],min(1,p),s[2])
    a_=np.asarray(fr).astype(np.float32);a_[1500:]*=np.linspace(1,.55,420)[:,None,None];fr=Image.fromarray(a_.astype(np.uint8))
    for t0,t1_,im,(cx,cy) in OV:
        if t0<=t<t1_:
            k=ease((t-t0)/.35);z=im if k>=1 else im.copy()
            if k<1: z.putalpha(im.getchannel('A').point(lambda q:int(q*k)))
            fr.paste(z,(int(cx-im.width/2),int(cy-im.height/2+(1-k)*30)),z)
    for a0,b0,l in LEGS:
        if a0<=t<b0: fr.paste(l,(540-l.width//2,1600-l.height),l);break
    if t<4.5: 
        d=ImageDraw.Draw(fr);d.text((540,1880),'Conteúdo educacional · não é recomendação',font=f('Inter-Medium',28),fill=(235,235,235),anchor='mm')
    return fr
def parte(rg):
    a0,b0,o=rg;p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H_}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p',o],stdin=subprocess.PIPE)
    for n in range(a0,b0): p.stdin.write(quadro(n).tobytes())
    p.stdin.close();p.wait();return o
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='q':
        for t in map(float,sys.argv[2:]): quadro(int(t*FPS)).save(S+f'out/f_{t}.jpg',quality=85)
        sys.exit()
    N_=int(TOT*FPS);k=6;rs=[(i*N_//k,(i+1)*N_//k,S+f'out/p{i}.mp4') for i in range(k)]
    with ProcessPoolExecutor(k) as ex: ps=list(ex.map(parte,rs))
    open(S+'out/l.txt','w').write(''.join(f"file '{x}'\n" for x in ps))
    subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',S+'out/l.txt','-f','f32le','-ar','48000','-ac','1','-i',S+'voz.f32',
        '-map','0:v','-map','1:a','-af','highpass=f=70,loudnorm=I=-14:TP=-1.5:LRA=11,apad','-shortest','-c:v','libx264','-preset','medium','-b:v','1.25M','-maxrate','1.6M','-bufsize','3M','-c:a','aac','-b:a','128k','-movflags','+faststart',S+'out/n24-previa.mp4'],check=True)
    print('ok',TOT)
