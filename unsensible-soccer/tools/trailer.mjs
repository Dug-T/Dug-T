// Makes the trailer and the share pictures from the real game. Output goes in share/.
//   node tools/trailer.mjs          everything      node tools/trailer.mjs stills    just the pictures
// Needs Playwright's Chromium and ffmpeg.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'share'), tmp = join(process.env.TRAILER_TMP || tmpdir(), 'unsensible-trailer');
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); mkdirSync(out, { recursive: true });
const srv = createServer((q, r) => {
  const p = q.url.split('?')[0]; if (p === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!DOCTYPE html><body>'); }
  readFile(join(root, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': extname(p) === '.js' ? 'text/javascript' : 'text/plain' }); r.end(d); });
}).listen(0);
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage();
page.on('pageerror', e => { console.error(e); process.exit(1); });
await page.goto(`http://localhost:${srv.address().port}/`);
await page.evaluate(async () => { window.F = await import('/tools/film.js'); });
const png = u => Buffer.from(u.split(',')[1], 'base64');
for (const [n, w, h] of [['poster', 1080, 1350], ['card', 1200, 630]]) {
  writeFileSync(join(tmp, n + '.png'), png(await page.evaluate(n => F[n](), n)));
  ff('-i', join(tmp, n + '.png'), '-vf', `scale=iw*4:ih*4:flags=neighbor,crop=${w}:${h}`, ...(n === 'card' ? ['-q:v', '2'] : []), join(out, n === 'card' ? 'share.jpg' : 'post.png'));
}
if (process.argv[2] !== 'stills') {
  let n = 0;
  for (; ;) {
    const batch = await page.evaluate(n => { const o = []; for (let i = 0; i < 30; i++) { const u = F.frame(n + i); if (!u) break; o.push(u); } return o; }, n);
    batch.forEach((u, i) => writeFileSync(join(tmp, `f${String(n + i).padStart(5, '0')}.png`), png(u))); n += batch.length; if (batch.length < 30) break;
  }
  const { sounds, speech, info } = await page.evaluate(() => ({ sounds: F.sounds, speech: F.speech, info: F.info }));
  console.log(n, 'frames', info, sounds.length, 'sounds'); if (info.bend < 0) throw Error('no free kick went in');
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
  ff('-framerate', '30', '-i', join(tmp, 'f%05d.png'), '-i', join(tmp, 'a.webm'), '-t', String(len), '-vf', 'scale=iw*4:ih*4:flags=neighbor,crop=1080:1350,format=yuv420p', '-af', `loudnorm=I=-15:TP=-1.5:LRA=9,afade=t=out:st=${len - 1.2}:d=1.2`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-movflags', '+faststart', join(out, 'trailer.mp4'));
}
await browser.close(); srv.close();
