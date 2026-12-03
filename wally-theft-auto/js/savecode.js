// Save codes: turn a save slot into a short text code (compressed and base64'd) that can be copied
// to another phone or computer and loaded there. No server needed.
const PREFIX_Z = 'WTA1-', PREFIX_P = 'WTA0-';

const b64url = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = (str) => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

export async function encodeSave(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') {
    try { return PREFIX_Z + b64url(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) { /* fall through */ }
  }
  return PREFIX_P + b64url(raw);
}
export async function decodeSave(code) {
  const c = String(code || '').replace(/\s+/g, '');
  let bytes;
  if (c.startsWith(PREFIX_Z)) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser is too old to read compressed codes');
    bytes = await pipe(unb64url(c.slice(PREFIX_Z.length)), new DecompressionStream('deflate-raw'));
  } else if (c.startsWith(PREFIX_P)) bytes = unb64url(c.slice(PREFIX_P.length));
  else throw new Error("That doesnae look like a Wally Theft Auto save code (they start WTA1-)");
  const obj = JSON.parse(new TextDecoder().decode(bytes));
  if (!obj || typeof obj !== 'object' || !('v' in obj)) throw new Error("That code's no' a save game");
  return obj;
}

// the pop-up: shows a code to copy, or a box to paste one into
export function codeDialog({ title, code, onLoad }) {
  const el = document.getElementById('codeBox');
  el.innerHTML = `<div class="card"><h2>${title}</h2>
    <p class="tag">${code ? 'Copy this code and paste it into the game on yer other phone or computer (SAVE SLOTS → LOAD A CODE).' : 'Paste a save code from another device. It goes into the slot ye pick, replacing what\'s there.'}</p>
    <textarea id="codeText" spellcheck="false" ${code ? 'readonly' : 'placeholder="WTA1-..."'}>${code || ''}</textarea>
    <p class="tag" id="codeMsg"></p>
    ${code ? '<button class="btn" id="codeCopy">📋 COPY CODE</button>' : [0, 1, 2].map((i) => `<button class="btn" data-load="${i}">📥 LOAD INTO SLOT ${i + 1}</button>`).join('')}
    <button class="btn alt" id="codeClose">◀ BACK</button></div>`;
  el.classList.remove('hidden');
  const msg = (t, bad) => { const m = document.getElementById('codeMsg'); m.textContent = t; m.style.color = bad ? '#ff7a7a' : '#7dff8a'; };
  document.getElementById('codeClose').onclick = () => el.classList.add('hidden');
  const ta = document.getElementById('codeText');
  if (code) {
    ta.onclick = () => ta.select();
    document.getElementById('codeCopy').onclick = async () => {
      try { await navigator.clipboard.writeText(code); msg('Copied! Now paste it on the other device.'); } catch (e) { ta.select(); document.execCommand && document.execCommand('copy'); msg('Selected. If it didnae copy, press and hold to copy it.'); }
    };
  } else {
    for (const b of el.querySelectorAll('[data-load]')) b.onclick = async () => {
      try { const obj = await decodeSave(ta.value); await onLoad(+b.dataset.load, obj); msg(`Loaded into slot ${+b.dataset.load + 1}!`); setTimeout(() => el.classList.add('hidden'), 900); } catch (e) { msg(e.message || 'That code didnae work', true); }
    };
  }
}
