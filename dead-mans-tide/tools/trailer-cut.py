#!/usr/bin/env python3
"""Cuts the trailer: joins the scenes filmed by tools/trailer.mjs with short dissolves and mixes the narration, the crew, the
noises and the music. Same needs as make-voices.py:  python3 tools/trailer-cut.py <film folder> <folder with the Kokoro models> <out.mp4> [short]"""
import sys, json, hashlib, subprocess, pathlib, importlib.util, re
import numpy as np
film, models, out = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3]; here = pathlib.Path(__file__).resolve().parent.parent; SR = 44100; short = 'short' in sys.argv; X = .14 if short else .35
plan = json.loads(subprocess.run(['node', str(here / 'tools/trailer.mjs'), 'plan', *(['short'] if short else [])], capture_output=True, text=True).stdout); order = [q['id'] for q in plan]; sc = [{**json.loads((film / f"{q['id']}.json").read_text()), **q} for q in plan]
def load(p, raw=None):
    a = ['-f', 's16le', '-ar', '32000', '-ac', '1'] if raw else []; b = subprocess.run(['ffmpeg', '-loglevel', 'error', *a, '-i', str(p), '-f', 's16le', '-ar', str(SR), '-ac', '2', '-'], capture_output=True, check=True).stdout; return np.frombuffer(b, np.int16).reshape(-1, 2).astype(np.float32) / 32768
t, at = 0., []
for s in sc: at.append(t); t += s['secs'] - X
total = t + X; N = int((total + .5) * SR); sfx, voice, music = (np.zeros((N, 2), np.float32) for _ in range(3)); duck = np.ones(N, np.float32)
def put(bus, a, t, g=1., pan=0.):
    i = int(t * SR); a = a[max(0, -i):]; i = max(0, i); a = a[:max(0, N - i)]
    if len(a): bus[i:i + len(a)] += a * g * np.array([min(1, 1 - pan), min(1, 1 + pan)], np.float32)
# Narration, recorded once in the same voices as the game
src = (here / 'tools/make-voices.py').read_text().split("lines, n = ")[0]; args, sys.argv = sys.argv, ['x', models]; ns = {'__file__': str(here / 'tools/make-voices.py')}; exec(compile(src, 'voices', 'exec'), ns); busy = []
for s, a0 in zip(sc, at):
    for j, (dt, who, text) in enumerate(s['say']):
        f = film / f"say-{hashlib.md5((who + text).encode()).hexdigest()[:10]}.mp3"
        if not f.exists(): _, style, lang, speed, pitch, extra = ns['CAST'][who]; a, rate = ns['k'].create(text, voice=style.astype(np.float32), speed=speed, lang=lang); ns['save'](a, rate, f, pitch, extra)
        a = load(f); put(voice, a, a0 + dt, 1.12); busy.append((a0 + dt - .25, a0 + dt + len(a) / SR + .3)); i, e = int((a0 + dt - .15) * SR), int((a0 + dt) * SR) + len(a); duck[max(0, i):e] = .42
cache = {}
for s, a0 in zip(sc, at):
    shown = -9
    for e in s['log']:
        T = a0 + e['t']
        if 'v' in e:
            f = here / 'voice' / (e['v'] + '.mp3')
            if not f.exists(): continue
            a = load(f); L = len(a) / SR
            if e.get('mob'): put(sfx, a, T, .16); continue
            if T < shown or e['t'] + L > s['secs'] + 1.2 or any(T < b1 and T + L > b0 for b0, b1 in busy): continue
            put(voice, a, T, .8); shown = T + L + .2; i = int(T * SR); duck[i:i + len(a)] = np.minimum(duck[i:i + len(a)], .55)
        else:
            k = (e['n'], round(e['r'], 2))
            if k not in cache:
                p = film / f"sfx-{e['n']}.raw"
                if not p.exists(): continue
                b = load(p, True); n = int(len(b) / e['r']); idx = np.linspace(0, len(b) - 1, max(1, n)); lo = idx.astype(int); cache[k] = b[lo] + (b[np.minimum(lo + 1, len(b) - 1)] - b[lo]) * (idx - lo)[:, None]
            put(sfx, cache[k], T + e.get('w', 0), e['g'] * .62 * (1 - .5 * min(1, e.get('f', 0))), max(-.7, min(.7, e.get('p', 0))))
