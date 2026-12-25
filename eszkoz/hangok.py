import mido,subprocess,numpy as np,os,json,base64
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=44100;rng=np.random.default_rng(5)
def ren(ev,dur,name='x'):   # ev: (t, program | 'dob', hang, hossz, erő)
    m=mido.MidiFile(ticks_per_beat=480);tr=mido.MidiTrack();m.tracks.append(tr);tr.append(mido.MetaMessage('set_tempo',tempo=500000))
    progs=sorted({e[1] for e in ev if e[1]!='dob'});free=[c for c in range(16) if c!=9];ch={p:free[i] for i,p in enumerate(progs)};ch['dob']=9
    L=[]
    for p in progs:L.append((0,0,mido.Message('program_change',program=p,channel=ch[p])))
    for t,p,n,d,v in ev:
        L.append((t,2,mido.Message('note_on',note=n,velocity=v,channel=ch[p])));L.append((t+d,1,mido.Message('note_off',note=n,velocity=0,channel=ch[p])))
    L.sort(key=lambda a:(a[0],a[1]));last=0
    for t,_,msg in L: k=int(round(t*960));tr.append(msg.copy(time=k-last));last=k
    m.save('/tmp/hang/t.mid')
    subprocess.run(['fluidsynth','-ni','-g','0.7','-r',str(SR),'-R','0','-C','0','-F','/tmp/hang/t.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2','/tmp/hang/t.mid'],check=True,capture_output=True)
    a=wavfile.read('/tmp/hang/t.wav')[1].astype(float)/32768
    a=a.mean(axis=1);n=int(dur*SR);return np.pad(a,(0,max(0,n-len(a))))[:n]
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def ir(s):
    t=np.arange(int(s*SR))/SR;x=rng.standard_normal(len(t))*np.exp(-t*6.9/s);x=lp(x,5200);x[:int(.012*SR)]*=.2;return x/np.sqrt((x**2).sum())
def terem(x,s=1.4,w=.25): r=fftconvolve(x,ir(s))[:len(x)];return x+w*r
def add(a,b,t,g=1.): i=int(t*SR);n=min(len(b),len(a)-i);a[i:i+n]+=b[:n]*g;return a
def T(d): return np.arange(int(d*SR))/SR
def bumm(d=1.2,f0=110,f1=34): t=T(d);f=f1+(f0-f1)*np.exp(-t*14);return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*5/d)
def zaj(d,lo,hi,env): return bp(rng.standard_normal(int(d*SR)),lo,hi)*env(T(d))
def suhan(d=.6,f0=300,f1=2600):
    n=int(d*SR);x=rng.standard_normal(n);o=np.zeros(n);k=24
    for i in range(k):
        c=f0*(f1/f0)**(i/(k-1));w=np.exp(-((np.arange(n)/n-(i+.5)/k)*k/1.6)**2);o+=bp(x,c*.75,c*1.3)*w
    t=np.arange(n)/n;return o*np.sin(np.pi*t)**1.3
def ko(d=2.2,db=46):  # kőomlás: sok kis koppanás és robaj
    o=np.zeros(int(d*SR))
    for i in range(db):
        t=min(d-.25,abs(rng.normal(.12,.45))+ (i/db)*d*.55);f=rng.uniform(170,1500);n=T(.2)
        h=(np.sin(2*np.pi*f*n)*np.exp(-n*60)+.8*bp(rng.standard_normal(len(n)),f*.7,f*2)*np.exp(-n*38))*rng.uniform(.25,1)*np.exp(-t*.7)
        add(o,h,t,.5)
    return o+lp(rng.standard_normal(len(o)),420)*np.exp(-T(d)*2.2)*2.2
