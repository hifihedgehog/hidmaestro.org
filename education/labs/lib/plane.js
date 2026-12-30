/* The coordinate plane, as large as its box allows.

     const plane = new Plane(element, { x: [-1, 1], y: [-1, 1], step: 0.5, minor: 0.1 });
     plane.point = [0.6, -0.8];              // the live point, in ember
     plane.follow(x, y);                     // the same, with a trail behind it
     plane.shapes = [{ kind: "circle", r: 1 }, { kind: "triangle", to: [0.6, -0.8] }];
     plane.marks = [{ x: 0.6, y: -0.8, name: "A" }];
     plane.onMove = (x, y) => ...;           // makes it playable: mouse, fingers, arrow keys

   shapes: circle (r, at), square (half, at), segment (from, to), polygon (points, open), triangle (to, from: the right
   triangle under a point, legs and distance), dots (points), label (at, text). Each takes color ("cold", "ember", "line",
   "text"), dash, wide and fill. */

import { colors, sharpCanvas } from "./look.js";
import { fmt, spoken } from "./say.js";

const FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

export class Plane {
    #ask; #trail = []; #marks = []; #shapes = []; #point = null; #hot = false;

    constructor(root, { x = [-1, 1], y = [-1, 1], step = 0.5, minor = 0.1, digits = 1, quadrants = false, arrows = true, snap = 0, label = "Coordinate plane", trail = 90, names = ["x", "y"] } = {}) {
        Object.assign(this, { root, x, y, step, minor, digits, quadrants, arrows, snap, label, names, length: trail });
        root.classList.add("plane");
        this.#ask = sharpCanvas(root, (g, w, h) => this.#draw(g, w, h));
        root.setAttribute("role", "img"); root.setAttribute("aria-label", label);
    }

