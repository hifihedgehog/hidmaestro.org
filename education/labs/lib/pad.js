/* The controller on the screen. It shows what the controller in charge does, and it can be played: with a mouse, with
   fingers, or with the keyboard.

     const pad = new Pad(element, controls, { look: "xbox", sticks: ["l"], buttons: ["a", "b"] });
     pad.point("a");                    // a ring around a button: press this one
     pad.set({ lx: 0.4, b: { a: 1 } }); // without controls: only a picture

   look: "xbox", "ps" or "ds4". A stick stays where it is left, because a mouse can't hold a stick and press a button at
   the same time. spring: true lets it jump back. */

import PLACE from "./pads/place.js";

const NAMES = {
    xbox: { a: "A", b: "B", x: "X", y: "Y", lb: "Left bumper", rb: "Right bumper", lt: "Left trigger", rt: "Right trigger", back: "View", start: "Menu", up: "D-pad up", down: "D-pad down", left: "D-pad left", right: "D-pad right" },
    ps: { a: "Cross", b: "Circle", x: "Square", y: "Triangle", lb: "L1", rb: "R1", lt: "L2", rt: "R2", back: "Create", start: "Options", up: "D-pad up", down: "D-pad down", left: "D-pad left", right: "D-pad right" },
};
NAMES.ds4 = { ...NAMES.ps, back: "Share" };
export const buttonName = (k, look = "xbox") => (NAMES[look] || NAMES.xbox)[k] || k;

const SVG = "http://www.w3.org/2000/svg", TRAVEL = 0.034, DRAG = 0.062;       // shares of the picture's width: how far a cap goes, how far a finger goes
const W = 1200, H = 900;                                                       // the pictures of the controllers, in pixels
const el = (n, c, p) => { const e = document.createElement(n); if (c) e.className = c; if (p) p.append(e); return e; };
const here = new URL("./pads/", import.meta.url).href;

export class Pad {
    constructor(root, controls = null, { look = "xbox", sticks = ["l", "r"], buttons = null, spring = false, play = true, label = "Game controller" } = {}) {
        this.root = root; this.controls = controls; this.look = look; this.spring = spring; this.shown = {};
        const at = PLACE[look];
        root.classList.add("pad"); root.dataset.look = look;
        root.setAttribute("role", "group"); root.setAttribute("aria-label", label);
        const body = el("img", "pad-body", root); body.src = `${here}${look}-body.webp`; body.alt = ""; body.width = 1200; body.height = 900; body.draggable = false;

        const svg = this.svg = document.createElementNS(SVG, "svg"); svg.setAttribute("viewBox", "0 0 1000 750"); svg.setAttribute("class", "pad-keys"); root.append(svg);
        this.keys = {};
        const low = q => /^[lr]t$/.test(q[0]) ? 0 : 1;                                     // the triggers lie under the bumpers, so a click on a bumper is the bumper's
        for (const [k, p] of Object.entries(at.parts).sort((a, b) => low(a) - low(b))) {
            if (k === "touchpad" || k === "guide") continue;
            const use = play && controls && (!buttons || buttons.includes(k)), g = document.createElementNS(SVG, "path");
            g.setAttribute("d", "M" + p.hull.map(q => q.join(" ")).join("L") + "Z"); g.setAttribute("class", "pad-key");
            if (use) {
                g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", buttonName(k, look)); g.setAttribute("aria-pressed", "false"); g.classList.add("live");
                this.#key(g, k);
            }
            svg.append(g); this.keys[k] = g;
        }
        this.ring = document.createElementNS(SVG, "circle"); this.ring.setAttribute("class", "pad-ring"); this.ring.setAttribute("r", 46); this.ring.style.display = "none"; svg.append(this.ring);

        this.caps = {};
        for (const s of ["l", "r"]) {
            const c = at.caps[s.toUpperCase()], use = play && controls && sticks.includes(s), box = el(use ? "button" : "span", "pad-stick", root);
            if (use) { box.type = "button"; box.setAttribute("aria-label", `${s === "l" ? "Left" : "Right"} stick. Arrow keys move it, Home lets go.`); this.#stick(box, s); }
            Object.assign(box.style, { left: c.box[0] * 100 + "%", top: c.box[1] * 100 + "%", width: c.box[2] * 100 + "%", height: c.box[3] * 100 + "%" });
            const well = el("canvas", "", box); well.setAttribute("aria-hidden", "true"); well.width = Math.round(c.box[2] * W); well.height = Math.round(c.box[3] * H); well.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none";
            const i = el("img", "", box); i.src = `${here}${look}-cap${s.toUpperCase()}.webp`; i.alt = ""; i.draggable = false;
            const base = new Image(); this.caps[s] = { box, i, well, base, x: 0, y: 0 }; base.onload = () => this.#lean(s); base.src = `${here}${look}-base${s.toUpperCase()}.webp`;
        }
        if (controls) { this.off = controls.on("state", v => this.set(v)); this.set(controls.state); }
    }

    /* Takes the controller off the page again. */
    remove() { this.off?.(); this.root.replaceChildren(); this.root.classList.remove("pad"); for (const a of ["role", "aria-label", "data-look"]) this.root.removeAttribute(a); }

    #put(s, x, y) {
        const d = Math.hypot(x, y), k = d > 1 ? 1 / d : 1;
        this.controls.play({ [s + "x"]: x * k, [s + "y"]: y * k });
    }

    /* Both sticks and all buttons of the screen back to rest. */
    rest() { const c = this.controls; c.play({ lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, buttons: Object.fromEntries(Object.keys(c.screen.b).map(k => [k, 0])) }); }