H={}
# ===== KÖZÉPKORI KVÍZ: mély vonósok, kürt, kórus, harang, üstdob, lant =====
def ak(t,p,ns,d,v): return [(t,p,n,d,v) for n in ns]
def dob(L): return [(t,'dob',n,.2,v) for t,n,v in L]
def szorp(d=1.,f0=2400,f1=120): return suhan(d,f0,f1)
def sziv(t,v=100): return [(t,47,33,.25,v),(t+.26,47,33,.25,int(v*.72))]
# --- apró jelzések
t=T(.16);x=np.sin(2*np.pi*(150+60*np.exp(-t*60))*t)*np.exp(-t*42)+.12*bp(rng.standard_normal(len(t)),500,1800)*np.exp(-t*120);H['lep']=x   # tompa, puha koppanás
H['szam']=ren([(0,115,60,.05,60)],.12)
H['tikk']=terem(ren([(0,115,55,.06,110),(0,47,40,.1,60)],.3),.6,.12)
H['tikk2']=terem(ren([(0,116,45,.2,112),(0,115,62,.06,105),(0,47,43,.2,90)],.45),.7,.14)
x=ren([(0,47,36,.6,122),(0,43,36,.7,110),(0,14,55,.7,60)]+ak(0,48,[48,55],.6,75),1.4);H['zar']=terem(add(x,bumm(.9,90,33),0,.7),1.5,.28)   # válasz lezárva
# --- a hat szín jele
H['cs_r']=terem(ren([(0,60,55,.22,112),(.24,60,60,.8,122)]+ak(.24,61,[48,55],.7,95)+[(.24,47,36,.6,110)],1.6),1.6,.3)
H['cs_b']=terem(ren(ak(0,48,[48,55],.35,92)+ak(.36,48,[51,58,63],.9,104)+[(0,42,48,.35,95),(.36,42,55,.9,105),(.36,47,39,.5,95)],1.7),1.8,.32)
H['cs_g']=terem(ren([(0,74,67,.2,105),(.2,74,70,.14,100),(.34,74,67,.14,100),(.48,74,72,.7,112)]+ak(0,24,[48,55],.4,90)+ak(.48,24,[48,55,60],.7,95),1.6),1.5,.28)
H['cs_y']=terem(ren([(0,14,60,1.,110),(.3,14,67,1.,115)]+ak(.3,57,[48,55],.7,95),1.7),1.8,.32)
H['cs_l']=terem(ren(ak(0,19,[48,55,60],.3,95)+ak(.32,19,[46,53,58,62],.25,95)+ak(.6,19,[48,55,60,63],.7,105),1.7),1.9,.34)
H['cs_f']=terem(ren(ak(0,52,[48,55,60],.5,115)+ak(.5,52,[51,58,63],.8,122)+[(0,47,36,.5,100),(.5,47,39,.5,100)],1.8),1.9,.34)
# --- kérdés: ünnepélyes nyitás, mint amikor kitárul a trónterem kapuja (3 fokozat)
def nyit(ch,er,plusz):
    ev=[(0,42,36,.7,er),(0,43,36,.7,er-8),(.35,42,43,.35,er)]+ak(.7,48,ch,1.2,er)+[(.7,42,36,1.2,er+4),(.7,47,36,.8,er+18),(.7,116,36,.5,er+10)]+plusz
    return ev+[(0+k*.09,46,n,1.,70) for k,n in enumerate([48,55,60,63,67,72])]
H['ke1']=terem(ren(nyit([48,55,60,63],86,[]),2.4),2.,.3)
H['ke2']=terem(ren(nyit([48,55,60,63],96,ak(.7,60,[55,60],1.1,104)),2.5),2.1,.32)
H['ke3']=terem(ren(nyit([48,55,60,63,67],106,ak(.7,61,[36,43,48,55],1.1,112)+ak(.7,52,[60,63,67],1.3,112)+[(.7,14,60,1.4,88),(.7,'dob',49,1.6,88)]),2.8),2.2,.34)
# --- felfedés előtt: dobpergés és fölfelé futó vonósok
H['pereg']=terem(ren([(i*.045,47,43,.05,int(34+i*4)) for i in range(20)]+[(i*.11,48,n,.14,60+i*6) for i,n in enumerate([55,56,58,60,62,63,65,67])],1.05),1.,.2)
# --- jó válasz (3 fokozat): felszabaduló dúr zárlat
def joz(b,er,harang):
    ev=ak(0,48,[b,b+7,b+12],.34,er)+ak(.34,48,[b+5,b+9,b+14],.3,er+4)+ak(.66,48,[b,b+7,b+12,b+16,b+19],1.3,er+10)+ak(.66,61,[b,b+7,b+12,b+16],1.1,er+6)+[(0,47,b-12,.3,100),(.34,47,b-7,.3,100),(.66,47,b-12,.9,122)]
    return ev+([(.66,14,b+12,1.4,95),(.66,14,b+19,1.2,70)] if harang else [])
