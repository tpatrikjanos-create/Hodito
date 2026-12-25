# ===== HÁTTÉRZENÉK: 13 saját, 30 mp-es darab (balladai, hősies hangulat: szólócselló, hárfa, vonóslüktetés, harci dob, kórus) =====
import mido,subprocess,numpy as np,base64,json,os
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=44100;SF='/usr/share/sounds/sf2/FluidR3_GM.sf2';W='/tmp/hang/zene';os.makedirs(W,exist_ok=True)
rng=np.random.default_rng(11)
BASS,CELLO,VIOLA,HEG,VON,LASSU,KOR,KURT,TROMB,TRB,HARFA,CIMB,LANT,FURU,OBOA,TAIKO,USTD,HARANG=43,42,41,40,48,49,52,60,56,57,46,15,24,74,68,116,47,14
TART={BASS,CELLO,VIOLA,HEG,VON,LASSU,KOR,KURT,TROMB,TRB,FURU,OBOA}
def render(ev,dur):
    """ev: (mp, hangszer, hang, hossz, erő); a tartott hangok megduzzadnak és elhalkulnak, mint élő vonósoknál"""
    m=mido.MidiFile(ticks_per_beat=480);tr=mido.MidiTrack();m.tracks.append(tr);tr.append(mido.MetaMessage('set_tempo',tempo=500000))
    pr=sorted({e[1] for e in ev if e[1]!='dob'});fr=[c for c in range(16) if c!=9];assert len(pr)<=15;ch={p:fr[i] for i,p in enumerate(pr)};ch['dob']=9;L=[]
    for p in pr: L.append((0,0,mido.Message('program_change',program=p,channel=ch[p])))
    sw={}
    for t,p,n,d,v in ev:
        t=max(0,t+rng.normal(0,.006));v=int(np.clip(v+rng.normal(0,4),12,127))
        L.append((t,2,mido.Message('note_on',note=int(n),velocity=v,channel=ch[p])));L.append((t+d,1,mido.Message('note_off',note=int(n),velocity=0,channel=ch[p])))
        if p in TART and d>.7: sw[(p,round(t,1))]=d
    for (p,t),d in sw.items():
        for k in range(9): u=k/8;L.append((t+u*d*.97,1.5,mido.Message('control_change',control=11,value=int(82+44*np.sin(np.pi*min(1,u*1.15))**.8 if u<.95 else 84),channel=ch[p])))
    L.sort(key=lambda a:(a[0],a[1]));last=0
    for t,_,g in L: k=int(round(t*960));tr.append(g.copy(time=max(0,k-last)));last=max(last,k)
    m.save(W+'/t.mid');subprocess.run(['fluidsynth','-ni','-g','0.6','-r',str(SR),'-R','0','-C','0','-F',W+'/t.wav',SF,W+'/t.mid'],check=True,capture_output=True)
    a=wavfile.read(W+'/t.wav')[1].astype(float).mean(axis=1)/32768;n=int(dur*SR);return np.pad(a,(0,max(0,n-len(a))))[:n]
def terem(x,s=2.6,w=.34):
    t=np.arange(int(s*SR))/SR;r=rng.standard_normal(len(t))*np.exp(-t*6.9/s);r=sosfilt(butter(2,4200,'low',fs=SR,output='sos'),r);r[:int(.018*SR)]*=.15;r/=np.sqrt((r**2).sum());return x+w*fftconvolve(x,r)[:len(x)]
