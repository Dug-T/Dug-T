#!/usr/bin/env python3
"""Sings "Drunken Sailor" (traditional) with a crew of five and a concertina, into voice/shanty.mp3.
Each syllable is spoken by Kokoro, then WORLD moves it to its note and stretches it to length. Same needs as make-voices.py."""
import sys, subprocess, pathlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf, pyworld as pw
from scipy.signal import fftconvolve, butter, lfilter
from kokoro_onnx import Kokoro
out = pathlib.Path(__file__).resolve().parent.parent / 'voice'; src = pathlib.Path(sys.argv[1])
k = Kokoro(str(src / 'kokoro-v1.0.onnx'), str(src / 'voices-v1.0.bin')); SR = 24000; BEAT = .44; rng = np.random.default_rng(4)
N = {n: 146.83 * 2 ** (s / 12) for n, s in dict(C=-2, D=0, E=2, F=3, G=5, A=7, B=9, c=10, d=12).items()}
R1, R2, R3 = 'A D F A', 'G C E G', 'A B c d'
def bar(words, beats, note, end, tail):  # one line: a bar on one note, then four beats that walk
    return [(w, b, note) for w, b in zip(words.split(), beats)] + [(w, 1, n) for w, n in zip(tail.split(), end.split())]
early = [('ear', 1, 'c'), ('lee', 1, 'A'), ('in', 1, 'G'), ('the', 1, 'E'), ('more', 2, 'D'), ('ning', 2, 'D')]
def verse(words, beats, tail): return bar(words, beats, 'A', R1, tail) + bar(words, beats, 'G', R2, tail) + bar(words, beats, 'A', R3, tail) + early
what = verse('what shall we do with the', [1, .5, .5, 1, .5, .5], 'drunk ken say ler'); way = verse('way hay and', [1.5, 1.5, 1], 'up she rye ziz')
shave = verse('shave his bell lee with a', [.5, .5, 1, 1, .5, .5], 'russ tea ray zer'); put = verse('put him in a long boat', [.5, .5, .5, .5, 1, 1], 'till he\'s so ber')
SONG = what + way + shave + way + put + way
SINGERS = [('am_santa', 1, -.35, 0), ('bm_lewis', 1, .3, .012), ('am_onyx', .5, .1, .02), ('bm_fable', 1, .7, .03), ('bf_emma', 2, -.7, .018), ('am_fenrir', 1, -.1, .025)]
spoken = {}
def say(v, w):
    a, _ = k.create(w + '.', voice=v, speed=.9, lang='en-gb-scotland'); a = a.astype(np.float64); e = np.convolve(np.abs(a), np.ones(240) / 240, 'same'); on = np.where(e > e.max() * .06)[0]; a = a[on[0]:on[-1]]
    f, t = pw.harvest(a, SR, f0_floor=60, f0_ceil=500); return f, pw.cheaptrick(a, f, t, SR), pw.d4c(a, f, t, SR)
def note(v, w, hz, secs):
    f, sp, ap = spoken[v, w]; M, n = len(f), max(20, int(secs / .005)); vo = np.where(f > 0)[0]; a, b = (vo[0], vo[-1]) if len(vo) else (0, M - 1); a2, b2 = a + (b - a) * .3, a + (b - a) * .62
    head, tail = min(a2, n * .4), min(M - 1 - b2, n * .3); idx = np.interp(np.arange(n), [0, head, n - tail, n - 1], [0, a2, b2, M - 1]); i0 = idx.astype(int)
    t = np.arange(n) * .005; vib = 1 + .008 * np.sin(2 * np.pi * 5.4 * t + rng.random() * 6) * np.clip(t * 4 - .6, 0, 1); glide = 2 ** (-.8 / 12 * np.exp(-t * 28))
    return pw.synthesize(np.where(f[i0] > 0, hz * vib * glide, 0.), sp[i0].copy(order='C'), ap[i0].copy(order='C'), SR)
jobs = {(v, w) for v, *_ in SINGERS for w, *_ in SONG}
for j in sorted(jobs): spoken[j] = say(*j)
total = int((sum(b for _, b, _ in SONG) * BEAT + 2) * SR); L, R = np.zeros(total), np.zeros(total)
def put_in(a, at, g, pan):
    i = int(at * SR); a = a[:max(0, total - i)]; L[i:i + len(a)] += a * g * np.cos((pan + 1) * np.pi / 4); R[i:i + len(a)] += a * g * np.sin((pan + 1) * np.pi / 4)
for v, octave, pan, late in SINGERS:
    t = 0
    for w, b, n in SONG:
        a = note(v, w, N[n] * octave * 2 ** (rng.normal(0, .09) / 12), b * BEAT * 1.04); a *= np.minimum(1, np.arange(len(a))[::-1] / 500); a /= np.sqrt(np.mean(a ** 2)) + 1e-6
        put_in(a, .02 + t + late + rng.normal(0, .006), .05 * (.7 if octave != 1 else 1), pan); t += b * BEAT
def reed(hz, secs, g):  # concertina: two reeds a hair apart
    t = np.arange(int(secs * SR)) / SR; a = sum(np.sin(2 * np.pi * hz * h * d * t) / h ** 1.25 for h in range(1, 11) if hz * h < 9000 for d in (1, 1.004)); return a * g * np.minimum(1, t * 30) * np.minimum(1, t[::-1] * 25)
t = 0
for w, b, n in SONG: put_in(reed(N[n] * 2, b * BEAT * .92, .022), t, 1, .35); t += b * BEAT
beats = int(round(t / BEAT)); chords = ['DFA', 'CEG', 'DFA', 'CEG']; low, lowa = butter(2, 180 / (SR / 2)), None
for i in range(beats):
    m = i // 8 % 4; ch = 'DFA' if m == 3 and i % 8 >= 4 else chords[m]
    if i % 2: [put_in(reed(N[c], BEAT * .4, .016), i * BEAT, 1, .35) for c in ch]
    else: put_in(reed(N[ch[0]] / 2, BEAT * .7, .05), i * BEAT, 1, .2)
    x = rng.normal(0, 1, 5000) * np.exp(-np.arange(5000) / (900 if i % 2 == 0 else 260)); x = lfilter(*(butter(2, 170 / (SR / 2)) if i % 2 == 0 else butter(2, [1100 / (SR / 2), 3200 / (SR / 2)], 'band')), x)
    put_in(x, i * BEAT, .75 if i % 2 == 0 else .13, -.1)
ir = rng.normal(0, 1, (2, SR // 2)) * np.exp(-np.arange(SR // 2) / 2600.); ir /= np.sqrt((ir ** 2).sum(1))[:, None]
st = np.stack([a + .22 * fftconvolve(a, r)[:total] for a, r in zip((L, R), ir)], 1)[:int(t * SR)]; sf.write('/tmp/_shanty.wav', st / np.abs(st).max() * .9, SR)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/_shanty.wav', '-af', 'acompressor=threshold=-18dB:ratio=3,loudnorm=I=-16:TP=-1.5,aresample=44100', '-b:a', '80k', str(out / 'shanty.mp3')], check=True)
