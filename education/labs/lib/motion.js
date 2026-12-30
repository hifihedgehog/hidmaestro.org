/* Which way is up, and how fast it turns. From a phone, from a PlayStation or Switch Pro controller (through wire.js), or from
   the controller on the screen, which a slider leans and turns.

     const motion = new Motion(wire);
     motion.on("motion", m => ...);            // { ax, ay, az } in g, { gx, gy, gz } in degrees per second, dt in seconds
     motion.on("source", () => ...);
     await motion.usePhone();                  // inside a tap, because an iPhone asks first. False when no numbers arrive
     motion.useWire();                         // the real controller that wire.connect() opened
     motion.useScreen();
     motion.body = { pitch: 30, roll: 0, turn: 0 };     // the one on the screen: degrees, and degrees per second about its own y
     motion.flat();                            // it lies flat now: find the sign and the resting error of the turning sensor
     motion.flat(1000, { level: true });       // and from now on "flat" is what the table says. A sensor sits a few degrees off
     motion.stop();                            // no more numbers until one of the three above is called

   Axes: x to the right, y out of the front (out of a phone's screen), z toward the player (toward the lower edge of a phone).
   pitch lifts the far edge, so it leans toward the player. Flat on a table y reads 1 g. */

import { stream, bell } from "./practice.js";
const G = 9.80665, RAD = Math.PI / 180;

export const canPhone = () => "DeviceMotionEvent" in window && matchMedia("(pointer: coarse)").matches;

/* The turn that brings a reading at rest onto (0, 1, 0). It keeps every length, so 1 g stays 1 g. */
export function onto([x, y, z]) {
    const n = Math.hypot(x, y, z) || 1, b = y / n, w = [-z / n, 0, x / n], by = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    if (b < -0.99999) return p => [p[0], -p[1], -p[2]];
    return p => { const u = by(w, p), v = by(w, u), k = 1 / (1 + b); return [0, 1, 2].map(i => p[i] + u[i] + v[i] * k); };
}

export class Motion {
    #hear = {}; #run = 0; #sign = 1; #at = 0; #phone = null; #off = null; #turn = null;

    /* error: what the sensor on the screen gets wrong. off: g, noise: g, bias and shake: degrees per second. */
    constructor(wire = null, { rate = 60, error = { off: [0.02, 0, -0.03], noise: 0.006, bias: 0.5, shake: 0.3 } } = {}) {
        this.wire = wire; this.rate = rate; this.error = error; this.body = { pitch: 0, roll: 0, turn: 0 }; this.r = stream("motion"); this.source = "screen"; this.last = null; this.zero = { g: [0, 0, 0] };
        this.useScreen();
    }

    on(what, fn) { (this.#hear[what] ||= new Set()).add(fn); return () => this.#hear[what].delete(fn); }
    #tell(what, ...a) { for (const fn of this.#hear[what] || []) fn(...a); }
    #stop() { clearInterval(this.#run); if (this.#phone) removeEventListener("devicemotion", this.#phone); this.#phone = null; this.#off?.(); this.#off = null; this.#at = 0; this.zero = { g: [0, 0, 0] }; this.#sign = 1; this.#turn = null; }
    #give(m, now) {
        const dt = this.#at ? Math.min(0.25, (now - this.#at) / 1000) : 0; this.#at = now; const s = this.#sign, z = this.zero.g, t = this.#turn || (v => v), a = t([s * m.ax, s * m.ay, s * m.az]), g = t([m.gx - z[0], m.gy - z[1], m.gz - z[2]]);
        this.last = { ax: a[0], ay: a[1], az: a[2], gx: g[0], gy: g[1], gz: g[2], dt, time: now, source: this.source }; this.#tell("motion", this.last);
    }
    stop() { this.#stop(); this.source = ""; }

    /* What a sensor feels in a body that leans: gravity split over its three axes, with the sensor's own small errors. */
    static feel({ pitch = 0, roll = 0, turn = 0 }, e, r) { const p = pitch * RAD, q = roll * RAD, n = s => bell(r) * s; return { ax: -Math.sin(q) * Math.cos(p) + e.off[0] + n(e.noise), ay: Math.cos(q) * Math.cos(p) + e.off[1] + n(e.noise), az: -Math.sin(p) + e.off[2] + n(e.noise), gx: n(e.shake), gy: turn + e.bias + n(e.shake), gz: n(e.shake) }; }

    useScreen() { this.#stop(); this.source = "screen"; let n = 0; const born = performance.now(); this.#run = setInterval(() => { const now = performance.now(), due = Math.floor((now - born) * this.rate / 1000); if (due - n > 60) n = due - 1; for (; n < due; n++) this.#give(Motion.feel(this.body, this.error, this.r), born + (n + 1) * 1000 / this.rate); }, 1000 / this.rate); this.#tell("source"); }

    useWire() { if (!this.wire?.real) return false; this.#stop(); this.source = "controller"; this.#off = this.wire.on("report", r => { const m = this.wire.motion(); if (m) this.#give(m, r.time); }); this.#tell("source"); return true; }

    async usePhone() {
        const E = window.DeviceMotionEvent; if (!E) return false;
        if (E.requestPermission) try { if (await E.requestPermission() !== "granted") return false; } catch { return false; }
        const works = await new Promise(done => { const t = setTimeout(() => { removeEventListener("devicemotion", f); done(false); }, 1500), f = e => { if (e.accelerationIncludingGravity?.x === null || !e.accelerationIncludingGravity) return; clearTimeout(t); removeEventListener("devicemotion", f); done(true); }; addEventListener("devicemotion", f); });
        if (!works) return false;
        this.#stop(); this.source = "phone";
        // alpha, beta and gamma are the rates about x, y and z of the phone: y toward its upper edge, z out of the screen.
        this.#phone = e => { const a = e.accelerationIncludingGravity, w = e.rotationRate || {}; this.#give({ ax: a.x / G, ay: a.z / G, az: -a.y / G, gx: w.alpha || 0, gy: w.gamma || 0, gz: -(w.beta || 0) }, e.timeStamp || performance.now()); };
        addEventListener("devicemotion", this.#phone); this.#tell("source"); return true;
    }

    /* Averages a second of rest. Some phones count gravity the other way around, and lying flat tells. Returns the resting error of the turning sensor. */
    async flat(ms = 1000, { level = false } = {}) {
        this.zero = { g: [0, 0, 0] }; this.#sign = 1; this.#turn = null; const list = [], off = this.on("motion", m => list.push(m)); await new Promise(r => setTimeout(r, ms)); off();
        if (list.length < 5) return null;
        const mean = k => list.reduce((s, m) => s + m[k], 0) / list.length; this.#sign = mean("ay") < 0 ? -1 : 1;
        const g = ["gx", "gy", "gz"].map(mean), a = ["ax", "ay", "az"].map(k => this.#sign * mean(k)); this.zero = { g }; this.#turn = level ? onto(a) : null;
        return { bias: g, rest: a, count: list.length };
    }
}
