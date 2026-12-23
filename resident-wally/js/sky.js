// Day, night and the weather. One number says how light it is (0 night, 1 day) and four describe the
// weather (cloud, snow, fog, wind); everything that shows them is set here each frame: sun and moon,
// sky, fog, mist, falling snow, reflections, bloom, the picture grade and the wind's sound.
// The sun stands where the moon does, so shadows and light shafts need no second direction.
import * as THREE from 'three';
import { FOGWIND } from './world.js';
import { LOW } from './mats.js';

export const WEATHER = {
  clear: { cloud: 0.12, snow: 0.06, fog: 0.75, wind: 0.6 },
  snow: { cloud: 0.6, snow: 0.75, fog: 1, wind: 1, say: 'It has started to snow.' },
  storm: { cloud: 1, snow: 1, fog: 2.1, wind: 3, say: 'A blizzard is blowing in.' },
  mist: { cloud: 0.7, snow: 0.12, fog: 1.9, wind: 0.3, say: 'Fog is rolling in.' },
};
const NEXT = { clear: ['snow', 'snow', 'mist'], snow: ['clear', 'clear', 'storm'], storm: ['snow'], mist: ['clear', 'snow'] };
const LAST = { clear: [120, 220], snow: [90, 170], storm: [55, 85], mist: [70, 120] };
const C = (h) => new THREE.Color(h), lerp = THREE.MathUtils.lerp;
// each: night, day, and day under heavy cloud
const FOG = [C(0x121826), C(0x7c9fd0), C(0xa3abb6)], SUN = [C(0xb4c6ff), C(0xffe2b8), C(0xc8d2e0)], SKY = [C(0x7084b8), C(0xa8c4f0), C(0xaeb8c6)], GND = [C(0x1c1a22), C(0x7a828e), C(0x7a7e86)], LAYER = [C(0x8fa0bf), C(0xd4dfec), C(0xc0c8d2)];
const mix3 = (out, a, d, k) => out.copy(a[1]).lerp(a[2], k).lerp(a[0], 1 - d);

export class Sky {
  constructor(world) { this.world = world; this.now = { ...WEATHER.snow }; this.kind = 'snow'; this.t = 150; this.day = 0; this.want = 0; this.sight = 1; this.hold = 0; }
  // start this weather now (or drift into it), and keep it for `hold` seconds
  set(kind, hold = 0, instant = false) { this.kind = kind; this.t = hold || LAST[kind][0]; this.hold = hold; if (instant) Object.assign(this.now, WEATHER[kind]); }
  update(dt, day, post, audio, free, say) {
    const W = this.world, n = this.now;
    this.day = day;
    if (free) {
      this.t -= dt;
      if (this.t <= 0) { const o = NEXT[this.kind], k = o[Math.floor(Math.random() * o.length)], l = LAST[k]; this.set(k); this.hold = 0; this.t = l[0] + Math.random() * (l[1] - l[0]); if (WEATHER[k].say) say(WEATHER[k].say); }
    }
    const to = WEATHER[this.kind], k = 1 - Math.exp(-dt / 5); // about fifteen seconds from one weather to the next
    for (const p of ['cloud', 'snow', 'fog', 'wind']) n[p] += (to[p] - n[p]) * k;
    const gloom = Math.max(0, Math.min(1, (n.cloud - 0.3) / 0.7)); // how much the cloud hides the sun
    this.sight = 1 - 0.4 * Math.max(0, Math.min(1, n.fog - 1)); // creatures see less far in thick weather
    const s = W.scene, d = day;
    mix3(s.fog.color, FOG, d, gloom); s.fog.density = lerp(0.022 * n.fog, 0.0155 * Math.max(0.45, n.fog * 1.25 - 0.5), d); if (LOW.on) s.fog.density *= 1.1; W.cap = Math.max(45, Math.round((LOW.on ? 1.7 : 2) / s.fog.density / 4) * 4); /* the mist hides 95% of what stands there (98% on High) */ W.reach = d > 0.5 && n.fog < 0.95 ? 1.4 : 1; // a clear day shows more of the valley
    mix3(W.moon.color, SUN, d, gloom); W.moon.intensity = lerp(1.5 * (1 - 0.3 * gloom), 3.1 * (1 - 0.75 * gloom), d);
    mix3(W.hemi.color, SKY, d, gloom); mix3(W.hemi.groundColor, GND, d, gloom); W.hemi.intensity = lerp(0.9, 0.7 + 0.45 * gloom, d) * (LOW.on ? lerp(1.25, 1.5, d) : 1); // Low has no sky reflections to brighten it
    const u = W.skyMat.uniforms; u.day.value = d; u.cloud.value = n.cloud; u.fogC.value.copy(s.fog.color);
    // the haze toward the light (rgb) and how thick the ground mist lies (w)
    const g = 1 - 0.8 * gloom * d; FOGWIND.r = lerp(0.35, 0.5, d) * g; FOGWIND.g = lerp(0.42, 0.4, d) * g; FOGWIND.b = lerp(0.6, 0.26, d) * g; FOGWIND.mist = lerp(0.6 + 0.4 * n.fog, Math.max(0.08, 0.55 * (n.fog - 0.7)), d); FOGWIND.lift = lerp(1.5, 1.04, d);
    const f = W.snowMat.uniforms; f.amt.value = n.snow; W.windT = (W.windT || 0) + dt * n.wind; FOGWIND.blow = n.wind; f.drift.value = W.windT; W.snowMat.blending = d > 0.4 ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const l of W.fogLayers) { mix3(l.material.color, LAYER, d, gloom); l.material.opacity = 0.1 * n.fog * lerp(1, 0.6 * Math.max(0.15, Math.min(1, n.fog - 0.6)), d); }
    const env = d > 0.5 ? W.envDay : W.envNight; if (env && s.environment !== env) s.environment = env;
    if (post) {
      post.bloom.strength = lerp(0.75, 0.22, d); post.bloom.threshold = lerp(0.82, 1.15, d); post.u.day.value = d;
      if (post.atmos) post.atmos.uniforms.ray.value.setRGB(lerp(0.4, 0.75, d), lerp(0.5, 0.6, d), lerp(0.75, 0.38, d));
      this.rays = 1 - 0.85 * gloom;
    }
    if (audio && Math.abs((this.blow || 0) - n.wind) > 0.04) { this.blow = n.wind; audio.wind(n.wind); }
  }
}
