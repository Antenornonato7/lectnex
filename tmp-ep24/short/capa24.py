"""capa24.py imagem saida.jpg: capa no estilo da série (mesma receita do capa.js)"""
import sys
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
F='/home/user/jc/fonts/';src,out=sys.argv[1:3]
n,linhas,brush,tema='24',['As letras','do contrato'],'cada letra é um mês','arco do dólar'
W,H=1080,1920;CR=(243,237,225)
im=Image.open(src).convert('RGB');s=max(W/im.width,H/im.height);im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
im=im.crop(((im.width-W)//2,(im.height-H)//2,(im.width-W)//2+W,(im.height-H)//2+H))
im=ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.05)).enhance(1.08)
tint=Image.new('RGB',(W,H),(11,58,74));im=Image.blend(im,Image.merge('RGB',[c for c in im.convert('HSV').split()][:0] or im.split()),0) ;im=Image.blend(im,tint,0.10)
g=Image.new('RGBA',(W,H));px=g.load()
stops=[(0,.85),(.22,0),(.40,0),(.58,.78),(.78,.96),(1,1)]
for y in range(H):
    p=y/H
    for i in range(len(stops)-1):
        if stops[i][0]<=p<=stops[i+1][0]: a=stops[i][1]+(stops[i+1][1]-stops[i][1])*(p-stops[i][0])/(stops[i+1][0]-stops[i][0]);break
    for x in range(0,W): px[x,y]=(11,22,38,int(a*255))
im=im.convert('RGBA');im.alpha_composite(g);d=ImageDraw.Draw(im)
M=ImageFont.truetype(F+'Mono.ttf',26)
def spaced(x,y,t,font,fill,sp):
    for ch in t: d.text((x,y),ch,font=font,fill=fill,anchor='lm');x+=font.getlength(ch)+sp
    return x
def swidth(t,font,sp): return sum(font.getlength(c)+sp for c in t)-sp
yT=287;a='Nº '+n;b='LEX E TIO BETO';wa=swidth(a,M,3.64);wb=swidth(b,M,3.64)
spaced(90,yT,a,M,CR,3.64);spaced(990-wb,yT,b,M,CR,3.64);d.rectangle((90+wa+22,yT-1,990-wb-22,yT+1),fill=(243,237,225,140))
up=[l.upper() for l in linhas];mx=max(len(l) for l in up);tam=200 if mx<=9 else (180 if mx<=11 else 165);btam=150 if len(brush)<=8 else (120 if len(brush)<=11 else 100)
while ImageFont.truetype(F+'Marker.ttf',btam).getlength(brush)>860: btam-=4
while max(ImageFont.truetype(F+'Anton.ttf',tam).getlength(l) for l in up)>924 and tam>100: tam-=4
A=ImageFont.truetype(F+'Anton.ttf',tam);lh=tam*1.04;bh=btam*1.15;bottom=H-330;topo=bottom-(len(up)*lh+6+bh)
for i,l in enumerate(up): d.text((86,topo+i*lh+lh/2+tam*0.36),l,font=A,fill=CR,anchor='ls')

P=ImageFont.truetype(F+'Marker.ttf',btam);by=topo+len(up)*lh+6
bl=Image.new('RGBA',(1000,int(bh*2)),(0,0,0,0));ImageDraw.Draw(bl).text((0,bh),brush,font=P,fill=(0,180,162),anchor='lm')
bl=bl.rotate(4,resample=Image.BICUBIC,expand=False,center=(0,bh));im.alpha_composite(bl,(90,int(by+bh/2-bh)))
d=ImageDraw.Draw(im);lg=Image.open(F+'logo.png').convert('RGBA');lg=lg.crop(lg.getbbox());lw=round(64*lg.width/lg.height);lg=lg.resize((lw,64),Image.LANCZOS)
yR=H-250-32;im.alpha_composite(lg,(90,yR-32));d.text((90+lw+16,yR+2),'L E C T N E X'.replace(' ',''),font=ImageFont.truetype(F+'Anton.ttf',40),fill=CR,anchor='lm')
M2=ImageFont.truetype(F+'Mono.ttf',24);tt=tema.upper();spaced(990-swidth(tt,M2,3.36),yR,tt,M2,(243,237,225,190),3.36)
im.convert('RGB').save(out,quality=92);print(out)
