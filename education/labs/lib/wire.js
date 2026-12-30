/* The bytes a controller sends. From a real one, if the browser may read it (WebHID: Chrome and Edge on a computer), or from
   a practice controller that packs what the controller on the screen does into a report of 20 bytes.

     const wire = new Wire(controls);
     wire.on("report", r => ...);          // { id, bytes, time }   bytes leave out the report number
     wire.on("source", () => ...);         // another controller, or the real one was unplugged
     wire.fields                           // what is known about the bytes: [{ name, offset, bit, bits, signed, zero, scale, unit }]
     wire.read(field)                      // that field of the last report, as a number in its unit
     wire.motion()                         // { ax, ay, az } in g, { gx, gy, gz } in degrees per second, or null
     await wire.connect()                  // inside a click. The browser shows its own list, and the student picks
     await wire.light(255, 107, 44)        // false when this controller has no light bar
     await wire.shake(strong, weak)        // 0 to 1, for a controller that the browser can't shake by itself

   Axes of the motion sensor: x to the right, y out of the front, z toward the player. Flat on a table y reads 1 g.

   practice controllers: new Wire(controls, { code: "spring" }) shuffles the report. The same code gives the same report, so
   every team can get a report of its own, and the teacher's key knows it. Without a code it is the report of the student sheet. */

import MODELS from "./hid-models.js";
import { stream, bell } from "./practice.js";

export const canWire = () => "hid" in navigator;

