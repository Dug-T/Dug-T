#!/usr/bin/env python3
"""Cuts the trailer: python3 tools/trailer-cut.py <folder filmed by tools/trailer.mjs> <out.mp4>
Joins the scenes on the beat, adds the words, makes the music (drums, guitars and bagpipes, all worked out here), and mixes in the game's own noises
and the co-driver's recorded lines from voice/own-*.mp3. Needs ffmpeg, numpy and node. For the upright film run it with UP=1 set, on the folder that was filmed that way."""
import sys, json, subprocess, pathlib, wave
import numpy as np
here = pathlib.Path(__file__).resolve().parent.parent; src = pathlib.Path(sys.argv[1]); out = sys.argv[2]; SR = 44100; BEAT = .4; BAR = 1.6
# scene, seconds used (whole beats), words on screen [text, small text, from, to], the co-driver's lines [clip, when, loudness]
CUT = [
  ('grid', 3.2, [], [('three-0', .45, 1), ('two-0', 1.25, 1), ('one-0', 2.05, 1), ('go-0', 2.95, 1.1)]),
  ('launch', 2.8, [], []),
  ('jump', 3.6, [('FLAT OOT', 'A daft Scottish rally game', .9, 3.6, 'logo')], [('air-0', 1.5, 1)]),
  ('shore', 3.2, [('Seven stages', 'And a new one every day', .3, 3.1)], [('start-1', .15, 1)]),
  ('ford', 2.4, [], []),
  ('sheep', 2.4, [('Sheep', "They're fine", .3, 2.3)], [('sheep-1', 1.15, 1)]),
  ('mirk', 3.2, [('Night', '', .5, 3.1)], []),
  ('storm', 3.6, [('Rain', 'And night. At the same time', .3, 3.4)], []),
  ('snell', 2.8, [('Snow', '', .3, 2.6)], [('drift-0', .95, 1)]),
  ('dancers', 4.0, [('The Merry Dancers', '', .6, 3.8)], [('air-1', 1.9, 1)]),
  ('notes', 3.2, [("A co-driver who won't wheesht", '', .3, 3.0, 'low')], [('_L4-0', .1, 1), ('_ford-0', 1.15, 1), ('_R4-0', 2.05, 1), ('_tight-0', 2.75, 1)]),
  ('crash', 3.6, [], [('smash-1', 2.75, 1.1)]),
  ('online', 4.4, [('Race your pals', 'Online, up to eight at once', .5, 4.2)], [('down-1', 1.6, 1)]),
  ('cars', 4.4, [(n, '', round(k * .75 + .04, 2), min(4.4, round(k * .75 + .72, 2))) for k, n in enumerate(('Wee Nippy', 'Stag Turbo 4', 'Auld Skelper', 'The Wallymobile', "Boab's Chip Van", 'Auld Fergus'))], []),
  ('finish', 3.6, [], [('win-0', 1.9, 1.1)]),
  ('end', 5.0, [('FLAT OOT', 'Play it free in your browser', .4, 6.2, 'end')], [('start-2', .25, 1)]),
]
TAIL = 1.4; T = [0.]
for c in CUT: T.append(T[-1] + c[1])
total = T[-1] + TAIL; at = {c[0]: t for c, t in zip(CUT, T)}
run = lambda *a: subprocess.run([str(x) for x in a], check=True)
# ---- words
tit = src / 'titles'; tit.mkdir(exist_ok=True); jobs = []
for c, t in zip(CUT, T):
    for k, w in enumerate(c[2]): jobs.append({'file': str(tit / f'{c[0]}-{k}.png'), 'big': w[0], 'small': w[1], 'kind': w[4] if len(w) > 4 else ''})
(tit / 'jobs.json').write_text(json.dumps(jobs)); run('node', here / 'tools/trailer.mjs', src, 'titles')
# ---- picture
parts = src / 'parts'; parts.mkdir(exist_ok=True); names = []
for i, c in enumerate(CUT):
    d = c[1] + (TAIL if i == len(CUT) - 1 else 0); inp = ['-i', src / f'{c[0]}.mp4']; f = f"[0:v]tpad=stop_mode=clone:stop_duration=3,trim=0:{d},setpts=PTS-STARTPTS[v0];"; last = 'v0'
    for k, w in enumerate(c[2]):
        a, b = w[2], w[3]; inp += ['-loop', '1', '-framerate', '24', '-t', d, '-i', tit / f'{c[0]}-{k}.png']; kind = w[4] if len(w) > 4 else ''
        x = '0' if kind in ('logo', 'end') else f"'-70*pow(max(0,1-(t-{a})/.22),2)'"
        f += f"[{k+1}:v]format=rgba,fade=in:st={a}:d={.05 if b - a < .8 else .14:.2f}:alpha=1" + ('' if kind == 'end' else f",fade=out:st={b-(.05 if b - a < .8 else .16):.2f}:d={.05 if b - a < .8 else .16:.2f}:alpha=1") + f"[t{k}];[{last}][t{k}]overlay=x={x}:y=0:enable='between(t,{a},{b})'[v{k+1}];"; last = f'v{k+1}'
    if i == 0: f += f'[{last}]fade=in:st=0:d=0.35[v]'
    elif i == len(CUT) - 1: f += f'[{last}]fade=out:st={d-.7}:d=0.7[v]'
    else: f += f'[{last}]null[v]'
    p = parts / f'{i:02d}.mp4'; run('ffmpeg', '-y', '-loglevel', 'error', *inp, '-filter_complex', f, '-map', '[v]', '-t', d, '-r', 24, '-c:v', 'libx264', '-crf', 15, '-preset', 'fast', '-pix_fmt', 'yuv420p', p); names.append(p)
