"""Makes the clips the game plays (voice/<who>/) from the recordings as they were made (voice/raw/<who>/): less boom and hiss,
more of the range that consonants live in, evened out, and one loudness. The recordings themselves are never changed.
   python3 -I tools/clear-voice.py [who]     (needs ffmpeg; everybody if nobody is named)"""
import pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
AIM, CRISP = -14, -5  # loudness (LUFS); consonants (1.5 to 5 kHz) against body (200 to 500 Hz), in dB
root = pathlib.Path(__file__).resolve().parent.parent / 'voice'
def run(f, af, *out): return subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-y', '-i', str(f), '-af', af, *(out or ('-f', 'null', '-'))], capture_output=True, text=True, check=True).stderr
def level(f, af): return float(re.search(r'mean_volume: (-?[\d.]+)', run(f, af + ',volumedetect'))[1])
def crisp(f, af='anull'): return level(f, af + ',highpass=f=1500,lowpass=f=5000') - level(f, af + ',highpass=f=200,lowpass=f=500')
def one(f):
    o = root / f.parent.name / f.name; o.parent.mkdir(exist_ok=True)
    clean = 'highpass=f=100:p=2,afftdn=nr=10:nf=-48:tn=1,equalizer=f=300:t=q:w=0.9:g=-4,lowshelf=f=190:g=-6'
    up = max(0, min(11, CRISP - crisp(f, clean)))
    af = f'{clean},equalizer=f=3000:t=q:w=0.7:g={up:.1f},treble=g={min(3, up):.1f}:f=7000,deesser=i=0.35,acompressor=threshold=-22dB:ratio=2.5:attack=6:release=110:makeup=2'
    lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', run(f, af + ',apad=whole_dur=3,ebur128'))[-1])
    run(f, f'{af},volume={max(-20, min(20, AIM - lufs)):.2f}dB,aresample=176400,alimiter=limit=0.84:attack=2:release=60:level=false,aresample=44100', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', str(o))
    return f, crisp(f), crisp(o)
files = sorted((root / 'raw').glob((sys.argv[1] if len(sys.argv) > 1 else '*') + '/*.mp3')); assert files, 'no recordings found'
with ThreadPoolExecutor(4) as ex: done = list(ex.map(one, files))
mean = lambda k: sum(d[k] for d in done) / len(done)
print(f'{len(done)} clips; consonants on average {mean(1):.1f} -> {mean(2):.1f} dB; dullest now {min(d[2] for d in done):.1f}, sharpest {max(d[2] for d in done):.1f}')
