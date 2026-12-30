/* A crowd of dots, one for each device. show() says where they belong, and they glide there.

     crowd.show({ rows: [{ name: "Gamepads", list }], rest: { name: "79 more makers", list }, out });
     crowd.show({ bands: [{ name: "Gamepads", list, marks: [{ name: "mean", v: 12.87, t: "12.9" }] }], of: d => d.buttons, max: 95,
                  ticks: [[0, "0"], [10, "10", "a second line"]], words: 38, out });

   rows: a name, its dots, their number. bands: a stack of dots for each number, several bands over one axis, and what is known
   about each band beside words, a place on the axis that is free. A filled dot has a description, a hollow one has none and stands
   behind or above the filled ones. out: the devices that a filter left out, small at the bottom. So there are always all of them. */

import { colors, calm, sharpCanvas } from "../lib/look.js";
import { el, say } from "../lib/ui.js";

const { min, max, floor, ceil, round, hypot, abs } = Math, FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif', TIME = 640, LATE = 130, OUT = 27;
const ease = k => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, part = (t, from, to) => max(0, min(1, (t - from) / (to - from)));
const known = list => [...list.filter(d => d.known), ...list.filter(d => !d.known)];

/* On paper the dots keep the proportions that they have on the screen. */
addEventListener("beforeprint", () => { const d = document.querySelector(".dots"); if (d) d.style.setProperty("--own", `${d.offsetWidth} / ${d.offsetHeight}`); });

export class Crowd {
    #plan = null; #laid = ""; #since = -1e9; #back = null; #front = null; #held = null; #marks = new Map(); #were = new Map();

