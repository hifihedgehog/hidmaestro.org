/* Where a lab gets its controller from: a real one, the one on the screen, a practice one with a character of its
   own, or a program. All of them give the same state, so a lab never asks which one it is.

   Up is positive here, as in math. The browser counts down as positive, and this file is the one place that turns
   it around.

     const controls = new Controls();
     controls.on("state", s => draw(s.lx, s.ly));        // whenever something moved
     controls.on("press", name => ...);                  // "a", "b", "x", "y", "up", ...
     controls.on("source", () => ...);                   // another controller is in charge
     controls.set({ lx: 0.5, buttons: { a: 1 } });       // a program is the controller
     controls.play({ lx: 0.5, ly: 0 });                  // a person, by something on the screen that is not the controller

   Nothing leaves the page. */

export const BUTTONS = ["a", "b", "x", "y", "lb", "rb", "lt", "rt", "back", "start", "ls", "rs", "up", "down", "left", "right", "guide"];
const AXES = ["lx", "ly", "rx", "ry"];

export function blank() {
    const b = {};
    for (const k of BUTTONS) b[k] = 0;
    return { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, b };
}

const copy = s => ({ ...s, b: { ...s.b } });

/* The browser's list. It throws inside a frame that was not given the right to read controllers. */
function pads() {
    try { return navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected) : []; } catch { return []; }
}

/* "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)" and its cousins, as a person would say it. */
export function plainName(id) {
    let n = String(id || "").replace(/\s*\((XInput )?STANDARD GAMEPAD[^)]*\)/i, "").replace(/\s*\(Vendor:[^)]*\)/i, "")
        .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, "").replace(/ Extended Gamepad$/i, "").trim();
    if (/^xinput$/i.test(n) || /^xbox 360 controller$/i.test(n)) n = "Xbox controller";
    return n || "Controller";
}

/* The D-pad of a controller without the standard layout, one that somebody made for example, is the tenth axis: -1 is
   up, then clockwise in steps of 2/7. At rest the number lies outside. Gives 0 to 7, or -1. */
function hat(p) {
    if (p.mapping === "standard" || p.axes.length < 10) return -1;
    const n = (p.axes[9] + 1) * 3.5, k = Math.round(n);
    return k >= 0 && k < 8 && Math.abs(n - k) < 0.1 ? k : -1;
}

function fromPad(p) {
    const s = blank();
    AXES.forEach((k, i) => { const v = p.axes[i] ?? 0; s[k] = i % 2 ? 0 - v : v; });
    BUTTONS.forEach((k, i) => { s.b[k] = p.buttons[i] ? p.buttons[i].value : 0; });
    s.lt = s.b.lt; s.rt = s.b.rt;
    const h = hat(p);
    if (h >= 0) { s.b.up = +(h < 2 || h === 7); s.b.right = +(h > 0 && h < 4); s.b.down = +(h > 2 && h < 6); s.b.left = +(h > 4); }
    return s;
}

export class Controls {
    #hear = {}; #sources = []; #touched = new Map(); #run = 0; #locked = false;

