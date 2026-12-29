#!/usr/bin/env python3
"""Puts a co-driver recorded on record.html into the game for everybody: python3 tools/add-codriver.py <flat-oot-co-driver.json> [name on screen]
Writes voice/own-*.mp3 and voice/own.json. Needs ffmpeg and numpy. Run it again with a newer export to replace the old one."""
import sys, json, base64, pathlib, subprocess, re, io, wave
import numpy as np
here = pathlib.Path(__file__).resolve().parent.parent / 'voice'; o = json.loads(pathlib.Path(sys.argv[1]).read_text()); assert o['game'] == 'flat-oot'
lines = json.loads((here / 'lines.json').read_text()); known = {f'{ev}-{i}': (ev, l['text']) for ev, ls in lines.items() for i, l in enumerate(q for q in ls if q['who'] == 'wally')}
clips = {k: base64.b64decode(v, validate=True) for k, v in o['clips'].items() if k in known}; assert clips, 'nothing in there'
def tight(b, note):
    """Cuts the click of the Stop button and the quiet before it. Pace notes also lose their long gaps, since they are strung together."""
    w = wave.open(io.BytesIO(b)); sr = w.getframerate(); assert w.getnchannels() == 1 and w.getsampwidth() == 2 and 8000 <= sr <= 48000 and w.getnframes() < sr * 15
    d = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768; F = sr // 100; e = np.array([np.sqrt((d[i:i + F] ** 2).mean()) for i in range(0, len(d) - F + 1, F)]); top = e.max(); on = np.flatnonzero(e > top * .045); segs = []
    for i in on:
        if segs and i - segs[-1][1] <= 12: segs[-1][1] = i
        else: segs.append([i, i])
    click = lambda s, gap: s[1] - s[0] < 18 and e[s[0]:s[1] + 1].max() < top * .4 and gap > 22 # a "t" at the end of a word comes sooner than that
    while len(segs) > 1 and click(segs[-1], segs[-1][0] - segs[-2][1]): segs.pop()
    while len(segs) > 1 and click(segs[0], segs[1][0] - segs[0][1]): segs.pop(0)
    segs = [[max(0, a - 3) * F, min(len(d), (z + 8) * F)] for a, z in segs]
    if not note: segs = [[segs[0][0], segs[-1][1]]]
    out = []
    for a, z in segs: # each piece fades in and out, so that the joins are silent
        q = d[a:z].copy(); f = min(len(q) // 4, sr // 125); r = np.linspace(0, 1, f); q[:f] *= r; q[-f:] *= r[::-1]; out.append(q)
    q = np.concatenate(out); q *= .22 / np.sqrt((q ** 2).mean()); return (q * 16384).clip(-32767, 32767).astype('<i2').tobytes(), sr
for f in here.glob('own-*.mp3'): f.unlink()
out = {}
for k, wav in clips.items():
    ev, text = known[k]; pcm, sr = tight(wav, ev[0] == '_'); fx = ('atempo=1.12,' if ev[0] == '_' else '') + 'volume=2,alimiter=limit=0.9:level=false'; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0', '-af', fx, '-ar', '32000', '-ac', '1', '-b:a', '64k', str(here / f'own-{k}.mp3')], input=pcm, check=True); out.setdefault(ev, []).append({'who': 'own', 'id': f'own-{k}', 'text': text})
(here / 'own.json').write_text(json.dumps({'name': re.sub(r"[^\w .'-]", '', sys.argv[2] if len(sys.argv) > 2 else o.get('name', ''))[:14] or 'Me', 'lines': out}, indent=0)); print(len(clips), 'of', len(known), 'lines added')