    /** about(device): the lines of its record. onPoint(device or null): the one under the pointer, or picked by a tap or by keys. */
    constructor(root, devices, { about, onPoint }) {
        Object.assign(this, { root, devices, about, onPoint, hot: null }); const n = devices.length;
        this.from = new Float32Array(3 * n); this.at = new Float32Array(3 * n); this.to = new Float32Array(3 * n); this.out = new Uint8Array(n);      // x, y and the radius of each
        root.classList.add("dots"); root.tabIndex = 0; root.setAttribute("role", "application"); root.setAttribute("aria-label", "Dots, one for each device. The arrow keys go from dot to dot.");
        this.ask = sharpCanvas(root, (g, w, h) => this.#draw(g, w, h)); this.card = el("div", "record", root); this.card.hidden = true; this.words = el("p", "vh", root); this.words.id = "dots-words"; root.setAttribute("aria-describedby", this.words.id);
        const near = (e, far) => { const b = root.getBoundingClientRect(); return this.near(e.clientX - b.left, e.clientY - b.top, far); };
        root.addEventListener("pointermove", e => { if (e.pointerType !== "touch") this.point(near(e) ?? this.#held); }); root.addEventListener("pointerleave", () => this.point(this.#held));
        root.addEventListener("click", e => this.#hold(near(e, 30))); root.addEventListener("blur", () => this.#hold(null)); root.addEventListener("focus", () => { if (!this.hot && root.matches(":focus-visible")) this.#go(0, 0); });
        root.addEventListener("keydown", e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); this.#go(...d); } else if (e.key === "Escape") this.#hold(null); });
    }

    show(plan) {
        this.#since = calm() || !this.#plan ? -1e9 : performance.now(); this.#plan = plan; this.#laid = ""; this.from.set(this.at); this.#were = new Map(this.#marks); this.out.fill(0); for (const d of plan.out) this.out[d.i] = 1;
        this.words.textContent = [...(plan.rows ?? plan.bands), ...(plan.rest ? [plan.rest] : [])].map(q => [`${q.name ?? "Together"}: ${q.list.length}`, ...(q.marks ?? []).map(m => `${m.name} ${m.t}`)].join(", ")).join(". ");
        if (!this.#held) this.point(null); this.ask();
    }

    near(x, y, far = 20) { let best = null; for (const d of this.devices) { const [a, b, r] = this.#spot(d), q = hypot(a - x, b - y) - r; if (q < far) { far = q; best = d; } } return best; }
    point(d) {
        if (d === this.hot) return; this.hot = d; this.card.hidden = !d; this.ask(); this.onPoint(d); if (!d) return;
        this.card.replaceChildren(); this.about(d).forEach((t, i) => el(i ? "span" : "b", "", this.card, t)); this.#place();
    }
    #hold(d) { this.#held = d; this.point(d); }
    #spot(d) { return this.to.subarray(d.i * 3, d.i * 3 + 3); }
    #place() {
        if (!this.hot) return; const [x, y] = this.#spot(this.hot), c = this.card, w = this.root.clientWidth, a = c.offsetWidth, up = c.offsetHeight + 13 + (this.#plan.count ? 19 * this.#scale(w) : 0);          // the number over a stack stays in sight
        c.style.left = max(6, min(w - 6 - a, x - a / 2)) + "px"; c.style.top = (y > up + 5 ? y - up : y + 13) + "px";
    }
    /* To the closest dot in a direction. What lies beside the way counts more. */
    #go(dx, dy) {
        let best = this.hot ?? this.devices.find(q => !this.out[q.i]) ?? this.devices[0], d = Infinity; const [x, y] = this.#spot(best);
        if (this.hot) for (const q of this.devices) { const [a, b] = this.#spot(q), on = (a - x) * dx + (b - y) * dy, off = abs((a - x) * dy) + abs((b - y) * dx); if (on > 0.5 && on + 3 * off < d) { d = on + 3 * off; best = q; } }
        this.#hold(best); say(this.about(best).join(", "), true);
    }

    /* ---- where they belong. s makes letters and marks larger on a large screen ---- */

    /** How many rows there is room for. */
    get rows() { const s = this.#scale(this.root.clientWidth); return max(6, floor((this.root.clientHeight - 45 * s) / (24.5 * s))); }
    #scale(w) { return w > 1000 ? 1.4 : w > 860 ? 1.2 : 1; }

    #lay(g, w, h) {
        const p = this.#plan, s = this.#scale(w), n = p.out.length, put = (d, x, y, r) => this.to.set([x, y, r], d.i * 3), foot = h - OUT * s / 2;
        if (n) { const x = 100 * s, q = 4.4 * s, per = floor((w - x - (p.rows ? 136 * s : 14)) / q), lines = ceil(n / per); p.out.forEach((d, i) => put(d, x + i % per * q, foot + (floor(i / per) - (lines - 1) / 2) * q, 1.55 * s)); }
        const c = { w, h: h - OUT * s, s, put, font: (size, bold = 400) => { g.font = `${bold} ${size * s}px ${FONT}`; } }, [back, front] = p.rows ? this.#rows(g, p, c) : this.#bands(g, p, c);
        this.#front = front; this.#back = k => { back(k); if (!n) return; c.font(13.5); g.textAlign = "left"; g.fillStyle = k.text3; g.fillText(`${n} left out`, 16, foot); };
    }

    #rows(g, { rows, rest }, { w, h, s, put, font }) {
        const SIZE = 14.5; font(SIZE, 500); const cut = (t, room) => { if (g.measureText(t).width <= room) return t; do t = t.slice(0, -1); while (t && g.measureText(t + "\u2026").width > room); return t.trimEnd() + "\u2026"; };
        const all = rest ? [...rows, rest] : rows, names = min(w * 0.34, max(0, ...all.map(r => g.measureText(r.name).width))), x0 = names + 30 * s, room = w - x0 - 46 * s, most = max(1, ...rows.map(r => r.list.length)), line = 18.5 * s, H = h - 18 * s;
        /* The largest dots with which every row fits. A row is as many dots high as all the others, so that lengths compare. The rest has smaller dots and as many lines as it needs. */
        const less = p => p * 0.64, lines = p => rest ? ceil(rest.list.length / floor(room / less(p))) : 0, tall = (p, L) => rows.length * (max(L * p, line) + 6 * s) + (rest ? max(line, lines(p) * less(p)) : 0);
        let p = 15 * s, L; while (!(L = [1, 2, 3, 4, 5].find(L => ceil(most / L) <= floor(room / p) && tall(p, L) <= H)) && p > 2.5) p -= 0.25; L ??= 5;
        const more = max(0, min(9 * s, (H - tall(p, L)) / all.length)), texts = []; let y = 9 * s + max(0, H - tall(p, L) - more * all.length) / 2;
        for (const r of all) {
            const [q, n] = r === rest ? [less(p), lines(p)] : [p, L], high = max(n * q, line), top = y + (high - n * q) / 2, middle = y + high / 2; known(r.list).forEach((d, i) => put(d, x0 + (floor(i / n) + 0.5) * q, top + (i % n + 0.5) * q, q * 0.42));
            texts.push([cut(r.name, names + 1), x0 - 12 * s, middle, "right", r === rest], [String(r.list.length), x0 + ceil(r.list.length / n) * q + 7 * s, middle, "left", r === rest, true]); y += high + 6 * s + more;
        }
        const hollow = all.flatMap(r => r.list).filter(d => !d.known).length;
        return [c => {
            g.textBaseline = "middle"; for (const [t, x, y, side, quiet, bold] of texts) { font(SIZE, bold ? 600 : 500); g.fillStyle = quiet ? c.text3 : bold ? c.text : c.text2; g.textAlign = side; g.fillText(t, x, y); }
            if (hollow) this.#ring(g, c, hollow, w - 124 * s, h + OUT * s / 2, s, font);
        }, () => {}];
    }
    #ring(g, c, n, x, y, s, font) { g.strokeStyle = c.axis; g.lineWidth = 1.6; g.beginPath(); g.arc(x + 5 * s, y, 4 * s, 0, 7); g.stroke(); font(15); g.textAlign = "left"; g.fillStyle = c.text2; g.fillText(`${n} not known`, x + 17 * s, y); }

    #bands(g, { bands, of, max: top, ticks, words, count }, { w, h, s, put, font }) {
        const two = ticks.some(t => t[2]), foot = (two ? 40 : 24) * s, over = 10 * s, high = (h - foot - over) / bands.length, lane = (bands.some(b => b.marks?.length) ? 15 : 4) * s, B = high - lane - (count ? 20 : 5) * s, left = 16, right = (two ? 46 : 18) * s;
        const stacks = bands.map(b => { const m = new Map(); for (const d of known(b.list)) { const v = of(d); if (!m.has(v)) m.set(v, []); m.get(v).push(d); } return m; }), at0 = max(0, ...stacks.map(m => m.get(0)?.length ?? 0)), tall = max(1, ...stacks.flatMap(m => [...m].map(([v, l]) => v ? l.length : 0)));
        /* The largest dots that fit. A stack is as wide as the room between two numbers allows. The one at 0 has no neighbor on its left and grows there, so that the axis stays even. */
        let p = 15 * s, u, wide, zero; for (; p > 2; p -= 0.1) { zero = at0 && ceil(at0 / max(1, floor(B * 0.72 / p))); u = (w - left - right - zero * p) / (top + !zero); wide = max(1, floor(u * 0.82 / p)); if (p <= u && ceil(tall / wide) * p <= B) break; }
        const x0 = left + (zero ? (zero - 0.5) * p : u * 0.6), X = v => x0 + v * u, size = v => stacks.reduce((n, m) => n + (m.get(v)?.length ?? 0), 0), byStack = [...ticks].sort((a, b) => size(b[0]) - size(a[0])), middle = v => v ? X(v) : x0 - max(0, zero - 1) * p / 2, base = i => over + high * (i + 1) - lane, sums = [];
        stacks.forEach((m, b) => { for (const [v, l] of m) { const n = v ? min(wide, l.length) : zero; l.forEach((d, i) => put(d, v ? X(v) + (i % n - (n - 1) / 2) * p : x0 - i % n * p, base(b) - (floor(i / n) + 0.5) * p, p * 0.42)); if (count) sums.push([l.length, middle(v), base(b) - ceil(l.length / n) * p - 10 * s]); } });

        const back = c => {
            const down = round(base(bands.length - 1)) + 0.5, wide = X(words); g.textBaseline = "middle"; g.lineWidth = 1; g.strokeStyle = c.line; g.beginPath(); for (const [v] of ticks) if (v) { g.moveTo(round(X(v)) + 0.5, over); g.lineTo(round(X(v)) + 0.5, down); } g.stroke();
            g.strokeStyle = c.axis; g.beginPath(); bands.forEach((b, i) => { g.moveTo(left - 4, round(base(i)) + 0.5); g.lineTo(w - 12, round(base(i)) + 0.5); }); g.stroke(); g.textAlign = "center";
            const y = h - foot + 13 * s, full = []; font(14, 500); g.fillStyle = c.text2; for (const [v, t] of ticks) g.fillText(t, middle(v), y);
            font(13); g.fillStyle = c.text3; for (const [v, , t] of byStack) if (t) { const half = g.measureText(t).width / 2 + 3, x = middle(v); if (full.some(([a, b]) => x + half > a && x - half < b)) continue; full.push([x - half, x + half]); g.fillText(t, x, y + 17 * s); }     // where two would touch, the one with fewer dots stays away
            font(15, 600); g.fillStyle = c.text; for (const [n, x, y] of sums) g.fillText(n, x, y); g.textAlign = "left";
            bands.forEach((b, i) => {
                let x = wide, y = over + high * i + 14 * s; const hollow = b.list.filter(d => !d.known).length;
                if (b.name) { font(19, 600); g.fillStyle = c.text; g.fillText(b.name, x, y); x += g.measureText(b.name).width + 10 * s; font(15); g.fillStyle = c.text2; g.fillText(`${b.list.length} devices`, x, y); x = wide; y += 26 * s; }
                for (const m of b.marks ?? []) { font(16, 600); this.#sign(g, c, m.name, x + 5 * s, y, s); g.fillStyle = c.coldText; g.fillText(`${m.name} ${m.t}`, x + 17 * s, y); x += g.measureText(`${m.name} ${m.t}`).width + 32 * s; } if (b.marks?.length) y += 24 * s;
                if (hollow) this.#ring(g, c, hollow, wide, y, s, font);
            });
        };
        const front = (c, k) => { this.#marks.clear(); bands.forEach((b, i) => { for (const { name, v } of b.marks ?? []) {
            const id = i + name, was = this.#were.get(id), now = was === undefined ? v : was + (v - was) * k, x = X(now), y = base(i); this.#marks.set(id, now); g.globalAlpha = was === undefined ? k : 1;
            g.strokeStyle = c.cold; g.lineWidth = 2 * s; g.setLineDash(name === "mean" ? [] : [5 * s, 4 * s]); g.beginPath(); g.moveTo(x, over + high * i + 2); g.lineTo(x, y); g.stroke(); g.setLineDash([]); this.#sign(g, c, name, x, y + 8 * s, s);
        } }); g.globalAlpha = 1; };
        return [back, front];
    }
    /* The mean is where the dots would balance: a triangle that carries them. The median cuts them in halves: a dashed line. */
    #sign(g, c, name, x, y, s) {
        g.fillStyle = g.strokeStyle = c.cold; g.beginPath(); if (name === "mean") { g.moveTo(x, y - 6 * s); g.lineTo(x + 6 * s, y + 5 * s); g.lineTo(x - 6 * s, y + 5 * s); g.fill(); return; }
        g.lineWidth = 2.5 * s; g.setLineDash([4 * s, 2.5 * s]); g.moveTo(x, y - 6 * s); g.lineTo(x, y + 5 * s); g.stroke(); g.setLineDash([]);
    }

    #draw(g, w, h) {
        if (!this.#plan) return; const now = performance.now(), size = w + " " + h; if (this.#laid !== size || this.pen !== g) { if (this.size !== size) this.#since = -1e9; this.size = this.#laid = size; this.pen = g; this.#lay(g, w, h); this.#place(); }      // paper gets a new canvas, and the names are drawn with the one they were laid out on
        const c = colors(), t = now - this.#since, { from, at, to, out } = this, [on, hollow, gone, lost] = Array.from({ length: 4 }, () => new Path2D());
        this.devices.forEach((d, i) => {
            const j = 3 * i, k = ease(part(t, LATE * to[j] / w, LATE * to[j] / w + TIME)); for (let q = j; q < j + 3; q++) at[q] = from[q] + (to[q] - from[q]) * k;
            const p = d.known ? out[i] ? gone : on : out[i] ? lost : hollow, r = at[j + 2] - (d.known ? 0 : 0.5); p.moveTo(at[j] + r, at[j + 1]); p.arc(at[j], at[j + 1], max(0.4, r), 0, 7);
        });
        g.globalAlpha = part(t, TIME * 0.4, TIME); this.#back(c); g.globalAlpha = 1;
        g.fillStyle = g.strokeStyle = c.line2; g.lineWidth = 1; g.fill(gone); g.stroke(lost); g.strokeStyle = c.axis; g.lineWidth = 1.4; g.stroke(hollow); g.fillStyle = c.ember; g.fill(on);
        this.#front(c, ease(part(t, 0, TIME + LATE)));
        if (this.hot) { const [x, y, r] = at.subarray(this.hot.i * 3); g.strokeStyle = c.text; g.lineWidth = 2; g.beginPath(); g.arc(x, y, max(5, r + 3), 0, 7); g.stroke(); }
        if (t < TIME + LATE) this.ask();
    }
}
