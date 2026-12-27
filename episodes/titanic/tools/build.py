# fills src/index.tpl with the word timings + duration -> index.html
import json, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
W = json.loads((R / "vo/vo.words.json").read_text())
import wave
with wave.open(str(R / "vo/vo.wav")) as w: dur = w.getnframes() / w.getframerate()
DUR = round(dur + 0.35, 2)
s = (R / "src/index.tpl").read_text().replace("__WORDS__", json.dumps(W)).replace("__DUR__", str(DUR))
(R / "index.html").write_text(s); print("index.html DUR", DUR)