    #stick(box, s) {
        let from = null;
        box.addEventListener("pointerdown", e => {
            e.preventDefault(); box.focus({ preventScroll: true }); box.setPointerCapture(e.pointerId);
            const c = this.controls.screen, w = this.root.clientWidth * DRAG;
            from = { id: e.pointerId, x: e.clientX - c[s + "x"] * w, y: e.clientY + c[s + "y"] * w, w }; box.classList.add("held");
        });
        box.addEventListener("pointermove", e => { if (from && e.pointerId === from.id) this.#put(s, (e.clientX - from.x) / from.w, (from.y - e.clientY) / from.w); });
        const up = e => { if (!from || e.pointerId !== from.id) return; from = null; box.classList.remove("held"); if (this.spring) this.#put(s, 0, 0); };
        box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
        box.addEventListener("keydown", e => {
            const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], c = this.controls.screen;
            if (e.key === "Home") this.#put(s, 0, 0); else if (d) { const q = e.shiftKey ? 0.01 : 0.1; this.#put(s, Math.round((c[s + "x"] + d[0] * q) * 100) / 100, Math.round((c[s + "y"] + d[1] * q) * 100) / 100); } else return;
            e.preventDefault();
        });
    }

    #key(g, k) {
        const press = on => { if (this.controls.screen.b[k] !== on) this.controls.play({ buttons: { [k]: on } }); };
        let id = null;
        g.addEventListener("pointerdown", e => { e.preventDefault(); id = e.pointerId; g.setPointerCapture(id); press(1); });
        const up = e => { if (e.pointerId === id) { id = null; press(0); } };
        g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
        let held = false;                                   // leaving a button lets go of a key that is still down, and of nothing else
        g.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); held = true; press(1); } });
        g.addEventListener("keyup", e => { if (held && (e.key === " " || e.key === "Enter")) { held = false; press(0); } });
        g.addEventListener("blur", () => { if (held) { held = false; press(0); } });
    }

    /* The base of a stick in the shell's opening. The stick leans on its joint, so every height of the base goes its own share of
       the cap's way, the neck the most, and the opening keeps its place. */
    #lean(s) {
        const c = this.caps[s], { hole, levels, box: [bx, by] } = PLACE[this.look].caps[s.toUpperCase()], g = c.well.getContext("2d"), w = c.well.width, h = c.well.height;
        if (!c.base.naturalWidth) return;
        const oval = ([x, y, rx, ry]) => { g.beginPath(); g.ellipse((x - bx) * W, (y - by) * H, rx * W, ry * H, 0, 0, 2 * Math.PI); g.clip(); };
        g.clearRect(0, 0, w, h); g.save(); oval(hole); g.fillStyle = "#040507"; g.fillRect(0, 0, w, h);
        levels.forEach((l, n) => { g.save(); g.translate(c.x * TRAVEL * W * l[4], -c.y * TRAVEL * W * l[4]); if (n) oval(l); g.drawImage(c.base, 0, 0, w, h); g.restore(); });
        const [r0, r1, low, most] = PLACE[this.look].shade;                                // the shell's shadow on it, strongest at the upper edge
        g.translate((hole[0] - bx) * W, (hole[1] - by) * H); g.scale(hole[2] * W, hole[3] * H);
        const f = g.createRadialGradient(0, low, r0, 0, low, r1); for (const t of [0, 0.25, 0.5, 0.75, 1]) f.addColorStop(t, `rgba(0, 0, 0, ${(t ** 1.5 * most).toFixed(3)})`);
        g.fillStyle = f; g.fillRect(-1.1, -1.1, 2.2, 2.2); g.restore();
    }

    /* Shows a state. Only what changed is touched. */
    set(v) {
        for (const s of ["l", "r"]) {
            const x = v[s + "x"], y = v[s + "y"];
            if (x === undefined && y === undefined) continue;
            const key = `${(+x || 0).toFixed(3)} ${(+y || 0).toFixed(3)}`;
            if (this.shown[s] === key) continue;
            this.shown[s] = key;
            const c = PLACE[this.look].caps[s.toUpperCase()].box, d = Math.hypot(x || 0, y || 0), k = d > 1 ? 1 / d : 1, cap = this.caps[s];      // a reading past the rim does not push the cap past it
            cap.x = (x || 0) * k; cap.y = (y || 0) * k; cap.i.style.transform = `translate(${cap.x * TRAVEL / c[2] * 100}%, ${-cap.y * TRAVEL / c[3] / 0.75 * 100}%)`; this.#lean(s);
        }
        for (const [k, g] of Object.entries(this.keys)) {
            const n = v.b && k in v.b ? v.b[k] : v[k];
            if (n === undefined || this.shown["b" + k] === n) continue;
            this.shown["b" + k] = n; g.classList.toggle("on", n > 0.02); g.style.setProperty("--p", n);
            if (g.hasAttribute("aria-pressed")) g.setAttribute("aria-pressed", n > 0.5);
        }
    }

    /* A ring that says: this one. Without a name it goes away. */
    point(k) {
        const p = PLACE[this.look].parts[k], c = k === "ls" || k === "rs" ? PLACE[this.look].caps[k[0].toUpperCase()] : null;
        this.ring.style.display = p || c ? "" : "none";
        if (c) { this.ring.setAttribute("cx", c.hole[0] * 1000); this.ring.setAttribute("cy", c.hole[1] * 750); this.ring.setAttribute("r", 78); }
        else if (p) { this.ring.setAttribute("cx", p.c[0]); this.ring.setAttribute("cy", p.c[1]); this.ring.setAttribute("r", 46); }
    }
}
