# Mix VO + SFX + music, loudness-normalised to -14 LUFS (ffmpeg loudnorm, 2 passes) -> assets/audio/mix.wav
import subprocess, json, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SR = 44100
def load(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()
vo = load(f"{R}/vo/vo.wav"); DUR = len(vo) / SR + 0.35
N = int(DUR * SR); out = np.zeros(N, np.float32)
out[:len(vo)] += vo
A = lambda n: load(f"{R}/assets/audio/raw/{n}.mp3")
def add(sig, t, db=0.0, dur=None, fade=0.05):
    s = sig[: int(dur * SR)].copy() if dur else sig.copy()
    f = int(fade * SR); 
    if f and len(s) > 2 * f: s[-f:] *= np.linspace(1, 0, f)
    i = int(t * SR); e = min(N, i + len(s)); out[i:e] += s[: e - i] * 10 ** (db / 20)
S = {n: A(n) for n in ["drone", "pops", "night", "surf", "march", "bang", "whoosh", "chute", "ramp", "speakers"]}
import json as _j
SETS = _j.load(open(f"{R}/tools/sets.json")) + [[DUR, "end"]]
def amb(sig, a, e, db):
    l = np.tile(sig, int(np.ceil((e - a) * SR / len(sig))) + 1); add(l[: int((e - a) * SR)], a, db, None, 0.12)
AMB = {"cabin": ("drone", -17), "sky": ("drone", -21), "woods": ("night", -21), "beach": ("surf", -19)}
for (t0, st), (t1, _) in zip(SETS[:-1], SETS[1:]):
    if st in AMB: n, db = AMB[st]; amb(S[n], t0, t1, db if not (st == "woods" and t0 >= 58) else -30)
for t in [0.45, 10.9, 26.55]: add(S["whoosh"], t, -6)
for t in [2.3, 27.3]: add(S["chute"], t, -7)
add(S["pops"], 24.8, -5, 1.4); add(S["pops"], 25.45, -6, 0.8)
add(S["pops"], 42.1, -6, 1.1); add(S["pops"], 43.2, -6, 0.6)
add(S["speakers"], 44.71, -8, 3.0, 0.4)
add(S["march"], 48.4, -9, 1.4, 0.3); add(S["march"], 49.86, -7, 2.4, 0.4)
add(S["ramp"], 14.55, -6); add(S["ramp"], 53.35, -5)
add(S["bang"], 61.6, -3, min(len(S["bang"]) / SR, DUR - 61.65), 0.3)
mp = f"{R}/assets/audio/raw/music.mp3"
if os.path.exists(mp):
    m = A("music")[: N]; env = np.ones(len(m), np.float32) * 10 ** (-19 / 20)
    k = int(0.5 * SR); env[-k:] *= np.linspace(1, 0, k) if len(env) >= N else 1
    out[: len(m)] += m * env
tmp = f"{R}/assets/audio/premix.wav"
(np.clip(out, -1, 1) * 32767).astype(np.int16).tofile(tmp + ".raw")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", tmp + ".raw", tmp], check=True); os.remove(tmp + ".raw")
st = subprocess.run(["ffmpeg", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
j = json.loads(st[st.rindex("{"):])
af = f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
mid = f"{R}/assets/audio/mid.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", af, "-ar", "48000", "-ac", "2", mid], check=True)
for _ in range(3):  # trim the residual offset with gain + true-peak limiter
    m = subprocess.run(["ffmpeg", "-i", mid, "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr; mi = float(json.loads(m[m.rindex("{"):])["input_i"])
    if abs(mi + 14) < 0.15: break
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mid, "-af", f"volume={-14 - mi + 0.05}dB,alimiter=limit=0.89:level=false", mid + ".t.wav"], check=True); os.replace(mid + ".t.wav", mid)
os.replace(mid, f"{R}/assets/audio/mix.wav")
chk = subprocess.run(["ffmpeg", "-i", f"{R}/assets/audio/mix.wav", "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
c = json.loads(chk[chk.rindex("{"):]); print("mix LUFS", c["input_i"], "TP", c["input_tp"], "dur", round(DUR, 2))