    /* practice: models from practice.js, offered in the menu beside the controller on the screen. */
    constructor({ practice = [] } = {}) {
        this.screen = blank();                      // what a person does on the screen
        this.code = blank();                        // what a program set
        this.practice = practice;
        this.source = { id: "screen", kind: "screen", name: "Controller on the screen" };
        this.state = this.#dress(blank());
        this.#list();
        addEventListener("gamepadconnected", () => this.#list());
        addEventListener("gamepaddisconnected", () => this.#list());
        const step = now => { this.#run = requestAnimationFrame(step); this.poll(now); };
        this.#run = requestAnimationFrame(step);
        // A slow PC draws eight pictures a second, and a quick press falls between two of them. So the buttons have a clock of their own.
        let seen = ""; const down = () => pads().map(p => p.buttons.map(b => +b.pressed).join("") + hat(p)).join();
        setInterval(() => { const now = down(); if (now !== seen) { seen = now; this.poll(); } }, 8);
    }

    on(what, fn) { (this.#hear[what] ||= new Set()).add(fn); return () => this.#hear[what].delete(fn); }
    #tell(what, ...a) { for (const fn of this.#hear[what] || []) fn(...a); }

    get sources() { return this.#sources; }

    #list() {
        const real = pads().map(p => ({ id: "real:" + p.index, kind: "real", index: p.index, name: plainName(p.id), standard: p.mapping === "standard", raw: p.id }));
        for (const r of real) {                                  // two of one model get a number
            const same = real.filter(q => q.name === r.name);
            if (same.length > 1) r.label = `${r.name} ${same.indexOf(r) + 1}`;
        }
        const list = [{ id: "screen", kind: "screen", name: "Controller on the screen" }, ...this.practice.map(m => ({ id: "practice:" + m.id, kind: "practice", model: m, name: m.name })), ...real];
        if (this.source.kind === "code") list.push(this.source);
        this.#sources = list;
        for (const i of [...this.#touched.keys()]) if (!real.some(r => r.index === i)) this.#touched.delete(i);   // unplugged while it was pressed
        if (!list.some(s => s.id === this.source.id)) { this.#locked = false; this.source = list[0]; }
        this.#tell("source", this.source);
    }

    /* Picks a source for good. Without this, the controller that was touched last is in charge. */
    choose(id, lock = true) {
        const s = this.#sources.find(q => q.id === id);
        if (!s) return;
        this.#locked = lock && s.kind !== "screen";
        if (s.id !== this.source.id) { this.source = s; this.#tell("source", s); }
    }

    /* The person moved something on the screen. A practice controller stays in charge: it is played from the screen. */
    touch() {
        if (this.source.kind === "real" || this.source.kind === "code") { this.#locked = false; this.choose("screen", false); }
    }

    /* A person does something on the screen. It counts at once: a click can be shorter than the time between two pictures. */
    play({ buttons, ...axes } = {}) {
        this.touch(); Object.assign(this.screen, axes);
        for (const k in buttons || {}) { this.screen.b[k] = buttons[k]; if (k === "lt" || k === "rt") this.screen[k] = buttons[k]; }
        return this.poll();
    }

    /* A program plays the controller. Values that are left out stay as they are. */
    set({ buttons, name, ...rest } = {}) {
        for (const k of [...AXES, "lt", "rt"]) if (k in rest) this.code[k] = Math.max(-1, Math.min(1, +rest[k] || 0));
        for (const k in buttons || {}) if (k in this.code.b) this.code.b[k] = +buttons[k] || 0;
        if ("lt" in rest) this.code.b.lt = this.code.lt;
        if ("rt" in rest) this.code.b.rt = this.code.rt;
        if (this.source.kind !== "code") { this.source = { id: "code", kind: "code", name: name || "Your program" }; this.#list(); }
    }

    #dress(v, now = performance.now()) { return { ...v, source: this.source.id, name: this.source.label || this.source.name, time: now }; }

    /* Reads everything once. Labs that measure time call it themselves, more often than the screen draws. */
    poll(now = performance.now()) {
        const real = pads();
        if (!this.#locked && this.source.kind !== "code") for (const p of real) {          // a press or a clear push hands over the lead
            const on = p.buttons.some(b => b.pressed) || p.axes.slice(0, 4).some(v => Math.abs(v) > 0.6) || hat(p) >= 0;
            if (on && !this.#touched.get(p.index) && this.source.id !== "real:" + p.index) {
                if (!this.#sources.some(s => s.id === "real:" + p.index)) this.#list();
                this.choose("real:" + p.index, false);
            }
            this.#touched.set(p.index, on);
        }
        const s = this.source;
        let v;
        if (s.kind === "real") { const p = real.find(q => q.index === s.index); v = p ? fromPad(p) : blank(); }
        else if (s.kind === "practice") v = s.model.read(copy(this.screen), now);
        else v = copy(s.kind === "code" ? this.code : this.screen);
        const old = this.state;
        this.state = this.#dress(v, now);
        let moved = old.source !== this.state.source;
        for (const k of [...AXES, "lt", "rt"]) if (old[k] !== v[k]) moved = true;
        for (const k of BUTTONS) {
            const was = old.b[k] > 0.5, is = v.b[k] > 0.5;
            if (old.b[k] !== v.b[k]) moved = true;
            if (is && !was) this.#tell("press", k, now); else if (was && !is) this.#tell("release", k, now);
        }
        if (moved) this.#tell("state", this.state);
        this.#tell("frame", this.state, now);
        return this.state;
    }

    /* What another controller reads right now, for a lab that compares two: PadForge's virtual one beside the real one. */
    read(id) { const s = this.#sources.find(q => q.id === id), p = s && s.kind === "real" && pads().find(q => q.index === s.index); return p ? fromPad(p) : id === this.source.id ? this.state : null; }

    /* Calls fn every few milliseconds. A screen draws 60 times a second, and a press between two pictures would come late. */
    every(ms, fn) { const id = setInterval(() => fn(this.poll()), ms); return () => clearInterval(id); }

    /* strong: the low motor on the left, weak: the high one on the right, 0 to 1. Says whether the controller can do it. */
    async rumble({ strong = 0, weak = 0, ms = 200 } = {}) {
        if (this.source.kind !== "real") return false;
        const p = pads().find(q => q.index === this.source.index), m = p && p.vibrationActuator;
        if (!m || !m.playEffect) return false;
        try { return (await m.playEffect("dual-rumble", { duration: Math.min(ms, 5000), strongMagnitude: strong, weakMagnitude: weak })) !== "invalid-parameter"; } catch { return false; }
    }
}
