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
C=[60,64,67]
def ak(t,p,ns,d,v): return [(t,p,n,d,v) for n in ns]
# rövid jelzések
H['lep']=ren([(0,115,79,.1,90),(0,12,84,.1,70)],.28)
H['kesz']=terem(ren([(0,9,84,.4,95),(.08,9,91,.5,100),(.08,46,79,.4,80)],.9),1.,.18)
H['belep']=terem(ren([(i*.045,46,n,.7,70+i*3) for i,n in enumerate([60,64,67,72,76,79,84,88])]+[(.36,14,84,.9,70),(.36,9,96,.7,80)],1.7),1.5,.3)
H['tikk']=ren([(0,115,72,.06,110),(0,'dob',76,.06,100)],.2)
H['tikk2']=ren([(0,115,84,.06,127),(0,'dob',76,.06,127),(0,47,48,.2,70)],.35)
H['szam']=ren([(0,9,96,.12,60)],.22)
# kérdés: üstdobpergés, vonósok, réz
ev=[(i*.055,47,43,.06,40+i*4) for i in range(12)]+ak(.66,61,[48,55,60,63],.55,112)+ak(.66,48,[60,63,67,72],1.0,100)+[(.66,47,36,.8,120),(.66,'dob',49,1.5,85)]
H['kerdes']=terem(ren(ev,2.1),1.8,.3)
# feszült alap: 8 mp, hurokban
ev=[]
for k in range(-1,3):
    o=k*8.
    for b in range(16):
        t=o+b*.5
        if t<0 and b<8: continue
        ev+=[(t+1,47,36 if b%4==0 else 43,.3,74 if b%4==0 else 46)] if b%2==0 else []
        n=[48,51,55,51,48,51,56,51,48,51,55,51,47,50,55,50][b];ev+=[(t+1,45,n,.25,70),(t+1.25,45,n+12,.2,48)]
    for j,c in enumerate([[36,48,55,60],[36,48,56,60],[36,48,55,63],[35,47,55,62]]): ev+=[(o+1+j*2,44,n,2.0,50) for n in c]
