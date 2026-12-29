#!/usr/bin/env python3
"""Records every line in tools/script.txt as mp3s in voice/, and writes voice/lines.json.
Needs ffmpeg, `pip install kokoro-onnx soundfile`, and the two Kokoro model files (Apache licence) from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 in the folder given:
  python3 tools/make-voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> [only=event,event] [part=0/3]
part=0/3, 1/3 and 2/3 can run at the same time. Run once more with only=none afterwards to write lines.json."""
import sys, json, subprocess, pathlib, collections, tempfile, os
import numpy as np, soundfile as sf, onnxruntime as ort
from kokoro_onnx import Kokoro
here = pathlib.Path(__file__).resolve().parent.parent; out = here / 'voice'; src = pathlib.Path(sys.argv[1])
opt = dict(a.split('=') for a in sys.argv[2:]); only = opt.get('only', '').split(',') if opt.get('only') else []
part, parts = map(int, opt.get('part', '0/1').split('/'))
so = ort.SessionOptions(); so.intra_op_num_threads = max(1, (os.cpu_count() or 4) // parts)
k = Kokoro.from_session(ort.InferenceSession(str(src / 'kokoro-v1.0.onnx'), so, providers=['CPUExecutionProvider']), str(src / 'voices-v1.0.bin'))
S = lambda **v: sum(k.get_voice_style(n) * w for n, w in v.items())
# who: voice mix, speed, pitch
CAST = {'morag': (S(bf_emma=.6, af_kore=.4), 1.12, .98), 'wally': (S(bm_daniel=.55, am_puck=.45), 1.14, 1.0)}
tmp = tempfile.mktemp('.wav'); lines, n, j = collections.defaultdict(list), collections.Counter(), 0
for row in (here / 'tools/script.txt').read_text().splitlines():
    if not row or row[0] == '#': continue
    ev, who, text = row.split('|')
    for w in (list(CAST) if who == 'both' else [who]):
        i = n[ev, w]; n[ev, w] += 1; f = out / f'{w}-{ev}-{i}.mp3'; j += 1
        if (not only or ev in only) and j % parts == part:
            style, speed, pitch = CAST[w]
            a, rate = k.create(text, voice=style.astype(np.float32), speed=speed * (1.08 if ev[0] == '_' else 1), lang='en-gb-scotland')
            sf.write(tmp, a, rate)
            # trimmed tight at both ends, so that notes can be strung together
            trim = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse'
            fx = f'asetrate={int(rate*pitch)},aresample=44100,atempo={1/pitch:.4f},highpass=f=170,lowpass=f=6500,equalizer=f=2400:t=q:w=1:g=4,acompressor=threshold=-22dB:ratio=5:makeup=4,{trim},volume=1.3,alimiter=limit=0.9,aresample=32000'
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', fx, '-ac', '1', '-b:a', '48k', str(f)], check=True); print(f.name, flush=True)
        lines[ev].append({'who': w, 'id': f'{w}-{ev}-{i}', 'text': text})
if part == 0: (out / 'lines.json').write_text(json.dumps(lines, indent=0))
