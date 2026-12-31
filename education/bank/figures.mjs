// Figures for questions, as SVG text. One unit is half a point on paper, so
// type of 18 units prints at 9 points.
//
// A figure is an object: `alt`, `svg` (light), `dark`, and `look(name)` for
// "light", "dark" or "print". It draws itself when one of them is read, so a
// thousand forms can be checked without drawing a thousand pictures. Every
// function takes `dark: true` too, which turns `svg` itself into the dark look.

const LOOKS = {
  light: { ink: "#16202e", soft: "#44536b", rule: "#8a94a6", faint: "#dde1e8", tint: "#f3f4f7", ember: "#e85f25", fill: "#ff6b2c",
    embertint: "#ffe6da", cold: "#1e6e9f", coldtint: "#dbe9f2", ground: "#ffffff", onfill: "#160a03", bar: "#ff6b2c" },
  dark: { ink: "#eef2f7", soft: "#a9b4c4", rule: "#5b687c", faint: "#263142", tint: "#121925", ember: "#ff6b2c", fill: "#ff6b2c",
    embertint: "#40200f", cold: "#7cc7ea", coldtint: "#17303f", ground: "#0a0e15", onfill: "#160a03", bar: "#ff6b2c" },
  print: { ink: "#000000", soft: "#333333", rule: "#808080", faint: "#cfcfcf", tint: "#f2f2f2", ember: "#000000", fill: "#000000",
    embertint: "#dcdcdc", cold: "#555555", coldtint: "#efefef", ground: "#ffffff", onfill: "#ffffff", bar: "#8c8c8c" },
};
const SIZE = 18;

// Widths of Arial, so that labels can be placed without a browser.
const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
export function textWidth(s, size = SIZE, bold = false) {
  let w = 0;
  for (const c of String(s)) w += W[c.charCodeAt(0) - 32] ?? 584;
  return w * size / 1000 * (bold ? 1.06 : 1);
}

const f2 = v => { if (!Number.isFinite(v)) throw new Error("a figure got a number that is not finite"); return String(+v.toFixed(2)); };
export const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const minus = s => String(s).replace(/(^|[^\w)\]])-(?=[\d.])/g, "$1\u2212");
export const decimals = step => { for (let d = 0; d < 7; d++) if (Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-6) return d; return 7; };
const num = (v, step) => { const d = step === undefined ? decimals(v) : decimals(step); return minus((Math.abs(v) < 10 ** -d / 2 ? 0 : v).toFixed(d).replace(/\d+/, n => n.replace(/\B(?=(\d{3})+$)/g, ","))); };
/** The numbers of an axis. Years have no comma. */
const axis = (v, step, name) => /^(the )?years?$/i.test(String(name ?? "").trim()) ? num(v, step).replace(/,/g, "") : num(v, step);
const ticks = (lo, hi, step) => { const o = []; for (let k = Math.ceil(lo / step - 1e-6); k * step <= hi + step * 1e-6; k++) o.push(+(k * step).toFixed(9)); return o; };
function nice(lo, hi, want = 6) {
  const raw = (hi - lo) / want, p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw - 1e-12);
}

class Pen {
  constructor(w, h) { this.w = w; this.h = h; this.marks = []; this.type = []; this.boxes = []; this.inks = []; this.words = []; }
  add(s) { this.marks.push(s); }
  line(x1, y1, x2, y2, c = "ink", w = 2, dash = null, ink = true) {
    this.add(`<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="[${c}]" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ' stroke-linecap="round"'}/>`);
    if (ink) this.trace([[x1, y1], [x2, y2]]);
  }
  trace(p) {
    for (let i = 1; i < p.length; i++) {
      const n = Math.max(1, Math.floor(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / 7));
      for (let k = 0; k <= n; k++) this.inks.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / n]);
    }
  }
  poly(p, c = "ink", w = 2.5, { dash, fill, close, ink = true } = {}) {
    this.add(`<path d="M${p.map(q => f2(q[0]) + " " + f2(q[1])).join("L")}${close ? "Z" : ""}" fill="${fill ? `[${fill}]` : "none"}" ${c ? `stroke="[${c}]" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="${dash ? "butt" : "round"}"` : 'stroke="none"'}${dash ? ` stroke-dasharray="${dash}"` : ""}/>`);
    if (ink) this.trace(close ? [...p, p[0]] : p);
  }
  rect(x, y, w, h, c = "ink", sw = 2, fill = null, r = 0) {
    this.add(`<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" rx="${r}" fill="${!fill ? "none" : fill[0] === "#" ? fill : `[${fill}]`}" ${c ? `stroke="[${c}]" stroke-width="${sw}"` : 'stroke="none"'}/>`);
  }
  dot(x, y, r = 6, c = "ember", hollow = false) {
    this.add(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${r + 2}" fill="[ground]"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="[${hollow ? "ground" : c}]" stroke="[${c}]" stroke-width="2.5"/>`);
    this.boxes.push([x - r - 2, y - r - 2, x + r + 2, y + r + 2]);
  }
  arrow(x1, y1, x2, y2, c = "ember", w = 3.5, dash = null) {
    const a = Math.atan2(y2 - y1, x2 - x1), s = 5 + w * 2.6;
    this.line(x1, y1, x2 - s * .8 * Math.cos(a), y2 - s * .8 * Math.sin(a), c, w, dash);
    const p = [[x2, y2], ...[.42, -.42].map(t => [x2 - s * Math.cos(a + t), y2 - s * Math.sin(a + t)])];
    this.poly(p, null, 0, { fill: c, close: true, ink: false });
    this.boxes.push([Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))]);
  }
  // y is the middle of the line of type.
  text(x, y, s, { anchor = "middle", c = "ink", size = SIZE, bold = false, italic = false, halo = true, raw = false } = {}) {
    s = minus(s);
    const w = textWidth(s, size, bold), x0 = x - { start: 0, middle: w / 2, end: w }[anchor];
    const head = `<text x="${f2(x)}" y="${f2(y + size * .355)}" text-anchor="${anchor}" font-size="${f2(size)}"${bold ? ' font-weight="700"' : ""}${italic ? ' font-style="italic"' : ""}`;
    if (halo) this.type.push(`${head} stroke="[ground]" stroke-width="5" stroke-linejoin="round" fill="[ground]" aria-hidden="true">${esc(s)}</text>`);
    this.type.push(`${head} fill="${raw ? c : `[${c}]`}">${esc(s)}</text>`);
    this.boxes.push([x0 - 2, y - size * .55, x0 + w + 2, y + size * .55]);
    this.words.push([x0, y - size * .36, x0 + w, y + size * .36, s]);
  }
  // A name beside a point, on the side where it covers the least.
  label(x, y, s, { gap = 13, bold = true, size = SIZE, c = "ink" } = {}) {
    const w = textWidth(s, size, bold), h = size * .95;
    let best = null;
    for (const far of [0, 8, 18, 30]) {
      const g = gap + far;
      [[1, -.8], [1, 0], [1, .8], [0, -1], [0, 1], [-1, -.8], [-1, 0], [-1, .8]].forEach(([dx, dy], k) => {
        const cx = x + dx * ((Math.abs(dy) < .5 ? g : g * .7) + w / 2), cy = y + Math.sign(dy) * (dx === 0 ? g + h / 2 : g * .55 + h / 2);
        const b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
        let bad = b[0] < 2 || b[1] < 2 || b[2] > this.w - 2 || b[3] > this.h - 2 ? 1e5 : 0;
        for (const o of this.boxes) {
          const ox = Math.min(b[2], o[2]) - Math.max(b[0], o[0]), oy = Math.min(b[3], o[3]) - Math.max(b[1], o[1]);
          if (ox > 0 && oy > 0) bad += 60 + ox * oy;
        }
        for (const [px, py] of this.inks) if (px > b[0] - 3 && px < b[2] + 3 && py > b[1] - 3 && py < b[3] + 3) bad += 9;
        bad += far * 1.2 + k * .1;
        if (!best || bad < best[0]) best = [bad, cx, cy];
      });
    }
    this.text(best[1], best[2], s, { bold, size, c });
  }
}

