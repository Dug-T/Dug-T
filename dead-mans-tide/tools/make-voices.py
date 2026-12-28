#!/usr/bin/env python3
"""Records every line in tools/script.txt and the shanty, as mp3s in voice/, and writes voice/lines.json.
Needs ffmpeg, `pip install kokoro-onnx soundfile pyworld`, and the two Kokoro model files (Apache licence) from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 in the folder given:
  python3 tools/make-voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> [only these events...]"""
import sys, json, subprocess, pathlib, collections
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
here = pathlib.Path(__file__).resolve().parent.parent; out = here / 'voice'; src = pathlib.Path(sys.argv[1]); only = sys.argv[2:]
k = Kokoro(str(src / 'kokoro-v1.0.onnx'), str(src / 'voices-v1.0.bin'))
S = lambda **v: sum(k.get_voice_style(n) * w for n, w in v.items())
SC, GB, US = 'en-gb-scotland', 'en-gb', 'en-us'
GRIT = 'asoftclip=type=tanh:threshold=0.55,'
# who: name on screen, voice mix, accent, speed, pitch, extra filters
CAST = {
  'capm':   ('Captain Haggart',   S(bm_george=.6, am_fenrir=.4), SC, 1.02, .92, GRIT),
  'capf':   ('Captain Blackwater', S(bf_emma=.6, af_kore=.4),     SC, 1.04, .97, ''),
  'wally':  ('Wallyman',          S(bm_daniel=.55, am_puck=.45), SC, 1.06, 1.0, ''),
  'mate':   ('Mr Gullet',         S(am_santa=.65, bm_lewis=.35), SC, 1.05, .93, GRIT),
  'bosun':  ('Stumpy',            S(bm_lewis=.55, am_onyx=.45),  SC, 1.08, .88, GRIT),
  'gunner': ('Big Agnes',         S(af_nova=.5, bf_isabella=.5), SC, 1.08, .88, GRIT),
  'lookout': ('Wee Pip',          S(bm_fable=.5, am_puck=.5),    SC, 1.10, 1.14, ''),
  'parrot': ('Admiral Biscuit',   S(af_sky=.5, af_jessica=.5),   US, 1.00, 1.55, 'tremolo=f=38:d=0.55,highpass=f=500,'),
  'foe1':   ('Rival pirate',      S(am_fenrir=.7, bm_daniel=.3), SC, 1.12, .95, GRIT),
  'foe2':   ('Rival pirate',      S(bm_daniel=.6, am_adam=.4),   GB, 1.12, 1.04, GRIT),
  'foe3':   ('Rival pirate',      S(am_onyx=.7, am_santa=.3),    SC, 1.10, .84, GRIT),
  'lord':   ('Pirate lord',       S(bm_george=.4, am_onyx=.6),   GB, .96, .88, GRIT),
  'ghost':  ('Ezekiel Moan',      S(bm_lewis=.5, am_onyx=.5), GB, .9, .9, 'vibrato=f=5:d=0.25,aecho=0.85:0.6:80|170:0.3|0.2,'),
  'boss':   ('Mordecai Bile',     S(am_onyx=.6, am_michael=.4),  GB, .94, .8, GRIT + 'aecho=0.9:0.5:60:0.12,'),
}
def save(a, rate, path, pitch, extra):
    sf.write('/tmp/_line.wav', a, rate)
    f = f'asetrate={int(rate*pitch)},aresample=44100,atempo={max(.5, min(2, 1/pitch ** .8)):.4f},{extra}equalizer=f=2600:t=q:w=1:g=3,acompressor=threshold=-20dB:ratio=4:makeup=3,silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-15:TP=-1.5,aresample=32000'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/_line.wav', '-af', f, '-ac', '1', '-b:a', '48k', str(path)], check=True)
lines, n = collections.defaultdict(list), collections.Counter()
for row in (here / 'tools/script.txt').read_text().splitlines():
    if not row or row[0] == '#': continue
    ev, who, text = row.split('|')
    i = n[ev, who]; n[ev, who] += 1
    lines[ev].append({'who': who, 'id': f'{ev}-{who}-{i}', 'text': text})
    if only and ev not in only and f'{ev}:{who}' not in only: continue
    for w in (['capm', 'capf', 'wally'] if who == 'cap' else [who]):
        _, style, lang, speed, pitch, extra = CAST[w]
        a, rate = k.create(text, voice=style.astype(np.float32), speed=speed, lang=lang)
        save(a, rate, out / f'{ev}-{w}-{i}.mp3', pitch, extra); print(ev, w, i, flush=True)
(out / 'lines.json').write_text(json.dumps({'cast': {w: c[0] for w, c in CAST.items()}, 'lines': lines}, indent=0))