const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xEDB88320 : n >>> 1; return n >>> 0; });
export function crc32(bytes, start = []) { let c = 0xFFFFFFFF; for (const b of [...start, ...bytes]) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/* The number in a field. Bits count from the lowest one, bytes from the lowest place. A field marked big has its high byte first. */
export function take(bytes, f) {
    if (f.offset * 8 + f.bit + f.bits > bytes.length * 8) return null;
    let v = 0; if (f.big) for (let i = 0; i < f.bits; i += 8) v = v * 256 + bytes[f.offset + i / 8]; else for (let i = 0; i < f.bits; i++) { const b = f.offset * 8 + f.bit + i; if (bytes[b >> 3] >> (b & 7) & 1) v += 2 ** i; }
    return f.signed && v >= 2 ** (f.bits - 1) ? v - 2 ** f.bits : v;
}
export const measure = (bytes, f) => { const v = take(bytes, f); return v === null ? null : (v - f.zero) * f.scale; };
const field = ([name, offset, bit, bits, signed, zero, scale, unit]) => ({ name, offset, bit, bits, signed: !!signed, zero, scale, unit });

/* ---- the practice controller: 16 bytes of content and a checksum ---- */

const FACE = ["x", "a", "b", "y"], SHOULDER = ["lb", "rb", "lt", "rt", "back", "start", "ls", "rs"], HAT = { "0 1": 0, "1 1": 1, "1 0": 2, "1 -1": 3, "0 -1": 4, "-1 -1": 5, "-1 0": 6, "-1 1": 7, "0 0": 8 };
const WORD = { x: "X", a: "A", b: "B", y: "Y", lb: "left bumper", rb: "right bumper", lt: "left trigger, pulled", rt: "right trigger, pulled", back: "View", start: "Menu", ls: "left stick, pressed", rs: "right stick, pressed" };

export function practiceReport(code = "") {
    let blocks = ["count", "left", "right", "pad", "more", "pull", "lean", "power"], hatLow = true, up = 0, face = FACE, more = SHOULDER, big = false;
    if (code) {
        const r = stream("report " + String(code).trim().toLowerCase()), mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
        blocks = mix(blocks); hatLow = r() < 0.5; up = r() < 0.5 ? 1 : 0; face = mix(face); more = mix(more); big = r() < 0.35;
    }
    const f = [], add = (name, offset, bit, bits, extra = {}) => f.push({ name, offset, bit, bits, signed: false, zero: 0, scale: 1, unit: "", ...extra }); let at = 0;
    for (const b of blocks) {
        if (b === "count") add("report counter", at++, 0, 8);
        else if (b === "left" || b === "right") { add(b + " stick x", at++, 0, 8, { key: b[0] + "x" }); add(b + " stick y", at++, 0, 8, { key: b[0] + "y", up }); }
        else if (b === "pad") { add("D-pad", at, hatLow ? 0 : 4, 4, { key: "hat" }); face.forEach((k, i) => add(WORD[k], at, (hatLow ? 4 : 0) + i, 1, { key: k })); at++; }
        else if (b === "more") { more.forEach((k, i) => add(WORD[k], at, i, 1, { key: k })); at++; }
        else if (b === "pull") { add("left trigger", at++, 0, 8, { key: "LT" }); add("right trigger", at++, 0, 8, { key: "RT" }); }
        else if (b === "lean") for (const a of ["x", "y", "z"]) { add("acceleration " + a, at, 0, 16, { signed: true, scale: 1 / 8192, unit: "g", key: "a" + a, big }); at += 2; }
        else if (b === "power") { add("battery", at, 0, 4, { key: "bat" }); add("charging", at, 4, 1, { key: "cable" }); at++; }
    }
    f.push({ name: "checksum", offset: 16, bit: 0, bits: 32, signed: false, zero: 0, scale: 1, unit: "" });
    return { length: 20, id: 1, fields: f, big };
}

export function pack(model, s, { counter = 0, a = [0, 1, 0], battery = 9, cable = 0 } = {}) {
    const o = new Uint8Array(model.length), stick = v => Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5))), put = (f, v) => { for (let i = 0; i < f.bits; i++) if (Math.floor((v < 0 ? v + 2 ** f.bits : v) / 2 ** i) % 2) { const n = f.offset * 8 + f.bit + i; o[n >> 3] |= 1 << (n & 7); } };
    for (const f of model.fields) {
        const k = f.key;
        if (f.name === "report counter") put(f, counter & 255);
        else if (k === "hat") put(f, HAT[`${Math.sign(s.b.right - s.b.left)} ${Math.sign(s.b.up - s.b.down)}`]);
        else if (/^[lr][xy]$/.test(k || "")) put(f, stick(k[1] === "y" && !f.up ? -s[k] : s[k]));
        else if (k === "LT" || k === "RT") put(f, Math.round((k === "LT" ? s.lt : s.rt) * 255));
        else if (/^a[xyz]$/.test(k || "")) { const v = Math.max(-32768, Math.min(32767, Math.round(a["xyz".indexOf(k[1])] * 8192))); if (f.big) { const u = v < 0 ? v + 65536 : v; o[f.offset] = u >> 8; o[f.offset + 1] = u & 255; } else put(f, v); }
        else if (k === "bat") put(f, battery); else if (k === "cable") put(f, cable);
        else if (k) put(f, s.b[k] > (k === "lt" || k === "rt" ? 0.12 : 0.5) ? 1 : 0);
    }
    const c = crc32(o.subarray(0, 16)); for (let i = 0; i < 4; i++) o[16 + i] = c >>> (8 * i);
    return o;
}

/* ---- both kinds behind one face ---- */

const FEATURE = { usb: { "DualSense": 5, "DualShock 4": 2 }, bluetooth: { "DualSense": 5, "DualShock 4": 5 } };

export class Wire {
    #hear = {}; #dev = null; #run = 0; #n = 0; #scale = null; #seq = 0; #lit = false;

    constructor(controls, { code = "", rate = 125, practice = true } = {}) {
        this.controls = controls; this.rate = rate; this.auto = practice; this.lean = [0, 1, 0]; this.last = null; this.r = stream("wire");
        this.useCode(code); if (practice) this.practice();
    }