ev=[e for e in ev if 0<=e[0]<17.6]
x=terem(ren(ev,18.),1.6,.25);a=int(9*SR);n=int(.3*SR);y=x[a:a+8*SR].copy();w=np.linspace(0,1,n);y[-n:]=y[-n:]*np.sqrt(1-w)+x[a-n:a]*np.sqrt(w)
H['feszult']=np.concatenate([y[-int(.2*SR):],y,y[:int(.3*SR)]])
# jó / rossz
H['jo']=terem(ren([(i*.075,p,n,.3,95) for i,n in enumerate([72,76,79,84]) for p in(9,56)]+ak(.3,61,[60,64,67,72],.8,105)+ak(.3,48,[72,76,79,84],.9,95)+[(.3,'dob',55,.9,80),(.3,47,48,.5,95)],1.8),1.5,.26)
H['rossz']=terem(ren([(i*.27,57,n,.26 if i<3 else .8,105) for i,n in enumerate([58,57,56,53])]+[(i*.27,58,n-12,.26 if i<3 else .8,95) for i,n in enumerate([58,57,56,53])]+[(.81,47,41,.6,100)],1.9),1.3,.22)
# támadás: harci dob, kürt, suhanás
ev=[(t,116,n,.4,v) for t,n,v in [(0,45,120),(.18,45,85),(.36,45,100),(.54,48,90),(.72,45,127),(.9,45,100),(1.08,50,127)]]+[(.72,60,55,.3,115),(1.08,60,62,.9,122),(.72,60,48,.3,100),(1.08,60,55,.9,110)]+[(0,47,36,.5,100),(.72,47,36,.5,110),(1.08,47,38,.8,120)]
x=ren(ev,2.4);H['tamad']=terem(add(x,bumm(1.,95),1.08,.35),1.7,.28)
H['kilo']=add(suhan(.6)*1.0,ren([(0,'dob',41,.2,100)],.6),0,.7)
x=np.zeros(int(1.6*SR));add(x,bumm(1.3,150,32),0,1.);add(x,zaj(1.4,90,2600,lambda t:np.exp(-t*6)),0,.9);add(x,ko(1.4,16),.05,.35);H['becsap']=terem(x,1.3,.25)
x=ko(2.6,60);add(x,bumm(1.5,120,30),0,1.4);add(x,bumm(1.,90,34),.42,.8);H['torony']=terem(x,1.8,.3)
x=ren([(0,117,50,.3,110),(.02,12,72,.3,95),(.02,46,60,.4,80)],.9);H['oszlop']=terem(add(x,bumm(.5,120,50),0,.35),1.,.2)
ev=[(t,13,84,.1,120) for t in(0,.22,.44)]+[(t,'dob',37,.1,120) for t in(0,.22,.44)]+[(.66+i*.07,46,n,.5,95) for i,n in enumerate([60,64,67,72])]+ak(.9,61,[60,64,67],.6,100)+[(.9,47,48,.5,110)]
H['epit']=terem(ren(ev,1.9),1.4,.24)
# foglalás: trombitafanfár
f=[(0,67),(.16,67),(.32,67),(.48,72),(.80,67),(.96,72),(1.12,76)]
ev=[(t,56,n,.15 if t not in(.48,1.12) else .3,112) for t,n in f]+[(t,56,n-5 if n!=72 else 67,.15,95) for t,n in f]+[(t,57,n-12,.2,100) for t,n in f]
ev+=ak(1.12+.32,56,[72,76,79],1.2,120)+ak(1.44,61,[48,55,60,64],1.2,115)+ak(1.44,48,[60,67,72,76,84],1.3,100)+[(1.44,'dob',49,1.8,105),(1.44,47,36,1.,125)]+[(1.2+i*.04,47,43,.05,60+i*8) for i in range(6)]+[(0,47,43,.3,100),(.48,47,48,.3,110)]
H['foglal']=terem(ren(ev,3.3),1.9,.3)
# győzelem
m=[(0,72,.3),(.36,72,.1),(.48,72,.1),(.6,76,.5),(1.2,74,.2),(1.44,72,.2),(1.68,79,.8),(2.64,77,.2),(2.88,76,.2),(3.12,77,.2),(3.36,79,.2),(3.6,84,2.0)]
ev=[(t,56,n,d,118) for t,n,d in m]+[(t,56,n-8 if n in(72,) else n-7 if n in(79,74) else n-4 if n==76 else n-5,d,98) for t,n,d in m]
H4=[(0,[48,55,60,64],1.1),(1.2,[43,55,59,62],.45),(1.68,[48,55,60,64],.9),(2.64,[41,53,57,60],.9),(3.6,[48,55,60,64,67],2.1)]
for t,c,d in H4: ev+=ak(t,61,c,d,102)+ak(t,48,[n+12 for n in c],d,96)+ak(t,52,[n+12 for n in c[1:]],d,82)+[(t,47,c[0]-12 if c[0]>47 else c[0],.5,118)]
ev+=[(3.3+i*.045,47,43,.05,60+i*8) for i in range(7)]+[(0,'dob',49,1.5,95),(1.68,'dob',57,1.5,85),(3.6,'dob',49,2.2,115)]+[(3.6+i*.09,14,n,1.2,90) for i,n in enumerate([72,76,79,84,88,91,96])]
H['gyoztes']=terem(ren(ev,6.6),2.2,.3)

