// The world's times for the stage of the day. There is no server of ours: each time is a small note left on the same free public message
// service that lists the online races, one note per player per day. A day is all it has to last. Anybody can write there, so what arrives is
// checked, and nothing here is proof of anything.
import { MQTT } from './mqtt.js';
import { BROKERS } from './net.js';
const ROOT = 'flatoot/v1/day/', DAY = /^day\d{8}$/, PID = /^[a-z0-9]{10}$/;
export class Board {
  constructor({ broker, clean, cars }) { this.brokers = broker ? [broker] : BROKERS; this.clean = clean; this.cars = cars; this.rows = new Map(); }
  // One connection, kept while the board is being looked at
  async connect() {
    if (this.m && this.m.connected) return true; if (this.trying) return this.trying;
    return (this.trying = (async () => { for (const url of this.brokers) { const m = new MQTT(url); try { await m.connect('foot-b' + Math.random().toString(36).slice(2, 10), null, 6000); this.m = m; m.onMessage = (t, p) => this.got(t, p); m.onClose = () => { this.m = null; this.day = null; }; return true; } catch (e) { /* the next one */ } } return false; })().finally(() => (this.trying = null)));
  }
  got(topic, p) {
    const [day, pid] = topic.slice(ROOT.length).split('/'); if (day !== this.day || !PID.test(pid)) return; if (!p) { this.rows.delete(pid); return this.tell(); } if (p.length > 200 || (this.rows.size >= 400 && !this.rows.has(pid))) return;
    let r; try { r = JSON.parse(p); } catch (e) { return; } if (!r || typeof r !== 'object' || !Number.isFinite(r.t) || r.t < this.least || r.t > 900) return; this.rows.set(pid, { pid, name: this.clean(r.n), t: Math.round(r.t * 100) / 100, car: typeof r.c === 'string' && Object.hasOwn(this.cars, r.c) ? r.c : 'stag' }); this.tell();
  }
  tell() { clearTimeout(this.tT); this.tT = setTimeout(() => this.on && this.on(this.top()), 60); }
  top(n = 10) { return [...this.rows.values()].sort((a, b) => a.t - b.t).map((r, i) => ({ ...r, place: i + 1 })).slice(0, n); }
  // Watch a day's board. least: quicker than this cannot be real.
  async watch(day, least, on) { if (!DAY.test(day)) return false; if (!(await this.connect())) return false; this.on = on; this.least = least; if (this.day !== day) { if (this.day) this.m.unsubscribe(ROOT + this.day + '/+'); this.day = day; this.rows.clear(); this.m.subscribe(ROOT + day + '/+', 1); } this.tell(); return true; }
  // Leave my time. The note from the last day I did this is taken away again.
  async post(day, me, old) { if (!DAY.test(day) || !(await this.connect())) return false; if (old && old.day !== day && DAY.test(old.day) && PID.test(me.pid)) this.m.publish(ROOT + old.day + '/' + me.pid, '', true, 1); this.m.publish(`${ROOT}${day}/${me.pid}`, JSON.stringify({ n: this.clean(me.name), t: Math.round(me.t * 100) / 100, c: me.car }), true, 1); return true; }
  close() { if (this.m) this.m.close(); this.m = null; this.day = null; this.on = null; }
}
