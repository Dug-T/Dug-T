// Copies the web game (../ashbound) into www/ for Capacitor, and marks it as the store app so the game can tell.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), src = join(here, '..', '..', 'ashbound'), out = join(here, '..', 'www');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'js', 'lib', 'privacy.html']) if (existsSync(join(src, f))) cpSync(join(src, f), join(out, f), { recursive: true });
// PEER_HOST=peer.example.com (optionally :port) points multiplayer at your own PeerServer instead of the free public one
const peer = process.env.PEER_HOST ? (() => { const [host, port] = process.env.PEER_HOST.replace(/^https?:\/\//, '').split(':'); return { host, port: +(port || 443), path: process.env.PEER_PATH || '/', secure: (port || '443') === '443' }; })() : null;
const html = readFileSync(join(out, 'index.html'), 'utf8').replace('<head>', '<head>\n<script>window.ASHBOUND_APP = true;' + (peer ? ' window.ASHBOUND_PEER = ' + JSON.stringify(peer) + ';' : '') + '</script>');
writeFileSync(join(out, 'index.html'), html);
console.log('www/ built from', src);
