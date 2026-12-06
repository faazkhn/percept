"""Render the Percept VO in the owner's cloned voice (Qwen3-TTS 1.7B Base, mlx-audio), best of N takes by Whisper match.
  ~/Downloads/TunnelVerse-CII/.venv/bin/python render.py
Writes raw/<id>.wav; then energize.py (clonedvoice venv) makes lines/<id>.wav."""
import difflib, json, re, zlib, sys
from pathlib import Path
import mlx.core as mx, mlx_whisper, numpy as np, soundfile as sf
from mlx_audio.tts.utils import load_model
from num2words import num2words

HERE = Path(__file__).parent
REF = Path.home() / "Documents/clonedvoice/reference-faaz-energetic.wav"
ASR = "mlx-community/whisper-large-v3-turbo"
TAKES = 3

def words(t):
    t = re.sub(r"\d+", lambda m: " " + num2words(int(m.group())) + " ", t.lower())
    return re.sub(r"[^a-z ]", " ", t.replace("-", " ")).split()

ref_text_file = HERE / "ref_text.txt"
if not ref_text_file.exists():
    ref_text_file.write_text(mlx_whisper.transcribe(str(REF), path_or_hf_repo=ASR)["text"].strip())
REF_TEXT = ref_text_file.read_text()
print("ref:", REF_TEXT, flush=True)

model = load_model("mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit")
lines = json.loads((HERE / "script.json").read_text())["lines"]
only = set(sys.argv[1:])
(HERE / "raw").mkdir(exist_ok=True)
report = {}
for ln in lines:
    if only and ln["id"] not in only:
        continue
    dst = HERE / "raw" / f"{ln['id']}.wav"
    best = None
    for take in range(TAKES):
        mx.random.seed(zlib.crc32(f"{ln['id']}:{take}".encode()))
        res = list(model.generate(text=ln["text"], ref_audio=str(REF), ref_text=REF_TEXT, lang_code="english"))
        a = np.concatenate([np.array(r.audio) for r in res]).astype(np.float32)
        sr = res[0].sample_rate
        tmp = HERE / "raw" / f"_take.wav"
        sf.write(tmp, a, sr)
        heard = mlx_whisper.transcribe(str(tmp), path_or_hf_repo=ASR)["text"]
        score = difflib.SequenceMatcher(None, words(ln["text"]), words(heard)).ratio()
        dur = len(a) / sr
        # penalise takes that run long (rambling) relative to ~2.6 words/s
        pace = len(ln["text"].split()) / dur
        key = score - max(0, 2.2 - pace) * 0.2
        print(f"{ln['id']} take {take}: match {score:.3f} pace {pace:.2f} w/s {dur:.1f}s", flush=True)
        if best is None or key > best[0]:
            best = (key, a, sr, score, heard)
        if score > 0.97 and pace > 2.3:
            break
    sf.write(dst, best[1], best[2])
    report[ln["id"]] = {"match": best[3], "heard": best[4]}
    (HERE / "raw" / "_take.wav").unlink(missing_ok=True)
(HERE / "report.json").write_text(json.dumps(report, indent=2))
print("done", flush=True)