# ===== színesebb paletta =====
def sk(t0,ns,st,p,d=.3,v=100): return [(t0+i*st,p,n,d,v) for i,n in enumerate(ns)]
def dob(L): return [(t,'dob',n,.15,v) for t,n,v in L]
# --- csapatok saját hangszere: piros réz, kék hárfa+üveg, zöld fuvola+pengetős, sárga steel drum+marimba
H['cs_r']=terem(ren([(0,56,67,.14,110),(.15,56,67,.1,100),(.3,56,72,.6,120)]+ak(.3,61,[60,64],.6,95)+[(.3,47,48,.4,95)],1.3),1.3,.25)
H['cs_b']=terem(ren(sk(0,[72,74,79,84,88],.07,46,.9,95)+sk(.1,[84,91],.22,98,.8,60)+[(.36,11,96,.8,70)],1.5),1.8,.32)
H['cs_g']=terem(ren([(0,73,79,.13,105),(.14,73,81,.1,100),(.25,73,79,.1,100),(.36,73,84,.55,115)]+ak(0,45,[60,64],.2,90)+ak(.36,45,[60,67,72],.3,100)+[(.18,105,67,.2,80)],1.3),1.3,.24)
H['cs_y']=terem(ren([(0,114,72,.2,115),(.12,114,76,.2,110),(.24,114,79,.2,110),(.42,114,84,.6,122)]+sk(0,[60,64,67],.12,12,.2,95)+[(.42,12,72,.3,100)]+dob([(0,70,80),(.12,70,60),(.24,70,70),(.42,64,110)]),1.3),1.2,.22)
# --- rövid "kész vagyok" hang színenként
H['k_r']=terem(ren([(0,61,72,.12,105),(.1,56,79,.3,95)],.7),.9,.18)
H['k_b']=terem(ren([(0,46,84,.5,100),(.07,46,91,.5,100),(.07,98,91,.4,50)],.9),1.2,.25)
H['k_g']=terem(ren([(0,45,79,.2,110),(.09,75,84,.22,95)],.7),.9,.18)
H['k_y']=terem(ren([(0,12,79,.2,110),(.08,114,88,.4,105)],.7),.9,.18)
# --- foglalás: mindenki a saját zenekarával (a piros a régi trombitafanfár)
v=[60,64,67,72,76,79,84]
ev=sk(0,[60,64,67,72,76,79,84,88],.06,46,1.,95)+ak(.5,48,[60,67,72,76],.5,105)+ak(1.0,48,[65,69,72,77],.4,108)+ak(1.45,48,[60,67,72,76,84],1.4,116)+sk(1.45,[96,91,88,96,100],.12,9,.5,85)+ak(1.45,60,[60,64,67],1.3,105)+[(.5,47,48,.4,105),(1.,47,41,.4,105),(1.45,47,36,1.,125)]+dob([(1.45,49,100)])
H['f_b']=terem(ren(ev,3.2),2.1,.34)
d=[(0,79),(.14,81),(.28,79),(.42,76),(.56,79),(.70,81),(.84,83),(.98,84),(1.26,86),(1.40,88)]
ev=[(t,73,n,.14 if t<1.4 else 1.,115) for t,n in d]+[(t,110,n-12,.14 if t<1.4 else 1.,95) for t,n in d]+[(t,45,n,.12,105) for t in(0,.28,.56,.84,1.12,1.4) for n in((48,64,67) if round(t/.28)%2==0 else (55,62,67))]+ak(1.4,48,[60,64,67,72],1.1,95)+dob([(t,54,75) for t in np.arange(0,1.5,.14)]+[(0,36,105),(.56,36,105),(1.12,36,105),(1.4,49,95),(.28,39,85),(.84,39,85),(1.4,39,100)])
H['f_g']=terem(ren(ev,2.9),1.5,.26)
d=[(0,72),(.18,76),(.36,79),(.54,77),(.72,74),(.90,77),(1.08,81),(1.26,79),(1.5,84)]
ev=[(t,114,n,.25 if t<1.5 else .9,118) for t,n in d]+[(t,12,n-12,.2,95) for t,n in d]+[(t,33,n,.2,110) for t,n in[(0,36),(.36,43),(.72,41),(1.08,43),(1.5,36)]]+[(t,61,n,.12,105) for t in(.27,.63,.99) for n in(64,67,72)]+ak(1.5,61,[60,64,67,72],.8,115)+dob([(t,70,70) for t in np.arange(0,1.6,.09)]+[(0,64,105),(.27,63,100),(.54,62,95),(.72,64,105),(.99,63,100),(1.26,62,95),(1.5,49,95),(0,36,100),(.72,36,100),(1.5,36,115),(.36,56,60),(1.08,56,60)])
H['f_y']=terem(ren(ev,2.9),1.4,.24)
# --- témák: a kérdés előtti szignál
H['t_foldrajz']=terem(ren(sk(0,[67,70,72,75,79],.13,75,.25,110)+[(.65,75,84,.8,115)]+[(t,108,n,.2,95) for t,n in[(0,60),(.26,67),(.52,63),(.65,72)]]+ak(.65,48,[48,55,63],.8,80)+dob([(0,64,95),(.13,63,75),(.26,62,85),(.39,63,80),(.52,64,100),(.65,61,110)]),1.9),1.7,.3)
H['t_sport']=terem(ren([(0,78,88,.1,60)]+dob([(0,72,120),(.12,72,120),(.3,71,125),(.62,36,120),(.62,39,120),(.8,39,110),(.98,36,115),(.98,39,120),(.62,49,90)])+ak(.62,61,[60,64,67,72],.12,118)+ak(.8,61,[60,64,67,72],.1,110)+ak(.98,61,[65,69,72,77],.45,122)+[(.62,33,36,.2,110),(.98,33,41,.4,115)],1.8),1.3,.22)
H['t_irodalom']=terem(ren(sk(0,[60,64,67,71,74,79],.1,6,.4,95)+sk(.05,[72,76,79,83,86],.1,46,.8,85)+[(.65,71,79,.8,95),(.65,6,60,.8,80),(.65,6,67,.8,80)]+ak(.65,48,[52,59,64],.9,70),1.9),1.7,.3)
H['t_muveszet']=terem(ren(sk(0,[63,67,70,74,79],.1,0,.7,90)+ak(.55,0,[51,58,63,67,74],1.1,100)+[(.55,40,82,1.,95),(.55,42,58,1.,85)]+[(.75,8,94,.5,60),(.9,8,99,.6,55)],2.),1.9,.32)
x=ren([(0,123,72,1.2,85)]+sk(.1,[72,74,76,79],.13,12,.25,95)+[(.62,73,84,.7,100),(.62,12,84,.4,95)]+ak(.62,46,[60,64,67],.9,75),2.);H['t_termtud']=terem(add(x,zaj(1.6,350,1500,lambda t:np.sin(np.pi*np.clip(t/1.6,0,1))**2),0,.05),1.6,.28)
H['t_matfiz']=terem(ren(sk(0,[72,75,78,81,84,81,78,84,87],.07,13,.12,110)+sk(0,[48,48,60,48,48,60,48,60,48],.07,38,.06,100)+ak(.65,81,[60,67,72],.35,90)+[(.65,38,36,.4,120),(.65,13,96,.4,110)]+dob([(0,42,80),(.14,42,80),(.28,42,90),(.42,42,90),(.56,42,100),(.65,36,115)]),1.6),1.1,.2)
H['t_eletmod']=terem(ren([(t,21,n,.16,100) for t,n in[(0,67),(.18,71),(.36,74),(.54,71)]]+[(.72,21,79,.7,110),(.72,21,74,.7,95),(.72,21,71,.7,95)]+[(t,24,n,.15,95) for t in(.18,.36,.54+.0) for n in(59,62,67)]+[(0,32,43,.2,105),(.54,32,38,.2,100),(.72,32,43,.6,110)]+dob([(.18,75,80),(.36,75,80),(.72,46,70)]),1.7),1.3,.22)
H['t_szorakozas']=terem(ren([(t,36,n,.1,120) for t,n in[(0,36),(.16,48),(.32,36),(.40,46),(.48,43),(.64,36)]]+[(t,7,n,.07,100) for t in(.08,.24,.56) for n in(63,67,70)]+ak(.64,61,[60,64,67,70],.5,120)+ak(.64,55,[72,76],.4,95)+dob([(0,36,120),(.16,38,115),(.32,36,115),(.48,38,120),(.64,49,95),(.64,36,120)]+[(k*.08,42,80) for k in range(8)]),1.6),1.2,.2)
# --- a jó és a rossz válasz változatai
H['jo2']=terem(ren(sk(0,[67,71,74,79,83],.06,11,.5,100)+ak(.32,48,[67,72,76,84],.9,105)+ak(.32,14,[79,84],.9,75)+sk(.32,[84,88,91,96],.05,46,.8,90)+[(.32,47,48,.4,95)],1.9),1.7,.3)
H['jo3']=terem(ren([(0,114,76,.12,110),(.1,114,79,.12,110),(.2,114,84,.5,120)]+ak(.2,55,[60,67,72],.35,110)+ak(.2,61,[64,67,72,76],.5,110)+[(.2,33,36,.4,110)]+dob([(0,39,95),(.1,39,95),(.2,39,120),(.2,36,115),(.2,49,75),(.5,126 and 54,80)]),1.6),1.3,.22)
H['rossz2']=terem(ren([(0,70,55,.2,115),(.24,70,54,.2,110),(.48,70,53,.2,110),(.72,58,48,.7,115),(.72,70,47,.7,110)]+[(0,45,67,.1,90),(.24,45,66,.1,90),(.48,45,65,.1,90)]+[(.72,47,36,.4,100)],1.7),1.2,.2)
# --- események
x=ren([(0,112,60,.4,90)]+ak(.12,61,[60,67,72],.2,112)+ak(.36,61,[60,64,67,76],.9,122)+ak(.36,48,[72,76,79],1.,100)+[(.12,47,43,.2,110),(.36,47,48,.6,120),(.36,14,84,1.,85),(.36,'dob',49,1.2,85)],2.1)
cs=np.zeros(int(1.2*SR));t=T(1.2)
for f,g in((1870,1.),(2733,.8),(4110,.6),(5320,.45),(6890,.3)): cs+=g*np.sin(2*np.pi*f*t)*np.exp(-t*(5+f/900))
cs+=zaj(1.2,2500,9000,lambda t:np.exp(-t*45))*2;H['ved']=terem(add(x,cs,0,.10),1.6,.28)   # pajzscsattanás + réz
ev=[(t,29,n,.15,110) for t,n in[(0,40),(.15,40),(.3,43),(.45,40)]]+ak(.6,30,[45,52,57],1.1,118)+ak(.6,48,[57,60,64,69],1.1,95)+[(.6,33,33,1.,115)]+[(t,116,n,.3,v) for t,n,v in[(0,45,120),(.15,45,90),(.3,48,105),(.45,45,100),(.6,41,127),(.9,45,100),(1.05,45,110)]]
H['lazado']=terem(ren(ev,2.3),1.5,.22)
ev=[(t,14,60,1.6,120) for t in(0,.75)]+[(t,9,72,1.,70) for t in(0,.75)]+ak(1.5,61,[48,55,60,63],.9,122)+ak(1.5,52,[60,63,67,72],1.2,105)+ak(1.5,48,[60,63,67,72],1.1,110)+[(1.05+i*.05,47,43,.05,50+i*8) for i in range(9)]+[(1.5,47,36,1.,127),(1.5,'dob',49,1.5,110)]
H['utolso']=terem(add(ren(ev,3.1),bumm(1.2,95),1.5,.5),2.2,.32)
ev=[(t,13,79,.1,100) for t in(0,.16)]+dob([(0,37,120),(.16,37,120)])+ak(.36,19,[60,67,72],1.0,75)+ak(.36,57,[60,64,67],.8,105)+[(.36,56,72,.22,110),(.6,56,79,.7,118),(.36,47,36,.6,120),(.6,14,84,.8,80)]
H['var']=terem(ren(ev,2.1),2.1,.34)
H['atad']=terem(ren(sk(0,[72,79,76,84],.12,10,.5,100)+[(0,45,60,.2,100),(.24,45,67,.2,100),(.48,45,72,.2,100)]+dob([(0,75,85),(.24,75,85),(.48,81,80)]),1.4),1.2,.22)
ev=[(i*.045,'dob',38,.04,int(35+i*3.6)) for i in range(20)]+[(i*.045,47,43,.04,int(30+i*3)) for i in range(20)]+[(0,119,60,.9,60)]
H['pereg']=terem(ren(ev,1.05),.7,.15)
H['ertek']=terem(ren(sk(0,[84,88,91,96],.07,9,.5,95)+[(0,'dob',81,.4,80),(.21,112,84,.3,70)],1.),1.2,.24)
# --- háttérzenék, 8 mp-es hurkok, 120 bpm
def hurok(f,w=.22):
    ev=[]
    for k in range(3): ev+=[(k*8+t,p,n,d,v) for t,p,n,d,v in f()]
    ev=[e for e in ev if e[0]<17.6];x=terem(ren(ev,18.),1.5,w);a=8*SR;n=int(.3*SR);y=x[a:a+8*SR].copy();q=np.linspace(0,1,n);y[-n:]=y[-n:]*np.sqrt(1-q)+x[a-n:a]*np.sqrt(q)
    return np.concatenate([y[-int(.1*SR):],y,y[:int(.3*SR)]])
