/* A chart for measurements.

     const chart = new Chart(element, { x: { min: 0, max: 5, step: 1, name: "Time", unit: "s" }, y: { min: -1, max: 1, step: 0.5, name: "x" }, label: "The stick over five seconds" });
     chart.layers = [{ kind: "line", points: [[0, 0], [1, 0.4]], color: "ember" }, { kind: "fn", f: x => x ** 2, color: "cold", dash: true }];

   kinds: line, step (a staircase), dots, stems, bars ({ points: [[left, right, height]] }), fn, hline (y), vline (x), band (from,
   to on x, or y0, y1), box (at, low, q1, median, q3, high, points: a box plot that lies at the height `at`), label (at, text).
   Each takes color, dash, wide, alpha, name (written at its end or beside it), r for dots. An axis takes min, max, step, digits, name,
   unit, and labels ([[value, text]]) in place of numbers. An axis of years carries the word Year in its name or plain: true. chart.onMove = x => ... lets a person move a line along x. */

import { colors, sharpCanvas } from "./look.js";
import { fmt, big, isYear } from "./say.js";

const FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

export class Chart {
    #ask; #layers = [];

    constructor(root, { x, y, label = "Chart", grid = true } = {}) {
        Object.assign(this, { root, x, y, grid });
        root.classList.add("chart"); root.setAttribute("role", "img"); root.setAttribute("aria-label", label);
        this.#ask = sharpCanvas(root, (g, w, h) => this.#draw(g, w, h));
    }

