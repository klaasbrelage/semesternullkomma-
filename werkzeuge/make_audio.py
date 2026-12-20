import json, io, wave, re, time, sys, warnings, subprocess
warnings.filterwarnings("ignore")
import numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig
V={"L":"voices/voice-de-kerstin-low/de-kerstin-low.onnx",
   "J":"voices/voice-de-thorsten-low/de-thorsten-low.onnx",
   "M":"voices/voice-de-ramona-low/de-ramona-low.onnx"}
cfg={"L":SynthesisConfig(length_scale=1.0,noise_scale=0.55,noise_w_scale=1.0),
     "J":SynthesisConfig(length_scale=0.98,noise_scale=0.42,noise_w_scale=0.9),
     "M":SynthesisConfig(length_scale=1.03,noise_scale=0.4,noise_w_scale=0.85)}
voices={k:PiperVoice.load(p) for k,p in V.items()}
_orig=PiperVoice.phonemize
def _fix(self,text):
    out=[]
    for sent in _orig(self,text):
        r=[]
        for p in sent:
            if p=='\u0327' and r and r[-1]=='c': r[-1]='\u00e7'; continue
            if p not in self.config.phoneme_id_map: continue
            r.append(p)
        out.append(r)
    return out
PiperVoice.phonemize=_fix
SR=voices["L"].config.sample_rate
assert all(v.config.sample_rate==SR for v in voices.values())
def norm(t):
    reps=[("z. B.","zum Beispiel"),("BaPsy-DGPs","BaPsy, D G P s"),("ECTS-Punkte","E C T S Punkte"),("ECTS","E C T S"),
          ("15. Juli","fünfzehnten Juli"),("1. September","ersten September"),(" A und O"," A und O"),("KI-","K I "),("KI ","K I "),(" KI."," K I."),
          ("t-Test","T-Test"),("Break-even-Point","Break-Even-Point"),("ERP-Systeme","E R P Systeme"),("MBA","M B A"),("BWL","B W L"),("VWL","V W L"),("GmbH","G m b H"),("IT-","I T "),("IT ","I T "),("IT,","I T,"),("IT.","I T."),("p-Wert","P-Wert"),("p-Werte","P-Werte"),("EEG","E E G"),("MPU","M P U"),("SPSS","S P S S"),("TMS","T M S"),("PJ","P J"),("DNA","D N A"),("hochschulstart.de","hochschulstart punkt de")]
    for a,b in reps: t=t.replace(a,b)
    return t
# Jünger & motivierter: Tonhöhe leicht anheben, Tempo leicht erhöhen (ffmpeg rubberband)
YOUNG={"L":(1.11,0.98),"J":(1.06,0.98),"M":(1.06,0.97)}
def young(k,a):
    p,t=YOUNG[k]
    proc=subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-f","s16le","-ar",str(SR),"-ac","1","-i","pipe:0",
        "-af",f"rubberband=pitch={p}:tempo={t}:pitchq=quality:formant=shifted","-f","s16le","-ar",str(SR),"-ac","1","pipe:1"],
        input=a.tobytes(),capture_output=True,check=True)
    return np.frombuffer(proc.stdout,dtype=np.int16)
def cheer(k,t):
    # Erzählerin (Lena): Aussagesätze als Ausruf -> fröhlichere Betonung
    if k!="L": return t
    return re.sub(r'(?<![0-9])\.(\s|$)', r'!\1', t)
def synth(k,text):
    text=cheer(k,text)
    buf=io.BytesIO()
    with wave.open(buf,"wb") as w: voices[k].synthesize_wav(norm(text),w,syn_config=cfg[k])
    buf.seek(0)
    with wave.open(buf,"rb") as r: return young(k,np.frombuffer(r.readframes(r.getnframes()),dtype=np.int16))
OUT=sys.argv[2]
chapters=json.load(open(sys.argv[1]))
gap_line=np.zeros(int(SR*0.42),np.int16); gap_ch=np.zeros(int(SR*1.3),np.int16)
out=[]; n=0; times=[]; t0=time.time()
for ci,c in enumerate(chapters):
    if ci: out.append(gap_ch); n+=len(gap_ch)
    ct=[]
    for li,l in enumerate(c["lines"]):
        ct.append(round(n/SR,2))
        a=synth(l["s"],l["t"]); out.append(a); n+=len(a)
        out.append(gap_line); n+=len(gap_line)
    times.append(ct)
    print(ci+1, c["title"], f"{n/SR/60:.1f} min", f"({time.time()-t0:.0f}s)", flush=True)
audio=np.concatenate(out)
with wave.open(OUT+".wav","wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(audio.tobytes())
json.dump({"times":times,"duration":round(n/SR,2)},open(OUT+".json","w"))
print("done", n/SR/60, "min")
