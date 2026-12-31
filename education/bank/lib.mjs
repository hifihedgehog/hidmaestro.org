// What every question is made with: random numbers that repeat, number text,
// math between $ signs, figures, and the step from a template to a question.
// It runs in Node and in a browser and needs nothing else.
export * from "./figures.mjs";
import { esc } from "./figures.mjs";

// ── Numbers as text ──────────────────────────────────────────────────

const MINUS = "\u2212";
/** A number with a fixed number of decimals, a real minus sign and a comma for every thousand. Never "−0.00".
 *  In code, where a comma means something else, write ${v} itself. */
export function text(v, d = Number.isInteger(v) ? 0 : 2) {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`not a number: ${v}`);
  const r = round(v, d), [whole, rest] = Math.abs(r).toFixed(d).split(".");
  return (r < 0 ? MINUS : "") + whole.replace(/\B(?=(\d{3})+$)/g, ",") + (rest ? "." + rest : "");
}
/** Rounds half away from zero, the way it is taught, and is not fooled by 1.005 in binary. */
export const round = (v, d = 0) => { const k = 10 ** d, a = Math.abs(v) * k; return Math.sign(v) * Math.floor(a + .5 + 1e-9 + 1e-14 * a) / k || 0; };
/** Reads what a student types: 0.6, .6, 0,6, 3/5, 1 1/2, −0.6, 1,000, 60 %, $272. NaN when it is no number. */
export function parse(s) {
  let t = String(s ?? "").trim().replace(/[\u2212\u2013\u2010\u2011]/g, "-").replace(/\u00a0/g, " ").replace(/^\+/, "").replace(/^(-?)\s*\$\s*/, "$1").replace(/%$/, "").trim();
  const g = t.match(/^(-?)(?:(\d+)\s+)?(\d+)\s*[/\u2044]\s*(\d+)$/);
  if (g) return +g[4] ? (g[1] ? -1 : 1) * (+(g[2] ?? 0) + +g[3] / +g[4]) : NaN;
  if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
  t = t.replace(/^(-?\d*),(\d+)$/, "$1.$2");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN;
}

// ── Random numbers ───────────────────────────────────────────────────

function hash(s) {
  let h = [1779033703, 3144134277, 1013904242, 2773480762];
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i);
    h = [h[1] ^ Math.imul(h[0] ^ k, 597399067), h[2] ^ Math.imul(h[1] ^ k, 2869860233), h[3] ^ Math.imul(h[2] ^ k, 951274213), h[0] ^ Math.imul(h[3] ^ k, 2716044179)];
  }
  h[0] = Math.imul(h[2] ^ (h[0] >>> 18), 597399067); h[1] = Math.imul(h[3] ^ (h[1] >>> 22), 2869860233);
  h[2] = Math.imul(h[0] ^ (h[2] >>> 17), 951274213); h[3] = Math.imul(h[1] ^ (h[3] >>> 19), 2716044179);
  return h.map(v => v >>> 0);
}

