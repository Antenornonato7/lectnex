from PIL import Image, ImageDraw, ImageFont
F=ImageFont.truetype('/home/user/n23f/tools/Inter-800.ttf',70)
img=Image.new('RGBA',(1080,1920),(0,0,0,0)); d=ImageDraw.Draw(img); y=200; gap=16
for segs in [[('Vem aí:',0),('histórias',0)],[('novas sobre dinheiro',1)]]:
    W=sum(d.textlength(t,font=F) for t,_ in segs)+gap*(len(segs)-1); x=(1080-W)/2
    d.rounded_rectangle((x-26,y-54,x+W+26,y+54),22,fill=(255,255,255,214))
    for t,hl in segs:
        w=d.textlength(t,font=F)
        if hl: d.rounded_rectangle((x-10,y-44,x+w+10,y+44),14,fill=(0xF3,0x92,0x00,255)); col=(255,255,255,255)
        else: col=(0x0C,0x16,0x26,255)
        d.text((x,y+3),t,font=F,fill=col,anchor='lm'); x+=w+gap
    y+=132
img.save('/home/user/n23f/banner.png')
