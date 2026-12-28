"""Turns a file saved from record.html (tam-voice.json, say) into the clips the game ships with.
   python3 -I tools/build-voice.py tam-voice.json     (needs ffmpeg; the file says who it is)
Each line is cut to where the talking is, cleaned of rumble, brought to one loudness and written to voice/raw/<who>/<key>.mp3. Then clear-voice.py makes the
clear copies the game plays."""
import array, base64, json, math, pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
src = sys.argv[1]; saved = json.load(open(src)); who = (sys.argv[2:] or [saved.get('who', 'wally')])[0]
assert re.fullmatch('[a-z]+', who)
root = pathlib.Path(__file__).resolve().parent.parent / 'voice'; out = root / 'raw' / who; out.mkdir(parents=True, exist_ok=True)
AIM = -17  # LUFS

def ff(args, data): return subprocess.run(['ffmpeg', '-hide_banner', '-nostdin' if data is None else '-y', '-i', 'pipe:0', *args], input=data, capture_output=True)
def clicks(data, a, b):
    """Moves the ends in past the click of a button: a short, quiet blip well apart from the words."""
    d = array.array('h', ff(['-af', f'atrim={a:.3f}:{b:.3f}', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], data).stdout); n = 160
    e = [math.sqrt(sum(x * x for x in d[i:i + n]) / n) for i in range(0, len(d) - n, n)]; ref = sorted(e)[int(len(e) * 0.95)] or 1; seg = []
    for i, v in enumerate(e):
        if v < ref * 0.07: continue
        if seg and i - seg[-1][1] < 9: seg[-1][1] = i + 1; seg[-1][2] = max(seg[-1][2], v)
        else: seg.append([i, i + 1, v])
    blip = lambda s: s[1] - s[0] < 16 and s[2] < ref * 0.45
    while len(seg) > 1 and blip(seg[-1]) and seg[-1][0] - seg[-2][1] > 30: seg.pop(); b = min(b, a + seg[-1][1] / 100 + 0.16)
    if len(seg) > 1 and blip(seg[0]) and seg[1][0] - seg[0][1] > 30: a += max(0, seg[1][0] / 100 - 0.07)
    return a, b
def one(l):
    key, a, b = l['key'], float(l['start']), float(l['end']); assert re.fullmatch('[a-z0-9]+', key)
    data = base64.b64decode(l['data']); a, b = clicks(data, a, b)
    if b - a < 0.02 * len(l['text']): return key, l['text'], b - a, 0, 'too short to be the words'
    cut = f'atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,aresample=44100,highpass=f=75'
    r = ff(['-af', cut + ',apad=whole_dur=3,ebur128=peak=true', '-f', 'null', '-'], data); m = re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr.decode()); lufs = float(m[-1]) if m else -99
    gain = max(-20, min(20, AIM - lufs)) if lufs > -60 else 0; n = b - a
    f = f'{cut},volume={gain:.2f}dB,alimiter=limit=0.89:level=false,afade=t=in:d=0.015,afade=t=out:st={max(0, n - 0.05):.3f}:d=0.05'
    r = ff(['-af', f, '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', '-y', str(out / f'{key}.mp3')], data)
    return key, l['text'], n, lufs, r.returncode
lines = saved['lines']; done = []
with ThreadPoolExecutor(4) as ex:
    for key, text, n, lufs, bad in ex.map(one, lines):
        if bad: print('LEFT OUT', text, '-', bad); continue
        done.append(key)
        if n < 0.6 or lufs < -45: print(f'check: {n:.2f}s {lufs} LUFS  {key}  {text}')
f = root / 'lines.json'; j = json.loads(f.read_text()) if f.exists() else {}; j[who] = sorted(set(j.get(who, [])) | set(done)); f.write_text(json.dumps(j, indent=0) + '\n'); print(len(done), 'clips for', who)
subprocess.run([sys.executable, '-I', str(pathlib.Path(__file__).with_name('clear-voice.py')), who], check=True)
