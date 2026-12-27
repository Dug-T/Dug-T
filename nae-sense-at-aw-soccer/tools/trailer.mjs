// Makes the trailer and the share pictures from the real game. Output goes in share/.
//   node tools/trailer.mjs          everything      node tools/trailer.mjs stills    just the pictures
//   node tools/trailer.mjs preview  a quick look: every twelfth frame, in the temporary folder (preview 2,4 for just those shots)
// Needs Playwright's Chromium and ffmpeg.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'share'), tmp = join(process.env.TRAILER_TMP || tmpdir(), 'nae-sense-trailer');
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); mkdirSync(out, { recursive: true });
const srv = createServer((q, r) => {
  const p = q.url.split('?')[0]; if (p === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!DOCTYPE html><body>'); }
  readFile(join(root, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': extname(p) === '.js' ? 'text/javascript' : 'text/plain' }); r.end(d); });
}).listen(0);
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const open = async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  page.on('pageerror', e => { console.error(e); process.exit(1); });
  await page.goto(`http://localhost:${srv.address().port}/`); await page.evaluate(async () => { window.F = await import('/tools/film.js'); }); return { browser, page };
};
const { browser, page } = await open(), pick = process.argv[2];
const png = u => Buffer.from(u.split(',')[1], 'base64');
for (const [n, w, h] of [['poster', 1080, 1350], ['card', 1200, 630]]) {
  writeFileSync(join(tmp, n + '.png'), png(await page.evaluate(n => F[n](), n)));
  ff('-i', join(tmp, n + '.png'), '-vf', `crop=${w}:${h}`, ...(n === 'card' ? ['-q:v', '2'] : []), join(out, n === 'card' ? 'share.jpg' : 'post.png'));
}
if (pick !== 'stills') {
  // three browsers film a shot each until they're all done
  const lens = await page.evaluate(() => F.lens), todo = lens.map((_, i) => i).filter(i => !process.argv[3] || process.argv[3].split(',').includes(String(i))).sort((a, b) => lens[b] - lens[a]), sounds = [], speech = [], n = lens.reduce((a, b) => a + b, 0); let info;
  await Promise.all([0, 1, 2].map(async () => {
    const o = await open();
    while (todo.length) {
      const i = todo.shift(), first = lens.slice(0, i).reduce((a, b) => a + b, 0);
      if (pick === 'preview') { (await o.page.evaluate(i => F.film(i, 0, 999, 12), i)).forEach((u, q) => writeFileSync(join(tmp, `s${String(i).padStart(2, '0')}-${String(q).padStart(2, '0')}.jpg`), png(u))); continue; }
      for (let k = 0; k < lens[i]; k += 15) (await o.page.evaluate(([i, k]) => F.film(i, k, 15), [i, k])).forEach((u, q) => writeFileSync(join(tmp, `f${String(first + k + q).padStart(5, '0')}.jpg`), png(u)));
    }
    const r = await o.page.evaluate(() => ({ sounds: F.sounds, speech: F.speech, info: F.info })); sounds.push(...r.sounds); speech.push(...r.speech); info = r.info; await o.browser.close();
  }));
  sounds.sort((a, b) => a.t - b.t); speech.sort((a, b) => a.t - b.t);
  console.log(n, 'frames', info, sounds.length, 'sounds'); if (info.bend < 0 || info.net < 0) throw Error('a shot meant to go in didn\'t');
  if (pick === 'preview') { await browser.close(); srv.close(); process.exit(); }
  // play the soundtrack for real, with the game's own sounds, and record it
  const len = n / 30, webm = await page.evaluate(async ({ sounds, speech, len }) => {
    let dest; const A = AudioContext, cn = AudioNode.prototype.connect;
    window.AudioContext = class extends A { constructor() { super(); window.ac = this; dest = this.createMediaStreamDestination(); } };
    AudioNode.prototype.connect = function (d, ...a) { return cn.call(this, d instanceof AudioDestinationNode ? dest : d, ...a); };
    const snd = await import('/js/audio.js'); snd.unlock(true); await new Promise(r => setTimeout(r, 400));
    const say = await import('/js/banter.js'); await say.load(); for (const s of speech) say.ready(s.text); await new Promise(r => setTimeout(r, 600));
    const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }), parts = []; rec.ondataavailable = e => parts.push(e.data);
    const t0 = await new Promise(r => { rec.onstart = () => r(performance.now()); rec.start(); });
    snd.music(true); snd.crowdLevel(.09, true);
    const at = (t, f) => setTimeout(f, Math.max(0, t * 1000 - (performance.now() - t0)));
    for (const s of sounds) at(s.t, () => snd.sfx(s.type, s.e)); for (let t = 3; t < len; t += 3) at(t, () => snd.crowdLevel(.09, true));
    for (const s of speech) at(s.t, () => { if (!say.speak(s.id, s.text)) throw Error('no recording of ' + s.text); });
    await new Promise(r => at(len + .1, r)); snd.music(false);
    await new Promise(r => { rec.onstop = r; rec.stop(); });
    const b = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s);
  }, { sounds, speech, len });
  writeFileSync(join(tmp, 'a.webm'), Buffer.from(webm, 'base64'));
  ff('-framerate', '30', '-i', join(tmp, 'f%05d.jpg'), '-i', join(tmp, 'a.webm'), '-t', String(len), '-vf', 'format=yuv420p', '-af', `loudnorm=I=-15:TP=-1.5:LRA=9,afade=t=out:st=${len - 1.2}:d=1.2`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '27', '-maxrate', '3500k', '-bufsize', '7000k', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-movflags', '+faststart', join(out, 'trailer.mp4'));
}
await browser.close(); srv.close();