function figure(alt, draw, { dark = false } = {}, extra = {}) {
  alt = minus(String(alt ?? "").replace(/\s+/g, " ").trim());
  let pen = null;
  const done = {};
  const look = name => done[name] ??= (() => {
    pen ??= draw();
    const c = LOOKS[name];
    const body = [...pen.marks, ...pen.type].join("\n").replace(/\[(\w+)\]/g, (m, k) => c[k] ?? m);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f2(pen.w)} ${f2(pen.h)}" width="${f2(pen.w)}" height="${f2(pen.h)}" role="img" font-family="Arial, Helvetica, sans-serif"><title>${esc(alt)}</title>\n${body}\n</svg>`;
  })();
  return {
    alt, look, ...extra,
    get svg() { return look(dark ? "dark" : "light"); },
    get dark() { return look("dark"); },
    get width() { pen ??= draw(); return pen.w; },
    get height() { pen ??= draw(); return pen.h; },
    // Labels that leave the picture or lie on one another, for check.mjs.
    faults() {
      pen ??= draw();
      const o = [], t = pen.words;
      t.forEach((a, i) => {
        if (a[0] < -1 || a[1] < -1 || a[2] > pen.w + 1 || a[3] > pen.h + 1) o.push(`"${a[4]}" leaves the picture`);
        for (const b of t.slice(i + 1)) if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1) o.push(`"${a[4]}" and "${b[4]}" lie on one another`);
      });
      return o;
    },
    toJSON() { return { alt, svg: look("print"), width: this.width, height: this.height }; },
  };
}

const list = (a, and = "and") => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + (a.length > 2 ? "," : "") + ` ${and} ` + a.at(-1);
const point = p => Array.isArray(p) ? { x: p[0], y: p[1], name: p[2] } : p;
const at = (x, y, xname, yname) => `(${axis(+x.toFixed(4), undefined, xname)}, ${axis(+y.toFixed(4), undefined, yname)})`;

// ── Axes ─────────────────────────────────────────────────────────────

