"""The trailer's score, written for it and played by numpy: a small orchestra in D minor, 120 beats a minute.
python3 tools/trailer-music.py out.wav '{"go": 10.8, "slide": 18.4, ...}'   (when things happen, in seconds)"""
import sys, json, wave
import numpy as np
SR = 48000; at = json.loads(sys.argv[2]); B = .5; END = at['end']; rng = np.random.default_rng(63)
N = int((END + 4) * SR); dry = np.zeros((N, 2)); wet = np.zeros((N, 2)); M = lambda n: 440 * 2 ** ((n - 69) / 12); tt = lambda d: np.arange(int(d * SR)) / SR
def add(t, x, g=1., pan=0., room=.3):
    i = int(t * SR)
    if i < 0 or i >= N: return
    x = x[:N - i]; L, R = np.sqrt((1 - pan) / 2) * 1.2 * g, np.sqrt((1 + pan) / 2) * 1.2 * g
    for o, k in ((dry, 1.), (wet, room)): o[i:i + len(x), 0] += x * L * k; o[i:i + len(x), 1] += x * R * k
def filt(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if lo: X *= (f / lo) ** 2 / (1 + (f / lo) ** 2)
    if hi: X *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X, len(x))
noise = lambda d: rng.standard_normal(int(d * SR)); memo = {}
def keep(key, f):
    if key not in memo: memo[key] = f()
    return memo[key]
# drums as big as barns, a snare line, cymbals, and something struck and metallic
def drum(f0, d, snap=.5): t = tt(d); return np.sin(2 * np.pi * (f0 * t + f0 * 1.4 * .05 * (1 - np.exp(-t / .05)))) * np.exp(-t / (d * .22)) + filt(noise(d), 80, 900) * np.exp(-t / .05) * snap
BIG, MID, HI = drum(41, 2.4), drum(66, 1.4, .7), drum(98, .8, .9); t = tt(.22); SNARE = filt(noise(.22), 1200, 9000) * np.exp(-t / .05); t = tt(3.5); CRASH = filt(noise(3.5), 2500) * np.exp(-t / .9)
t = tt(2.6); ANVIL = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in ((523, .5), (1247, .3), (1893, .22), (2711, .16), (3977, .1))) * .4
def saw(n, d, bright, parts=18, det=(-.004, 0, .0045)): q = tt(d); f = M(n); return sum(np.sin(2 * np.pi * f * (1 + e) * h * q + h * 1.7 * (i + 1)) / h * np.exp(-h * f / bright) for i, e in enumerate(det) for h in range(1, parts) if h * f < 15000) / len(det)
def env(d, a, r): q = tt(d); return np.minimum(1, q / a) * np.minimum(1, np.maximum(0, d - q) / r)
def bow(n, d, hard=1.): return keep(('b', n, round(d, 3), hard), lambda: (saw(n, d, 2600 * hard) + filt(noise(d), 2500, 7000) * .05) * env(d, .012, .04) * np.exp(-tt(d) / (d * 1.1)))      # short strokes
def strings(n, d, a=.35, bright=2400): return saw(n, d, bright, det=(-.006, -.002, .002, .006)) * env(d, min(a, d / 2), min(.5, d / 2)) * (1 + .06 * np.sin(2 * np.pi * 5.3 * tt(d)))
def brass(n, d, bright=1500, a=.06): q = tt(d); y = saw(n, d, 500, 14); z = saw(n, d, bright, 22); k = np.minimum(1, q / .22); return np.tanh((y * (1 - k) + z * k) * 1.8) * env(d, a, .16)
def choir(n, d):
    q = tt(d); vib = 1 + .0045 * np.sin(2 * np.pi * 4.9 * q + n); out = np.zeros(len(q))
    for e in (-.005, .001, .006):
        ph = 2 * np.pi * np.cumsum(M(n) * (1 + e) * vib) / SR
        for h in range(1, 22): f = M(n) * h; out += np.sin(ph * h + h) / h ** .6 * sum(a * np.exp(-((f - c) / w) ** 2) for c, w, a in ((640, 170, 1.), (1080, 200, .55), (2500, 350, .16), (120, 200, .3)))
    return out / 3 * env(d, min(.45, d / 2), min(.6, d / 2))