sea, wind = load(film / 'sfx-waves.raw', True), load(film / 'sfx-wind.raw', True)
for bed, lvl in ((sea, .16), (wind, .05)):
    for i in range(int(total // (len(bed) / SR * .85)) + 1): f = np.minimum(1, np.minimum(np.arange(len(bed)), np.arange(len(bed))[::-1]) / (len(bed) * .15))[:, None]; put(sfx, bed * f, i * len(bed) / SR * .85, lvl)
for s, a0 in zip(sc, at):
    if s['id'] in ('tempest', 'capsize'): put(sfx, np.tile(wind, (3, 1))[:int(s['secs'] * SR)], a0, .42); put(sfx, np.tile(sea, (2, 1))[:int(s['secs'] * SR)], a0, .34)
# Music: the shanty and the drums keep their own time underneath, and each scene fades up the one it wants
sh, dr = load(here / 'voice/shanty.mp3'), load(film / 'sfx-drums.raw', True); B = dict(shanty=np.tile(sh, (int(N / len(sh)) + 1, 1))[:N], drums=np.tile(dr, (int(N / len(dr)) + 1, 1))[:N]); want = {k: np.zeros(N, np.float32) for k in B}
for s, a0 in zip(sc, at):
    i, e = int(a0 * SR), int((a0 + s['secs']) * SR); lv = dict(shanty=dict(shanty=.8), drums=dict(drums=.62), low=dict(drums=.3))[s['music']]
    for k in B: want[k][i:e] = lv.get(k, 0)
want['shanty'][:int(3.6 * SR)] = .5 if short else .22
if short:
    for i in range(1, len(sc) - 1): want['shanty'][int(at[i] * SR):int((at[i] + sc[i]['secs']) * SR)] = 0; want['drums'][int(at[i] * SR):int((at[i] + sc[i]['secs']) * SR)] = .7
w = int(.7 * SR); ker = np.hanning(w); ker /= ker.sum(); from_fft = lambda a: np.convolve(a[::64], ker[::64] / ker[::64].sum(), 'same').repeat(64)[:N]
smooth = lambda a: np.pad(from_fft(a), (0, max(0, N - len(from_fft(a)))), 'edge')
for k in B: music += B[k] * smooth(want[k])[:, None]
mix = music * smooth(duck)[:, None] * .85 + sfx * (.55 + .45 * smooth(duck))[:, None] + voice * 1.15; mix = np.tanh(mix * 1.05); end = int((.6 if short else 1.6) * SR); k = int(total * SR); mix = mix[:k]; mix[-end:] *= np.linspace(1, 0, end)[:, None]; (film / 'mix.raw').write_bytes((mix * 32000).astype(np.int16).tobytes())
# Picture: a dissolve between scenes, a fade in and a fade out
f, last = [], '0:v'
for i in range(1, len(sc)): f.append(f'[{last}][{i}:v]xfade=transition={"fadeblack" if not short and sc[i]["id"] in ("volcano", "tempest", "end") else "fade"}:duration={X}:offset={at[i]:.3f}[v{i}]'); last = f'v{i}'
f.append(f'[{last}]fade=t=in:d={.15 if short else 1.1},fade=t=out:st={total - (.5 if short else 1.3):.2f}:d={.5 if short else 1.3},hqdn3d=1.6:1.4:5:5,format=yuv420p[v]')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *sum([['-i', str(film / f'{k}.mp4')] for k in order], []), '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', str(film / 'mix.raw'), '-filter_complex', ';'.join(f), '-map', '[v]', '-map', f'{len(sc)}:a', '-af', 'loudnorm=I=-15:TP=-1.5', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21' if short else '28', '-maxrate', '6500k' if short else '1700k', '-bufsize', '13000k' if short else '3400k', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-movflags', '+faststart', '-shortest', out], check=True); print('trailer', round(total, 1), 'seconds')