H['jo']=terem(ren(joz(48,90,0),2.2),1.9,.3)
H['jo2']=terem(ren(joz(50,98,1)+ak(.66,56,[62,69],1.,95),2.4),2.,.32)
H['jo3']=terem(ren(joz(51,104,1)+ak(.66,52,[63,67,70,75],1.4,115)+ak(.66,56,[63,70,75],1.1,108)+[(.66,'dob',49,1.8,95)],2.8),2.2,.35)
# --- rossz válasz: lehajló, szomorú csellódallam, nem ijesztő
H['rossz']=terem(ren([(0,42,55,.3,105),(.3,42,53,.3,100),(.6,42,51,.35,100),(.95,42,48,1.,108)]+ak(0,48,[48,55,60],.55,72)+ak(.95,48,[44,51,56],1.,80)+[(.95,47,32,.8,100)],2.2),1.9,.3)
H['rossz2']=terem(ren([(0,60,60,.35,112),(.35,60,58,.35,108),(.7,60,55,1.2,114)]+ak(0,48,[48,55,63],.65,90)+ak(.7,48,[43,50,58,62],1.3,98)+ak(.7,52,[55,58,62],1.3,92)+[(0,47,36,.5,100),(.7,47,31,1.,120)],2.5),2.1,.32)
# --- csata
ev=[(t,116,n,.5,v) for t,n,v in[(0,36,120),(.25,36,80),(.5,36,100),(.75,40,90),(1.,36,127),(1.25,36,90),(1.5,40,127)]]+[(1.,60,48,.45,118),(1.5,60,55,1.,126),(1.,57,36,.45,105),(1.5,57,43,1.,112)]+[(0,47,33,.5,105),(1.,47,33,.5,115),(1.5,47,31,.9,125)]
H['tamad']=terem(add(ren(ev,2.9),bumm(1.1,85,30),1.5,.5),2.,.32)
H['kilo']=add(suhan(.6)*1.0,ren([(0,'dob',41,.2,100)],.6),0,.6)
x=np.zeros(int(1.6*SR));add(x,bumm(1.3,130,28),0,1.1);add(x,zaj(1.4,70,1900,lambda t:np.exp(-t*6)),0,.9);add(x,ko(1.4,18),.05,.4);H['becsap']=terem(x,1.6,.28)
x=ko(2.6,60);add(x,bumm(1.5,110,28),0,1.4);add(x,bumm(1.,80,32),.42,.8);add(x,ren([(0,14,43,2.,95)],2.6),0,.5);H['torony']=terem(x,2.1,.33)
H['oszlop']=terem(add(ren([(0,47,40,.4,112),(.0,43,40,.6,105),(0,48,52,.5,80)],1.),bumm(.5,95,40),0,.45),1.3,.24)
# nagy robbanás, tűzropogás, színhullám
x=np.zeros(int(3.2*SR));add(x,bumm(2.6,120,24),0,1.5);add(x,bumm(1.2,210,40),0,.7);add(x,zaj(3.,60,3800,lambda t:np.exp(-t*3.6)),0,1.);add(x,zaj(.35,900,9000,lambda t:np.exp(-t*22)),0,.8);add(x,ko(2.8,40),.25,.5);H['robbanas']=terem(np.tanh(x*.9),2.2,.32)
n=int(4.6*SR);x=lp(rng.standard_normal(n),260)*1.2+bp(rng.standard_normal(n),300,1400)*.18
for i in range(170):
    t0=rng.uniform(0,4.45);l=rng.uniform(.004,.02);k=T(l*3);add(x,bp(rng.standard_normal(len(k)+64),1200,6500)[:len(k)]*np.exp(-k/l*2.2),t0,rng.uniform(.4,2.4))
u=np.arange(n)/n;H['tuz']=x*np.clip(u*9,0,1)*np.clip((1-u)*2.6,0,1)
x=suhan(1.6,180,1500)+.6*np.concatenate([np.zeros(int(.3*SR)),suhan(1.3,1200,300)]);x=add(x,ren(ak(.0,48,[48,55,60],1.5,74)+ak(.0,52,[60,67],1.5,70),1.6),0,1.1);H['mos']=terem(x,1.5,.28)
def kopp(t,v=1.):   # kőfaragó kalapács
    return t,v
