# Assemble the voice-over: trim each paragraph, concat, speed up with atempo, and write word timings.
import json, subprocess, sys, os
sys.path.insert(0, os.path.dirname(__file__)); from words_src import P
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = float(sys.argv[1]) if len(sys.argv) > 1 else 1.33
paras = [p.split() for p in open(os.path.join(ROOT, "script.txt"), encoding="utf8").read().split("\n\n") if p.strip()]
dur = lambda f: float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f],capture_output=True,text=True).stdout)
W, off, lst = [], 0.0, []
for i, (words, tim) in enumerate(zip(paras, P)):
    src = os.path.join(ROOT, f"vo/p{i+1}.mp3"); dst = os.path.join(ROOT, f"vo/s{i+1}.wav")
    lead = 0.04 if i == 0 else 0.0
    end = min(tim[-1][1] + 0.12, dur(src))
    subprocess.run(["ffmpeg","-v","error","-y","-i",src,"-ss",str(lead),"-to",str(end),"-ac","1","-ar","44100","-af","afade=t=out:st=%f:d=0.04"%(end-lead-0.04),dst],check=True)
    for w,(s,e) in zip(words, tim): W.append({"w": w, "s": round((off + s - lead) / A, 3), "e": round((off + e - lead) / A, 3)})
    off += dur(dst); lst.append(f"file '{dst}'")
open(os.path.join(ROOT,"vo/list.txt"),"w").write("\n".join(lst))
subprocess.run(["ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",os.path.join(ROOT,"vo/list.txt"),"-c","pcm_s16le",os.path.join(ROOT,"vo/vo_raw.wav")],check=True)
subprocess.run(["ffmpeg","-v","error","-y","-i",os.path.join(ROOT,"vo/vo_raw.wav"),"-af",f"atempo={A}",os.path.join(ROOT,"vo/vo.wav")],check=True)
for w in W: w["s"] = max(0, w["s"])
json.dump(W, open(os.path.join(ROOT,"vo/vo.words.json"),"w"), ensure_ascii=False)
d = dur(os.path.join(ROOT,"vo/vo.wav"))
print("raw", round(off,2), "final", round(d,2), "words", len(W), "wpm", round(len(W)/(W[-1]["e"]-W[0]["s"])*60))