class Axes extends Pen {
  constructor(w, h, x, y, [l, t, r, b]) { super(w, h); this.x = x; this.y = y; this.box = [l, t, w - r, h - b]; this.taken = []; this.runs = []; }
  X = v => this.box[0] + (v - this.x[0]) / (this.x[1] - this.x[0]) * (this.box[2] - this.box[0]);
  Y = v => this.box[3] - (v - this.y[0]) / (this.y[1] - this.y[0]) * (this.box[3] - this.box[1]);
  grid(xs, ys) {
    const [l, t, r, b] = this.box;
    for (const v of xs) this.line(this.X(v), t, this.X(v), b, "faint", 1.2, null, false);
    for (const v of ys) this.line(l, this.Y(v), r, this.Y(v), "faint", 1.2, null, false);
  }
  // A number on an axis. It takes the first place where it covers neither a name nor a
  // mark, and is left out when there is none. A place without a curve in it is better still.
  tick(s, places) {
    const w = textWidth(minus(s), 16) / 2 + 2, clear = (list, x, y) => !list.some(b => b[0] < x + w + 5 && b[2] > x - w - 5 && b[1] < y + 8 && b[3] > y - 8), free = q => clear([...this.words, ...this.taken], ...q);
    const p = places.find(q => free(q) && clear(this.runs, ...q)) ?? places.find(free);
    if (p) this.text(...p, s, { c: "soft", size: 16 });
  }
  cross(xt, yt, xname, yname, xs, ys) {
    const [l, t, r, b] = this.box, x0 = this.X(Math.max(0, this.x[0])), y0 = this.Y(Math.max(0, this.y[0]));
    this.arrow(this.x[0] < 0 ? l - 12 : x0, y0, r + 18, y0, "rule", 1.8);
    if (this.x[0] < 0) this.arrow(r, y0, l - 18, y0, "rule", 1.8);
    this.arrow(x0, this.y[0] < 0 ? b + 12 : y0, x0, t - 18, "rule", 1.8);
    if (this.y[0] < 0) this.arrow(x0, t, x0, b + 18, "rule", 1.8);
    for (const v of xt) if (v) { this.line(this.X(v), y0 - 4, this.X(v), y0 + 4, "rule", 1.8, null, false); const w = textWidth(num(v, xs), 16) / 2 + 5, out = this.outer && (v === this.x[0] ? -w : v === this.x[1] ? w : 0); this.tick(num(v, xs), [[this.X(v) + (out || 0), y0 + 17], [this.X(v) + (out || 0), y0 - 17]]); }
    for (const v of yt) if (v) { this.line(x0 - 4, this.Y(v), x0 + 4, this.Y(v), "rule", 1.8, null, false); const w = textWidth(num(v, ys), 16) / 2 + 9, out = this.outer && (v === this.y[0] ? 13 : v === this.y[1] ? -13 : 0); this.tick(num(v, ys), [[x0 - w, this.Y(v) + (out || 0)], [x0 + w, this.Y(v) + (out || 0)]]); }
    this.text(r + 28, y0, xname, { italic: xname.length === 1, anchor: "start" });
    this.text(x0, t - 30, yname, { italic: yname.length === 1 });
  }
  edge(xt, yt, xname, yname, xs, ys, xgrid = false) {
    const [l, t, r, b] = this.box;
    for (const v of yt) { this.line(l, this.Y(v), r, this.Y(v), "faint", 1.2, null, false); this.text(l - 9, this.Y(v), axis(v, ys, yname), { anchor: "end", c: "soft", halo: false }); }
    for (const v of xt) { if (xgrid) this.line(this.X(v), t, this.X(v), b, "faint", 1.2, null, false); this.line(this.X(v), b, this.X(v), b + 5, "rule", 1.8, null, false); this.text(this.X(v), b + 18, axis(v, xs, xname), { c: "soft", halo: false }); }
    this.line(l, b, r, b, "rule", 1.8, null, false); this.line(l, t, l, b, "rule", 1.8, null, false);
    this.text((l + r) / 2, b + 42, xname, { halo: false, italic: xname.length === 1 });
    this.text(Math.max(4, l - 34), t - 20, yname, { anchor: "start", halo: false, italic: yname.length === 1 });
  }
  points(ps, c) { for (const p of ps) this.dot(this.X(p.x), this.Y(p.y), 6, p.c ?? c ?? "ember", p.hollow); for (const p of ps) if (p.name) this.label(this.X(p.x), this.Y(p.y), p.name); }
  segment(s) {
    const [x1, y1, x2, y2, name] = Array.isArray(s) ? s : [s.x1, s.y1, s.x2, s.y2, s.name];
    this.line(this.X(x1), this.Y(y1), this.X(x2), this.Y(y2), s.c ?? "ink", 2.5, s.dash ? "9 6" : null);
    if (name) this.label(this.X((x1 + x2) / 2), this.Y((y1 + y2) / 2), name, { gap: 9 });
  }
  side(a, b, s, mid) {
    const x = (this.X(a[0]) + this.X(b[0])) / 2, y = (this.Y(a[1]) + this.Y(b[1])) / 2;
    let nx = -(this.Y(b[1]) - this.Y(a[1])), ny = this.X(b[0]) - this.X(a[0]);
    const n = Math.hypot(nx, ny); nx /= n; ny /= n;
    if ((x - this.X(mid[0])) * nx + (y - this.Y(mid[1])) * ny < 0) { nx = -nx; ny = -ny; }
    const g = 8 + Math.abs(nx) * textWidth(minus(s), SIZE, true) / 2 + Math.abs(ny) * 9;
    this.text(x + nx * g, y + ny * g, s, { bold: true });
  }
  rightAngle(p) {
    p.forEach((b, i) => {
      const a = p[(i + 2) % 3], c = p[(i + 1) % 3], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], nu = Math.hypot(...u), nv = Math.hypot(...v);
      if (Math.abs(u[0] * v[0] + u[1] * v[1]) > 1e-3 * nu * nv) return;
      const B = [this.X(b[0]), this.Y(b[1])], k = Math.min(15, .3 * Math.hypot(this.X(a[0]) - B[0], this.Y(a[1]) - B[1]), .3 * Math.hypot(this.X(c[0]) - B[0], this.Y(c[1]) - B[1]));
      const d = [u[0] / nu * k, -u[1] / nu * k], e = [v[0] / nv * k, -v[1] / nv * k];
      this.poly([[B[0] + d[0], B[1] + d[1]], [B[0] + d[0] + e[0], B[1] + d[1] + e[1]], [B[0] + e[0], B[1] + e[1]]], "ink", 2, { ink: false });
    });
  }
}

/** A coordinate plane with equal units on both axes.
 *  points [x, y, name], segments [x1, y1, x2, y2, name] or {…, dash}, circle: a radius or [cx, cy, r],
 *  square: half its side, triangle: [[x, y] × 3] or { points, sides: [1-2, 2-3, 3-1] }, quadrants: true.
 *  `frame` tells a page where the plane stands in the picture, so that it can take clicks. */
export function plane(o = {}) {
  const { x = [-1, 1], y = [-1, 1], step = 0.2, size = 380, xname = "x", yname = "y", segments = [], quadrants = false } = o;
  const points = (o.points ?? []).map(point), dx = x[1] - x[0], dy = y[1] - y[0];
  let every = o.labels ?? step;
  if (!o.labels) while (Math.max(dx, dy) / every > 5.5 && !Number.isInteger(every) || (size - 90) / Math.max(dx, dy) * every < textWidth(num(-Math.max(...x.map(Math.abs)), every), 16) + 8) every = +(every * 2).toFixed(9);
  const outer = o.circle !== undefined || !!o.square;
  const pad = [x[0] < 0 && (o.triangle || outer) ? 44 : x[0] < 0 ? 24 : 20 + Math.max(...ticks(...y, every).map(v => textWidth(num(v, every), 16))), 42, 42, y[0] < 0 ? 24 : 32];
  const u = Math.min((size - pad[0] - pad[2]) / dx, (size - pad[1] - pad[3]) / dy), w = dx * u + pad[0] + pad[2], h = dy * u + pad[1] + pad[3];
  const circle = o.circle === undefined ? null : Array.isArray(o.circle) ? o.circle : [0, 0, o.circle];
  const tri = o.triangle ? (Array.isArray(o.triangle) ? { points: o.triangle } : o.triangle) : null;
  const alt = o.alt ?? [`A coordinate plane. x goes from ${num(x[0])} to ${num(x[1])} and y from ${num(y[0])} to ${num(y[1])}.`,
    circle && `A circle around ${at(circle[0], circle[1])} has the radius ${num(circle[2])}.`, o.square && `A square around the center reaches from ${num(-o.square)} to ${num(o.square)}.`,
    tri && `A triangle has its corners at ${list(tri.points.map(p => at(...p)))}.`,
    points.length && points.map(p => p.name ? `${p.name} is at ${at(p.x, p.y)}.` : `A point is at ${at(p.x, p.y)}.`).join(" ")].filter(Boolean).join(" ");
  return figure(alt, () => {
    const f = new Axes(w, h, x, y, pad);
    f.grid(ticks(...x, step), ticks(...y, step));
    if (o.square) { const s = o.square; f.poly([[-s, -s], [s, -s], [s, s], [-s, s]].map(p => [f.X(p[0]), f.Y(p[1])]), "cold", 2.5, { dash: "9 6", close: true }); }
    if (circle) {
      f.add(`<circle cx="${f2(f.X(circle[0]))}" cy="${f2(f.Y(circle[1]))}" r="${f2(circle[2] * u)}" fill="none" stroke="[ink]" stroke-width="2.5"/>`);
      f.trace(Array.from({ length: 91 }, (_, i) => [f.X(circle[0]) + circle[2] * u * Math.cos(i * Math.PI / 45), f.Y(circle[1]) + circle[2] * u * Math.sin(i * Math.PI / 45)]));
    }
    const mid = tri && [0, 1].map(k => tri.points.reduce((s, p) => s + p[k], 0) / 3);
    // The names of the sides come first. A number of the axis that would touch one is left out.
    (tri?.sides ?? []).forEach((s, i) => { if (s) f.side(tri.points[i], tri.points[(i + 1) % 3], s, mid); });
    f.outer = outer;
    f.taken = [...points.map(p => [f.X(p.x) - 9, f.Y(p.y) - 9, f.X(p.x) + 9, f.Y(p.y) + 9]),
      ...(tri ? [[Math.min(...tri.points.map(p => f.X(p[0]))), Math.min(...tri.points.map(p => f.Y(p[1]))), Math.max(...tri.points.map(p => f.X(p[0]))), Math.max(...tri.points.map(p => f.Y(p[1])))]] : [])];
    f.cross([...new Set([...ticks(...x, every), ...(outer ? x : [])])], [...new Set([...ticks(...y, every), ...(outer ? y : [])])], xname, yname, every, every);
    if (quadrants) for (const [name, sx, sy] of [["I", 1, 1], ["II", -1, 1], ["III", -1, -1], ["IV", 1, -1]]) f.text((f.X(0) + f.box[sx > 0 ? 2 : 0]) / 2, (f.Y(0) + f.box[sy > 0 ? 1 : 3]) / 2, name, { c: "soft", size: 26, bold: true });
    if (tri) {
      f.poly(tri.points.map(p => [f.X(p[0]), f.Y(p[1])]), "ember", 3, { fill: "embertint", close: true }); f.rightAngle(tri.points);
    }
    for (const s of segments) f.segment(s);
    f.points(points);
    return f;
  }, o, { frame: { x, y, step, w, h, left: pad[0], right: w - pad[2], top: pad[1], bottom: h - pad[3] } });
}

