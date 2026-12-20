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
S = {n: A(n) for n in ["squeak", "spit", "pump", "boing", "plane", "click", "speakers", "boom", "splash", "deflate", "kick", "whoosh", "birds"]}
for t in [0.35, 1.0, 11.4, 11.8, 23.25]: add(S["squeak"], t, -8, 1.2)
add(S["spit"], 5.2, -4)
add(S["pump"], 9.65, -9, 1.5)
add(S["splash"], 19.89, -3); add(S["boom"], 19.89, -12)
add(S["kick"], 22.26, -5); add(S["kick"], 24.52, -2)
add(S["boing"], 24.75, -4)
add(S["plane"], 27.58, -8, 3.2, 0.6)
add(S["click"], 30.06, -4, 0.45); add(S["click"], 30.61, -4, 0.45)
for t in [30.83, 32.93, 34.98, 36.48, 37.77]: add(S["whoosh"], t, -10, 0.7)
add(S["speakers"], 40.69, -9, 5.18, 0.6)
for t in [48.45, 48.93, 49.56, 49.68, 49.8, 49.95]: add(S["boom"], t, -1 if t < 49.6 else -7)
for t in [52.95, 53.3, 53.7]: add(S["boom"], t, -16)
add(S["deflate"], 59.01, -3, min(len(S["deflate"]) / SR, DUR - 59.05), 0.3)
b = S["birds"]; bl = np.tile(b, int(np.ceil(DUR * SR / len(b))) + 1)
for a, e in [(0, 30.83), (37.77, 40.69), (45.87, DUR)]: add(bl[: int((e - a) * SR)], a, -24, None, 0.3)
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