    set layers(l) { this.#layers = l; this.#ask(); }
    get layers() { return this.#layers; }
    set label(t) { this.root.setAttribute("aria-label", t); }
    redraw() { this.#ask(); }
    axis(x, y) { Object.assign(this.x, x || {}); Object.assign(this.y, y || {}); this.#ask(); }

    set onMove(fn) {
        const r = this.root; let id = null; r.classList.add("live");
        const at = e => { const b = r.getBoundingClientRect(), f = this.frame; fn(Math.max(this.x.min, Math.min(this.x.max, this.x.min + (e.clientX - b.left - f.l) / f.w * (this.x.max - this.x.min)))); };
        r.addEventListener("pointerdown", e => { e.preventDefault(); id = e.pointerId; r.setPointerCapture(id); at(e); });
        r.addEventListener("pointermove", e => { if (e.pointerId === id) at(e); });
        r.addEventListener("pointerup", () => { id = null; }); r.addEventListener("pointercancel", () => { id = null; });
        // A flick to the side belongs to the chart. Left to the browser, it counts as a scroll and swallows the next tap.
        let from = [0, 0], sideways = null;
        r.addEventListener("touchstart", e => { from = [e.touches[0].clientX, e.touches[0].clientY]; sideways = null; }, { passive: true });
        r.addEventListener("touchmove", e => { const t = e.touches[0]; sideways ??= Math.abs(t.clientX - from[0]) >= Math.abs(t.clientY - from[1]); if (sideways && e.cancelable) e.preventDefault(); }, { passive: false });
    }

    #draw(g, w, h) {
        const c = colors(), { x, y } = this, size = w > 560 ? 14 : 12, digits = a => { if (a.digits !== undefined) return a.digits; let d = 0; while (d < 6 && Math.abs(a.step * 10 ** d - Math.round(a.step * 10 ** d)) > 1e-6) d++; return d; };
        const col = n => ({ cold: c.cold, ember: c.ember, line: c.axis, text: c.text, text2: c.text2, good: c.good }[n] || n || c.ember);
        g.font = `500 ${size}px ${FONT}`;
        // Without a range there is nothing to draw, as when the largest of no numbers is asked for.
        for (const a of [x, y]) if (!Number.isFinite(a.min) || !Number.isFinite(a.max) || a.max <= a.min || !a.labels && !a.hide && !(a.step > 0 && (a.max - a.min) / a.step < 2000)) return;
        const ticks = a => { if (a.labels) return a.labels; const o = []; for (let i = Math.ceil(a.min / a.step - 1e-6); i * a.step <= a.max + 1e-9; i++) o.push([i * a.step, (isYear(a) ? fmt : big)(i * a.step, digits(a))]); return o; };
        const ty = y.hide ? [] : ticks(y), l = y.hide ? 14 : Math.ceil(Math.max(0, ...ty.map(t => g.measureText(t[1]).width))) + 16, b = size * (x.name ? 3.3 : 1.9) + 6, t = y.name ? size * 2.1 : 12, W = w - l - 16, H = h - b - t;
        this.frame = { l, t, w: W, h: H };
        const X = v => l + (v - x.min) / (x.max - x.min) * W, Y = v => t + (y.max - v) / (y.max - y.min) * H, line = (a, d, e, f) => { g.beginPath(); g.moveTo(a, d); g.lineTo(e, f); g.stroke(); }, crisp = v => Math.round(v) + 0.5;

        g.lineWidth = 1; g.strokeStyle = c.line; g.fillStyle = c.text2;
        g.textAlign = "right"; g.textBaseline = "middle"; for (const [v, s] of ty) { if (this.grid) line(l, crisp(Y(v)), l + W, crisp(Y(v))); g.fillText(s, l - 9, Y(v)); }
        g.textAlign = "center"; g.textBaseline = "top"; let last = -1e9; for (const [v, s] of ticks(x)) { if (this.grid && !x.quiet) line(crisp(X(v)), t, crisp(X(v)), t + H); const q = g.measureText(s).width; if (X(v) - q / 2 > last + 6) { g.fillText(s, X(v), t + H + 8); last = X(v) + q / 2; } }
        g.strokeStyle = c.axis; g.lineWidth = 1.5; line(l, crisp(t + H), l + W, crisp(t + H)); if (!y.hide) line(crisp(l), t, crisp(l), t + H);
        if (y.min < 0 && y.max > 0 && !y.labels) { g.lineWidth = 1.25; line(l, crisp(Y(0)), l + W, crisp(Y(0))); }
        g.fillStyle = c.text; g.font = `600 ${size}px ${FONT}`; if (x.name) { g.textAlign = "right"; g.fillText(x.name + (x.unit ? ` (${x.unit})` : ""), l + W, t + H + 8 + size * 1.55); } if (y.name) { g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(y.name + (y.unit ? ` (${y.unit})` : ""), y.hide ? l : 2, size); }

        for (const s of this.#layers) {
            // A dot on the edge is shown whole. Lines end at the axis.
            const dot = s.kind === "dots" || s.kind === "stems", m = dot ? (s.r || 4) + 2 : 1;
            g.save(); g.beginPath(); g.rect(l - m, t - 4 - m, W + 8 + m, H + 8 + 2 * m); g.clip(); g.lineCap = "round"; g.lineJoin = "round";
            g.strokeStyle = g.fillStyle = col(s.color); g.lineWidth = s.wide || 2.5; g.setLineDash(s.dash ? (s.dash === true ? [7, 7] : s.dash) : []); g.globalAlpha = s.alpha ?? 1;
            const P = dot ? (s.points || []).filter(p => p[0] >= x.min - 1e-9 && p[0] <= x.max + 1e-9) : s.points || [], path = q => { g.beginPath(); q.forEach((p, i) => g[i ? "lineTo" : "moveTo"](X(p[0]), Y(p[1]))); g.stroke(); };
            if (s.kind === "line") path(P);
            else if (s.kind === "step") path(P.flatMap((p, i) => i ? [[p[0], P[i - 1][1]], p] : [p]));
            else if (s.kind === "fn") { const q = []; for (let i = 0; i <= W; i += 2) { const v = x.min + i / W * (x.max - x.min), f = s.f(v); if (Number.isFinite(f)) q.push([v, f]); } path(q); }
            else if (s.kind === "dots") for (const p of P) { g.beginPath(); g.arc(X(p[0]), Y(p[1]), s.r || 4, 0, 7); s.open ? g.stroke() : g.fill(); }
            else if (s.kind === "stems") for (const p of P) { line(X(p[0]), Y(Math.max(y.min, 0)), X(p[0]), Y(p[1])); g.beginPath(); g.arc(X(p[0]), Y(p[1]), s.r || 4, 0, 7); g.fill(); }
            else if (s.kind === "bars") for (const [a, d, v] of P) { const px = X(a) + 1, py = Y(v); g.fillRect(px, py, Math.max(1, X(d) - X(a) - 2), Y(Math.max(y.min, 0)) - py); }
            else if (s.kind === "hline") line(l, Y(s.y), l + W, Y(s.y));
            else if (s.kind === "vline") line(X(s.x), t, X(s.x), t + H);
            else if (s.kind === "band") { g.globalAlpha = s.alpha ?? 0.14; const x0 = X(s.from ?? x.min), x1 = X(s.to ?? x.max), y0 = Y(s.y1 ?? y.max), y1 = Y(s.y0 ?? y.min); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
            else if (s.kind === "box") {
                const q = s.size || 0.3, cy = Y(s.at), hh = Math.abs(Y(s.at + q) - cy); g.lineWidth = 2.25; line(X(s.low), cy, X(s.q1), cy); line(X(s.q3), cy, X(s.high), cy); line(X(s.low), cy - hh / 2, X(s.low), cy + hh / 2); line(X(s.high), cy - hh / 2, X(s.high), cy + hh / 2);
                const a = g.globalAlpha; g.globalAlpha = 0.18 * a; g.fillRect(X(s.q1), cy - hh, X(s.q3) - X(s.q1), 2 * hh); g.globalAlpha = a; g.strokeRect(X(s.q1), cy - hh, X(s.q3) - X(s.q1), 2 * hh); g.lineWidth = 4; line(X(s.median), cy - hh, X(s.median), cy + hh);
                for (const p of P) { g.beginPath(); g.arc(X(p), cy, 3.5, 0, 7); g.lineWidth = 2; g.stroke(); }
            }
            g.setLineDash([]); g.globalAlpha = 1;
            const at = s.kind === "label" ? s.at : s.name && (s.kind === "hline" ? [x.max, s.y] : s.kind === "vline" ? [s.x, y.max] : P.at(-1));
            if (at && (s.text || s.name)) { g.font = `600 ${size}px ${FONT}`; g.textAlign = s.align || (s.kind === "hline" ? "right" : X(at[0]) > l + W * 0.8 ? "right" : "left"); g.textBaseline = "bottom"; g.lineWidth = 4; g.strokeStyle = c.field; const q = [X(at[0]) + (s.dx ?? (g.textAlign === "right" ? -6 : 6)), Y(at[1]) + (s.dy ?? (s.kind === "vline" ? size + 6 : -6))]; g.strokeText(s.text || s.name, ...q); g.fillStyle = s.color === "ember" || !s.color ? c.emberText : s.color === "cold" ? c.coldText : col(s.color); g.fillText(s.text || s.name, ...q); }
            g.restore();
        }
    }
}

/* The last seconds of something that goes on without end, for a line that runs through a chart.

     const strip = new Strip(5);                 // five seconds
     strip.add(seconds, value);                  // or strip.add(seconds, [ax, ay, az])
     chart.layers = [{ kind: "line", points: strip.points() }, { kind: "line", points: strip.points(1), color: "cold" }];

   The newest point stands at x = 0 and the rest at negative seconds. hold() keeps the picture still while new values are
   left out, and all() gives every row that is held, [seconds, value, ...], for a table or a file. */
export class Strip {
    #rows = []; #still = false;
    constructor(seconds = 5) { this.seconds = seconds; }
    add(t, v) { if (this.#still) return; const r = this.#rows; r.push([t].concat(v)); let i = 0; while (i < r.length && r[i][0] < t - this.seconds) i++; if (i > 64 || i > r.length / 2) r.splice(0, i); }
    points(k = 0) { const r = this.#rows, n = r.length ? r.at(-1)[0] : 0; return r.filter(q => q[0] >= n - this.seconds).map(q => [q[0] - n, q[k + 1]]); }
    all() { const r = this.#rows, n = r.length ? r.at(-1)[0] : 0; return r.filter(q => q[0] >= n - this.seconds); }
    hold(on = true) { this.#still = on; }
    get held() { return this.#still; }
    clear() { this.#rows = []; this.#still = false; }
}

/* Numbers about numbers. Quartiles are the medians of the lower and the upper half without the middle value, as schools teach it. */
export function summary(list) {
    const a = [...list].sort((p, q) => p - q), n = a.length, med = b => b.length ? (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2 : NaN, half = n >> 1, mean = a.reduce((s, v) => s + v, 0) / n;
    return { n, min: a[0], max: a[n - 1], median: med(a), q1: med(a.slice(0, half)), q3: med(a.slice(n - half)), mean, sd: n > 1 ? Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : 0, mad: a.reduce((s, v) => s + Math.abs(v - mean), 0) / n };
}

/* Counts for a histogram: [[left, right, count]]. */
export function bins(list, from, to, count) {
    const w = (to - from) / count, o = Array.from({ length: count }, (_, i) => [from + i * w, from + (i + 1) * w, 0]);
    for (const v of list) { const i = Math.floor((v - from) / w + 1e-9); if (i >= 0 && i < count) o[i][2]++; else if (v === to) o[count - 1][2]++; }
    return o;
}

/* The line of least squares. */
export function fit(points) {
    const n = points.length, mx = points.reduce((s, p) => s + p[0], 0) / n, my = points.reduce((s, p) => s + p[1], 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (const [x, y] of points) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
    const slope = sxy / sxx;
    return { slope, start: my - slope * mx, r2: syy ? sxy * sxy / (sxx * syy) : 1 };
}