/** Functions over an interval. curves: { f, name, from, to, dash } or a function. */
export function graph(o) {
  const { x = [0, 1], y = [0, 1], xname = "x", yname = "y", size = [460, 330], segments = [] } = o, xs = o.xstep ?? nice(...x, 5), ys = o.ystep ?? nice(...y, 5);
  const curves = (o.curves ?? []).map(c => typeof c === "function" ? { f: c } : c), points = (o.points ?? []).map(point), cross = x[0] < 0 || y[0] < 0;
  const alt = o.alt ?? `A graph with ${xname} from ${num(x[0])} to ${num(x[1])} and ${yname} from ${num(y[0])} to ${num(y[1])}. ` + curves.map((c, i) => {
    const a = c.from ?? x[0], b = c.to ?? x[1], v = [0, .25, .5, .75, 1].map(k => a + (b - a) * k).filter(t => Number.isFinite(c.f(t)));
    return `${c.name ?? (curves.length > 1 ? `Curve ${i + 1}` : "The curve")} goes through ${list(v.map(t => at(+t.toFixed(3), +c.f(t).toFixed(3))))}.`;
  }).join(" ") + points.map(p => ` ${p.name ?? "A point"} is at ${at(p.x, p.y)}.`).join("");
  const yl = Math.max(...ticks(...y, ys).map(v => textWidth(num(v, ys))));
  const pad = cross ? [x[0] < 0 ? 26 : 22 + yl, 44, 44, y[0] < 0 ? 26 : 34] : [16 + yl, 40, 18, 56];
  return figure(alt, () => {
    const f = new Axes(size[0], size[1], x, y, pad);
    for (const c of curves) for (let k = 0; k <= 100; k++) { const a = c.from ?? x[0], v = a + ((c.to ?? x[1]) - a) * k / 100, q = c.f(v); if (Number.isFinite(q) && q >= y[0] && q <= y[1]) f.runs.push([f.X(v), f.Y(q), f.X(v), f.Y(q)]); }
    if (cross) { f.grid(ticks(...x, xs), ticks(...y, ys)); f.cross(ticks(...x, xs), ticks(...y, ys), xname, yname, xs, ys); }
    else f.edge(ticks(...x, xs), ticks(...y, ys), xname, yname, xs, ys, true);
    const names = [];
    curves.forEach((c, i) => {
      const a = c.from ?? x[0], b = c.to ?? x[1], run = [];
      const cut = () => { if (run.length > 1) f.poly(run.slice(), ["ember", "cold", "soft"][i % 3], 3.5, { dash: c.dash ?? [null, "10 7", "2 7"][i % 3] }); run.length = 0; };
      for (let k = 0; k <= 200; k++) {
        const v = a + (b - a) * k / 200, q = c.f(v), e = (y[1] - y[0]) * 1e-6;
        if (Number.isFinite(q) && q >= y[0] - e && q <= y[1] + e) { run.push([f.X(v), f.Y(q)]); if (k > 60 && k < 170) names[i] = { p: run.at(-1), name: c.name }; } else cut();
      }
      cut();
    });
    for (const s of segments) f.segment(s);
    f.points(points);
    names.forEach(n => n?.name && f.label(n.p[0], n.p[1], n.name, { gap: 10 }));
    return f;
  }, o, { frame: { x, y, step: Math.min(xs, ys), w: size[0], h: size[1], left: pad[0], right: size[0] - pad[2], top: pad[1], bottom: size[1] - pad[3] } });
}

/** Least, lower quartile, median, upper quartile, greatest. The middle reading
 *  belongs to neither half, the way it is taught in grade 6. */
export function five(data) {
  const d = [...data].sort((a, b) => a - b), med = a => a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2, h = d.length >> 1;
  return [d[0], med(d.slice(0, h)), med(d), med(d.slice(-h)), d.at(-1)];
}
const span = (lo, hi, step) => [Math.floor(lo / step + 1e-9) * step, Math.ceil(hi / step - 1e-9) * step].map(v => +v.toFixed(9));