    set point(p) { this.#point = p; this.redraw(); }
    get point() { return this.#point; }
    set marks(m) { this.#marks = m; this.redraw(); }
    get marks() { return this.#marks; }
    set shapes(s) { this.#shapes = s; this.redraw(); }
    get shapes() { return this.#shapes; }
    get trail() { return this.#trail; }
    redraw() { this.#ask(); }
    clear() { this.#trail = []; this.redraw(); }

    follow(x, y) {
        const l = this.#trail.at(-1);
        if (!l || l[0] !== x || l[1] !== y) { this.#trail.push([x, y]); if (this.#trail.length > this.length) this.#trail.shift(); }
        this.point = [x, y];
    }

    set onMove(fn) {
        const r = this.root; r.classList.add("live"); r.tabIndex = 0;
        r.setAttribute("role", "slider"); r.setAttribute("aria-valuemin", this.x[0]); r.setAttribute("aria-valuemax", this.x[1]); r.setAttribute("aria-valuenow", 0);
        r.setAttribute("aria-label", `${this.label}. Arrow keys move the point, with Shift in small steps.`);
        const go = (x, y) => {
            const c = (v, [a, b]) => Math.max(a, Math.min(b, this.snap ? Math.round(v / this.snap) * this.snap : v));
            x = c(x, this.x); y = c(y, this.y); fn(x, y);
            r.setAttribute("aria-valuenow", +x.toFixed(3)); r.setAttribute("aria-valuetext", `${this.names[0]} ${spoken(x, this.digits + 1)}, ${this.names[1]} ${spoken(y, this.digits + 1)}`);
        };
        let id = null;
        const at = e => { const b = r.getBoundingClientRect(), f = this.frame; go(this.x[0] + (e.clientX - b.left - f.l) / f.k, this.y[1] - (e.clientY - b.top - f.t) / f.k); };
        r.addEventListener("pointerdown", e => { e.preventDefault(); r.focus({ preventScroll: true }); id = e.pointerId; r.setPointerCapture(id); this.#hot = true; at(e); });
        r.addEventListener("pointermove", e => { if (e.pointerId === id) at(e); });
        const up = e => { if (e.pointerId === id) { id = null; this.#hot = false; this.redraw(); } };
        r.addEventListener("pointerup", up); r.addEventListener("pointercancel", up);
        r.addEventListener("keydown", e => {
            const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], p = this.#point || [0, 0], q = this.snap || (e.shiftKey ? this.minor / 10 : this.minor / 2);
            if (e.key === "Home") go(0, 0); else if (d) go(+(p[0] + d[0] * q).toFixed(4), +(p[1] + d[1] * q).toFixed(4)); else return;
            e.preventDefault();
        });
    }

    /* Where a point stands in the box, in CSS pixels. */
    to(x, y) { const f = this.frame; return [f.l + (x - this.x[0]) * f.k, f.t + (this.y[1] - y) * f.k]; }

    #draw(g, w, h) {
        const c = colors(), W = this.x[1] - this.x[0], H = this.y[1] - this.y[0], big = Math.min(w, h) > 420, size = big ? 15 : 12.5;
        const inner = this.x[0] < 0 && this.y[0] < 0, m = inner ? 22 : size * 2.4, k = Math.min((w - m - 22) / W, (h - m - 22) / H);
        const l = inner ? (w - W * k) / 2 : m + (w - m - 22 - W * k) / 2, t = inner ? (h - H * k) / 2 : 22 + (h - m - 22 - H * k) / 2;
        this.frame = { l, t, k };
        const X = v => l + (v - this.x[0]) * k, Y = v => t + (this.y[1] - v) * k, col = n => ({ cold: c.cold, ember: c.ember, line: c.axis, text: c.text, text2: c.text2, good: c.good }[n] || n || c.cold);
        const line = (a, b, d, e) => { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); };
        g.lineCap = "round"; g.lineJoin = "round";

        const each = (r, s, fn) => { for (let i = Math.ceil(r[0] / s - 1e-6); i * s <= r[1] + 1e-6; i++) fn(+(i * s).toFixed(6)); };
        const crisp = v => Math.round(v) + 0.5;
        if (this.minor * k > 5) { g.lineWidth = 1; g.strokeStyle = c.line; g.globalAlpha = 0.6; each(this.x, this.minor, v => line(crisp(X(v)), Y(this.y[0]), crisp(X(v)), Y(this.y[1]))); each(this.y, this.minor, v => line(X(this.x[0]), crisp(Y(v)), X(this.x[1]), crisp(Y(v)))); g.globalAlpha = 1; }
        g.lineWidth = 1; g.strokeStyle = c.line2;
        each(this.x, this.step, v => line(crisp(X(v)), Y(this.y[0]), crisp(X(v)), Y(this.y[1]))); each(this.y, this.step, v => line(X(this.x[0]), crisp(Y(v)), X(this.x[1]), crisp(Y(v))));

        const ox = Math.max(this.x[0], Math.min(0, this.x[1])), oy = Math.max(this.y[0], Math.min(0, this.y[1]));
        g.strokeStyle = c.axis; g.lineWidth = 1.75; line(X(this.x[0]) - 8, crisp(Y(oy)), X(this.x[1]) + 10, crisp(Y(oy))); line(crisp(X(ox)), Y(this.y[0]) + 8, crisp(X(ox)), Y(this.y[1]) - 10);
        if (this.arrows) { g.fillStyle = c.axis; for (const [px, py, a] of [[X(this.x[1]) + 16, crisp(Y(oy)), 0], [crisp(X(ox)), Y(this.y[1]) - 16, -Math.PI / 2]]) { g.save(); g.translate(px, py); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.lineTo(-10, -4.5); g.lineTo(-10, 4.5); g.fill(); g.restore(); } }

        // A dashed outline, such as the unit circle, lies behind the numbers of the axes. They cut it with their halo.
        const behind = s => s.dash && (s.kind === "circle" || s.kind === "square");
        for (const s of this.#shapes) if (behind(s)) this.#shape(g, s, X, Y, k, col, c, size);

        g.fillStyle = c.text2; g.font = `500 ${size}px ${FONT}`;
        const halo = (s, x, y) => { g.lineWidth = 4; g.strokeStyle = c.field; g.strokeText(s, x, y); g.fillText(s, x, y); };
        g.textAlign = "center"; g.textBaseline = "top"; each(this.x, this.step, v => { if (v !== 0) halo(fmt(v, this.digits), X(v) - (inner && v === this.x[1] ? size * 0.7 : inner && v === this.x[0] ? -size * 0.7 : 0), Y(oy) + 7); });
        g.textAlign = "right"; g.textBaseline = "middle"; if (!inner) halo("0", X(ox) - 11, Y(oy) + size + 2); each(this.y, this.step, v => { if (v !== 0) halo(fmt(v, this.digits), X(ox) - 9, Y(v) + (inner && v === this.y[1] ? size * 0.6 : inner && v === this.y[0] ? -size * 0.6 : 0)); });
        g.font = `italic 600 ${size + 3}px ${FONT}`; g.fillStyle = c.text; g.textAlign = "right"; g.textBaseline = "bottom"; halo(this.names[0], X(this.x[1]) + 14, Y(oy) - 7); g.textAlign = "left"; g.textBaseline = "top"; halo(this.names[1], X(ox) + 10, Y(this.y[1]) - 14);
        if (this.quadrants) { g.font = `600 ${big ? 30 : 20}px ${FONT}`; g.fillStyle = c.text3; g.globalAlpha = 0.5; g.textAlign = "center"; g.textBaseline = "middle"; for (const [n, a, b] of [["I", 1, 1], ["II", -1, 1], ["III", -1, -1], ["IV", 1, -1]]) g.fillText(n, X(a * this.x[1] * 0.86), Y(b * this.y[1] * 0.86)); g.globalAlpha = 1; }

        for (const s of this.#shapes) if (!behind(s)) this.#shape(g, s, X, Y, k, col, c, size);

        const tr = this.#trail;
        if (tr.length > 1) { g.strokeStyle = c.ember; g.lineWidth = 3; for (let i = 1; i < tr.length; i++) { g.globalAlpha = 0.55 * (i / tr.length) ** 1.6; line(X(tr[i - 1][0]), Y(tr[i - 1][1]), X(tr[i][0]), Y(tr[i][1])); } g.globalAlpha = 1; }

        g.font = `600 ${size}px ${FONT}`;
        for (const q of this.#marks) {
            const px = X(q.x), py = Y(q.y); g.fillStyle = col(q.color || "text"); g.strokeStyle = c.field; g.lineWidth = 3; g.beginPath(); g.arc(px, py, q.r || 6, 0, 7); g.stroke(); g.fill();
            if (q.name) { const a = Math.atan2(q.y - oy, q.x - ox), dx = Math.cos(a) || 0, dy = -Math.sin(a) || 0; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 4; const at = [px + dx * 17, py + (dy || -0.6) * 17]; g.strokeText(q.name, ...at); g.fillText(q.name, ...at); }
        }

        const p = this.#point;
        if (p) {
            const px = X(p[0]), py = Y(p[1]), r = this.#hot ? 15 : 12, s = g.createRadialGradient(px, py, r * 0.4, px, py, r * 3);
            s.addColorStop(0, "rgba(255,107,44,.42)"); s.addColorStop(1, "rgba(255,107,44,0)"); g.fillStyle = s; g.beginPath(); g.arc(px, py, r * 3, 0, 7); g.fill();
            g.fillStyle = c.ember; g.strokeStyle = c.field; g.lineWidth = 3; g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke(); g.fill();
            g.fillStyle = c.field; g.beginPath(); g.arc(px, py, 2.5, 0, 7); g.fill();
        }
    }

    #shape(g, s, X, Y, k, col, c, size) {
        g.strokeStyle = g.fillStyle = col(s.color); g.lineWidth = s.wide || 2.5; g.setLineDash(s.dash ? (s.dash === true ? [7, 7] : s.dash) : []); g.globalAlpha = s.alpha ?? 1;
        const at = s.at || [0, 0], done = () => { if (s.fill) { const a = g.globalAlpha; g.globalAlpha = a * (s.fill === true ? 0.14 : s.fill); g.fill(); g.globalAlpha = a; } if (s.wide !== 0) g.stroke(); };
        g.beginPath();
        if (s.kind === "circle") { g.arc(X(at[0]), Y(at[1]), s.r * k, 0, 7); done(); }
        else if (s.kind === "square") { g.rect(X(at[0] - s.half), Y(at[1] + s.half), 2 * s.half * k, 2 * s.half * k); done(); }
        else if (s.kind === "segment") { g.moveTo(X(s.from[0]), Y(s.from[1])); g.lineTo(X(s.to[0]), Y(s.to[1])); done(); }
        else if (s.kind === "polygon") { s.points.forEach((p, i) => g[i ? "lineTo" : "moveTo"](X(p[0]), Y(p[1]))); if (!s.open) g.closePath(); done(); }
        else if (s.kind === "dots") { for (const p of s.points) if (p[0] >= this.x[0] && p[0] <= this.x[1] && p[1] >= this.y[0] && p[1] <= this.y[1]) { g.beginPath(); g.arc(X(p[0]), Y(p[1]), s.r || 2.5, 0, 7); g.fill(); } }
        else if (s.kind === "label") { g.setLineDash([]); g.font = `600 ${s.size || size}px ${FONT}`; g.textAlign = s.align || "center"; g.textBaseline = "middle"; g.lineWidth = 5; g.strokeStyle = c.field; g.strokeText(s.text, X(at[0]) + (s.dx || 0), Y(at[1]) + (s.dy || 0)); g.fillText(s.text, X(at[0]) + (s.dx || 0), Y(at[1]) + (s.dy || 0)); }
        else if (s.kind === "triangle") {
            const [ax, ay] = s.from || [0, 0], [bx, by] = s.to, dx = bx - ax, dy = by - ay;
            g.moveTo(X(ax), Y(ay)); g.lineTo(X(bx), Y(ay)); g.lineTo(X(bx), Y(by)); g.closePath(); const a = g.globalAlpha; g.globalAlpha = 0.12; g.fill(); g.globalAlpha = a;
            g.lineWidth = 3.5; g.strokeStyle = c.cold; g.beginPath(); g.moveTo(X(ax), Y(ay)); g.lineTo(X(bx), Y(ay)); g.lineTo(X(bx), Y(by)); g.stroke();
            const q = Math.min(13, Math.abs(dx) * k / 3, Math.abs(dy) * k / 3); if (q > 4) { const sx = Math.sign(dx), sy = Math.sign(dy); g.lineWidth = 1.75; g.beginPath(); g.moveTo(X(bx) - sx * q, Y(ay)); g.lineTo(X(bx) - sx * q, Y(ay) - sy * q); g.lineTo(X(bx), Y(ay) - sy * q); g.stroke(); }
            g.lineWidth = 3.5; g.strokeStyle = c.ember; g.beginPath(); g.moveTo(X(ax), Y(ay)); g.lineTo(X(bx), Y(by)); g.stroke();
            const put = (t, x, y, f) => { if (!t) return; g.font = `650 ${size + 2}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 5; g.strokeStyle = c.field; g.strokeText(t, x, y); g.fillStyle = f; g.fillText(t, x, y); };
            if (Math.abs(dx) * k > 34) put(s.names?.[0], X(ax + dx / 2), Y(ay) + (dy >= 0 ? 1 : -1) * (size + 3), c.coldText);
            if (Math.abs(dy) * k > 26) put(s.names?.[1], X(bx) + (dx >= 0 ? 1 : -1) * (size * 1.75), Y(ay + dy / 2), c.coldText);
            if (Math.hypot(dx, dy) * k > 60) { const n = Math.hypot(dx, dy) || 1, o = (dx * dy >= 0 ? 1 : -1) * (size + 4); put(s.names?.[2], X(ax + dx / 2) - o * Math.abs(dy) / n * (dx * dy >= 0 ? 1 : -1) * Math.sign(dx || 1), Y(ay + dy / 2) - (Math.abs(dx) / n) * (size + 4) * Math.sign(dy || 1), c.emberText); }
        }
        g.setLineDash([]); g.globalAlpha = 1;
    }
}
