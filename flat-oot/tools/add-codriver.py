#!/usr/bin/env python3
"""Puts a co-driver recorded on record.html into the game for everybody: python3 tools/add-codriver.py <flat-oot-co-driver.json>
Writes voice/own-*.mp3 and voice/own.json. Needs ffmpeg. Run it again with a newer export to replace the old one."""
import sys, json, base64, pathlib, subprocess, re
here = pathlib.Path(__file__).resolve().parent.parent / 'voice'; o = json.loads(pathlib.Path(sys.argv[1]).read_text()); assert o['game'] == 'flat-oot'
lines = json.loads((here / 'lines.json').read_text()); known = {f'{ev}-{i}': (ev, l['text']) for ev, ls in lines.items() for i, l in enumerate(q for q in ls if q['who'] == 'wally')}
clips = {k: base64.b64decode(v, validate=True) for k, v in o['clips'].items() if k in known}; assert clips, 'nothing in there'
for f in here.glob('own-*.mp3'): f.unlink()
out = {}
for k, wav in clips.items():
    ev, text = known[k]; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'wav', '-i', 'pipe:0', '-ar', '32000', '-ac', '1', '-b:a', '64k', str(here / f'own-{k}.mp3')], input=wav, check=True); out.setdefault(ev, []).append({'who': 'own', 'id': f'own-{k}', 'text': text})
(here / 'own.json').write_text(json.dumps({'name': re.sub(r"[^\w .'-]", '', o.get('name', ''))[:14] or 'Me', 'lines': out}, indent=0)); print(len(clips), 'of', len(known), 'lines added')
