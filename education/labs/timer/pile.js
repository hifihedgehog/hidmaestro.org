/* A pile of tries. Every try is a dot that falls into its column, so that the shape of the data grows in front of a class. The axes and
   the grid are the library's chart. The dots, the lines and the words at them are drawn above it, because they move: a dot falls, and
   when the axis or the width of the columns changes, it glides to its new place. */

import { Chart } from "../lib/chart.js";
import { colors, calm, sharpCanvas } from "../lib/look.js";
import { el, fmt } from "../lib/ui.js";
import { column, spread, up } from "./model.js";

const FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif', DASH = { median: [], mean: [9, 9], p95: [0.5, 9] }, WIDE = { median: 2.5, mean: 4.5, p95: 4.5, guess: 2, asked: 1.5 };
/* How wide the strips beside the axis are that hold the tries beyond it. The left one has to hold its words, too. */
const strip = w => w > 560 ? 48 : 36, left = w => w > 560 ? 84 : 58;

/* Paper has another width. Each pile keeps its proportions there, and its axes keep their place under the dots. Two piles stay equally wide, so that their axes can be compared. */
addEventListener("beforeprint", () => { for (const p of document.querySelectorAll(".pile")) { const a = p.querySelector(".axes"), w = p.offsetWidth, put = (k, v) => p.style.setProperty(k, v); put("--own", w / p.offsetHeight); put("--all", w / [...p.parentNode.querySelectorAll(".pile")].reduce((sum, q) => sum + q.offsetHeight, 0)); put("--under", `${a.offsetLeft / w * 100}%`); put("--over", `${(w - a.offsetLeft - a.offsetWidth) / w * 100}%`); } });

export class Pile {
    #dots = []; #lines = new Map(); #w = 0; #size = ""; #shape = ""; #settles = false; #axis = ""; #before = 0;