/** The same seed always gives the same numbers, in every browser and in Node. */
export function random(seed, digits) {
  let [a, b, c, d] = hash(String(seed));
  const r = () => {
    const t = (a + b | 0) + d | 0;
    d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = (c << 21 | c >>> 11) + t | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) r();
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = list => { if (!list.length) throw new Error("r.pick got an empty list"); return list[Math.floor(r() * list.length)]; };
  r.shuffle = list => { const o = [...list]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  r.sample = (list, k) => { if (k > list.length) throw new Error(`r.sample wants ${k} of ${list.length}`); return r.shuffle(list).slice(0, k); };
  r.chance = (p = .5) => r() < p;
  /** Number text. Without d: the bank's `decimals`, or none for a whole number and two for others. */
  r.n = (v, d = digits ?? (Number.isInteger(v) ? 0 : 2)) => text(v, d);
  /** Numbers that work out. */
  r.nice = {
    // A multiple of step from lo to hi, without the dust of 0.1 + 0.2.
    step: (lo, hi, step) => +(r.int(Math.ceil(lo / step - 1e-9), Math.floor(hi / step + 1e-9)) * step).toFixed(9),
    // Legs and hypotenuse in whole numbers, the longest side at most max.
    triple: (max = 50) => {
      const all = [];
      for (const [p, q, h] of [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41], [12, 35, 37]]) for (let k = 1; k * h <= max; k++) all.push([p * k, q * k, h * k], [q * k, p * k, h * k]);
      return r.pick(all);
    },
    // A point with two decimals exactly `far` from the center, off the axes. far: 1, 0.75, 0.5, 0.25.
    rim: (far = 1) => { const all = []; for (let i = 1; i < 100; i++) for (let j = 1; j < 100; j++) if (i * i + j * j === Math.round((far * 100) ** 2)) all.push([i / 100, j / 100]); const [x, y] = r.pick(all); return [r.pick([-1, 1]) * x, r.pick([-1, 1]) * y]; },
    // a, b and a / b, all whole.
    quotient: (qlo, qhi, blo, bhi) => { const q = r.int(qlo, qhi), b = r.int(blo, bhi); return [q * b, b, q]; },
  };
  /** Choices out of the right value and the values of known mistakes.
   *  wrongs: [value, what the mistake is]. Values that look like the right one, or like
   *  one another, fall out, and the rest is drawn at random. Numbers: d decimals, unit behind. */
  r.options = (right, wrongs, { d, unit = "", count = 4 } = {}) => {
    if (/^[\p{L}]/u.test(unit)) unit = " " + unit;
    const say = v => typeof v === "number" ? r.n(v, d) + single(unit, r.n(v, d)) : isCode(v) ? v : String(v), seen = new Set([likeness(say(right))]), left = [];
    for (const [v, slip] of wrongs) { const s = say(v), k = likeness(s); if (!seen.has(k)) { seen.add(k); left.push([s, slip, v]); } }
    if (left.length < count - 1) throw new Error(`only ${left.length} wrong choices are left for ${plain(say(right))}`);
    // Numbers stand in order of size, so how many smaller ones are drawn decides the
    // place of the right one. Every place that is possible gets the same chance.
    let drawn;
    if (typeof right === "number") {
      const low = left.filter(l => l[2] < right), high = left.filter(l => l[2] > right), k = r.int(Math.max(0, count - 1 - high.length), Math.min(count - 1, low.length));
      drawn = [...r.sample(low, k), ...r.sample(high, count - 1 - k)];
    } else drawn = r.sample(left, count - 1);
    const all = [[say(right), null], ...drawn];
    return { choices: all.map(a => a[0]), right: 0, slips: all.map(a => a[1]) };
  };
  return r;
}

// ── Math between $ signs ─────────────────────────────────────────────