def z_tipp():   # tipp: osonós pengetős, vibrafon, óraketyegés
    ev=[]
    for b,(r,ch) in enumerate([(43,[58,62,67]),(43,[58,63,67]),(39,[58,63,67]),(38,[57,60,66])]):
        o=b*2
        ev+=[(o,32,r,.3,100),(o+.75,32,r+7,.2,85),(o+1,32,r,.3,95),(o+1.5,32,r+(3 if b<2 else 4),.2,85)]
        ev+=[(o+t,45,n+12,.12,82) for t in(.5,1.5) for n in ch]+[(o+[0,.25,.75,1.25][i],11,n,.5,72) for i,n in enumerate([ch[2]+12,ch[1]+12,ch[0]+12,ch[2]+15 if b!=3 else ch[2]+12])]
        ev+=dob([(o+i*.5,76 if i%2==0 else 77,62) for i in range(4)]+[(o+i*.25,42,34) for i in range(8)])
    return ev
def z_kozos():   # közös kérdés: lüktető marimba, basszus, kézidob
    ev=[]
    for b,(r,ch) in enumerate([(45,[57,60,64]),(41,[57,60,65]),(48,[55,60,64]),(43,[55,59,62])]):
        o=b*2
        ev+=[(o+t,33,r-(12 if r>45 else 0),.18,105) for t in(0,.375,.75,1.25,1.5)]+[(o+i*.25,12,(ch+[ch[1]])[i%4]+12,.15,88 if i%2==0 else 66) for i in range(8)]+[(o+t,7,n,.07,66) for t in(.5,1.125,1.5) for n in ch]
        ev+=dob([(o+t,64,72) for t in(0,.75,1.25)]+[(o+t,63,66) for t in(.5,1.,1.75)]+[(o+i*.25,70,44) for i in range(8)]+[(o+t,36,88) for t in(0,1)])
    return ev