    /* noun: what one of them is called, and many. text(value) writes a value with its unit. marks are the computed lines, plain the other two, the guess and what was asked for.
       plot: the numbers of the box plot over the dots, or null.
       onSize(resized): the picture or its axis has another size, so everything needs a new place. While paced is true, somebody else asks for
       every picture by calling lay. */
    constructor(root, { label, unit, name, noun, text, onSize, onPick, onGuess }) {
        Object.assign(this, { root, unit, noun, text, onSize, onPick, list: [], gone: new Set(), marks: [], plain: [], picked: null, guess: null, above: null, plot: null, columns: new Map() });
        root.classList.add("pile"); this.axes = el("div", "axes", root); this.chart = new Chart(this.axes, { x: { min: 0, max: 1, step: 1, name, unit: name && unit }, y: { min: 0, max: 1, step: 1, name: `How many ${noun[1]}` } });
        this.ask = sharpCanvas(root, (g, w, h) => this.#paint(g, w, h)); this.title = el("div", "pile-name", root); this.tip = el("div", "pile-tip", root); this.tip.hidden = true;
        root.tabIndex = 0; root.setAttribute("role", "slider"); root.setAttribute("aria-label", label);
        let held = false; const at = e => { const x = e.clientX - root.getBoundingClientRect().left; if (this.free) onGuess(this.r.min + (x - this.#box.l) / this.#box.w * (this.r.max - this.r.min)); else this.pick(this.#columnAt(x)); };
        root.addEventListener("pointerdown", e => { if (held = this.free) { e.preventDefault(); root.setPointerCapture(e.pointerId); root.focus({ preventScroll: true }); } at(e); });
        root.addEventListener("pointermove", e => { if (this.free ? held : e.pointerType === "mouse") at(e); });
        for (const t of ["pointerup", "pointercancel"]) root.addEventListener(t, () => { held = false; });
        /* A finger that goes sideways doesn't scroll. Without this a browser takes a quick one for a flick of the page and swallows the next tap. */
        let from = [0, 0], sideways = null; root.addEventListener("touchstart", e => { from = [e.touches[0].clientX, e.touches[0].clientY]; sideways = null; }, { passive: true });
        root.addEventListener("touchmove", e => { const t = e.touches[0]; sideways ??= Math.abs(t.clientX - from[0]) >= Math.abs(t.clientY - from[1]); if (sideways && e.cancelable) e.preventDefault(); }, { passive: false });
        root.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") this.pick(null); }); root.addEventListener("blur", () => this.pick(null));
        root.addEventListener("keydown", e => {
            const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -1e9, End: 1e9 }[e.key]; if (e.key === "Escape") this.pick(null); if (!d) return; e.preventDefault();
            if (this.free) return onGuess(Math.max(this.r.min, Math.min(this.r.max, this.guess + d * this.grain))); const c = [...this.columns.keys()], i = c.indexOf(this.picked); if (c.length) this.pick(c[Math.max(0, Math.min(c.length - 1, i < 0 ? d < -5 || d === 1 ? 0 : c.length - 1 : i + d))]);
        });
    }

    /* Before there are tries, the line of the guess can be dragged. */
    get free() { return this.guess !== null && !this.list.length; }
    /* The room over the pile for the words at the lines: two rows of them, or one in a low picture. */
    get head() { return this.chart.frame.h > 240 ? 64 : 36; }
    /* Under the words the box plot has a band of its own. */
    get band() { return this.plot ? this.head < 60 ? 17 : 27 : 0; }
    /* What the axis has for the columns, and the height for the tallest one. */
    get room() { const f = this.chart.frame; return f && { px: f.w, high: f.h - this.head - this.band }; }
    get #box() { const f = this.chart.frame, l = f.l + (this.r.under ? left(this.#w) : 0); return { l, t: f.t, w: f.w, h: f.h, low: f.t + f.h, right: l + f.w, X: v => l + (v - this.r.min) / (this.r.max - this.r.min) * f.w }; }

    /* Puts everything in its place. r: the part of the axis, from model.js. d: the size of a dot. m: how many stand side by side. */
    lay(r, { d, m }, snap = false) {
        const f = this.chart.frame; if (!f) return; const px = f.w / (r.max - r.min), y = f.h * m / d, side = strip(this.#w), x = { min: r.min, max: r.max, step: up(side / px) }, v = { max: y, step: Math.max(1, up(44 * y / f.h)), labels: this.empty ? [] : null }, axis = JSON.stringify([x, v, r.over, r.under]);
        Object.assign(this, { r, d, m }); if (this.#axis !== axis) { this.#axis = axis; this.axes.style.inset = `0 ${r.over ? side : 0}px 0 ${r.under ? left(this.#w) : 0}px`; this.chart.axis(x, v); requestAnimationFrame(this.ask); }

        const b = this.#box, B = r.w * px, now = performance.now(), least = side > 40 ? 7 : 5, still = (this.calm = calm()) || snap, groups = new Map(), rank = k => k === "under" ? -1 : k === "over" ? 1e9 : k;
        this.list.forEach((v, i) => { const k = column(v, r); if (groups.has(k)) groups.get(k).push(i); else groups.set(k, [i]); }); this.columns = new Map([...groups].sort((p, q) => rank(p[0]) - rank(q[0]))); this.#dots.length = Math.min(this.#dots.length, this.list.length);
        for (const [k, c] of groups) {
            /* What was slower than the number on the box, or is left out beside the axis, comes to lie on top. A few tries that stand alone are
               drawn large enough for the last row of a classroom, as long as their column stays one dot high. */
            const out = typeof k === "string"; if (out || this.above !== null) c.sort((i, j) => this.list[i] - this.list[j]);
            const few = out ? c.length <= 12 : c.length <= m && c.length * least <= B, size = few ? Math.max(d, least) : d, row = out && few ? 1 : Math.min(m, c.length), mid = k === "under" ? left(this.#w) / 2 : k === "over" ? b.right + 16 + side / 2 : b.l + (k + 0.5) * B;
            c.forEach((i, s) => { const tx = mid + (s % row - (row - 1) / 2) * size, ty = b.low - 1 - (Math.floor(s / row) + 0.5) * size, old = this.#dots[i], to = { tx, ty, r: size * 0.46 }; this.#dots[i] = old && !still ? Object.assign(old, to) : { x: tx, y: old || still ? ty : b.t, born: old || still ? 0 : now, ...to }; });
        }
        if (snap) this.#lines.clear(); if (this.picked !== null) this.pick(this.columns.has(this.picked) ? this.picked : null); if (!this.paced) this.aria(); this.ask();
    }
    /* All tries fall anew. */
    clear() { this.#dots = []; this.list = []; this.pick(null); }

    /* ---- one column under the pointer, a finger or the arrow keys ---- */

    #columnAt(x) {
        const b = this.#box, B = this.r.w / (this.r.max - this.r.min) * b.w; if (x < b.l - 14 && this.columns.has("under")) return "under"; if (x > b.right + 10 && this.columns.has("over")) return "over";
        let best = null, off = Math.max(B / 2, 14); for (const k of this.columns.keys()) if (typeof k === "number") { const q = Math.abs(x - b.l - (k + 0.5) * B); if (q <= off) { off = q; best = k; } } return best;
    }
    /* What stands in a column: its tries by name when there are few, else how many of all. */
    words(k) {
        const c = this.columns.get(k), { r, list } = this; if (!c) return []; const big = [...c].sort((a, b) => list[b] - list[a]), digits = Math.max(0, -Math.floor(Math.log10(r.w) + 1e-9)), at = n => fmt(r.min + n * r.w, digits);
        if (c.length <= (typeof k === "string" ? 6 : 3)) return big.map(i => `${this.noun[0]} ${i + 1}: ${this.text(list[i])}`);
        return [typeof k === "string" ? `${this.text(list[big.at(-1)])} to ${this.text(list[big[0]])}` : `${at(k)} to under ${at(k + 1)} ${this.unit}`, `${c.length} of ${list.length} ${this.noun[1]}`];
    }
    pick(k) {
        if (this.free) k = null; const was = this.picked, w = k === null ? [] : this.words(k); this.picked = w.length ? k : null; this.tip.hidden = !w.length; if (this.r) this.aria(); if (was !== this.picked) this.ask(); if (!w.length) return;
        this.tip.replaceChildren(); for (const t of w) el("div", "", this.tip, t);
        /* The words stand over the column, or beside it when it reaches up to the numbers at the lines. */
        const b = this.#box, B = this.r.w / (this.r.max - this.r.min) * b.w, c = this.columns.get(k).map(i => this.#dots[i]), x = typeof k === "number" ? b.l + (k + 0.5) * B : c[0].tx, y = Math.min(...c.map(q => q.ty - q.r)) - (typeof k === "number" ? 0 : 36), { offsetWidth: wide, offsetHeight: high } = this.tip, top = y - high - 10, low = b.t + this.head, most = this.#w - wide - 6, right = x + B / 2 + 10;
        this.tip.style.left = Math.max(6, top >= low ? Math.min(most, x - wide / 2) : right <= most ? right : x - B / 2 - 10 - wide) + "px"; this.tip.style.top = Math.max(top, low) + "px"; if (was !== this.picked) this.onPick?.(this.columns.get(k));
    }
    /* What a screen reader says about the picture. */
    aria() {
        const c = [...this.columns.keys()], i = c.indexOf(this.picked), set = (k, v) => this.root.setAttribute("aria-" + k, v), g = this.free;
        set("valuemin", g ? this.r.min : 0); set("valuemax", g ? this.r.max : c.length); set("valuenow", g ? this.guess : i + 1); set("valuetext", g ? `Your guess: ${this.text(this.guess)}` : i < 0 ? this.sum || `No ${this.noun[1]} yet` : this.words(this.picked).join(", "));
    }

    /* ---- the picture ---- */

    #paint(g, w, h) {
        const f = this.chart.frame; if (!f) return; const size = `${w} ${h}`, shape = `${f.l} ${f.w} ${f.h}`, moved = shape !== this.#shape;
        /* A new size can change the numbers at the axis, and wider numbers the size of the axis. Until that has settled, nothing glides. */
        this.#settles = size !== this.#size || moved && this.#settles; if (this.#settles || moved) { this.#w = w; this.#size = size; this.#shape = shape; this.onSize(this.#settles); } if (!this.r) return;
        const now = performance.now(), dt = Math.min(0.05, (now - this.#before) / 1000), still = this.calm, c = colors(), b = this.#box, near = (p, q) => Math.abs(p - q) < 0.4, go = (p, to, speed) => still || near(p, to) ? to : p + (to - p) * (1 - Math.exp(-speed * dt)); let busy = false; this.#before = now;
        const line = (...p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); }, big = w > 900 ? 1.2 : w > 560 ? 1 : 0.88, font = (weight, px) => { g.font = `${weight} ${px * big}px ${FONT}`; }, width = (weight, px, t) => { font(weight, px); return g.measureText(t).width; };

        for (const q of this.#dots) {
            if (q.born) { const t = (now - q.born) / 1000; q.x = q.tx; q.y = Math.min(q.ty, b.t + b.h * t * t / 0.18); if (q.y === q.ty) q.born = 0; else busy = true; }
            else if (q.x !== q.tx || q.y !== q.ty) { q.x = go(q.x, q.tx, 11); q.y = go(q.y, q.ty, 11); busy = true; }
        }
        if (this.picked !== null) { const B = this.r.w / (this.r.max - this.r.min) * b.w, x = typeof this.picked === "number" ? b.l + this.picked * B : this.#dots[this.columns.get(this.picked)[0]].tx - B / 2; g.fillStyle = c.text; g.globalAlpha = 0.1; g.fillRect(x, b.t, B, b.h); g.globalAlpha = 1; }

        const kind = { dot: [], dim: [], gone: [] }, circles = (l, less = 0) => { g.beginPath(); for (const q of l) { const r = Math.max(0.7, q.r - less); g.moveTo(q.x + r, q.y); g.arc(q.x, q.y, r, 0, 7); } };
        this.#dots.forEach((q, i) => kind[this.gone.has(i) ? "gone" : this.above !== null && this.list[i] <= this.above ? "dim" : "dot"].push(q));
        g.fillStyle = c.ember; g.globalAlpha = 0.28; circles(kind.dim); g.fill(); g.globalAlpha = 1; circles(kind.dot); g.fill(); g.strokeStyle = c.axis; g.lineWidth = 1.5; circles(kind.gone, 0.75); g.stroke();

        /* Beside the axis, after a break, stand the tries that lie beyond it. Their count and the farthest of them are written over them. */
        const put = (t, x, y, tone) => { g.strokeStyle = c.field; g.lineWidth = 5; g.strokeText(t, x, y); g.fillStyle = tone; g.fillText(t, x, y); }; g.lineCap = "round"; g.textBaseline = "alphabetic"; const late = [];          // late: words that lie over the lines
        for (const [k, right] of [["under", false], ["over", true]]) {
            const l = this.columns.get(k); if (!l) continue; const side = right ? strip(w) : left(w), mid = right ? b.right + 16 + side / 2 : side / 2, gap = right ? b.right + 9 : side - 3, y = Math.round(b.low) + 0.5, kept = l.filter(i => !this.gone.has(i)).map(i => this.list[i]), x = right ? w - 4 : 4, words = [`${kept.length || l.length} ${!kept.length ? "left out" : right ? "more" : "below"}`, !kept.length || !right && w <= 560 ? "" : right ? `up to ${this.text(Math.max(...kept))}` : `from ${this.text(Math.min(...kept))}`], reach = right ? w - 12 - Math.max(width(650, 14, words[0]), width(500, 13, words[1])) : 0, top = Math.min(...this.#dots.filter((q, i) => right ? q.tx > reach : l.includes(i)).map(q => q.ty - q.r)) - 9;
            g.strokeStyle = c.axis; g.lineWidth = 1.5; line([mid - side / 2 + 7, y], [mid + side / 2 - 7, y]); for (const q of [gap - 2.5, gap + 2.5]) line([q - 2, y + 5], [q + 2, y - 5]);
            late.push(() => { g.textAlign = right ? "right" : "left"; font(500, 13); put(words[1], x, top, c.text2); font(650, 14); put(words[0], x, words[1] ? top - 17 * big : top, c.text); });
        }

        /* The lines, and over them their names and values, which never touch. A number beyond the axis is an arrow at its end. */
        const items = [...this.marks, ...this.plain].filter(q => q.id !== "asked" || q.v <= this.r.max && q.v >= this.r.min).sort((p, q) => p.v - q.v), flat = this.head < 60, V = flat ? 15 : 18;
        for (const q of items) { q.far = q.v > this.r.max ? 1 : q.v < this.r.min ? -1 : 0; q.at = q.far > 0 ? b.right : q.far ? b.l : b.X(q.v); q.word = w <= 560 && q.short || q.name; q.value = (q.far < 0 ? "\u2190 " : "") + (q.text ?? this.text(q.v)) + (q.far > 0 ? " \u2192" : ""); q.wide = flat ? width(500, 13, q.word) + 6 + width(650, V, q.value) : Math.max(width(500, 13, q.word), width(650, V, q.value)); }
        for (const id of ["asked", "guess"]) if (!this.free && items.reduce((s, q) => s + q.wide + 14, 0) > w - b.l) { const i = items.findIndex(q => q.id === id); if (i >= 0) items.splice(i, 1); }
        spread(items, b.l + 4, w - 4, 14).forEach((x, i) => { items[i].to = x; }); for (const id of this.#lines.keys()) if (!items.some(q => q.id === id)) this.#lines.delete(id);
        const y0 = b.t + 15 * big, y1 = y0 + (flat ? 5 : 27) * big, y2 = b.t + this.head - (flat ? 4 : 10);
        /* The box plot: a box from the first quartile to the third with the median in it, and a whisker to the last try on each side that is no outlier. */
        if (this.plot) {
            const { low, q1, median, q3, high } = this.plot, H = flat ? 11 : 18, y = y2 + (flat ? 3 : 6) + H / 2, [a, p, m, q, z] = [low, q1, median, q3, high].map(b.X); g.strokeStyle = c.cold; g.lineCap = "butt"; g.lineWidth = 2;
            line([a, y], [p, y]); line([q, y], [z, y]); for (const x of [a, z]) line([x, y - H * 0.32], [x, y + H * 0.32]); g.fillStyle = c.cold; g.globalAlpha = 0.22; g.fillRect(p, y - H / 2, q - p, H); g.globalAlpha = 1; g.strokeRect(p, y - H / 2, q - p, H); g.lineWidth = 4; line([m, y - H / 2], [m, y + H / 2]); g.lineCap = "round";
        }
        for (const q of items.sort((p, r) => (p.id in DASH) - (r.id in DASH))) {
            const p = this.#lines.get(q.id) ?? { x: q.at, lx: q.to }, mark = q.id in DASH, tone = mark ? c.cold : c.text2; this.#lines.set(q.id, p); if (this.free) Object.assign(p, { x: q.at, lx: q.to }); if (p.x !== q.at || p.lx !== q.to) { p.x = go(p.x, q.at, 6); p.lx = go(p.lx, q.to, 6); busy = true; } const { x, lx } = p;
            if (!q.far) {
                if (q.was !== undefined && Math.abs(b.X(q.was) - q.at) > 5) { const o = b.X(q.was), d = Math.sign(x - o), y = y2 + 20 + this.band; g.strokeStyle = tone; g.globalAlpha = 0.5; g.lineWidth = 2; g.setLineDash(DASH[q.id]); line([o, y2], [o, b.low]); g.setLineDash([]); g.globalAlpha = 1; if (Math.abs(x - o) > 12) line([o + 3 * d, y], [x - 4 * d, y], [x - 9 * d, y - 4], [x - 4 * d, y], [x - 9 * d, y + 4]); }
                /* Where the line runs over dots it is thin, so that it hides none of the columns. */
                const under = this.columns.get(column(q.v, this.r)), y = under ? Math.max(y2, Math.min(...under.map(i => this.#dots[i].ty - this.#dots[i].r)) - 5) : b.low - 1; g.strokeStyle = tone; g.lineCap = q.id === "p95" ? "round" : "butt"; g.setLineDash(DASH[q.id] ?? []); g.lineWidth = WIDE[q.id]; line([x, y2], [x, y]); if (under) { g.lineDashOffset = y - y2; g.lineWidth = Math.min(WIDE[q.id], 2); line([x, y], [x, b.low - 1]); g.lineDashOffset = 0; } g.setLineDash([]); g.lineCap = "round"; g.lineWidth = 1.5; line([lx, y1], [x, y2]);
                /* The mean is the point where the pile would balance. */
                if (q.id === "mean") { g.beginPath(); g.moveTo(x, b.low + 1.5); g.lineTo(x + 5 * big, b.low + 7.5 * big); g.lineTo(x - 5 * big, b.low + 7.5 * big); g.closePath(); g.fillStyle = tone; g.fill(); }
                if (q.id === "guess" && this.free) { const y = b.t + b.h * 0.56; g.fillStyle = c.text; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.strokeStyle = c.field; g.lineWidth = 2.5; line([x - 4, y - 5], [x - 9, y], [x - 4, y + 5]); line([x + 4, y - 5], [x + 9, y], [x + 4, y + 5]); }
            }
            const word = (x, y, align) => { g.textAlign = align; font(500, 13); put(q.word, x, y, c.text2); }, value = (x, y, align) => { g.textAlign = align; font(650, V); put(q.value, x, y, mark ? c.coldText : c.text); };
            if (flat) { word(lx - q.wide / 2, y0, "left"); value(lx + q.wide / 2, y0, "right"); } else { word(lx, y0, "center"); value(lx, y0 + 20 * big, "center"); }
        }
        for (const f of late) f(); if (busy && !this.paced) this.ask();
    }
}