(parts / 'list.txt').write_text(''.join(f"file '{p.resolve()}'\n" for p in names))
# ---- music
N = int(total * SR) + SR; rng = np.random.default_rng(4); buf = lambda: np.zeros(N)
def add(b, t, s, g=1.):
    i = int(t * SR); j = min(N, i + len(s))
    if i < N: b[i:j] += s[:j - i] * g
tt = lambda d: np.arange(int(d * SR)) / SR
def lp(x, f): # a gentle low-pass, by spectrum
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (q / f) ** 4) ** .5, len(x))
def hp(x, f): X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * ((q / f) ** 2 / (1 + (q / f) ** 2)), len(x))
saw = lambda f, t, p=0: 2 * ((f * t + p) % 1) - 1
t = tt(.32); KICK = np.sin(2 * np.pi * (48 * t + 95 * .045 * (1 - np.exp(-t / .045)))) * np.exp(-t / .11) + .3 * np.exp(-t / .004) * rng.standard_normal(len(t))
t = tt(.26); SNARE = (.75 * rng.standard_normal(len(t)) * np.exp(-t / .075) + .7 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / .05)); SNARE = hp(SNARE, 140)
t = tt(.07); HAT = hp(rng.standard_normal(len(t)), 7000) * np.exp(-t / .016); t = tt(1.7); CRASH = hp(rng.standard_normal(len(t)), 3500) * np.exp(-t / .45); t = tt(.35); TOM = np.sin(2 * np.pi * (85 * t + 60 * .06 * (1 - np.exp(-t / .06)))) * np.exp(-t / .13)
M = lambda n: 440 * 2 ** ((n - 69) / 12); NOTE = {'G': 67, 'A': 69, 'B': 71, 'C': 72, 'D': 74, 'E': 76, 'F': 78, 'g': 79, 'a': 81}
ROOT = [38, 36, 43, 38] # D C G D
TUNE = ['DFaagFED', 'CEggFEDC', 'BDggFgag', 'FaFEDD D'], ['aaFaDFaF', 'ggEgCEgE', 'BDgBDgag', 'FEFaD DA']
drums, bass, gtr, pipes, pad = (buf() for _ in range(5))
def bar(b0, k, drum=2, lead=None, half=False, g=1., cut=None):
    """One bar from b0. drum: 0 none, 1 light, 2 full."""
    r = ROOT[k % 4]
    if drum:
        for i in ([0, 5] if half else [0, 3, 4, 7] if k % 2 else [0, 2.5, 4]): add(drums, b0 + i * .2, KICK, .95)
        for i in ([4] if half else [2, 6]): add(drums, b0 + i * .2, SNARE, .55)
        for i in range(8): add(drums, b0 + i * .2, HAT, .22 if i % 2 else .34)
        if drum == 2 and k % 4 == 0: add(drums, b0, CRASH, .3)
    for i in range(8):
        d = .2; q = tt(d); e = np.minimum(1, q / .004) * np.exp(-q / .16) * np.minimum(1, (d - q) / .012); f = M(r)
        add(bass, b0 + i * .2, np.tanh(1.8 * (saw(f, q) * .5 + np.sin(2 * np.pi * f * q))) * e, .42 * g)
    for i, d in ((0, .6), (.6, .6), (1.2, .4)) if not half else ((0, 1.6),):
        q = tt(d); e = np.minimum(1, q / .003) * np.exp(-q / (.9 if half else .35)) * np.minimum(1, (d - q) / .02); x = sum(saw(M(r + 12 + o) * (1 + dt), q, p) for o in (0, 7, 12) for dt, p in ((-.0022, .1), (.0022, .6))); add(gtr, b0 + i, np.tanh(x * 1.6) * e, .3 * g)
    if lead is not None:
        L = TUNE[lead][k % 4]; i = 0
        while i < 8:
            if L[i] == ' ': i += 1; continue
            n = 1
            while i + n < 8 and L[i + n] == ' ': n += 1
            d = n * .2; q = tt(d); f = M(NOTE[L[i]]); v = (sum(np.sin(2 * np.pi * f * h * q) * a for h, a in ((1, .5), (2, .55), (3, .6), (4, .4), (5, .33), (6, .22), (7, .15), (8, .1)))) * np.minimum(1, q / .006) * np.minimum(1, (d - q) / .006); add(pipes, b0 + i * .2, v, .17)
            gn = tt(.028); add(pipes, b0 + i * .2 - .028, np.sin(2 * np.pi * M(NOTE['a']) * gn) + .6 * np.sin(4 * np.pi * M(NOTE['a']) * gn), .12); i += n