const OPS = { times: "×", cdot: "·", div: "÷", pm: "±", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", to: "→", infty: "∞", circ: "°", sum: "∑", int: "∫", ldots: "…", dots: "…", "%": "%", $: "$", "{": "{", "}": "}" };
const NAMES = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", theta: "θ", lambda: "λ", mu: "μ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", omega: "ω", Delta: "Δ", Sigma: "Σ", Omega: "Ω" };
const FUNCTIONS = ["sin", "cos", "tan", "arcsin", "arccos", "arctan", "log", "ln", "min", "max"];

/** The small language as a tree. It stops at a word it does not know. */
function tree(src) {
  const t = src.match(/\\[A-Za-z]+|\\.|\d{1,3}(?:,\d{3})+(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?|[A-Za-z]|\S/g) ?? [];
  let i = 0;
  const group = () => { if (t[i] !== "{") return atom(); i++; const g = row("}"); if (t[i++] !== "}") throw new Error(`a } is missing in $${src}$`); return g; };
  const atom = () => {
    const s = t[i++];
    if (s === undefined) throw new Error(`$${src}$ ends too early`);
    if (/^\d/.test(s)) return { k: "num", t: s };
    if (/^[A-Za-z]$/.test(s)) return { k: "id", t: s };
    if (s === "{") { i--; return group(); }
    if (s[0] !== "\\") return { k: "op", t: s === "-" ? MINUS : s === "*" ? "×" : s };
    const n = s.slice(1);
    if (n === "frac") return { k: "frac", a: group(), b: group() };
    if (n === "sqrt") {
      if (t[i] !== "[") return { k: "sqrt", a: group() };
      i++; const r = row("]"); if (t[i++] !== "]") throw new Error(`a ] is missing in $${src}$`);
      return { k: "root", a: group(), r };
    }
    if (n === "bar" || n === "overline") return { k: "bar", a: group() };
    if (n === "text" || n === "mathrm") { const from = src.indexOf("{", nth(src, "\\" + n, t.slice(0, i - 1).filter(q => q === s).length)); const to = src.indexOf("}", from); while (t[i++] !== "}") if (i > t.length) throw new Error(`a } is missing in $${src}$`); return { k: "text", t: src.slice(from + 1, to) }; }
    if (n === "left" || n === "right") { const a = atom(); return a.k === "op" ? { ...a, big: true } : a; }
    if (n === "," || n === ";" || n === " " || n === "quad") return { k: "space" };
    if (FUNCTIONS.includes(n)) return { k: "text", t: n, f: true };
    if (NAMES[n]) return { k: "id", t: NAMES[n] };
    if (OPS[n]) return { k: "op", t: OPS[n] };
    throw new Error(`the math language does not know \\${n} in $${src}$`);
  };
  const row = end => {
    const c = [];
    while (i < t.length && t[i] !== end) {
      if (t[i] === "^" || t[i] === "_") {
        const b = c.pop(); if (!b) throw new Error(`nothing stands before ${t[i]} in $${src}$`);
        const up = t[i++] === "^", e = group();
        c.push(b.k === "sup" && !up ? { ...b, sub: e } : b.k === "sub" && up ? { k: "sup", b: b.b, e, sub: b.e } : { k: up ? "sup" : "sub", b, e });
      } else c.push(atom());
    }
    return c.length === 1 ? c[0] : { k: "row", c };
  };
  const out = row();
  if (i < t.length) throw new Error(`$${src}$ can't be read at ${t[i]}`);
  return out;
}
const nth = (s, what, n) => { let at = -1; for (let k = 0; k <= n; k++) at = s.indexOf(what, at + 1); return at; };

// A minus after nothing, an operator or an opening bracket is a sign and stands close.
const isSign = (c, i) => c[i].t === MINUS && (i === 0 || c[i - 1].k === "op" && !/[)\]°%]/.test(c[i - 1].t));

const GAP = `<mspace width="0.25em"/>`;
function mathml(n) {
  switch (n.k) {
    case "row": return `<mrow>${n.c.map((q, i) => q.k === "op" && isSign(n.c, i) ? `<mo form="prefix">${MINUS}</mo>` : mathml(q)).join("")}</mrow>`;
    case "num": return `<mn>${n.t}</mn>`;
    case "id": return `<mi>${n.t}</mi>`;
    case "op": return `<mo${!n.big && /[()[\]|]/.test(n.t) ? ' stretchy="false"' : ""}>${esc(n.t)}</mo>`;
    case "text": return n.f ? `<mi>${n.t}</mi><mspace width="0.17em"/>` : `<mrow>${/^ /.test(n.t) ? GAP : ""}<mtext>${esc(n.t.trim())}</mtext>${/ $/.test(n.t) ? GAP : ""}</mrow>`;
    case "space": return `<mspace width="0.3em"/>`;
    case "frac": return `<mfrac>${mathml(n.a)}${mathml(n.b)}</mfrac>`;
    case "sqrt": return `<msqrt>${mathml(n.a)}</msqrt>`;
    case "root": return `<mroot>${mathml(n.a)}${mathml(n.r)}</mroot>`;
    case "bar": return `<mover>${mathml(n.a)}<mo>\u00af</mo></mover>`;
    case "sup": return n.sub ? `<msubsup>${mathml(n.b)}${mathml(n.sub)}${mathml(n.e)}</msubsup>` : `<msup>${mathml(n.b)}${mathml(n.e)}</msup>`;
    case "sub": return `<msub>${mathml(n.b)}${mathml(n.e)}</msub>`;
  }
}