/** One dot for each reading, piled up in bins of the size of step. marks: [value, name]. */
export function dots({ data, step = 1, name = "Reading", x, xstep, marks = [], size = 460, alt, dark }) {
  const pile = new Map();
  for (const v of data) pile.set(Math.round(v / step), (pile.get(Math.round(v / step)) ?? 0) + 1);
  const keys = [...pile.keys()].sort((a, b) => a - b), xs = xstep ?? nice(keys[0] * step, keys.at(-1) * step + step, 6), [lo, hi] = x ?? span(keys[0] * step, keys.at(-1) * step, xs), top = Math.max(...pile.values());
  alt ??= `A dot plot of ${name}. ` + keys.map(k => `${num(+(k * step).toFixed(9), step)}: ${pile.get(k)}`).join(", ") + `.` + marks.map(m => ` A line marks ${m[1]}.`).join("");
  return figure(alt, () => {
    const pad = 30, d = Math.max(4, Math.min(20, (size - 2 * pad) / ((hi - lo) / step || 1), 200 / top)), head = marks.length ? 38 : 8, f = new Axes(size, head + Math.max(top * d, 40) + 66, [lo, hi], [0, 1], [pad, head, pad, 60]), b = f.box[3];
    f.line(pad - 12, b, size - pad + 12, b, "rule", 1.8);
    for (const v of ticks(lo, hi, xs)) { f.line(f.X(v), b, f.X(v), b + 5, "rule", 1.8); f.text(f.X(v), b + 18, num(v, xs), { c: "soft", halo: false }); }
    f.text(size / 2, b + 43, name, { halo: false });
    for (const [v] of marks) f.line(f.X(v), head - 10, f.X(v), b, "ink", 2, "7 5");
    for (const [k, n] of pile) for (let i = 0; i < n; i++) f.add(`<circle cx="${f2(f.X(k * step))}" cy="${f2(b - 3 - d * (i + .5))}" r="${f2(d * .43)}" fill="[ember]"/>`);
    for (const [v, s] of marks) { const w = textWidth(s, SIZE, true) / 2; f.text(Math.min(Math.max(f.X(v), w + 4), size - w - 4), 14, s, { bold: true, halo: false }); }
    return f;
  }, { dark });
}

/** groups: [[name, readings or the five numbers], …]. A list of five is taken as the five numbers, and null leaves the row empty to draw in. */
export function boxes({ groups, name = "Reading", x, xstep, size = 460, values = false, alt, dark }) {
  const g = groups.map(([n, v]) => [n, v && (v.length === 5 ? v : five(v))]), full = g.filter(q => q[1]);
  const lo0 = full.length ? Math.min(...full.map(q => q[1][0])) : x[0], hi0 = full.length ? Math.max(...full.map(q => q[1][4])) : x[1], xs = xstep ?? nice(lo0, hi0, 6), [lo, hi] = x ?? span(lo0, hi0, xs);
  alt ??= `Box plots of ${name}. ` + g.map(([n, v]) => !v ? `${n}: an empty row to draw in.` : `${n}: least ${num(v[0])}, lower quartile ${num(v[1])}, median ${num(v[2])}, upper quartile ${num(v[3])}, greatest ${num(v[4])}.`).join(" ");
  return figure(alt, () => {
    const left = 24 + Math.max(...g.map(q => textWidth(q[0], SIZE, true))), row = values ? 76 : 56, f = new Axes(size, 8 + row * g.length + 60, [lo, hi], [0, 1], [left, 8, 26, 60]), b = f.box[3];
    for (const v of ticks(lo, hi, xs)) { f.line(f.X(v), 8, f.X(v), b, "faint", 1.2); f.line(f.X(v), b, f.X(v), b + 5, "rule", 1.8); f.text(f.X(v), b + 18, num(v, xs), { c: "soft", halo: false }); }
    f.line(f.X(lo), b, f.X(hi), b, "rule", 1.8); f.text((f.X(lo) + f.X(hi)) / 2, b + 43, name, { halo: false });
    g.forEach(([n, v], i) => {
      const y = 8 + row * (i + .5) + (values ? 9 : 0);
      if (n) f.text(left - 14, y, n, { anchor: "end", bold: true, halo: false });
      if (!v) return;
      const [a, q1, m, q3, z] = v;
      f.line(f.X(a), y, f.X(q1), y, "ink", 2.5); f.line(f.X(q3), y, f.X(z), y, "ink", 2.5);
      for (const v of [a, z]) f.line(f.X(v), y - 9, f.X(v), y + 9, "ink", 2.5);
      f.rect(f.X(q1), y - 17, f.X(q3) - f.X(q1), 34, "ink", 2.5, "coldtint", 2); f.line(f.X(m), y - 17, f.X(m), y + 17, "ember", 5);
      if (values) f.text(f.X(m), y - 30, num(m), { bold: true });
    });
    return f;
  }, { dark });
}

/** edges: [from, to, width]. data: readings, or counts: the heights themselves.
 *  A reading on an edge belongs to the bar at its right. whole: each bar is one whole
 *  number, or one step of a scale, and its number stands under the middle of the bar. */
export function histogram({ data, counts, edges, name = "Reading", yname = "How many", size = [460, 300], values = false, whole = false, alt, dark }) {
  const [lo, hi, wide] = edges, n = Math.round((hi - lo) / wide), high = counts ?? Array(n).fill(0);
  if (!counts) for (const v of data) { const i = Math.floor((v - lo) / wide + 1e-9); if (i >= 0 && (i < n || v === hi)) high[Math.min(i, n - 1)]++; }
  const ys = Math.max(1, nice(0, Math.max(1, ...high), 4)), top = Math.ceil(Math.max(1, ...high) / ys) * ys;
  alt ??= `A histogram of ${name}. ` + high.map((v, i) => whole ? `${num(+(lo + i * wide).toFixed(9))}: ${v}.` : `From ${num(+(lo + i * wide).toFixed(9))} to ${num(+(lo + (i + 1) * wide).toFixed(9))}: ${v}.`).join(" ");
  return figure(alt, () => {
    const f = new Axes(...size, [lo, hi], [0, top], [22 + textWidth(num(top)), 40, 18, 56]), b = f.box[3], every = Math.max(1, Math.ceil(n / 8));
    f.edge(whole ? [] : Array.from({ length: Math.floor(n / every) + 1 }, (_, i) => +(lo + i * every * wide).toFixed(9)), ticks(0, top, ys), name, yname, wide, 1);
    if (whole) for (let i = 0; i < n; i += every) f.text(f.X(lo + (i + .5) * wide), b + 18, num(+(lo + i * wide).toFixed(9), wide), { c: "soft", halo: false });
    high.forEach((v, i) => { if (!v) return; const x0 = f.X(lo + i * wide), x1 = f.X(lo + (i + 1) * wide); f.rect(x0 + 1, f.Y(v), x1 - x0 - 2, b - f.Y(v), null, 0, "bar"); if (values) f.text((x0 + x1) / 2, f.Y(v) - 12, v, { bold: true }); });
    f.line(f.box[0], b, f.box[2], b, "rule", 1.8);
    return f;
  }, { dark });
}

