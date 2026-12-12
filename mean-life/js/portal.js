// Games sites. On CrazyGames (crazygames.com, or ?portal=crazygames to try it) the game uses the site's SDK:
// it says when it's loading and when you're playing, shows an ad at the natural breaks (retrying after a death,
// between chapters, at the end of a match), offers a "watch an ad" reward, and makes invite links that bring a
// friend into your game on the site. Everywhere else (GitHub Pages) every call here quietly does nothing.
// index.html loads the SDK and starts it (window.ML_CG), so that "loading" is reported from the very start.

export const PORTAL = window.ML_PORTAL || null;

const GAP = 150;          // at least this many seconds between break ads (the site has its own limit too)
const FIRST = 60;         // and none in the first minute of a visit
const now = () => Date.now() / 1000;
const ss = {              // sessionStorage, which a strict browser can refuse
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } },
};
if (PORTAL && !ss.get('ml_visit')) ss.set('ml_visit', String(now()));

let sdk = null, playing = false, adOn = false, sdkMuted = false;
const muteFns = [];
const setMute = () => { for (const f of muteFns) f(adOn || sdkMuted); };
const call = (f) => { try { const r = f(); if (r && r.catch) r.catch(() => {}); return r; } catch (e) { return undefined; } };

const ready = (window.ML_CG || Promise.resolve(null)).then((s) => {
  sdk = s || null;
  if (sdk) {
    const upd = () => { sdkMuted = !!(sdk.game.settings && sdk.game.settings.muteAudio); setMute(); };
    call(() => sdk.game.addSettingsChangeListener(upd)); upd();
  }
  return sdk;
}, () => null);

function video(type) {
  return new Promise((resolve) => {
    if (!sdk || adOn) { resolve(false); return; }
    const was = playing;
    let done = false;
    const end = (ok) => {
      if (done) return; done = true;
      adOn = false; setMute();
      if (was) portal.setPlaying(true);
      resolve(ok);
    };
    try {
      sdk.ad.requestAd(type, {
        adStarted() {
          adOn = true; setMute();
          if (playing) { call(() => sdk.game.gameplayStop()); playing = false; }
          if (document.pointerLockElement) document.exitPointerLock();
        },
        adFinished() { if (type === 'midgame') ss.set('ml_lastad', String(now())); end(true); },
        adError() { end(false); },
      });
    } catch (e) { end(false); }
  });
}

export const portal = {
  on: !!PORTAL,
  ready,
  get sdk() { return sdk; },
  // the game has loaded (index.html said loading started)
  loadingStop() { ready.then(() => { if (sdk) call(() => sdk.game.loadingStop()); }); },
  // called every frame: are you in the middle of playing?
  setPlaying(on) {
    if (!sdk || adOn || on === playing) return;
    playing = on;
    call(() => (on ? sdk.game.gameplayStart() : sdk.game.gameplayStop()));
  },
  // a win, a finished chapter: the site celebrates a little
  happy() { if (sdk) call(() => sdk.game.happytime()); },
  // a natural break: show an ad if it's been long enough since the last one. Always resolves (ad or not).
  midgame() {
    if (!sdk) return Promise.resolve(false);
    const t = now(), last = +(ss.get('ml_lastad') || 0), visit = +(ss.get('ml_visit') || t);
    if (t - visit < FIRST || t - last < GAP) return Promise.resolve(false);
    return video('midgame');
  },
  // a reward ad: resolves true only if it was watched to the end
  canReward() { return !!sdk; },
  rewarded() { return video('rewarded'); },
  // mute the game while an ad plays, or when the site's own mute is on
  onMute(fn) { muteFns.push(fn); fn(adOn || sdkMuted); },
  // a link to the game on the site that passes these on to whoever opens it
  async inviteLink(params) {
    if (!sdk) return null;
    try { return await sdk.game.inviteLink(params); } catch (e) { return null; }
  },
  // what an invite link passed in (or null)
  inviteParam(name) {
    if (sdk && typeof sdk.game.getInviteParam === 'function') { try { const v = sdk.game.getInviteParam(name); if (v) return String(v); } catch (e) { /* ignore */ } }
    return null;
  },
  // when the site asks to join a friend's game while this one's already open
  onJoin(fn) { ready.then(() => { if (sdk && typeof sdk.game.addJoinRoomListener === 'function') call(() => sdk.game.addJoinRoomListener(fn)); }); },
};