MOLL=[0,2,3,5,7,8,10];DOR=[0,2,3,5,7,9,10]
AK={'i':(0,3,7),'III':(3,7,10),'iv':(5,8,12),'IV':(5,9,12),'v':(7,10,14),'V':(7,11,14),'VI':(8,12,15),'VII':(10,14,17),'ii':(2,5,9)}
class Dal:
    def __init__(s,alap,utem,akk,skala=MOLL):   # alap: hangnem (mély C=36), utem: ütemek beosztása (ütés/ütem), akk: akkordok ütemenként
        s.a=alap;s.n=len(akk);s.b=30./s.n;s.u=utem;s.q=s.b/utem;s.k=[AK[c] for c in akk];s.sk=skala;s.ev=[]
    def lep(s,h,d):   # d lépés a skálán h hangtól
        o=[x+12*k for k in range(-2,5) for x in s.sk];h-=s.a;j=min(range(len(o)),key=lambda i:abs(o[i]-h));return o[max(0,min(len(o)-1,j+d))]+s.a
    def koz(s,i,cel):   # az akkord legközelebbi hangja
        return min((s.a+c+12*k for c in s.k[i] for k in range(-1,5)),key=lambda x:abs(x-cel))
    def pad(s,p,r,v,okt=12,basszus=False,ossz=1):
        for i in r:
            if (i-r[0])%ossz: continue
            c=s.k[i]; ns=[s.a+c[0]] if basszus else [s.koz(i,s.a+okt+x) for x in(2,7,12)]
            for n in sorted(set(ns)): s.ev.append((i*s.b,p,n,s.b*ossz*.98,v))
    def osti(s,p,r,minta,v,okt=12,hossz=.9,hang=1):   # minta: akkordhangok sorszáma (0..), None szünet; egyenletes osztás
        m=len(minta);st=s.b/m
        for i in r:
            for j,x in enumerate(minta):
                if x is None: continue
                c=s.k[i];n=s.a+okt+c[x%3]+12*(x//3)
                if c[0]>=7: n-=12
                s.ev.append((i*s.b+j*st,p,n,st*hossz,v+(12 if j==0 else 4 if j%(m//s.u if m>=s.u else 1)==0 else -6)))
    def dal(s,p,r,ritm,ivek,v,mag,leg=1.02):   # ritm: ütemenként [(ütés, hossz, lépés)], ivek: az ütem fő hangjának magassága
        for j,i in enumerate(r):
            f=s.koz(i,s.a+mag+ivek[j%len(ivek)])
            for u,h,d in ritm[j%len(ritm)]:
                n=f if d==0 else s.lep(f,d)
                if s.k[i]==AK['V'] and (n-s.a)%12==10: n+=1   # a domináns akkordhoz emelt vezetőhang
                s.ev.append((i*s.b+u*s.q,p,n,h*s.q*leg,v+(6 if u==0 else 0)))
    def dob(s,p,r,minta,n=36):   # minta: [(ütés, erő)]
        for i in r:
            for u,v in minta: s.ev.append((i*s.b+u*s.q,p,n,.5,v))
    def cin(s,i,v=80,n=49): s.ev.append((i*s.b,'dob',n,2.5,v))
    def har(s,i,v=70,n=24): s.ev.append((i*s.b,HARANG,s.a+n,3.,v))
    def zar(s,rs,v):   # záróhang a 30. másodpercnél
        for p,ns in rs:
            for n in ns: s.ev.append((30.,p,s.a+n,2.2,v))
R=range
D={}
# ---- főtéma (váró, eredmény): 3/4, széles dallam
A=['i','i','VI','VI','III','III','VII','VII','iv','iv','i','i','VI','VII','i','i','VI','III','iv','V']
d=Dal(36,3,A);R3=[[(0,2,0),(2,1,1)],[(0,3,0)],[(0,1,0),(1,1,1),(2,1,2)],[(0,3,0)]]
d.osti(HARFA,R(0,20),[0,2,3,4,3,2],66,12);d.osti(CELLO,R(4,20),[0,2,3,2,3,2],62,12,.8);d.pad(BASS,R(0,20),70,basszus=True);d.pad(LASSU,R(4,20),50,12)
d.dal(CELLO,R(0,8),R3,[19,22,20,19,22,19,17,17],100,0);d.dal(HEG,R(8,16),R3,[29,27,24,24,27,29,31,31],84,0);d.dal(KURT,R(12,20),R3,[20,22,24,24,20,22,20,19],92,0);d.pad(KOR,R(12,20),62,12)
d.dob(TAIKO,R(8,20),[(0,92),(1.5,46),(2,62)]);d.dob(USTD,R(12,20),[(0,88)],36);d.cin(12,70);d.zar([(VON,(0,12,15,19)),(BASS,(0,)),(KOR,(12,15,19))],78);D['fo']=d
# ---- terjeszkedés: útra kelés
d=Dal(36,3,['i','VII','VI','v','i','VII','VI','VI','III','VII','iv','i','III','VII','iv','v','i','VII','VI','i'])
R3=[[(0,1.5,0),(1.5,.5,1),(2,1,2)],[(0,2,0),(2,1,-1)],[(0,1,0),(1,1,1),(2,1,-1)],[(0,3,0)]]
d.osti(LANT,R(0,20),[0,3,4,5,4,3],78,12);d.osti(HARFA,R(8,20),[3,None,5,None,4,None],56,12);d.pad(LASSU,R(4,20),48);d.pad(BASS,R(2,20),62,basszus=True)
d.dal(OBOA,R(4,12),R3,[31,29,27,26,27,29,29,24],74,0);d.dal(VIOLA,R(12,20),R3,[27,29,29,26,27,26,24,24],88,0);d.dob(TAIKO,R(4,20),[(0,58),(2,34)]);d.zar([(LANT,(12,19,24)),(LASSU,(12,15,19))],60);D['t1']=d
d=Dal(41,4,['i','III','VII','iv','i','III','VII','VII','VI','III','iv','VII','VI','VII','i','i'],DOR)
R4=[[(0,1.5,0),(1.5,.5,-1),(2,2,-2)],[(0,1,0),(1,1,1),(2,2,2)],[(0,3,0),(3,1,1)],[(0,4,0)]]
d.osti(CIMB,R(0,16),[0,2,3,2,4,2,3,2],58,12);d.osti(CELLO,R(4,16),[0,None,2,0,None,2,0,2],58,0,.6);d.pad(LASSU,R(2,16),50);d.pad(BASS,R(0,16),60,basszus=True)
d.dal(CELLO,R(2,8),R4,[19,17,15,17,15,14],96,0);d.dal(FURU,R(8,16),R4,[27,27,29,26,27,29,31,24],76,0);d.dob(TAIKO,R(4,16),[(0,64),(1.5,36),(2.5,44)]);d.zar([(CIMB,(0,12,19)),(LASSU,(12,15,19))],58);D['t2']=d
# ---- háború eleje: gyülekeznek a seregek
d=Dal(36,4,['i','i','VI','VII','i','i','iv','v','VI','VII','III','iv','VI','VII','i','i'])
d.osti(CELLO,R(0,16),[0,0,2,0,3,0,2,0],84,12,.7);d.osti(VIOLA,R(4,16),[2,None,3,None,4,None,3,None],62,12,.7);d.pad(BASS,R(0,16),76,basszus=True);d.pad(VON,R(4,16),54)
d.dal(KURT,R(4,12),R4,[19,17,17,14,20,22,19,17],96,0);d.dal(HEG,R(8,16),R4,[32,34,34,32,31,34,36,36],80,0);d.dob(TAIKO,R(0,16),[(0,96),(1.5,58),(2,76),(3,64),(3.5,48)]);d.dob(USTD,R(8,16),[(0,84),(2,60)]);d.zar([(VON,(0,12,15,19)),(BASS,(0,))],76);D['h1']=d
d=Dal(43,3,['i','i','iv','iv','VI','VII','i','i','III','VII','iv','iv','VI','VII','i','V','i','VI','VII','i'])
R3=[[(0,1,0),(1,1,2),(2,1,1)],[(0,3,0)],[(0,1.5,0),(1.5,.5,1),(2,1,-1)],[(0,2,0),(2,1,-2)]]
d.osti(VON,R(0,20),[0,2,3,0,2,3],66,0,.7);d.osti(CELLO,R(0,20),[0,None,None,2,None,None],86,0,1.6);d.pad(BASS,R(0,20),70,basszus=True)
d.dal(CELLO,R(4,12),R3,[20,19,19,15,15,17,17,17],102,0);d.dal(VIOLA,R(12,20),R3,[27,26,24,23,24,27,29,24],94,0);d.pad(KOR,R(12,20),58);d.dob(TAIKO,R(4,20),[(0,92),(1,52),(1.5,62),(2.5,56)]);d.zar([(VON,(0,7,12,15)),(BASS,(0,))],76);D['h2']=d
# ---- háború közepe: összecsapás
d=Dal(38,4,['i','VI','III','VII','i','VI','iv','v','i','VI','III','VII','iv','VI','VII','i'])
R5=[[(0,1.5,0),(1.5,.5,1),(2,1,2),(3,1,1)],[(0,2,0),(2,2,-1)],[(0,1,0),(1,1,1),(2,1,2),(3,1,3)],[(0,4,0)]]
d.osti(VON,R(0,16),[0,2,3,2]*4,70,12,.7);d.osti(CELLO,R(0,16),[0,0,None,0]*2,92,0,.8);d.pad(BASS,R(0,16),82,basszus=True);d.pad(KOR,R(4,16),70)
d.dal(KURT,R(2,10),R5,[19,17,19,20,17,19,19,20],104,0);d.dal(HEG,R(8,16),R5,[31,32,31,34,32,32,34,36],94,0);d.dal(TROMB,R(12,16),R5,[29,32,34,36],78,0)
d.dob(TAIKO,R(0,16),[(0,106),(.75,58),(1.5,76),(2,94),(2.75,60),(3.5,78)]);d.dob(USTD,R(4,16),[(0,96),(2,80)]);d.cin(8,82);d.zar([(VON,(0,12,15,19)),(KURT,(12,19)),(BASS,(0,))],92);D['k1']=d
d=Dal(41,3,['i','i','VII','VII','VI','VI','VII','VII','i','III','iv','i','VI','III','VII','i','iv','VI','VII','i'])
R6=[[(0,1.5,0),(1.5,1.5,2)],[(0,3,0)],[(0,1,0),(1,1,1),(2,1,2)],[(0,3,0)]]
d.osti(CELLO,R(0,20),[0,3,2,3,2,3],92,0,.75);d.osti(VIOLA,R(4,20),[2,3,4,3,4,3],68,12,.7);d.pad(BASS,R(0,20),82,basszus=True);d.pad(VON,R(4,20),58);d.pad(KOR,R(8,20),72)
d.dal(TRB,R(2,10),R6,[12,14,15,15,14,14,12,15],96,0);d.dal(HEG,R(8,20),R6,[31,31,29,27,27,27,29,31,32,32,34,36],92,0);d.dob(TAIKO,R(0,20),[(0,104),(.5,52),(1.5,88),(2,56),(2.5,70)]);d.dob(USTD,R(8,20),[(0,92),(1.5,72)]);d.cin(8,78);d.zar([(VON,(0,7,12,15)),(TRB,(0,7)),(BASS,(0,))],90);D['k2']=d
# ---- utolsó kör: mindent bele
d=Dal(36,4,['i','VII','VI','VII','i','III','iv','V','i','VII','VI','III','iv','VI','VII','i'])
d.osti(VON,R(0,16),[0,2,3,2,4,2,3,2]*2,84,12,.7);d.osti(CELLO,R(0,16),[0,0,0,0]*2,100,0,.75);d.pad(BASS,R(0,16),92,basszus=True);d.pad(KOR,R(0,16),84);d.pad(TRB,R(8,16),70,0)
d.dal(KURT,R(0,8),R5,[24,22,20,22,24,27,24,23],112,0);d.dal(TROMB,R(8,16),R5,[31,29,27,27,29,32,34,36],98,0);d.dal(HEG,R(4,16),R5,[36,39,36,35,36,34,32,34,36,36,38,43],92,0)
d.dob(TAIKO,R(0,16),[(0,116),(.5,62),(1,86),(1.5,66),(2,108),(2.5,66),(3,92),(3.25,64),(3.5,82),(3.75,72)]);d.dob(USTD,R(0,16),[(0,104),(2,92)]);d.har(0,84);d.har(8,84)
for i in(0,4,8,12): d.cin(i,84)
d.zar([(VON,(0,12,15,19,24)),(TROMB,(12,19)),(TRB,(0,7)),(KOR,(12,15,19)),(BASS,(0,))],104);D['u1']=d
d=Dal(43,3,['i','VI','III','VII','i','VI','iv','V','i','VII','VI','VII','III','VII','iv','V','VI','VII','i','i'])
d.osti(VON,R(0,20),[0,3,2,3,4,3]*2,78,0,.7);d.osti(CELLO,R(0,20),[0,None,0,2,None,2],104,0,.85);d.pad(BASS,R(0,20),88,basszus=True);d.pad(KOR,R(4,20),84)
d.dal(KURT,R(0,8),R6,[19,20,19,17,19,20,17,18],110,0);d.dal(TROMB,R(8,20),R6,[24,26,27,26,27,26,24,23,24,26,31,31],98,0);d.dal(HEG,R(8,20),R6,[31,34,32,34,34,34,32,30,32,34,36,36],88,0)
d.dob(TAIKO,R(0,20),[(0,114),(.5,60),(1,72),(1.5,102),(2,76),(2.5,88)]);d.dob(USTD,R(0,20),[(0,100),(1.5,82)]);d.har(0,80)
for i in(0,8,16): d.cin(i,84)
d.zar([(VON,(0,7,12,15,19)),(TROMB,(12,19)),(KOR,(12,15,19)),(BASS,(0,))],102);D['u2']=d
# ---- várostrom, döntő tipp: hajszolt, de hősies
d=Dal(41,4,['i','i','VI','VI','iv','iv','V','V','i','i','VI','VII','iv','VI','V','i'])
d.osti(CELLO,R(0,16),[0,0,3,0,2,0,3,2]*2,96,0,.7);d.osti(VIOLA,R(2,16),[0,None,2,None,3,None,2,None],78,12,.7);d.osti(VON,R(8,16),[3,2,3,4]*4,72,12,.7);d.pad(BASS,R(0,16),84,basszus=True)
d.dal(HEG,R(4,16),R4,[29,32,31,31,31,32,32,34,32,36,35,36],88,0);d.dal(TRB,R(8,16),R4,[12,15,15,14,17,15,14,12],92,0);d.dob(TAIKO,R(0,16),[(0,98),(1,60),(1.5,74),(2.5,86),(3,58),(3.5,76)]);d.dob(USTD,R(8,16),[(0,94),(2.5,78)]);d.cin(8,76);d.zar([(VON,(0,12,15,19)),(BASS,(0,)),(TRB,(0,7))],92);D['o1']=d
d=Dal(36,3,['i','iv','VI','V','i','iv','VI','V','i','III','VI','VII','iv','i','VI','V','i','VI','V','i'])
d.osti(VON,R(0,20),[0,2,3,2,3,2]*2,74,12,.7);d.osti(CELLO,R(0,20),[0,None,0,0,None,0],98,12,.7);d.pad(BASS,R(0,20),84,basszus=True);d.pad(KOR,R(8,20),66)
d.dal(VIOLA,R(2,10),R3,[24,23,24,24,24,26,27,24],100,0);d.dal(HEG,R(8,20),R3,[36,34,36,34,36,36,36,35,36,39,38,36],88,0);d.dob(TAIKO,R(0,20),[(0,100),(1,62),(1.5,80),(2,58),(2.5,70)]);d.dob(USTD,R(8,20),[(0,92)]);d.cin(8,74);d.zar([(VON,(0,12,15,19)),(BASS,(0,)),(KOR,(12,15,19))],92);D['o2']=d
# ---- választás: haditanács a tűznél
d=Dal(36,3,['i','VI','III','VII','iv','i','VI','VII','i','VI','III','VII','iv','v','i','i'][:16]+['VI','VII','i','i'])
R7=[[(0,2,0),(2,1,1)],[(0,1,0),(1,2,-1)],[(0,2,0),(2,1,-1)],[(0,3,0)]]
d.osti(HARFA,R(0,20),[0,2,3,4,5,4],68,12);d.pad(LASSU,R(4,20),44);d.pad(BASS,R(0,20),54,basszus=True);d.dal(CELLO,R(2,12),R7,[19,17,17,19,20,17,15,15,19,17],90,0);d.dal(HEG,R(12,20),R7,[29,26,27,27,27,29,31,24],66,0);d.zar([(HARFA,(12,19,24,27)),(LASSU,(12,15,19))],54);D['v1']=d
d=Dal(38,4,['i','III','IV','i','i','VII','IV','i','III','VII','IV','i','VII','IV','i','i'],DOR)
d.osti(LANT,R(0,16),[0,2,3,4,3,2,3,2],76,12);d.pad(LASSU,R(4,16),44);d.pad(BASS,R(2,16),52,basszus=True);d.dal(FURU,R(2,10),R4,[29,31,31,29,29,31,31,34],70,0);d.dal(VIOLA,R(10,16),R4,[29,27,26,29,31,24],82,0);d.dob(TAIKO,R(4,16),[(0,46),(2,28),(3,34)]);d.zar([(LANT,(12,19,24)),(LASSU,(12,15,19))],54);D['v2']=d
ERO=dict(fo=.5,t1=.42,t2=.42,h1=.48,h2=.48,k1=.54,k2=.54,u1=.6,u2=.6,o1=.54,o2=.54,v1=.4,v2=.4)
if __name__=='__main__':
    ki={}
    for k,d in D.items():
        x=terem(render(d.ev,33.));x=sosfilt(butter(2,34,'high',fs=SR,output='sos'),x);x=np.tanh(x/np.percentile(np.abs(x),99.6)*.8);n=int(1.2*SR);x[-n:]*=np.linspace(1,0,n)**1.5
        rms=np.sqrt((x**2).mean());x=x/np.abs(x).max()*.97;x*=ERO[k]*min(1.25,.2/np.sqrt((x**2).mean()))
        x=np.clip(x,-.98,.98);wavfile.write(f'{W}/{k}.wav',SR,(x*32767).astype(np.int16))
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{W}/{k}.wav','-ac','1','-ar','32000','-b:a','56k',f'{W}/{k}.mp3'],check=True)
        b=open(f'{W}/{k}.mp3','rb').read();ki[k]=base64.b64encode(b).decode()
        q=[round(float(np.sqrt((x[int(i*7.5*SR):int((i+1)*7.5*SR)]**2).mean())),3) for i in range(4)];hi=[e[2] for e in d.ev if e[1] in(CELLO,HEG,VIOLA,KURT,TROMB,OBOA,FURU)]
        print(k,len(d.ev),'hang',len(b)//1024,'KB rms negyedenként',q,'dallam',min(hi),max(hi))
    json.dump(ki,open('/tmp/hang/zenek.json','w'));print(sum(map(len,ki.values()))//1024,'KB base64')