/** points [x, y], line: [slope, intercept] is drawn from edge to edge. */
export function scatter({ points, line, x, y, xstep, ystep, xname = "x", yname = "y", size = [460, 330], alt, dark }) {
  const xs = xstep ?? nice(...x, 6), ys = ystep ?? nice(...y, 5), ps = points.map(point);
  alt ??= `A scatter plot of ${yname} over ${xname} with ${ps.length} points: ${list(ps.map(p => at(p.x, p.y, xname, yname)))}.` + (line ? ` A straight line goes from ${[x[0], x[1]].map(v => at(v, +(line[0] * v + line[1]).toFixed(2), xname, yname)).join(" to ")}.` : "");
  return figure(alt, () => {
    const f = new Axes(...size, x, y, [16 + Math.max(...ticks(...y, ys).map(v => textWidth(num(v, ys)))), 40, 18, 56]);
    f.edge(ticks(...x, xs), ticks(...y, ys), xname, yname, xs, ys, true);
    if (line) {
      const [m, q] = line, e = [x[0], x[1], ...(m ? [(y[0] - q) / m, (y[1] - q) / m] : [])].filter(v => v >= x[0] - 1e-9 && v <= x[1] + 1e-9 && m * v + q >= y[0] - 1e-9 && m * v + q <= y[1] + 1e-9).sort((a, b) => a - b);
      if (e.length > 1) f.line(f.X(e[0]), f.Y(m * e[0] + q), f.X(e.at(-1)), f.Y(m * e.at(-1) + q), "cold", 3, "10 7");
    }
    f.points(ps);
    return f;
  }, { dark });
}

// ── Bits and bytes ───────────────────────────────────────────────────

/** Eight switches. value: a number, "0100 0001", or null for empty boxes to write in.
 *  names: under each box, from the left. places: 128, 64, … over them. */
export function bits({ value = null, width = 8, names, places = true, total = false, alt, dark }) {
  const s = value === null ? " ".repeat(width) : typeof value === "string" ? value.replace(/\s/g, "") : value.toString(2).padStart(width, "0"), n = s.length, v = parseInt(s, 2);
  const c = 48, g = 7, gap = i => n > 4 && i >= n - 4 ? 12 : 0;
  alt ??= value === null ? `${n === 8 ? "Eight" : n} empty boxes in a row${places ? `, worth ${list(ticks(0, n - 1, 1).map(i => 2 ** (n - 1 - i)))}` : ""}.`
    : `${n === 8 ? "Eight" : n} switches in a row. ` + (names ? [...s].map((b, i) => `${names[i]}: ${b}`).join(", ") + "." : `From the left: ${[...s].join(" ")}.`) + (places ? ` Their worth goes from ${2 ** (n - 1)} at the left to 1 at the right.` : "");
  const top = places ? 34 : 6;
  return figure(alt, () => {
    const f = new Pen(12 + n * (c + g) + gap(n - 1), top + c + (names ? 28 : 0) + (total ? 38 : 0) + 6);
    [...s].forEach((b, i) => {
      const x = 8 + i * (c + g) + gap(i), on = b === "1";
      f.rect(x, top, c, c, on ? "ember" : "rule", 2.5, on ? "fill" : null, 10);
      if (value !== null) f.text(x + c / 2, top + c / 2, b, { c: on ? "onfill" : "soft", size: 26, bold: true, halo: false });
      if (places) f.text(x + c / 2, 17, 2 ** (n - 1 - i), { c: "soft", halo: false });
      if (names) f.text(x + c / 2, top + c + 17, names[i], { c: "soft", halo: false, size: Math.min(SIZE, 50 / textWidth(names[i], 1)) });
    });
    if (total) { const on = [...s].map((b, i) => b === "1" ? 2 ** (n - 1 - i) : 0).filter(Boolean); f.text(f.w / 2, top + c + (names ? 28 : 0) + 22, (on.length > 1 ? on.join(" + ") + " = " : "") + v, { bold: true, size: 20, halo: false }); }
    return f;
  }, { dark }, { width8: n });
}

/** A report of bytes in hexadecimal. fields: [name, first, last]. marked: places to point out. */
export function bytes({ data, cols = 8, start = 0, fields = [], marked = [], alt, dark }) {
  const hex = b => b.toString(16).toUpperCase().padStart(2, "0"), rows = Math.ceil(data.length / cols);
  alt ??= `${data.length} bytes in hexadecimal. ` + data.map((b, i) => `Byte ${start + i}: ${hex(b)}`).join(", ") + "." + (marked.length ? ` Marked: byte ${list(marked.map(i => start + i))}.` : "") + fields.map(([n, a, b]) => ` ${n}: byte ${start + a}${b > a ? ` to ${start + b}` : ""}.`).join("");
  return figure(alt, () => {
    const cw = 52, ch = 38, left = rows > 1 ? 46 : 8, ys = [];
    let y = 32;
    for (let r = 0; r < rows; r++) { ys.push(y); y += ch + (fields.some(([, a, b]) => Math.floor(a / cols) <= r && r <= Math.floor(b / cols)) ? 40 : 8); }
    const f = new Pen(left + cols * cw + 8, y + 2);
    for (let k = 0; k < Math.min(cols, data.length); k++) f.text(left + (k + .5) * cw, 15, rows > 1 ? `+${k}` : start + k, { c: "soft", halo: false, size: 16 });
    data.forEach((b, i) => {
      const r = Math.floor(i / cols), k = i % cols, on = marked.includes(i);
      if (!k && rows > 1) f.text(left - 9, ys[r] + ch / 2, start + i, { anchor: "end", c: "soft", halo: false, size: 16 });
      f.rect(left + k * cw + 3, ys[r], cw - 6, ch, on ? "ember" : "rule", on ? 3 : 1.4, on ? "embertint" : "tint", 7);
      f.text(left + (k + .5) * cw, ys[r] + ch / 2, hex(b), { size: 20, bold: on, halo: false });
    });
    for (const [name, a, b] of fields) for (let r = Math.floor(a / cols); r <= Math.floor(b / cols); r++) {
      const x0 = left + (Math.max(a, r * cols) - r * cols) * cw + 5, x1 = left + (Math.min(b, (r + 1) * cols - 1) - r * cols + 1) * cw - 5, q = ys[r] + ch + 6;
      f.poly([[x0, q], [x0, q + 6], [x1, q + 6], [x1, q]], "soft", 2);
      if (r === Math.floor(a / cols)) f.text((x0 + x1) / 2, q + 20, name, { halo: false });
    }
    return f;
  }, { dark });
}

// ── Time ─────────────────────────────────────────────────────────────

