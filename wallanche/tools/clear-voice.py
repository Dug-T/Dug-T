"""Makes voice/ from the author's recordings in ../wallyhood/voice/raw/wally, treated so the words carry over the music:
less boom and hiss, more of the range that consonants live in, evened out, and one loudness.
   python3 -I tools/clear-voice.py     (needs ffmpeg). To add a line, add it to LINES here, VOICE in js/audio.js and the list in sw.js."""
import pathlib, re, subprocess
from concurrent.futures import ThreadPoolExecutor
LINES = dict(start='nv9d3b', fearnot='jrnxtf', cellar='8m6bpa', dreich='1q4scez', lenses='12v9rkw', floor='e3y1x6', wall='4bnzj1', hitit='1thb2wu', burstin='1e2tbm0', standback='1w93n8u', cape='dugr04', tunnel='f8e38l', bile='yk6od', wasnt='bxl6on', twenty='rd7nnl', sorted='i590', naebody='yjaf5r', fiddle='159nr57', blurry='1sl2lgm', door='1pyjme5', limited='wn2mb2', noise='1tuizk0')
AIM, CRISP = -14, -5  # loudness (LUFS); consonants (1.5 to 5 kHz) against body (200 to 500 Hz), in dB
here = pathlib.Path(__file__).resolve().parent.parent; src = here.parent / 'wallyhood/voice/raw/wally'
def run(f, af, *out): return subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-y', '-i', str(f), '-af', af, *(out or ('-f', 'null', '-'))], capture_output=True, text=True, check=True).stderr
def level(f, af): return float(re.search(r'mean_volume: (-?[\d.]+)', run(f, af + ',volumedetect'))[1])
def crisp(f, af='anull'): return level(f, af + ',highpass=f=1500,lowpass=f=5000') - level(f, af + ',highpass=f=200,lowpass=f=500')
def one(item):
    name, key = item; f = src / f'{key}.mp3'; o = here / f'voice/{name}.mp3'
    clean = 'highpass=f=100:p=2,afftdn=nr=10:nf=-48:tn=1,equalizer=f=300:t=q:w=0.9:g=-4,lowshelf=f=190:g=-6'
    up = max(0, min(11, CRISP - crisp(f, clean)))
    af = f'{clean},equalizer=f=3000:t=q:w=0.7:g={up:.1f},treble=g={min(3, up):.1f}:f=7000,deesser=i=0.35,acompressor=threshold=-22dB:ratio=2.5:attack=6:release=110:makeup=2'
    lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', run(f, af + ',apad=whole_dur=3,ebur128'))[-1])
    run(f, f'{af},volume={AIM - lufs:.2f}dB,aresample=176400,alimiter=limit=0.84:attack=2:release=60:level=false,aresample=44100', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', str(o))
    return f'{name:10} consonants {crisp(f):6.1f} -> {crisp(o):6.1f} dB   (lift {up:.1f})'
with ThreadPoolExecutor(4) as ex: print('\n'.join(ex.map(one, LINES.items())))
