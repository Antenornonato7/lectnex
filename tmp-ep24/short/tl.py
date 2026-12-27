import sys,json,subprocess,numpy as np
sys.path.insert(0,'/mnt/project-files/lectnex-videos/niveis-investidor/ferramentas'); import audio
ORD='l01 b02 d03 b04 d05 b06 l07 b08 d09 l10 b11 d12 l13 b14 d15 l16'.split()
SR=48000; TEMPO=float(sys.argv[1]) if len(sys.argv)>1 else 1.0
def load(k):
    b=subprocess.run(['ffmpeg','-v','error','-i',f'/home/user/s24/voz/{k}.wav','-af',f'atempo={TEMPO}' if TEMPO!=1 else 'anull','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(b,np.float32).copy()
out=[];T=[];t=0.35;prev=None
for k in ORD:
    x=load(k); 
    # corta silencio das pontas (limiar -45 dB)
    e=np.abs(x); thr=10**(-45/20)*max(e.max(),1e-6)/0.5
    idx=np.where(e>max(thr,0.004))[0]; a=max(0,idx[0]-int(.04*SR)); b=min(len(x),idx[-1]+int(.08*SR)); x=x[a:b]
    # encurta pausas internas > .38 s para .26 s
    fr=int(.02*SR); n=len(x)//fr; env=np.sqrt((x[:n*fr].reshape(n,fr)**2).mean(1)); q=env>max(env.max()*0.03,0.003)
    keep=np.ones(n,bool); i=0
    while i<n:
        if not q[i]:
            j=i
            while j<n and not q[j]: j+=1
            L=j-i
            if L*.02>.38 and i>0 and j<n: keep[i+6:j-7]=False
            i=j
        else: i+=1
    x=np.concatenate([x[k*fr:(k+1)*fr] for k in range(n) if keep[k]]+[x[n*fr:]])
    gap=0 if prev is None else (.18 if prev[0]==k[0] else .32)
    t+=gap; T.append(dict(k=k,s=k[0],a=round(t,3),b=round(t+len(x)/SR,3))); out.append((t,x)); t+=len(x)/SR; prev=k
tot=t+0.6; y=np.zeros(int(tot*SR),np.float32)
for t0,x in out: i=int(t0*SR); y[i:i+len(x)]+=x
y.tofile('/home/user/s24/voz.f32'); json.dump(dict(T=T,tot=tot,tempo=TEMPO),open('/home/user/s24/tl.json','w'),indent=1)
print('total',round(tot,1)); [print(d) for d in T]
