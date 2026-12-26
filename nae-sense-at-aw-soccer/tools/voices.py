# Records the players' lines into sound/voices.bin with Scottish voices.
# Needs: pip install piper-tts numpy; ffmpeg; node; and the unpacked model vits-piper-en_GB-vctk-medium from the
# sherpa-onnx project's tts-models release.      python3 tools/voices.py <model folder>
import json, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig
root, m = Path(__file__).resolve().parent.parent, Path(sys.argv[1])
lines = json.loads(subprocess.check_output(['node', root / 'tools/spoken.mjs']))
ids = json.loads((m / 'en_GB-vctk-medium.onnx.json').read_text())['speaker_id_map']
CAST = [ids[p] for p in ('p237', 'p241', 'p246', 'p247', 'p252', 'p255', 'p260', 'p263', 'p272', 'p275', 'p281', 'p284') if p in ids]     # Scottish men
print(len(lines), 'lines,', len(CAST), 'voices')
voice = PiperVoice.load(m / 'en_GB-vctk-medium.onnx')
def say(text, sid): return np.concatenate([c.audio_float_array for c in voice.synthesize(text, SynthesisConfig(speaker_id=sid, length_scale=.92))]), voice.config.sample_rate
def mp3(x):
    x = np.array(x[0], dtype=np.float32), x[1]
    loud = np.where(np.abs(x[0]) > .02)[0]; w = x[0][max(0, loud[0] - 400):loud[-1] + 1500]                                       # trim the silence
    w = np.clip(w * min(.13 / np.sqrt(np.mean(w ** 2)), 3 / np.abs(w).max()), -.95, .95)
    return subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(x[1]), '-ac', '1', '-i', '-', '-b:a', '40k', '-ar', '22050', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=w.astype('f4').tobytes(), capture_output=True, check=True).stdout, len(w) / x[1]
seen, said = {}, []
for text, how, row, second in lines:
    if text in seen: continue
    seen[text] = 1; said.append((text, say(how, CAST[(row * 5 + second * 7) % len(CAST)])))
with ThreadPoolExecutor(3) as ex: out = list(ex.map(lambda q: mp3(q[1]), said))
at, blob = {}, b''
for (text, _), (d, t) in zip(said, out):
    at[text] = [len(blob), len(d)]; blob += d
    if not .3 < t < 5: print('odd length', round(t, 2), text)
head = json.dumps(at).encode()
(root / 'sound/voices.bin').write_bytes(struct.pack('<I', len(head)) + head + blob)
print(round(sum(t for _, t in out)), 'seconds,', len(blob) // 1024, 'KB')