def z_valaszt():   # célpontválasztás: kalandos, laza
    ev=[]
    for b,(r,ch) in enumerate([(38,[62,65,69]),(46,[62,65,70]),(41,[60,65,69]),(36,[60,64,67])]):
        o=b*2
        ev+=[(o,48,n,1.9,48) for n in ch]+[(o+i*.25,108,[ch[0],ch[2],ch[1]+12,ch[2],ch[0]+12,ch[2],ch[1]+12,ch[2]][i],.2,84 if i%4==0 else 64) for i in range(8)]+[(o,47,r+(12 if r<41 else 0),.4,76),(o+1.5,47,r+(12 if r<41 else 0),.2,56)]
        ev+=[(o+[.5,1.,1.25][i],75,[ch[2]+12,ch[1]+12,ch[0]+12][i],.35,62) for i in range(3)] if b%2==0 else []
        ev+=dob([(o+t,61,58) for t in(.75,1.75)]+[(o+t,82,40) for t in(0,.5,1.,1.5)])
    return ev
H['z_tipp']=hurok(z_tipp);H['z_kozos']=hurok(z_kozos,.18);H['z_valaszt']=hurok(z_valaszt,.28)
# taps a győzelemhez
t=ren([(0,126,60,5.5,90),(0,126,67,5.5,80)],6.6);H['gyoztes']=H['gyoztes']/np.abs(H['gyoztes']).max()+.22*t/np.abs(t).max()
for k in list(H):
    if k in('kerdes','belep','kesz'): del H[k]      # helyettük témánkénti és színenkénti hang van