x=ren(ak(.75,57,[43,50],.9,100)+ak(.75,60,[55,59,62],.9,108)+[(.75,47,31,.9,122)],2.2)
for t in(0,.24,.48): add(x,bp(rng.standard_normal(int(.12*SR)),900,3600)*np.exp(-T(.12)*55),t,.35);add(x,bumm(.2,240,120),t,.25)
H['epit']=terem(x,1.8,.3)
ev=ak(0,60,[48,55],.35,108)+ak(.38,60,[50,57],.35,110)+ak(.76,60,[52,55,60],1.2,118)+ak(.76,52,[48,55,60,64],1.3,108)+[(0,47,36,.4,105),(.38,47,38,.4,105),(.76,47,36,1.,124),(.76,14,60,1.4,90)]
H['var']=terem(ren(ev,2.6),2.3,.36)
x=ren(ak(.08,57,[48,55],.3,110)+ak(.4,57,[48,55,60],1.,116)+ak(.4,48,[60,64,67],1.,95)+[(.08,47,36,.3,110),(.4,47,36,.9,122)],2.3);cs=np.zeros(int(1.4*SR));t=T(1.4)
for f,g in((1130,1.),(1710,.8),(2590,.6),(3870,.4),(5200,.25)): cs+=g*np.sin(2*np.pi*f*t)*np.exp(-t*(4+f/800))
cs+=zaj(1.4,1800,7000,lambda t:np.exp(-t*42))*2.2;H['ved']=terem(add(x,cs,0,.12),1.9,.3)   # kard a pajzson
ev=[(t,116,33,.4,v) for t,v in[(0,125),(.5,95),(1.,125),(1.25,100),(1.5,127)]]+ak(0,58,[36],1.4,110)+ak(.5,57,[43,46],.9,108)+ak(1.5,61,[36,43,48,51],1.1,122)+ak(0,52,[43,46,50],1.4,100)+ak(1.5,52,[48,51,55,60],1.2,118)
H['lazado']=terem(ren(ev,3.),2.2,.34)
ev=[(t,14,60,1.8,112) for t in(0,1.)]+[(0,60,55,.9,108),(1.,60,60,.9,114)]+ak(0,48,[36,48],.9,80)+ak(1.,48,[36,48,55],.9,90)+ak(2.,61,[36,43,48,55],1.2,120)+ak(2.,52,[60,63,67],1.5,118)+ak(2.,48,[48,55,60,63,67],1.4,112)+ak(2.,56,[60,67],1.2,108)+[(1.2+i*.05,47,43,.05,36+i*5) for i in range(16)]+[(2.,47,36,1.2,127),(2.,'dob',49,1.8,100)]
H['utolso']=terem(ren(ev,3.9),2.4,.34)
H['atad']=terem(ren([(0,14,55,.9,90),(.35,14,60,1.,95)]+ak(.35,24,[48,55,60],.7,85)+[(0,47,36,.4,80)],1.7),1.6,.28)
H['ertek']=terem(ren([(0,14,67,.9,85)]+ak(.1,46,[60,67,72],.8,80)+[(0,47,43,.4,80)],1.4),1.6,.28)
# --- foglalás: kürtök, dobok, kórus (3 változat)
def fanf(m,h,vegso):
    ev=[(t,60,n,d,118) for t,n,d in m]+[(t,56,n,d,92) for t,n,d in m]+[(t,57,n-12,d,104) for t,n,d in m]
    for t,c,d in h: ev+=ak(t,48,c,d,96)+ak(t,52,[n+12 for n in c[1:]],d,96)+[(t,47,c[0]-12,.6,118),(t,116,36,.4,110)]
    return ev+[(vegso,14,60,1.6,95),(vegso,'dob',49,1.8,92)]
