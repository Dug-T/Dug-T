// Copied from Mean Life (mean-life/js/mp/mqtt.js).
// A small MQTT 3.1.1 client over WebSockets: just what multiplayer needs to talk to a free public broker
// (connect with a last will, subscribe, publish at QoS 0 with or without retain, keep alive).
const enc = new TextEncoder(), dec = new TextDecoder();

function lenBytes(n) {
  const out = [];
  do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; out.push(b); } while (n > 0);
  return out;
}
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const bin = (b) => [b.length >> 8, b.length & 255, ...b];
function packet(type, body) { return new Uint8Array([type, ...lenBytes(body.length), ...body]); }

export class MQTT {
  // url: wss://host:port/path
  constructor(url) {
    this.url = url; this.ws = null; this.connected = false; this.pid = 1;
    this.onMessage = null; this.onClose = null; this.buf = new Uint8Array(0);
  }

  connect(clientId, will, timeout = 6000) {
    return new Promise((resolve, reject) => {
      let done = false;
      const fail = (why) => { if (done) return; done = true; try { this.ws && this.ws.close(); } catch (e) { /* ignore */ } reject(new Error(why)); };
      const timer = setTimeout(() => fail('timed out'), timeout);
      let ws;
      try { ws = new WebSocket(this.url, ['mqtt']); } catch (e) { fail('blocked'); return; }
      this.ws = ws; ws.binaryType = 'arraybuffer';
      ws.onerror = () => fail('could not connect');
      ws.onclose = () => { const was = this.connected; this.connected = false; clearInterval(this.pingT); if (!done) fail('closed'); else if (was && this.onClose) this.onClose(); };
      ws.onopen = () => {
        let flags = 0x02; // clean session
        let payload = str(clientId);
        if (will) { flags |= 0x04 | (will.retain ? 0x20 : 0); payload = payload.concat(str(will.topic), bin(enc.encode(will.payload || ''))); }
        const body = [...str('MQTT'), 4, flags, 0, 30, ...payload];
        ws.send(packet(0x10, body));
      };
      this._connack = (code) => {
        clearTimeout(timer);
        if (code !== 0) { fail('refused ' + code); return; }
        done = true; this.connected = true;
        this.pingT = setInterval(() => this.send(new Uint8Array([0xc0, 0])), 20000);
        resolve(this);
      };
      ws.onmessage = (e) => this._data(new Uint8Array(e.data));
    });
  }

  send(bytes) { if (this.ws && this.ws.readyState === 1) this.ws.send(bytes); }

  // qos 1: the broker makes sure subscribers get it (it would drop a qos 0 message for a busy subscriber)
  publish(topic, payload, retain = false, qos = 0) {
    let body = str(topic);
    if (qos) { const id = this.pid++ & 0xffff || 1; body.push(id >> 8, id & 255); }
    body = body.concat([...enc.encode(payload)]);
    this.send(packet(0x30 | (qos ? 2 : 0) | (retain ? 1 : 0), body));
  }

  subscribe(filter, qos = 0) { const id = this.pid++ & 0xffff || 1; this.send(packet(0x82, [id >> 8, id & 255, ...str(filter), qos])); }
  unsubscribe(filter) { const id = this.pid++ & 0xffff || 1; this.send(packet(0xa2, [id >> 8, id & 255, ...str(filter)])); }
  close() { try { this.send(new Uint8Array([0xe0, 0])); this.ws.close(); } catch (e) { /* ignore */ } this.connected = false; clearInterval(this.pingT); }

  // packets can arrive split across, or packed into, WebSocket messages
  _data(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf); b.set(chunk, this.buf.length);
    let i = 0;
    for (;;) {
      if (b.length - i < 2) break;
      let len = 0, mul = 1, j = i + 1, ok = false;
      while (j < b.length && j < i + 5) { const c = b[j++]; len += (c & 127) * mul; mul *= 128; if (!(c & 128)) { ok = true; break; } }
      if (!ok || j + len > b.length) break;
      this._packet(b[i], b.subarray(j, j + len));
      i = j + len;
    }
    this.buf = b.slice(i);
  }

  _packet(h, d) {
    const type = h >> 4;
    if (type === 2) { if (this._connack) this._connack(d[1]); return; }
    if (type === 3) {
      const tl = (d[0] << 8) | d[1];
      const topic = dec.decode(d.subarray(2, 2 + tl));
      let p = 2 + tl;
      const qos = (h >> 1) & 3;
      if (qos > 0) { const id = [d[p], d[p + 1]]; p += 2; if (qos === 1) this.send(new Uint8Array([0x40, 2, ...id])); }
      if (this.onMessage) this.onMessage(topic, dec.decode(d.subarray(p)), !!(h & 1));
    }
  }
}
