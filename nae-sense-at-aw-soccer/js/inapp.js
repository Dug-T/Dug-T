// Facebook, Instagram and the like open links in a browser of their own, where iPhones often don't pass
// controllers on to the page. Nothing here can change that, so this offers the way out to the proper browser.
const ua = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(ua);
const app = (/Instagram/.test(ua) && 'Instagram') || (/Messenger/.test(ua) && 'Messenger') || (/FBAN|FBAV|FB_IAB/.test(ua) && 'Facebook') || (/TikTok|musical_ly|BytedanceWebview/.test(ua) && 'TikTok') || (/Snapchat/.test(ua) && 'Snapchat') || '';
let card = null, onLeave = () => {}, onStay = () => {};
if (app) {
  const url = location.origin + location.pathname, bare = url.replace(/^https?:\/\//, ''), to = IOS ? 'x-safari-' + url : `intent://${bare}#Intent;scheme=https;action=android.intent.action.VIEW;end`;
  card = document.createElement('div'); card.id = 'inapp'; card.hidden = true;
  card.innerHTML = `<button class="x" aria-label="Close">&times;</button><b>Using a controller?</b><p>${app}'s own browser can block controllers. ${IOS ? 'Safari' : 'Your normal browser'} works better.</p>
    <div><a>Open in ${IOS ? 'Safari' : 'browser'}</a><button class="copy">Copy link</button></div><p class="how">If that does nothing, copy the link and paste it into ${IOS ? 'Safari' : 'your browser'}.</p>`;
  const link = card.querySelector('a'), copy = card.querySelector('.copy'); link.href = to;
  card.querySelector('.x').onclick = () => { card.remove(); card = null; };
  copy.onclick = async () => {
    let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch { /* the old way, then */ }
    if (!ok) { const t = document.createElement('textarea'); t.value = url; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; document.body.append(t); t.select(); t.setSelectionRange(0, 999); try { ok = document.execCommand('copy'); } catch { /* shown below */ } t.remove(); }
    copy.textContent = ok ? 'Copied' : 'Copy link'; if (!ok) card.querySelector('.how').textContent = url;
  };
  // A page can't close the app's browser, so once they've gone the game here stops dead, sound and all.
  link.addEventListener('click', () => {
    onLeave(); try { window.close(); } catch { /* not allowed, as expected */ }
    const end = document.createElement('div'); end.id = 'gone';
    end.innerHTML = `<div><b>Game stopped here</b><p>It's opening in ${IOS ? 'Safari' : 'your browser'}. You can close this page.</p><button class="copy">Copy link</button><button class="stay">Play here instead</button></div>`;
    end.querySelector('.copy').onclick = e => { copy.onclick(); setTimeout(() => { e.target.textContent = copy.textContent; }, 150); };
    end.querySelector('.stay').onclick = () => { end.remove(); onStay(); };
    document.body.append(end);
  });
  document.body.append(card);
}
export function leaving(stop, start) { onLeave = stop; onStay = start; }
export function offer(on) { if (card && card.hidden === on) card.hidden = !on; }        // only on the title screen
export function padWorks() { if (card) { card.remove(); card = null; } }
