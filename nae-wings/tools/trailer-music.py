"""The trailer's tune, written for it and played by numpy: twangy sixties racing music at 150 beats a minute.
python3 tools/trailer-music.py out.wav '{"go": 10.0, "bang": 34.75, ...}'   (when things happen, in seconds)"""
import sys, json, wave
import numpy as np
SR = 48000; at = json.loads(sys.argv[2]); B = .4; END = at['end']; rng = np.random.default_rng(67)
N = int((END + 1) * SR); out = np.zeros((N, 2)); M = lambda n: 440 * 2 ** ((n - 69) / 12); tt = lambda d: np.arange(int(d * SR)) / SR
def add(t, x, g=1., pan=0.):
    i = int(t * SR)
    if i < 0 or i >= N: return
    x = x[:N - i]; out[i:i + len(x), 0] += x * g * np.sqrt((1 - pan) / 2) * 1.2; out[i:i + len(x), 1] += x * g * np.sqrt((1 + pan) / 2) * 1.2
def filt(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if lo: X *= (f / lo) ** 2 / (1 + (f / lo) ** 2)
    if hi: X *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X, len(x))
noise = lambda d: rng.standard_normal(int(d * SR))
t = tt(.4); KICK = np.sin(2 * np.pi * (52 * t + 90 * .04 * (1 - np.exp(-t / .04)))) * np.exp(-t / .12)
t = tt(.25); SNARE = filt(noise(.25), 900, 9000) * np.exp(-t / .07) * .6 + np.sin(2 * np.pi * 185 * t) * np.exp(-t / .05) * .6
t = tt(.09); HAT = filt(noise(.09), 7000) * np.exp(-t / .02); t = tt(.35); RIDE = (filt(noise(.35), 6000) * .5 + sum(np.sin(2 * np.pi * f * t) for f in (3170, 4210, 5390)) * .1) * np.exp(-t / .12)
t = tt(2.2); CRASH = filt(noise(2.2), 3000) * np.exp(-t / .6)
def twang(n, d, trem=0.):
    """a plucked string with plenty of treble, a wobble, and a slap of echo"""
    f = M(n); L = int(SR / f); buf = rng.uniform(-1, 1, L); buf = buf - np.roll(buf, max(1, L // 5)); m = int(d * SR) + 4000; y = np.zeros(m); y[:L] = buf[:L][:m]
    k = L
    while k < m: e = min(m, k + L); prev = y[k - L:k - L + (e - k)]; y[k:e] = .5 * .998 * (prev + np.concatenate(([y[k - L - 1] if k > L else 0], prev[:-1]))); k = e
    q = np.arange(m) / SR; y *= np.minimum(1, (m / SR - q) / .03)
    if trem: y *= 1 - trem * (.5 + .5 * np.sin(2 * np.pi * 7.5 * q))
    z = np.zeros(m + int(.3 * SR)); z[:m] = np.tanh(y * 1.7); s = int(.13 * SR); z[s:s + m] += z[:m].copy() * .34; return z
def bass(n, d): q = tt(d); f = M(n); return (np.sin(2 * np.pi * f * q) + .45 * np.sin(4 * np.pi * f * q) + .2 * np.sin(6 * np.pi * f * q)) * np.minimum(1, q / .005) * np.exp(-q / .28) * np.minimum(1, (d - q) / .02)
def brass(ns, d, g=1.):
    q = tt(d); x = sum(sum(np.sin(2 * np.pi * M(n) * (1 + dt) * h * q + h) / h ** (1.1 + .9 * np.exp(-3 * .3)) for h in range(1, 9)) for n in ns for dt in (-.003, .003)); return np.tanh(x * .22) * np.minimum(1, q / .025) * np.minimum(1, (d - q) / .05) * (.75 + .25 * np.exp(-q / .12)) * g
def organ(ns, d): q = tt(d); return sum(np.sin(2 * np.pi * M(n) * h * q) * a for n in ns for h, a in ((1, .5), (2, .4), (3, .25), (4, .2), (6, .08))) * (1 + .12 * np.sin(2 * np.pi * 6.6 * q)) * np.minimum(1, q / .02) * np.minimum(1, (d - q) / .03) / len(ns)
# chords, two bars each time round: E minor, A minor, E minor, C then B
CH = [(40, [64, 67, 71]), (45, [64, 69, 72]), (40, [64, 67, 71]), (36, [64, 67, 72]), ]; TURN = (35, [63, 66, 71])
RIFF = [[(0, 52), (1, 55), (2, 57), (3, 58), (4, 57), (5, 55), (6, 52), (7, 50)], [(0, 57), (1, 60), (2, 62), (3, 63), (4, 62), (5, 60), (6, 57), (7, 55)], [(0, 64), (2, 62), (3, 59), (4, 57), (6, 55), (7, 57)], [(0, 60), (1, 60), (2, 64), (3, 60), (4, 59), (5, 63), (6, 66), (7, 71)]]
def bar(t0, k, up=0, drums=2, gtr=True, horns=False, org=True, g=1.):
    root, ch = CH[k % 4]; turn = k % 4 == 3
    for i in range(8):
        t = t0 + i * B / 2; r, c = (TURN if turn and i >= 4 else (root, ch))
        if drums:
            if i in ((0, 3, 4) if drums == 2 else (0, 4)): add(t, KICK, .9 * g)
            if i in (2, 6) and drums == 2: add(t, SNARE, .55 * g)
            add(t, RIDE if drums == 2 and i % 2 == 0 else HAT, .2 * g, .35)
        add(t, bass(r + up + (12 if i % 4 == 3 else 7 if i % 4 == 2 else 0), B / 2 * 1.1), .5 * g)
    if gtr:
        for i, n in RIFF[k % 4]: add(t0 + i * B / 2, twang(n + up, B * .8, .25), .34 * g, -.3)
    if org:
        for i in (1, 3, 5, 7) if drums == 2 else (0,): add(t0 + i * B / 2, organ([n + up for n in (TURN[1] if turn and i >= 4 else ch)], B * .3 if drums == 2 else B * 3.6), .16 * g, .4)
    if horns:
        for i, d in ((0, .28), (3, .16), (6, .3)): add(t0 + i * B / 2, brass([n + up for n in (TURN[1] if turn and i >= 4 else ch)], d), .26 * g, .15)
def roll(a, b, g0=.05, g1=.5):
    t = a
    while t < b: k = (t - a) / (b - a); add(t, SNARE, g0 + (g1 - g0) * k * k); t += B / 4 if k < .6 else B / 8
go, bang, pit, pack, duel, fin, line, win = (at[k] for k in ('go', 'bang', 'pit', 'pack', 'duel', 'finish', 'line', 'win'))
# waiting: one low note with a wobble, a heartbeat, and a roll that grows
for k in range(int(go / (B * 2))): add(k * B * 2, KICK, .35 + .02 * k); 
for t, n in ((.4, 40), (2.0, 43), (3.6, 40), (5.2, 46), (6.4, 45), (7.6, 43), (8.4, 47)): add(t, twang(n, 1.7, .55), .5, -.1)
for t, n in ((4.8, [52, 59]), (7.2, [53, 60])): add(t, organ(n, 2.3), .14, .3)
roll(6.8, go - .05); add(go, CRASH, .5); add(go, KICK, 1.1); add(go, brass([52, 59, 64, 67], .5), .4)
# the flag falls
t, k = go, 0
while t < bang - B * 1.5:
    bar(t, k, horns=k >= 4, drums=2); 
    if k % 4 == 0: add(t, CRASH, .22)
    t += B * 4; k += 1
    if t + B * 4 > bang + .3: break
while t < bang - .1: add(t, HAT, .25, .3); add(t, bass(40, B * .5), .4); t += B / 2
add(bang, brass([40, 46, 52], 1.1), .4); add(bang + .1, twang(40, 2.2, .7), .6)
t, k = pit, 0
while t < pack - .05: bar(t, k, drums=1, gtr=False, org=False); [add(t + i * B, HAT, .3, .3) for i in (1, 3)]; t += B * 4; k += 1
t, k = pack, 0
while t < duel - .05: bar(t, k, horns=True); add(t, CRASH, .25); t += B * 4; k += 1
t = duel; k = 0
while t < fin - .05: bar(t, k, up=2, horns=True, g=1.05); add(t, CRASH, .25); t += B * 4; k += 1
roll(fin, line, .25, .75)
q = fin
while q < line - .1: add(q, bass(42, B * .5), .6); add(q, twang(54 + int((q - fin) / B) % 6, B * .4), .3, -.2); q += B / 2
# over the line: into the major
def big(t, ns, d=1.5, g=1.): add(t, brass(ns, d), .42 * g); add(t, organ(ns, d), .25 * g, .3); add(t, CRASH, .55 * g); add(t, KICK, 1.1 * g); add(t, twang(ns[0], d, .3), .5 * g, -.3)
big(line, [52, 59, 64, 68, 71], 1.4)
if line + B * 4 < win - .3: big(line + B * 4, [57, 61, 64, 69, 73], .9)
t = win; HOOK = [(0, 64), (1, 66), (2, 68), (3, 71), (4, 73), (5, 71), (6, 68), (7, 66)]; HOOK2 = [(0, 64), (2, 68), (3, 71), (4, 76), (6, 75), (7, 71)]
for k in range(int((END - 2.0 - win) / (B * 4))):
    for i in range(8):
        q = t + i * B / 2; add(q, KICK, .8) if i in (0, 3, 4) else None; add(q, SNARE, .5) if i in (2, 6) else None; add(q, RIDE, .2, .3); add(q, bass((40, 45)[k % 2] + (12 if i % 4 == 3 else 7 if i % 4 == 2 else 0), B * .55), .5)
    for i, n in (HOOK, HOOK2)[k % 2]: add(t + i * B / 2, twang(n, B * .9, .2), .36, -.3)
    for i, d in ((0, .3), (3, .18), (6, .3)): add(t + i * B / 2, brass(([64, 68, 71], [64, 69, 73])[k % 2], d), .26, .15)
    t += B * 4
big(t, [40, 52, 59, 64, 68, 71, 76], min(2.0, END - t + .3))
out = np.tanh(out * .62); f = int(.5 * SR); e = int(END * SR); out = out[:e]; out[-f:] *= np.linspace(1, 0, f)[:, None]
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out / max(1e-9, np.abs(out).max()) * .92, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); print('music', round(END, 1), 's, loudness', round(float(np.sqrt((out ** 2).mean())), 3))
