"""Concatenate VO lines with pauses into ../assets/vo.wav; write timing.json (lines + per-word times for captions)."""
import json, re, difflib, subprocess
from pathlib import Path
import numpy as np, soundfile as sf
HERE = Path(__file__).parent
lines = json.loads((HERE / "script.json").read_text())["lines"]
SR = 48000
LEAD = 0.6
gap_same, gap_scene = 0.35, 0.8
audio, timing, t = [np.zeros(int(LEAD * SR), np.float32)], [], LEAD
prev_scene = None
for ln in lines:
    if prev_scene is not None:
        g = gap_same if ln["scene"] == prev_scene else gap_scene
        audio.append(np.zeros(int(g * SR), np.float32)); t += g
    a, sr = sf.read(HERE / "lines" / f"{ln['id']}.wav", dtype="float32")
    assert sr == SR, sr
    # trim leading/trailing silence
    nz = np.flatnonzero(np.abs(a) > 0.01)
    a = a[max(0, nz[0] - int(0.03 * SR)): nz[-1] + int(0.08 * SR)]
    timing.append({"id": ln["id"], "scene": ln["scene"], "text": ln["text"], "start": round(t, 3), "end": round(t + len(a) / SR, 3)})
    audio.append(a); t += len(a) / SR
    prev_scene = ln["scene"]
audio.append(np.zeros(int(1.5 * SR), np.float32))
out = HERE.parent / "assets" / "vo.wav"
out.parent.mkdir(exist_ok=True)
sf.write(out, np.concatenate(audio), SR)

# Word times: whisper on each line, aligned to the script's own words (captions show the script spelling).
import mlx_whisper
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
for ln in timing:
    seg = HERE / "lines" / f"{ln['id']}.wav"
    a, _ = sf.read(seg, dtype="float32")
    nz = np.flatnonzero(np.abs(a) > 0.01); off = max(0, nz[0] - int(0.03 * SR)) / SR
    res = mlx_whisper.transcribe(str(seg), path_or_hf_repo="mlx-community/whisper-large-v3-turbo", word_timestamps=True)
    heard = [w for s in res["segments"] for w in s.get("words", [])]
    script = ln["text"].split()
    sm = difflib.SequenceMatcher(None, [norm(w) for w in script], [norm(w["word"]) for w in heard])
    times = [None] * len(script)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            h = heard[blk.b + k]; times[blk.a + k] = (h["start"], h["end"])
    # interpolate gaps by character count
    dur = ln["end"] - ln["start"]
    known = [i for i, x in enumerate(times) if x]
    for i in range(len(script)):
        if times[i] is None:
            lo = max([k for k in known if k < i], default=None); hi = min([k for k in known if k > i], default=None)
            a0 = times[lo][1] if lo is not None else off
            b0 = times[hi][0] if hi is not None else off + dur
            span = [j for j in range(len(script)) if (lo is None or j > lo) and (hi is None or j < hi)]
            k = span.index(i); step = (b0 - a0) / len(span)
            times[i] = (a0 + k * step, a0 + (k + 1) * step)
    ln["words"] = [{"text": w, "start": round(ln["start"] + s - off, 3), "end": round(ln["start"] + e - off, 3)} for w, (s, e) in zip(script, times)]
(HERE / "timing.json").write_text(json.dumps({"duration": round(t + 1.5, 3), "lines": timing}, indent=1))
print("total", round(t + 1.5, 2), "s")
for ln in timing: print(ln["id"], ln["start"], ln["end"])