const HIGH = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", [MINUS]: "⁻", n: "ⁿ" }, LOW = "₀₁₂₃₄₅₆₇₈₉";
function plainNode(n) {
  const wrap = q => { const s = plainNode(q); return q.k === "row" && q.c.length > 1 ? `(${s})` : s; };
  switch (n.k) {
    case "row": return n.c.map((q, i) => { const s = plainNode(q); return q.k !== "op" ? s : isSign(n.c, i) ? MINUS : /[=<>≤≥≠≈+×·÷±→\u2212]/.test(q.t) ? ` ${s} ` : q.t === "," ? ", " : s; }).join("").replace(/  +/g, " ").trim();
    case "text": return n.t + (n.f ? " " : "");
    case "space": return " ";
    case "frac": return `${wrap(n.a)}/${wrap(n.b)}`;
    case "root": { const e = plainNode(n.r); return `${[...e].every(c => HIGH[c]) ? [...e].map(c => HIGH[c]).join("") : e}${plainNode({ k: "sqrt", a: n.a })}`; }
    case "sqrt": return `√${n.a.k === "row" ? `(${plainNode(n.a)})` : plainNode(n.a)}`;
    case "bar": return `${plainNode(n.a)}\u0304`;
    case "sup": { const e = plainNode(n.e); return wrap(n.b) + (n.sub ? plainNode({ k: "sub", b: { k: "text", t: "" }, e: n.sub }) : "") + (e === "°" ? e : [...e].every(c => HIGH[c]) ? [...e].map(c => HIGH[c]).join("") : `^${e.length > 1 ? `(${e})` : e}`); }
    case "sub": { const e = plainNode(n.e); return plainNode(n.b) + (/^\d+$/.test(e) ? [...e].map(c => LOW[c]).join("") : `_${e}`); }
    default: return n.t;
  }
}