const clock = unit => unit === "ms" ? ["Time (milliseconds)", 1000] : ["Time (seconds)", 1];

/** waves: [name, hertz, height 0 to 1], one above the other. samples: readings a second, drawn as dots. */
export function wave({ waves, seconds = 1, unit = "s", samples = 0, size = 460, alt, dark }) {
  const [title, k] = clock(unit);
  alt ??= waves.map(([n, hz]) => `${n || "A wave"} goes up and down ${num(+(hz * seconds).toFixed(2))} times in ${num(+(seconds * k).toFixed(3))} ${unit === "ms" ? "milliseconds" : seconds === 1 ? "second" : "seconds"}.`).join(" ") + (samples ? ` Dots mark ${num(Math.floor(seconds * samples + 1e-9) + 1)} readings, one every ${num(+(k / samples).toFixed(3))} ${unit === "ms" ? "milliseconds" : "seconds"}.` : "");
  return figure(alt, () => {
    const row = waves.length > 1 ? 88 : 130, left = 14 + Math.max(...waves.map(w => textWidth(w[0] ?? "", SIZE, true) + (w[0] ? 10 : 0))), r = size - Math.max(18, textWidth(num(seconds * k, nice(0, seconds * k, 5)), SIZE) / 2 + 4), X = t => left + t / seconds * (r - left), f = new Pen(size, 8 + row * waves.length + 54), b = 8 + row * waves.length;
    waves.forEach(([n, hz, a = 1], i) => {
      const mid = 8 + row * (i + .5), amp = row * .4 * a, Y = t => mid - amp * Math.sin(2 * Math.PI * hz * t), c = ["ember", "cold", "ink"][i % 3];
      f.line(left, mid, r, mid, "faint", 1.5);
      f.poly(Array.from({ length: 501 }, (_, j) => [X(seconds * j / 500), Y(seconds * j / 500)]), samples ? "cold" : c, samples ? 2.5 : 3.5, { dash: samples ? "9 6" : null });
      if (n) f.text(left - 10, mid, n, { anchor: "end", bold: true, halo: false });
      if (samples) for (let j = 0; j <= seconds * samples + 1e-9; j++) f.dot(X(j / samples), Y(j / samples), 5.5);
    });
    f.line(left, b, r, b, "rule", 1.8);
    const s = nice(0, seconds * k, 5);
    for (const t of ticks(0, seconds * k, s)) { f.line(X(t / k), b, X(t / k), b + 5, "rule", 1.8); f.text(X(t / k), b + 18, num(t, s), { c: "soft", halo: false }); }
    f.text((left + r) / 2, b + 42, title, { halo: false });
    return f;
  }, { dark });
}

/** The curve f(t) and what is left of it with so many levels. rate: readings a second, each held until the next. */
export function stairs({ f: fn, levels, rate, seconds = 1, unit = "s", y = [0, 1], yname = "Reading", curve = true, size = [460, 300], alt, dark }) {
  const q = (y[1] - y[0]) / (levels - 1), [title, k] = clock(unit), snap = v => y[0] + Math.min(levels - 1, Math.max(0, Math.floor((v - y[0]) / q + .5))) * q;
  const val = t => snap(fn(rate ? Math.floor(t * rate + 1e-9) / rate : t));
  alt ??= `A staircase with ${levels} levels from ${num(y[0])} to ${num(y[1])}${rate ? `, ${rate} readings a second` : ""}. Its heights: ${(() => { const o = []; for (let i = 0; i <= 400; i++) { const v = +val(seconds * i / 400).toFixed(3); if (o.at(-1) !== v) o.push(v); } return list(o.map(v => num(v))); })()}.`;
  return figure(alt, () => {
    const s = nice(0, seconds * k, 5), ys = levels <= 9 ? Array.from({ length: levels }, (_, i) => +(y[0] + q * i).toFixed(4)) : ticks(...y, nice(...y, 4)), yl = Math.max(...ys.map(v => textWidth(num(v))));
    const f = new Axes(...size, [0, seconds * k], y, [16 + yl, 40, 18, 56]);
    f.edge(ticks(0, seconds * k, s), [], title, yname, s, 1);
    for (const v of ys) { f.line(f.box[0], f.Y(v), f.box[2], f.Y(v), "faint", 1.2); f.text(f.box[0] - 9, f.Y(v), num(v), { anchor: "end", c: "soft", halo: false }); }
    if (curve) f.poly(Array.from({ length: 201 }, (_, i) => [f.X(seconds * k * i / 200), f.Y(fn(seconds * i / 200))]), "cold", 2.5, { dash: "9 6" });
    const p = [];
    for (let i = 0, was; i <= 800; i++) { const t = seconds * i / 800, v = val(t); if (was !== undefined && v !== was) p.push([f.X(t * k), f.Y(was)]); if (v !== was || i === 800) p.push([f.X(t * k), f.Y(v)]); was = v; }
    f.poly(p, "ember", 3.5);
    return f;
  }, { dark });
}