def drone(a, b, g=.055):
    q = tt(b - a); e = np.minimum(1, q / .3) * np.minimum(1, (b - a - q) / .25); add(pipes, a, sum(np.sin(2 * np.pi * f * h * q + h) / h ** .7 for f in (M(38), M(50), M(50) * 1.001, M(57)) for h in range(1, 9)) * e, g * .4)
drop, night, big, boom, back = at['launch'], at['mirk'], at['snell'], at['crash'], at['online']; hit = boom + 2.25
# before the off: a drone and a drum roll. Then the tune, half speed for the night, everything for the snow, a dead stop at the tree
drone(0, drop, .05)
for i in range(8): add(drums, i * .4, TOM, .35 + i * .04)
for i in range(16): add(drums, drop - 1.6 + i * .1, SNARE, .06 + i * .02)
def fill(a, b, fn):
    k = 0; x = a
    while x < b - .05: fn(x, k, min(BAR, b - x)); x += BAR; k += 1
def section(a, b, **o): # whole bars, with the last one cut off cleanly
    global drums, bass, gtr, pipes
    keep = [x.copy() for x in (drums, bass, gtr, pipes)]; fill(a, b, lambda x, k, d: bar(x, k, lead=(o['lead'](k) if o.get('lead') else None), drum=o.get('drum', 2), half=o.get('half', False), g=o.get('g', 1))); i = int(b * SR); f = int(.02 * SR)
    for x, y in zip((drums, bass, gtr, pipes), keep): x[i:] = y[i:]; x[i - f:i] = y[i - f:i] + (x[i - f:i] - y[i - f:i]) * np.linspace(1, 0, f)
section(drop, night, lead=lambda k: 0 if k < 4 else 1); drone(drop, night, .05); section(night, big, half=True, g=.7, drum=1); drone(night, big, .045); section(big, hit, lead=lambda k: (k // 4) % 2); drone(big, hit, .05)
section(back, at['end'], lead=lambda k: 0 if k < 4 else 1); drone(back, at['end'], .05); add(drums, at['end'], CRASH, .5); add(drums, at['end'], KICK, 1)
e = at['end']; q = tt(total - e); env = np.exp(-q / 2.6); add(gtr, e, np.tanh(sum(saw(M(n) * (1 + dt), q, dt * 99) for n in (38, 45, 50, 57) for dt in (-.002, .002))) * env, .3); add(bass, e, np.sin(2 * np.pi * M(38) * q) * env, .5); drone(e, total - .2, .05)
g1, g2 = lp(gtr, 3400), lp(np.roll(gtr, int(.013 * SR)), 3000); wet = lambda x: x + .22 * np.roll(lp(x, 4000), int(.2 * SR)) + .1 * np.roll(lp(x, 3000), int(.41 * SR)); P = wet(hp(pipes, 90)); music = np.stack([drums + bass + g1 * 1.25 + g2 * .35 + P, drums + bass + g2 * 1.25 + g1 * .35 + np.roll(P, 380)], 1); music = np.tanh(music * .9) * .8
# ---- the game's noises, and the voices
def load(p):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(p), '-f', 's16le', '-ar', str(SR), '-ac', '2', '-'], capture_output=True, check=True).stdout; return np.frombuffer(r, '<i2').reshape(-1, 2) / 32768
fx, vo = np.zeros((N, 2)), np.zeros((N, 2))
for c, t0 in zip(CUT, T):
    s = load(src / f'{c[0]}.wav')[:int((c[1] + .12) * SR)].copy(); f = int(.03 * SR); s[:f] *= np.linspace(0, 1, f)[:, None]; s[-f:] *= np.linspace(1, 0, f)[:, None]; i = int(t0 * SR); fx[i:i + len(s)] += s * (1.5 if c[0] == 'crash' else 1)
    for name, w, g in c[3]: v = load(here / 'voice' / f'own-{name}.mp3'); i = int((t0 + w) * SR); j = min(N, i + len(v)); vo[i:j] += v[:j - i] * g
lvl = lp(np.abs(vo).max(1), 9); lvl = np.clip(lvl / (np.percentile(lvl[lvl > .02], 60) + 1e-6), 0, 1) if (lvl > .02).any() else lvl; duck = (1 - .62 * lvl)[:, None]
mix = music * .5 * duck + fx * .42 * (1 - .45 * lvl)[:, None] + vo * 1.15; mix = mix[:int(total * SR)]; k = int(.7 * SR); mix[-k:] *= np.linspace(1, 0, k)[:, None]; mix = np.tanh(mix)
w = wave.open(str(src / 'mix.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32000).astype('<i2').tobytes()); w.close()
run('ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', 0, '-i', parts / 'list.txt', '-i', src / 'mix.wav', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9', '-ar', 48000, '-c:v', 'libx264', '-crf', 27, '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', out)
print(f'{total:.1f} s', *(f'{c[0]}@{t:.1f}' for c, t in zip(CUT, T)))