szint=dict(lep=.35,tikk=.35,tikk2=.5,szam=.25,kesz=.55,feszult=.42,z_tipp=.42,z_kozos=.40,z_valaszt=.34,k_r=.5,k_b=.5,k_g=.5,k_y=.5,cs_r=.75,cs_b=.75,cs_g=.75,cs_y=.75,atad=.65,pereg=.5,ertek=.6,rossz2=.75,rossz=.7,belep=.7,oszlop=.75,kilo=.6)
os.makedirs('/tmp/hang/o',exist_ok=True);tot=0;out={}
for k,x in H.items():
    x=np.asarray(x,float);x=x/np.abs(x).max()*.93*szint.get(k,.95)
    if k!='feszult' and k[:2]!='z_': n=int(.06*SR);x[-n:]*=np.linspace(1,0,n)
    wavfile.write(f'/tmp/hang/o/{k}.wav',SR,(x*32767).astype(np.int16))
    kb={'gyoztes':80,'foglal':80,'feszult':56,'f_b':80,'f_g':80,'f_y':80,'z_tipp':56,'z_kozos':56,'z_valaszt':56}.get(k,64)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'/tmp/hang/o/{k}.wav','-ac','1','-ar','32000' if kb<80 else '44100','-b:a',f'{kb}k',f'/tmp/hang/o/{k}.mp3'],check=True)
    b=open(f'/tmp/hang/o/{k}.mp3','rb').read();out[k]=base64.b64encode(b).decode();tot+=len(b);w=x
    print(k,round(len(x)/SR,2),'s',len(b)//1024,'KB rms',round(float(np.sqrt((w**2).mean())),3))
json.dump(out,open('/tmp/hang/hangok.json','w'));print(tot//1024,'KB')
f=H['feszult'];a=f[int(.1*SR):int(.1*SR)+2000];b=f[int(8.1*SR):int(8.1*SR)+2000];print('hurok illeszkedés',np.corrcoef(a,b)[0,1].round(3))

for z in('z_tipp','z_kozos','z_valaszt'):
    f=H[z];a=f[int(.1*SR):int(.1*SR)+2000];b=f[int(8.1*SR):int(8.1*SR)+2000];print(z,np.corrcoef(a,b)[0,1].round(3))