/** events: [moment, name]. spans: [name, from, to], drawn as bars. */
export function timeline({ events = [], spans = [], end, unit = "ms", name, step, size = 480, alt, dark }) {
  end ??= Math.max(...events.map(e => e[0]), ...spans.map(s => s[2]));
  step ??= nice(0, end, 6); end = Math.max(end, Math.ceil(end / step - 1e-9) * step);
  const long = { ms: "milliseconds", s: "seconds" }[unit] ?? unit;
  alt ??= `A line of time in ${long}. ` + events.map(([t, s]) => `${s} at ${num(t)}.`).concat(spans.map(([s, a, b]) => `${s} from ${num(a)} to ${num(b)}.`)).join(" ");
  return figure(alt, () => {
    const pad = 22, X = t => pad + t / end * (size - 2 * pad), rows = [], bars = [], ev = [];
    for (const [s, a, b] of [...spans].sort((p, q) => p[1] - q[1])) {
      const w = textWidth(s, SIZE, true), inside = X(b) - X(a) > w + 14, left = !inside && X(b) + w + 12 > size, until = inside || left ? X(b) : X(b) + w + 14, from = left ? X(a) - w - 14 : X(a);
      let r = rows.findIndex(e => e <= from + .5); if (r < 0) r = rows.push(0) - 1;
      rows[r] = until; bars.push([a, b, s, r, inside, left]);
    }
    // The name of a moment is a flag beside its line, high enough that no other line runs through it.
    for (const [t, s] of [...events].sort((p, q) => q[0] - p[0])) {
      const w = textWidth(s, SIZE, true), x0 = X(t) + 6 + w > size - 2 ? X(t) - 6 - w : X(t) + 6;
      let r = 0;
      while (r < 9 && ev.some(([u, z, a, q]) => { const b = a + textWidth(z, SIZE, true); return X(u) > x0 - 4 && X(u) < x0 + w + 4 && r <= q || X(t) > a - 4 && X(t) < b + 4 && q <= r || a < x0 + w + 8 && b > x0 - 8 && q === r; })) r++;
      ev.push([t, s, x0, r]);
    }
    const lanes = { length: Math.max(0, ...ev.map(e => e[3] + 1)) }, top = lanes.length * 26 + (lanes.length ? 12 : 4), b = top + rows.length * 38 + 12, f = new Pen(size, b + 58);
    f.line(pad, b, size - pad, b, "rule", 2);
    for (const t of ticks(0, end, step)) { f.line(X(t), b, X(t), b + 6, "rule", 1.8); f.text(X(t), b + 19, num(t, step), { c: "soft", halo: false }); }
    f.text(size / 2, b + 43, name ?? `Time (${long})`, { halo: false });
    for (const [t, , , r] of ev) { f.line(X(t), (lanes.length - 1 - r) * 26 + 6, X(t), b, "ink", 2, "5 5"); f.dot(X(t), b, 6); }
    bars.forEach(([a, z, s, r, inside, left], i) => {
      const y = top + r * 38 + 2;
      f.rect(X(a) + 1, y, Math.max(3, X(z) - X(a) - 2), 32, "ink", 2, ["embertint", "coldtint", "tint"][i % 3], 5);
      f.text(inside ? (X(a) + X(z)) / 2 : left ? X(a) - 8 : X(z) + 8, y + 16, s, { bold: true, halo: !inside, anchor: inside ? "middle" : left ? "end" : "start" });
    });
    for (const [, s, x0, r] of ev) f.text(x0, (lanes.length - 1 - r) * 26 + 13, s, { anchor: "start", bold: true });
    return f;
  }, { dark });
}

// ── Vectors and colors ───────────────────────────────────────────────

/** vectors: [x, y, name] from the origin. components: true draws the part along each axis, dashed. */
export function vector({ vectors, components = false, x, y, step = 1, labels, size = 380, alt, dark }) {
  const fit = i => x && !i ? x : y && i ? y : [Math.min(0, span(Math.min(...vectors.map(v => v[i])), 0, step)[0]), Math.max(step, span(0, Math.max(...vectors.map(v => v[i])), step)[1])];
  alt ??= vectors.map(([a, b, n]) => `${n ? `The arrow ${n}` : "An arrow"} goes from (0, 0) to ${at(a, b)}.`).join(" ") + (components ? " Dashed arrows show its part along each axis." : "");
  return figure(alt, () => {
    const names = [], base = plane({ x: fit(0), y: fit(1), step, labels, size, alt: "a" }), F = base.frame, f = new Axes(F.w, F.h, F.x, F.y, [F.left, F.top, F.w - F.right, F.h - F.bottom]), every = labels ?? step;
    f.grid(ticks(...F.x, step), ticks(...F.y, step)); f.cross(ticks(...F.x, every), ticks(...F.y, every), "x", "y", every, every);
    vectors.forEach(([a, b, n], i) => {
      if (components && a && b) { f.arrow(f.X(0), f.Y(0), f.X(a), f.Y(0), "ink", 2.5, "7 5"); f.arrow(f.X(a), f.Y(0), f.X(a), f.Y(b), "ink", 2.5, "7 5"); }
      f.arrow(f.X(0), f.Y(0), f.X(a), f.Y(b), ["ember", "cold", "ink"][i % 3], 4);
      if (n) names.push([f.X(a / 2), f.Y(b / 2), n]);
    });
    for (const n of names) f.label(...n, { gap: 11 });
    return f;
  }, { dark });
}

/** patches: [red, green, blue, name]. The numbers stand under each, so that it reads without color. */
export function colors({ patches, numbers = true, alt, dark }) {
  alt ??= patches.map(p => `${p[3] ?? "A patch"}: red ${p[0]}, green ${p[1]}, blue ${p[2]}.`).join(" ");
  return figure(alt, () => {
    const cw = Math.min(120, 460 / patches.length - 14), f = new Pen(patches.length * (cw + 14) - 6, cw * .7 + 16 + (patches.some(p => p[3]) ? 24 : 0) + (numbers ? 24 : 0));
    patches.forEach((p, i) => {
      const x = 4 + i * (cw + 14);
      let y = cw * .7 + 22;
      f.rect(x, 4, cw, cw * .7, "rule", 1.5, "#" + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, "0")).join(""), 10);
      if (p[3]) { f.text(x + cw / 2, y, p[3], { bold: true, halo: false }); y += 24; }
      if (numbers) f.text(x + cw / 2, y, p.slice(0, 3).join(", "), { c: "soft", halo: false, size: Math.min(SIZE, (cw + 8) / textWidth(p.slice(0, 3).join(", "), 1)) });
    });
    return f;
  }, { dark });
}

/** A triangle by its corners [[x, y] × 3]. sides: names of 1-2, 2-3, 3-1. corners: names outside. */
export function triangle({ points: p, sides = [], corners = [], size = [340, 230], alt, dark }) {
  alt ??= `A triangle${sides.some(Boolean) ? ` with the sides ${list(sides.filter(Boolean))}` : ""}.`;
  return figure(alt, () => {
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = [Math.min(...xs), Math.max(...xs)], y = [Math.min(...ys), Math.max(...ys)], pad = 24 + Math.max(0, ...sides.map(s => textWidth(s ?? "", SIZE, true)));
    const u = Math.min((size[0] - 2 * pad) / (x[1] - x[0]), (size[1] - 64) / (y[1] - y[0])), f = new Axes((x[1] - x[0]) * u + 2 * pad, (y[1] - y[0]) * u + 64, x, y, [pad, 32, pad, 32]);
    f.poly(p.map(q => [f.X(q[0]), f.Y(q[1])]), "ember", 3, { fill: "embertint", close: true }); f.rightAngle(p);
    const mid = [0, 1].map(k => (p[0][k] + p[1][k] + p[2][k]) / 3);
    sides.forEach((s, i) => { if (s) f.side(p[i], p[(i + 1) % 3], s, mid); });
    corners.forEach((s, i) => { if (!s) return; const a = Math.atan2(f.Y(p[i][1]) - f.Y(mid[1]), f.X(p[i][0]) - f.X(mid[0])); f.text(f.X(p[i][0]) + 17 * Math.cos(a), f.Y(p[i][1]) + 17 * Math.sin(a), s, { bold: true, halo: false }); });
    return f;
  }, { dark });
}