    on(what, fn) { (this.#hear[what] ||= new Set()).add(fn); return () => this.#hear[what].delete(fn); }
    #tell(what, ...a) { for (const fn of this.#hear[what] || []) fn(...a); }

    useCode(code = "") { this.code = code; this.model = practiceReport(code); if (!this.#dev) this.#tell("source"); }
    get real() { return !!this.#dev; }
    get name() { return this.#dev ? this.info?.name || this.#dev.productName || "Controller" : "Practice controller"; }
    get fields() { return this.#dev ? this.report?.fields || [] : this.model.fields; }

    #give(id, bytes, time) { this.last = { id, bytes, time }; this.#tell("report", this.last); }

    /* The practice controller sends by itself, like a real one. lean: which way gravity points, in g. */
    practice() {
        clearInterval(this.#run); const born = performance.now(); this.#n = 0;
        this.#run = setInterval(() => {
            const now = performance.now(), due = Math.min(this.#n + 6, Math.floor((now - born) * this.rate / 1000));
            for (; this.#n < due; this.#n++) { const s = this.controls.state, q = v => v + bell(this.r) * 0.0016, t = { ...s, lx: q(s.lx), ly: q(s.ly), rx: q(s.rx), ry: q(s.ry) }; this.#give(1, pack(this.model, t, { counter: this.#n, a: this.lean.map(v => v + bell(this.r) * 0.0035) }), now); }
            if (due < Math.floor((now - born) * this.rate / 1000) - 50) this.#n = Math.floor((now - born) * this.rate / 1000);          // the page was asleep
        }, 1000 / this.rate);
    }

    async connect() {
        if (!canWire()) return false;
        const [dev] = await navigator.hid.requestDevice({ filters: [{ usagePage: 1, usage: 5 }, { usagePage: 1, usage: 4 }] });
        if (!dev) return false;
        if (!dev.opened) await dev.open();
        clearInterval(this.#run); this.#dev?.close(); this.#dev = dev; this.#scale = null; this.#lit = false; this.last = null;
        const longest = Math.max(0, ...dev.collections.flatMap(c => c.inputReports || []).map(r => (r.items || []).reduce((s, i) => s + i.reportSize * i.reportCount, 0) / 8));
        this.info = MODELS.find(m => m.vendor === dev.vendorId && m.products.includes(dev.productId)) || null;
        this.kind = this.info?.connections.usb && longest <= 64 && !(this.info.vendor === 0x057e && longest < 60) ? "usb" : "bluetooth";
        const c = this.info?.connections[this.kind]; this.report = c ? { id: c.id, length: c.length, fields: c.fields.map(field) } : null;
        const number = FEATURE[this.kind][this.info?.name];                       // the controller's own calibration. Over Bluetooth, asking for it also starts the full report
        if (number) try { this.#calibrate(await dev.receiveFeatureReport(number)); } catch { /* the nominal scale stays */ }
        dev.addEventListener("inputreport", e => { if (e.device === this.#dev) this.#give(e.reportId, new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength).slice(), e.timeStamp); });
        navigator.hid.addEventListener("disconnect", e => { if (e.device === this.#dev) this.stop(); });
        this.#tell("source"); return true;
    }

    /* Back to the practice controller, or to silence where the lab wanted none. */
    stop() { this.#dev?.close(); this.#dev = null; this.last = null; if (this.auto) this.practice(); this.#tell("source"); }

    #calibrate(v) {
        const g = i => v.getInt16(i, true), four = this.info.name === "DualShock 4" && this.kind === "bluetooth";      // that one lists all the plus values first
        const gyro = [0, 1, 2].map(i => { const bias = g(1 + 2 * i), plus = g(four ? 7 + 2 * i : 7 + 4 * i), minus = g(four ? 13 + 2 * i : 9 + 4 * i), d = Math.abs(plus - bias) + Math.abs(minus - bias); return { zero: bias, scale: d ? (g(19) + g(21)) / d : 0 }; });
        const accel = [0, 1, 2].map(i => { const plus = g(23 + 4 * i), minus = g(25 + 4 * i); return { zero: (plus + minus) / 2, scale: plus !== minus ? 2 / (plus - minus) : 0 }; });
        if ([...gyro, ...accel].every(q => q.scale > 0)) this.#scale = { gyro, accel };
    }

    find(name) { return this.fields.find(f => f.name === name); }
    read(f) { return this.last ? measure(this.last.bytes, typeof f === "string" ? this.find(f) || { offset: 1e6, bit: 0, bits: 1 } : f) : null; }

    motion() {
        if (!this.last) return null;
        const b = this.last.bytes;
        if (!this.#dev) { const [ax, ay, az] = ["x", "y", "z"].map(a => measure(b, this.find("acceleration " + a))); return { ax, ay, az, gx: 0, gy: 0, gz: 0 }; }
        if (!this.report || this.last.id !== this.report.id) return null;
        const raw = n => take(b, this.find(n) || { offset: 1e6, bit: 0, bits: 1 });
        if (this.info.vendor === 0x057e) { const a = ["x", "y", "z"].map(k => raw("sample1_accel_" + k) / 4096), w = ["x", "y", "z"].map(k => raw("sample1_gyro_" + k) * 0.07); return { ax: -a[1], ay: a[2], az: -a[0], gx: -w[1], gy: w[2], gz: -w[0] }; }
        if (raw("accel_x") === null) return null;
        const s = this.#scale, one = (n, i, kind, plain) => { const v = raw(n); return s ? (v - s[kind][i].zero) * s[kind][i].scale : v * plain; };
        return { ax: one("accel_x", 0, "accel", 1 / 8192), ay: one("accel_y", 1, "accel", 1 / 8192), az: one("accel_z", 2, "accel", 1 / 8192), gx: one("gyro_x", 0, "gyro", 1 / 16), gy: one("gyro_y", 1, "gyro", 1 / 16), gz: one("gyro_z", 2, "gyro", 1 / 16) };
    }

    async light(r, g, b) { return this.#send(Wire.output(this.info?.name, this.kind, { rgb: [r, g, b], seq: this.#seq++ & 15, first: !this.#lit })); }
    async shake(strong, weak) { return this.#send(Wire.output(this.info?.name, this.kind, { motors: [weak, strong].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255)), rgb: this.rgb, seq: this.#seq++ & 15 })); }
    async #send(o) { if (!this.#dev || !o) return false; if (o.rgb) { this.rgb = o.rgb; this.#lit = true; } try { await this.#dev.sendReport(o.id, o.data); return true; } catch { return false; } }

    /* The report that sets the light bar or the motors. Checked against two reports whose checksums are known. */
    static output(name, kind, { rgb, motors, seq = 0, first = false }) {
        const five = name === "DualSense", four = name === "DualShock 4", blue = kind === "bluetooth"; if (!five && !four) return null;
        const d = new Uint8Array(blue ? 77 : five ? 47 : 31), at = five ? (blue ? 2 : 0) : (blue ? 2 : 0), id = five ? (blue ? 0x31 : 2) : (blue ? 0x11 : 5);
        if (five) {
            if (blue) { d[0] = seq << 4; d[1] = 0x10; }
            if (motors) { d[at] = 3; d[at + 2] = motors[0]; d[at + 3] = motors[1]; }
            if (rgb) { d[at + 1] = 4; d.set(rgb, at + 44); if (first && blue) { d[at + 38] = 2; d[at + 41] = 2; } }
        } else { if (blue) d[0] = 0xC4; d[at] = 7; d.set(motors || [0, 0], at + 3); d.set(rgb || [0, 0, 64], at + 5); }
        if (blue) { const c = crc32(d.subarray(0, 73), [0xA2, id]); for (let i = 0; i < 4; i++) d[73 + i] = c >>> (8 * i); }
        return { id, data: d, rgb };
    }
}