const cache = new Map();
// Straight quotes are easy to type and wrong on paper.
const quotes = s => /["']/.test(s) ? s.replace(/(^|[\s([{\u201c\u2018/])"/g, "$1\u201c").replace(/"/g, "\u201d").replace(/(^|[\s([{\u201c])'(?!\d)/g, "$1\u2018").replace(/'/g, "\u2019") : s;
// Behind a piece of code or math a quote closes.
const after = s => quotes(s.replace(/^"/, "\u201d").replace(/^'/, "\u2019"));
function maths(s, first) {
  if (!s.includes("$")) return [first ? quotes(s) : after(s)];
  const p = s.replace(/\\\$/g, "\0").split("$").map(q => q.replace(/\0/g, "\\$"));          // \$ is a dollar sign. A look-behind would keep Safari before 16.4 from reading this file
  if (p.length % 2 === 0) throw new Error(`a $ is missing in "${s}"`);
  for (let i = 1; i < p.length; i += 2) if (/^\s|\s$/.test(p[i])) throw new Error(`a space stands inside the $ signs of $${p[i]}$`);
  return p.map((q, i) => i % 2 ? { math: tree(q) } : (i || !first ? after : quotes)(q.replace(/\\\$/g, "$")));
}
/** Text in pieces: plain strings, { math: tree } and { code: text }. A choice that is code is one piece. */
function pieces(s) {
  if (isCode(s)) return [{ code: s.code }];
  s = String(s);
  if (!/[$`]/.test(s)) return [quotes(s)];
  if (cache.has(s)) return cache.get(s);
  const p = s.split("`");
  if (p.length % 2 === 0) throw new Error(`a backtick is missing in "${s}"`);
  const out = p.flatMap((q, i) => i % 2 ? [{ code: q }] : maths(q, !i)).filter(q => q !== "");
  if (cache.size > 5000) cache.clear();
  cache.set(s, out);
  return out;
}
// A pair of numbers, the two halves of a byte, and a number with its unit stay on one line. prose.py has the same units.
const UNITS = /[^\s<>]*[\d\u03c0] (?:percent|times|mm|cm|km|m|centimeters?|meters?|kilometers?|inch(?:es)?|in\.|feet|foot|ft|ms|\u00b5s|s|milliseconds?|seconds?|minutes?|min|hours?|Hz|kHz|MHz|GHz|hertz|degrees?|points?|bits?|bytes?|KB|MB|GB|kB|V|mV|A|mA|W|g|kg|grams?|letters?|digits?|pixels?|px)\b/g;
const kept = m => `<span class="as-keep">${m}</span>`;
const close = s => s.replace(/\(\u2212?\d[\d.]*, \u2212?\d[^\s<]*/g, kept).replace(/\b[01]{4} [01]{4}\b/g, kept).replace(UNITS, kept);
/** For a page: MathML, which a screen reader reads as math. */
export const html = s => {
  if (isCode(s)) return codeLines(s, true);
  const all = pieces(s);
  let out = "", took = 0;
  all.forEach((p, i) => {
    if (typeof p === "string") { out += close(esc(p.slice(took))); took = 0; return; }
    const made = p.code !== undefined ? `<code${p.code.length < 25 ? ' class="as-keep"' : ""}>${esc(p.code)}</code>` : `<math>${mathml(p.math)}</math>`;
    // A period or a comma right behind it never starts the next line.
    const sign = typeof all[i + 1] === "string" && (p.code === undefined || p.code.length < 25) ? all[i + 1].match(/^[.,:?!)\u201d\u2019]+/)?.[0] ?? "" : "";
    took = sign.length;
    out += sign ? `<span class="as-keep">${made}${esc(sign)}</span>` : made;
  });
  return out;
};
/** For an alt text, for comparing and for reading aloud. */
export const plain = s => pieces(s).map(p => typeof p === "string" ? p : p.code ?? plainNode(p.math)).join("");
/** The text without its code, which keeps its own signs. For the checks of prose. */
export const prose = s => pieces(s).map(p => typeof p === "string" ? p : p.code !== undefined ? "code" : plainNode(p.math)).join("");
/** What two choices or answers are compared by. Code: letter for letter, but without spaces. */
export const likeness = s => { const p = pieces(s).filter(q => typeof q !== "string" || q.trim()); return p.length === 1 && p[0].code !== undefined ? "`" + p[0].code.replace(/\s+/g, "") : p.map(q => typeof q === "string" ? q.toLowerCase() : q.code ?? plainNode(q.math).toLowerCase()).join("").replace(/\s+/g, " ").trim(); };

// ── Code ─────────────────────────────────────────────────────────────

/** A choice may be code: { code: "i <= 5" }, with `mark` and `lang` as a question has them. */
export const isCode = c => c !== null && typeof c === "object" && typeof c.code === "string";
export const lines = s => String(s).replace(/\r/g, "").replace(/\n+$/, "").split("\n");
/** The lines of a program for a page: a marked line is a <mark>, and in a terminal what a person
 *  types is bold. `flat` gives running text with line ends, for a choice or an answer. */
export function codeLines({ code, mark = [], lang }, flat) {
  return lines(code).map((l, i) => {
    const m = lang === "terminal" && l.match(/^((?:PS [^>]*)?[>$#] ?)(.*)$/), x = m ? `<span class="as-you">${esc(m[1])}</span><b>${esc(m[2])}</b>` : esc(l);
    if (flat) return mark.includes(i + 1) ? `<b>${x}</b>` : x;
    // The lines are blocks, so a copy has its line ends without a sign for them.
    return mark.includes(i + 1) ? `<mark class="as-l">${x || "<br>"}</mark>` : `<span class="as-l">${x || "<br>"}</span>`;
  }).join(flat ? "\n" : "");
}

// ── From a template to a question ────────────────────────────────────

/** The value of a choice when it is a number, with or without a unit. */
export function valueOf(choice) {
  if (isCode(choice)) return NaN;
  const m = plain(choice).trim().match(/^(\u2212?[\d.,/]+)(?:\s?[%°]| [a-zA-Zπ°²³/]+(?: [a-z]+)?)?$/);
  return m ? parse(m[1]) : NaN;
}

const KINDS = { choices: q => q.rights ? "several" : "one", number: () => "number", table: () => "table", words: () => "words", text: () => "text", draw: () => "draw" };
export const kindOf = q => { const k = Object.keys(KINDS).filter(f => q[f] !== undefined); if (k.length !== 1) throw new Error(`a question needs exactly one kind of answer, this one has ${k.join(" and ") || "none"}`); return KINDS[k[0]](q); };
/** How far off a number may be. Half a step of the rounding when nothing else is said. */
export const slack = q => q.within ?? (q.round === undefined ? 1e-9 : .5 * 10 ** -q.round + 1e-9);

/** Makes one question. The same bank, template and seed always give the same one. */
export function build(bank, template, seed) {
  const r = random(`${bank.lesson}/${template.id}/${seed}`, bank.decimals), made = template.make(r), kind = kindOf(made);
  const q = { id: template.id, lesson: bank.lesson, goal: template.goal, std: template.std, level: template.level, points: template.points, minutes: template.minutes, seed: String(seed), kind, ...made };
  if (kind === "one" || kind === "several") {
    const n = q.choices.length, slips = Array.isArray(q.slips) ? q.slips : Array.from({ length: n }, (_, i) => q.slips?.[i] ?? null);
    let order = Array.from({ length: n }, (_, i) => i);
    if (!q.keepOrder) {
      const v = q.choices.map(valueOf);
      order = v.every(Number.isFinite) ? order.sort((a, b) => v[a] - v[b]) : r.shuffle(order);
    }
    q.choices = order.map(i => q.choices[i]); q.slips = order.map(i => slips[i] ?? null);
    if (kind === "one") q.right = order.indexOf(made.right); else q.rights = made.rights.map(i => order.indexOf(i)).sort((a, b) => a - b);
  }
  if (kind === "number") q.slips = (made.slips ?? []).filter(([v], i, all) => Math.abs(v - q.number) > slack(q) && !all.slice(0, i).some(o => Math.abs(o[0] - v) < 1e-9));
  if (kind === "text") { q.text = lines(made.text).join("\n"); q.slips = (made.slips ?? []).filter(([v], i, all) => !says(q, v) && !all.slice(0, i).some(o => typed(o[0], q.exact) === typed(v, q.exact))); }
  if (kind === "table") q.blanks = made.blanks.map(b => typeof b === "object" ? b : { answer: b });
  return q;
}

/** A number as the key prints it. plain: it is a name, such as a port, and has no comma. */
export const show = q => { const t = q.round !== undefined ? text(q.number, q.round) : text(+q.number.toFixed(6), Math.max(0, (String(+q.number.toFixed(6)).split(".")[1] ?? "").length)); return q.plain ? t.replace(/,/g, "") : t; };
const blankText = b => typeof b.answer === "number" ? show({ number: b.answer, round: b.round, plain: b.plain }) : String(b.answer);
export const LETTERS = "ABCDEFGH";
/** The table with its cells filled in. Empty cells are null in `table`, their answers stand in `blanks` in reading order. */
export const filled = q => { let k = 0; return q.table.map(row => row.map(c => c === null ? blankText(q.blanks[k++]) : c)); };
/** Code as text: each line between backticks. */
export const ticks = c => isCode(c) ? lines(c.code).map(l => "`" + (l || " ") + "`").join("\n") : c;
// A program of several lines starts under its letter, so that its lines stay in one column.
const lettered = (q, i) => { const t = ticks(q.choices[i]); return `${LETTERS[i]}.${t.includes("\n") ? "\n" : " "}${t}`; };
/** The right answer as text. Several answers and code have more than one line. */
export function answer(q) {
  if (q.kind === "one") return lettered(q, q.right);
  if (q.kind === "several") return q.rights.map(i => lettered(q, i)).join("\n");
  if (q.kind === "text") return ticks({ code: q.text });
  if (q.kind === "number") return `${show(q)}${unit(q.unit, show(q))}`;
  if (q.kind === "table") return q.blanks.map(blankText).join(", ");
  return q.kind === "words" ? q.words : "";
}
/** Behind a plain 1 a unit stands in the singular: 1 report, 1 press, 1 degree per second. */
const single = (u, said) => said === "1" ? u.replace(/^(\s*)(press|pass)es\b/, "$1$2").replace(/^(\s*)(degree|dollar|(?:milli)?second|byte|bit|beat|year|volt|turn|time|step|report|reading|ohm|milliampere|ball|look|letter|minute|hour|day|week|button|pattern|point|meter|gram|wire|frame|sample|try|value|unit)s\b/, "$1$2") : u;
export const unit = (u, said) => !u ? "" : /^[%°]/.test(u) ? u : " " + single(u, said);

const same = (a, b) => { const c = s => String(s).toLowerCase().replace(/[\s\u00a0]+/g, "").replace(/\u2212/g, "-"); return c(a) === c(b); };
/** What somebody typed, made comparable. A phone puts curly quotes and long dashes where a program has none. */
export function typed(s, exact) {
  const l = lines(String(s ?? "").replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/[\u2212\u2013\u2014]/g, "-").replace(/\u00a0/g, " "));
  return exact ? l.map(x => x.trimEnd()).join("\n") : l.map(x => x.trim().replace(/\s+/g, " ").toLowerCase()).filter(Boolean).join("\n");
}
const says = (q, s) => [q.text, ...(q.same ?? [])].some(a => typed(a, q.exact) === typed(s, q.exact));
/** Is this blank right? A number may be written in any of the usual ways. */
export function fits(b, s) {
  if (typeof b.answer === "number") return Math.abs(parse(s) - b.answer) <= slack(b);
  return [b.answer, ...(b.accept ?? [])].some(a => same(a, s));
}
/** Judges an answer. given: a place, a list of places, a text, a list of texts, or points { A: [x, y] } and bits.
 *  Gives { right, slip, empty, cells }. */
export function judge(q, given) {
  if (q.kind === "one") return { right: given === q.right, slip: q.slips[given] };
  if (q.kind === "several") { const g = [...given].sort((a, b) => a - b), wrong = g.filter(i => !q.rights.includes(i)); return { right: g.length === q.rights.length && !wrong.length, empty: !g.length, slip: wrong.map(i => q.slips[i]).find(Boolean) ?? (wrong.length || !g.length ? null : "Every choice you made is right, and there are more.") }; }
  if (q.kind === "number") {
    const v = parse(given);
    return { empty: !Number.isFinite(v), right: Math.abs(v - q.number) <= slack(q), slip: q.slips.find(([s]) => Math.abs(v - s) <= slack(q))?.[1] };
  }
  if (q.kind === "text") {
    const g = typed(given, q.exact), slip = q.slips.find(([s]) => typed(s, q.exact) === g)?.[1], a = g.split("\n"), b = typed(q.text, q.exact).split("\n"), off = b.findIndex((l, i) => l !== a[i]);
    return { empty: !g.trim(), right: says(q, given), slip: slip ?? (q.exact && typed(given) === typed(q.text) ? "The letters are right. Look at the capital letters and the spaces." : b.length < 2 ? undefined : off < 0 ? "Your answer has too many lines." : off >= a.length ? "Lines are missing at the end." : `Line ${off + 1} is the first one that is different.`) };
  }
  if (q.kind === "table") { const cells = q.blanks.map((b, i) => fits(b, given[i])); return { right: cells.every(Boolean), cells, empty: given.every(s => !String(s ?? "").trim()) }; }
  if (q.kind === "draw" && q.set?.points) { const s = [q.set.snap ?? .1].flat(), near = i => (s[i] ?? s[0]) / 2 + 1e-9, cells = q.set.points.map(p => { const g = given[p.name]; return !!g && Math.abs(g[0] - p.at[0]) <= near(0) && Math.abs(g[1] - p.at[1]) <= near(1); }); return { right: cells.every(Boolean), cells, empty: !Object.keys(given).length }; }
  if (q.kind === "draw" && q.set?.bits !== undefined) return { right: given === q.set.bits };
  return { right: null };
}