H['foglal']=terem(ren(fanf([(0,55,.2),(.25,55,.2),(.5,60,.45),(1.,62,.2),(1.25,60,.2),(1.5,67,1.2)],[(0,[48,55,60],.95),(1.,[46,53,58,62],.45),(1.5,[48,55,60,64],1.3)],1.5),3.3),2.2,.34)
H['foglal2']=terem(ren(fanf([(0,57,.45),(.5,60,.2),(.75,62,.2),(1.,64,.45),(1.5,62,1.25)],[(0,[45,52,57],.95),(1.,[48,55,60,64],.45),(1.5,[50,57,62,66],1.3)],1.5),3.3),2.2,.34)
H['foglal3']=terem(ren(fanf([(0,60,.2),(.25,63,.2),(.5,67,.45),(1.,65,.2),(1.25,63,.2),(1.5,67,1.2)],[(0,[48,55,63],.95),(1.,[44,51,56,60],.45),(1.5,[43,50,55,59],1.3)],1.5),3.3),2.2,.34)
# --- nyitány és győzelem
ev=ak(0,43,[36],3.8,105)+ak(0,52,[48,55],1.8,95)+ak(2.,52,[48,51,55,60],1.9,112)+[(t,116,36,.4,v) for t,v in[(0,115),(.5,70),(.75,80),(1.,105),(1.5,75),(1.75,90),(2.,122),(2.5,80),(2.75,90),(3.,115),(3.5,95),(3.75,110)]]
ev+=[(0,60,48,.9,105),(1.,60,55,.9,110),(2.,60,60,.7,118),(2.75,60,58,.22,112),(3.,60,63,.9,120),(4.,60,60,1.5,124)]+ak(4.,61,[36,43,48,55],1.5,118)+ak(4.,52,[48,55,60,63,67],1.7,120)+ak(4.,48,[48,55,60,63],1.6,108)+[(4.,47,24+12,1.2,127),(4.,14,48,2.,110),(4.,'dob',49,2.,100)]
H['nyitany']=terem(ren(ev,6.2),2.4,.35)
m=[(0,60,.45),(.5,67,.45),(1.,65,.2),(1.25,63,.2),(1.5,62,.45),(2.,63,.45),(2.5,65,.45),(3.,67,.9),(4.,68,.45),(4.5,67,.2),(4.75,65,.2),(5.,67,.9),(6.,72,2.2)]
ev=[(t,60,n,d,120) for t,n,d in m]+[(t,56,n,d,105) for t,n,d in m]+[(t,57,n-12,d,104) for t,n,d in m]
for t,c,d in[(0,[48,55,60,63],.95),(1.,[46,53,58,62],.95),(2.,[44,51,56,60],.95),(3.,[43,50,55,59],.95),(4.,[41,48,53,56],.95),(5.,[43,50,55,59],.95),(6.,[48,55,60,64,67],2.4)]: ev+=ak(t,48,c,d,100)+ak(t,52,[n+12 for n in c[1:]],d,104)+[(t,47,c[0]-12,.8,120),(t,116,36,.4,110),(t+.5,116,36,.3,80)]+ak(t,19,c[:3],d,60)
ev+=[(5.4+i*.05,47,43,.05,50+i*6) for i in range(12)]+[(6.,14,60,2.4,120),(6.5,14,67,2.,100),(7.,14,72,1.8,100),(6.,'dob',49,2.4,115)]
H['gyoztes']=terem(ren(ev,9.2),2.6,.36)
szint=dict(tuz=.42,mos=.6,lep=.3,tikk=.45,tikk2=.6,szam=.14,zar=.6,oszlop=.75,kilo=.6,pereg=.6,atad=.6,ertek=.55,cs_r=.7,cs_b=.7,cs_g=.65,cs_y=.65,cs_l=.65,cs_f=.7,rossz=.85,z1=.34,z2=.38,z3=.44,z4=.5,z5=.46,z_v=.32)
os.makedirs('/tmp/hang/o',exist_ok=True);tot=0;out={}
for k,x in H.items():
    x=np.asarray(x,float);x=x/np.abs(x).max()*.93*szint.get(k,.95)
    if 1: n=int(.06*SR);x[-n:]*=np.linspace(1,0,n)
    wavfile.write(f'/tmp/hang/o/{k}.wav',SR,(x*32767).astype(np.int16))
    kb={'gyoztes':80,'foglal':80,'nyitany':72,'foglal2':80,'foglal3':80,'z1':56,'z2':56,'z3':56,'z4':56,'z5':56,'z_v':56}.get(k,64)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'/tmp/hang/o/{k}.wav','-ac','1','-ar','32000' if kb<80 else '44100','-b:a',f'{kb}k',f'/tmp/hang/o/{k}.mp3'],check=True)
    b=open(f'/tmp/hang/o/{k}.mp3','rb').read();out[k]=base64.b64encode(b).decode();tot+=len(b);w=x
    print(k,round(len(x)/SR,2),'s',len(b)//1024,'KB rms',round(float(np.sqrt((w**2).mean())),3))
json.dump(out,open('/tmp/hang/hangok.json','w'));print(tot//1024,'KB')