def braam(t, n=26, g=1., d=2.6):
    for k, v in ((n, 1.), (n + 7, .6), (n + 12, .7), (n + 24, .22)): add(t, brass(k, d, 1900, .03) * np.exp(-tt(d) / 1.3), .34 * v * g, 0, .5)
    add(t, BIG, 1.1 * g, 0, .5); add(t, CRASH, .16 * g, .2, .4)
def rise(a, b, g=.3):
    d = b - a; q = tt(d); k = q / d; add(a, filt(noise(d), 700, 8000) * k ** 2.4, g, 0, .5); add(a, np.sin(2 * np.pi * np.cumsum(M(50) * 2 ** (k * 2)) / SR) * k ** 2 * .5, g * .7, 0, .5)
def tattoo(a, b, g0, g1):
    t = a
    while t < b - .01: k = (t - a) / (b - a); add(t, SNARE, g0 + (g1 - g0) * k, .15, .35); t += B / 4 if k < .7 else B / 8
# D minor, B flat, F, C; and the darker turn, D minor, B flat, G minor, A
CH = {'d': (38, (62, 65, 69)), 'b': (34, (58, 62, 65)), 'f': (41, (60, 65, 69)), 'c': (36, (60, 64, 67)), 'g': (43, (58, 62, 67)), 'a': (45, (61, 64, 69)), 'D': (38, (62, 66, 69))}
OST = (0, 7, 12, 7, 15, 12, 7, 12); OSTM = (0, 7, 12, 7, 16, 12, 7, 12); TUNE = {'A': ((0, 74, 1.5), (1.5, 77, .5), (2, 76, 1), (3, 74, 1)), 'B': ((0, 74, 2), (2, 70, 1), (3, 72, 1)), 'C': ((0, 77, 1.5), (1.5, 79, .5), (2, 81, 2)), 'D': ((0, 79, 1.5), (1.5, 77, .5), (2, 76, 2)), 'E': ((0, 81, 1.5), (1.5, 82, .5), (2, 81, 1), (3, 79, 1)), 'F': ((0, 77, 1), (1, 76, 1), (2, 73, 2))}
def bar(t0, c, drums=2, ost=1., horn=None, voices=0., low=1., up=0, end=1e9):
    root, tri = CH[c]; major = c in 'bfcaD'; pat = OSTM if major else OST
    for i in range(16):
        t = t0 + i * B / 4
        if t >= end - .02: return
        n = root + 12 + up + pat[(i // 2 * 2 + i % 2) % 8] if i % 2 == 0 else root + 12 + up + pat[(i - 1) % 8]
        if ost: add(t, bow(n, B / 4 * .95), .27 * ost * (1.3 if i % 4 == 0 else .85), -.35, .25); add(t, bow(n + 12, B / 4 * .9, 1.3), .12 * ost * (1.2 if i % 8 in (0, 3, 6) else .7), .35, .25)
        if low and i % 8 in (0, 3, 6): add(t, bow(root + up, B * .7, .7), .55 * low, .1, .2)
        if drums >= 1 and i in (0, 6, 10): add(t, BIG if i == 0 else MID, (.95 if i == 0 else .6), 0, .35)
        if drums >= 2 and i in (3, 4, 7, 12, 14, 15): add(t, HI if i % 2 else MID, .34, .3 if i % 2 else -.3, .35)
        if drums >= 2 and i % 4 == 2: add(t, SNARE, .13, .2)
        if drums >= 3 and i in (4, 12): add(t, ANVIL, .2, .3, .5); add(t, SNARE, .4)
    if horn:
        for b, n, d in TUNE[horn]:
            if t0 + b * B < end - .1: add(t0 + b * B, brass(n - 12 + up, d * B * .98), .27, -.15, .5); add(t0 + b * B, brass(n - 24 + up, d * B * .98), .2, .2, .5)
    if voices:
        for n in tri: add(t0, choir(n + up, min(4 * B + .3, max(.3, end - t0))), .2 * voices, (n % 3 - 1) * .5, .8)
        add(t0, choir(tri[2] + 12 + up, min(4 * B + .3, max(.3, end - t0))), .1 * voices, 0, .8)
def march(a, b, chords, **k):
    t, i = a, 0
    while t < b - .05: bar(t, chords[i % len(chords)], end=b, **{q: (v[i % len(v)] if isinstance(v, (list, tuple)) else v) for q, v in k.items()}); t += 4 * B; i += 1
go, slide, act3, storm, crash, bang, mist, hunt, pas, lead, fin, line, win = (at[k] for k in ('go', 'slide', 'bois', 'storm', 'crash', 'bang', 'mist', 'hunt', 'pass', 'lead', 'finish', 'line', 'win'))
# last on the grid: one low note, a heart beating, and the strings beginning to worry
add(0, strings(26, go + .2, 3.5, 600), .27, 0, .5); add(0, strings(38, go, 4.5, 900), .15, .2, .6)
t = .6
while t < go - .6: add(t, BIG, .42 + .3 * t / go, 0, .4); add(t + .28, BIG, .24 + .2 * t / go, 0, .4); t += 1.
for t, n, d in ((1.2, 62, 2.2), (3.4, 65, 1.6), (5.2, 64, 1.5), (6.8, 61, 1.6), (8.4, 62, 1.9)): add(t, strings(n + 12, d, .6, 1800), .1, .3, .9)
braam(at['face'], 26, .6); i = 0; t = at['flag'] - 1.
while t < go - .1: add(t, bow(50 + OST[i % 8], B / 4 * .95), .1 + .2 * i / 28, -.3); t += B / 4; i += 1
tattoo(at['flag'] + .4, go - .12, .04, .5); rise(at['flag'], go - .12, .3)
# the flag: everybody at once
braam(go, 26, 1.); march(go, slide - .5, 'dbfc', drums=2, horn=[None, None, 'A', 'B']); rise(slide - 1.6, slide - .05, .25)
# sideways: the drums stop, the voices hold their breath, and each catch lands
for q, c in ((slide, 'd'), (at['hands'], 'b'), (at['drift'], 'g')):
    braam(q, CH[c][0] - 12, .75, 2.2); d = {slide: at['hands'] - slide, at['hands']: at['drift'] - at['hands'], at['drift']: act3 - at['drift']}[q]
    for n in CH[c][1]: add(q, choir(n, d + .2), .24, (n % 3 - 1) * .5, .9)
    i, t = 0, q + B
    while t < q + d - .1: add(t, bow(CH[c][0] + 24 + (OSTM if c == 'b' else OST)[i % 8], B / 4 * .95), .12 + .1 * i * B / 4 / d, -.3, .4); i += 1; t += B / 4
rise(act3 - 1.8, act3 - .05, .35); tattoo(act3 - 1., act3 - .05, .1, .5)
# the wide world
braam(act3, 26, .7); march(act3, storm, 'dbfc', drums=2, horn=['A', 'B', 'C', 'D'], voices=.6); march(storm, crash - .02, 'dbga', drums=2, horn=[None, 'B', None, 'F'], voices=.9, ost=1.1)
braam(crash, 22, .9); [add(crash + .9 + i * .8, BIG, .6, 0, .5) for i in range(2)]; add(crash, strings(61, bang - crash, 1.2, 1500), .16, -.3, .8); add(crash, strings(62, bang - crash, 1.6, 1500), .16, .3, .8); rise(bang, at['blow'], .3); braam(at['blow'], 21, 1.15, 3.)
# mist: almost nothing
add(mist, strings(38, hunt - mist + .3, .8, 700), .3, 0, .6)
for n in (62, 69): add(mist, choir(n, hunt - mist), .2, .3 if n > 65 else -.3, 1.)
for t in np.arange(mist + .5, hunt - .3, 1.): add(t, BIG, .4, 0, .5); add(t + .28, BIG, .22, 0, .5)
# the last lap: a step higher, everything playing, then a breath held while they are side by side
tattoo(hunt - .9, hunt - .05, .08, .45); march(hunt, pas, 'dbga', drums=3, ost=1.2, horn=['E', 'F', 'E', 'F'], voices=.8, up=2)
i, t = 0, pas
while t < lead - .35: add(t, bow(52 + OST[i % 8] + (i // 8) * 2, B / 4 * .95), .16 + .012 * i, -.3, .3); add(t, bow(64 + OST[i % 8] + (i // 8) * 2, B / 4 * .9, 1.3), .07 + .006 * i, .3, .3); t += B / 4; i += 1
add(pas, strings(28, lead - pas - .2, .3, 900), .4, 0, .5); [add(t, BIG, .5, 0, .4) for t in np.arange(pas, lead - .5, 1.)]; rise(pas + .4, lead - .3, .4); tattoo(lead - 1.4, lead - .3, .05, .5)
braam(lead, 28, 1.2); march(lead, fin, 'dbfc', drums=3, ost=1.2, horn=['E', 'C', 'E', 'C'], voices=1.1, up=2); rise(fin + .3, line - .2, .45); add(fin, strings(33, line - fin, .4, 1000), .4, 0, .5)
for n in (61, 64, 69): add(fin, choir(n, line - fin - .15), .26, (n % 3 - 1) * .5, .9)
tattoo(fin + .8, line - .15, .08, .7)
# over the line, and D major at last
braam(line, 26, 1.2, 3.); [add(line, choir(n, win - line + .3), .24, (n % 3 - 1) * .5, .9) for n in (62, 66, 69, 74, 78)]
march(win, END - 2.6, ['D', 'g', 'b', 'c'], drums=2, horn=['C', 'E', 'A', 'D'] if False else [None] * 4, voices=1.1, ost=1.)
for b, n, d in ((0, 74, 1.5), (1.5, 78, .5), (2, 81, 2), (4, 79, 1.5), (5.5, 81, .5), (6, 82, 2), (8, 81, 1.5), (9.5, 79, .5), (10, 78, 2)):
    if win + b * B < END - 2.8: add(win + b * B, brass(n - 12, d * B), .3, -.1, .6); add(win + b * B, strings(n, d * B + .1, .05, 3200), .2, .3, .6)
last = END - 2.6; braam(last, 26, 1.3, 2.6); [add(last, brass(n, 2.4), .2, (n % 3 - 1) * .4, .7) for n in (50, 57, 62, 66, 69, 74)]; [add(last, choir(n, 2.5), .26, (n % 3 - 1) * .5, .9) for n in (62, 66, 69, 74, 78, 81)]; add(last, CRASH, .4, 0, .5)
# a stone hall
k = int(2.6 * SR); q = np.arange(k) / SR
for c in (0, 1):
    ir = filt(rng.standard_normal(k), 180, 5200) * np.exp(-q / .55); ir[:int(.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); m = 1 << int(np.ceil(np.log2(N + k))); dry[:, c] += np.fft.irfft(np.fft.rfft(wet[:, c], m) * np.fft.rfft(ir, m), m)[:N] * 1.15
out = dry[:int(END * SR)]; out = np.tanh(out / np.percentile(np.abs(out), 99.6) * .95); f = int(.6 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out * .95, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); print('music', round(END, 1), 's, loudness', round(float(np.sqrt((out ** 2).mean())), 3))
