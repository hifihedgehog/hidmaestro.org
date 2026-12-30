// Numbers as .NET 10 writes them. The digits come from the exact value of a number (every double is a whole number
// times a power of two), so a tie goes to the even digit and nothing depends on how JavaScript rounds.
//   write(value, bits, spec)    bits: 64 double, 32 float, 0 a whole number (whole: its size in bits for X and B)

const TEN = n => 10n ** BigInt(n), pad = (s, n) => s.padStart(n, '0');
const group = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const view = new DataView(new ArrayBuffer(8));

/** |x| as m times 2 to the e. */
function parts(x) {
  view.setFloat64(0, Math.abs(x)); const hi = view.getUint32(0), lo = view.getUint32(4), e = hi >>> 20, f = (BigInt(hi & 0xFFFFF) << 32n) | BigInt(lo);
  return e === 0 ? [f, -1074] : [f | 1n << 52n, e - 1075];
}
/** |x| times 10 to the d as a whole number. A tie goes to the even one, or up. */
function scaled(x, d, up) {
  const [m, e] = parts(x); let a = m, b = 1n; if (e >= 0) a <<= BigInt(e); else b <<= BigInt(-e); if (d >= 0) a *= TEN(d); else b *= TEN(-d);
  const q = a / b, r = 2n * (a % b); return r > b || r === b && (up || q & 1n) ? q + 1n : q;
}
/** The first n digits of |x|: a text without zeros at its end and the place of the point, as .NET keeps them. */
function first(x, n, up) {
  if (x === 0) return { d: '', scale: 0 };
  let exp = Number(Math.abs(x).toExponential().split('e')[1]), s = scaled(x, n - 1 - exp, up).toString(); if (s.length > n) { exp++; s = s.slice(0, n); }
  return { d: s.replace(/0+$/, ''), scale: exp + 1 };
}
/** The shortest digits that give the same number back. */
function shortest(x, bits) {
  if (x === 0) return { d: '', scale: 0 };
  if (bits === 32) for (let p = 1; ; p++) {
    const r = first(x, p), back = d => Math.fround(Number(`0.${d}e${r.scale}`)) === Math.abs(x); if (p === 9 || back(r.d)) return r;
    for (const by of [1n, -1n]) { const d = (BigInt(r.d.padEnd(p, '0')) + by).toString(); if (d.length === p && back(d)) return { d: d.replace(/0+$/, ''), scale: r.scale }; }     // near a power of two the closest one can fall outside
  }
  const [a, e] = Math.abs(x).toExponential().split('e'); return { d: a.replace('.', '').replace(/0+$/, ''), scale: Number(e) + 1 };
}
const minus = x => x < 0 || Object.is(x, -0) ? '-' : '';
const power = (e, letter, least, plus = true) => letter + (e < 0 ? '-' : plus ? '+' : '') + pad(String(Math.abs(e)), least);
function general({ d, scale }, most, letter = 'E') {
  if (!d) return '0'; if (scale > most || scale < -3) return d[0] + (d.length > 1 ? '.' + d.slice(1) : '') + power(scale - 1, letter, 2);
  if (scale <= 0) return '0.' + '0'.repeat(-scale) + d; return d.length <= scale ? d + '0'.repeat(scale - d.length) : d.slice(0, scale) + '.' + d.slice(scale);
}
const point = (n, d) => { const s = pad(n.toString(), d + 1); return d ? s.slice(0, -d) + '.' + s.slice(-d) : s; };
const grouped = s => { const [a, b] = s.split('.'); return group(a) + (b ? '.' + b : ''); };

export class BadFormat extends Error {}
export function write(x, bits, spec, whole = 32) {
  const int = bits === 0; if (int && (!spec || /^[GgDdRr]$/.test(spec))) return String(x);
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'NaN' : x > 0 ? '\u221E' : '-\u221E'; if (int && x === 0) x = 0;
  if (!spec) return minus(x) + general(shortest(x, bits), bits === 32 ? 9 : 17);
  const m = /^([a-zA-Z])(\d*)$/.exec(spec); if (!m) return custom(x, bits, spec);
  const kind = m[1].toUpperCase(), n = m[2] === '' ? -1 : Number(m[2]), low = m[1] !== kind;
  switch (kind) {
    case 'F': return minus(x) + point(scaled(x, n < 0 ? 2 : n), n < 0 ? 2 : n);
    case 'N': return minus(x) + grouped(point(scaled(x, n < 0 ? 2 : n), n < 0 ? 2 : n));
    case 'P': return minus(x) + grouped(point(scaled(x, (n < 0 ? 2 : n) + 2), n < 0 ? 2 : n)) + '%';
    case 'C': return minus(x) + '$' + grouped(point(scaled(x, n < 0 ? 2 : n), n < 0 ? 2 : n));
    case 'E': { const k = n < 0 ? 6 : n, { d, scale } = first(x, k + 1, int), s = d.padEnd(k + 1, '0'); return minus(x) + s[0] + (k ? '.' + s.slice(1) : '') + power(d ? scale - 1 : 0, m[1], 3); }
    case 'R': return write(x, bits);
    case 'G': return n <= 0 ? write(x, bits) : minus(x) + general(first(x, n, int), n, low ? 'e' : 'E');
    case 'D': if (!int) throw new BadFormat('D works with whole numbers. Use F for numbers with a point.'); return minus(x) + pad(String(Math.abs(x)), n);
    case 'X': case 'B': { if (!int) throw new BadFormat(`${kind} works with whole numbers.`); const s = (x < 0 ? BigInt.asUintN(whole, BigInt(x)) : BigInt(x)).toString(kind === 'X' ? 16 : 2); return pad(low ? s : s.toUpperCase(), n); }
  }
  throw new BadFormat('');
}

/** A pattern such as 0.00, #,##0.0 or 0.0%. Digits past the pattern are rounded half up, from 15 digits (7 for a float). */
function section(f, k) {
  if (k === 0) return 0; let i = 0;
  for (;;) {
    if (i >= f.length) return 0; const c = f[i++];
    if (c === "'" || c === '"') { while (i < f.length && f[i++] !== c); } else if (c === '\\') i++;
    else if (c === ';' && --k === 0) return i < f.length && f[i] !== ';' ? i : 0;
  }
}
function custom(x, bits, f) {
  let { d, scale } = first(x, bits === 64 ? 15 : bits === 32 ? 7 : 20), neg = minus(x) !== ''; let at = section(f, !d ? 2 : neg ? 1 : 0), digits, dot, lead, last, sci, comma, commas, sep, more;
  for (;;) {
    digits = 0; dot = -1; lead = Infinity; last = 0; sci = false; comma = -1; commas = 0; sep = false; more = 0;
    for (let i = at; i < f.length && f[i] !== ';';) {
      const c = f[i++];
      if (c === '#') digits++; else if (c === '0') { if (lead === Infinity) lead = digits; last = ++digits; } else if (c === '.') { if (dot < 0) dot = digits; }
      else if (c === ',') { if (digits > 0 && dot < 0) { if (comma >= 0) { if (comma === digits) { commas++; continue; } sep = true; } comma = digits; commas = 1; } }
      else if (c === '%') more += 2; else if (c === '\u2030') more += 3; else if (c === "'" || c === '"') { while (i < f.length && f[i++] !== c); } else if (c === '\\') i++;
      else if ((c === 'E' || c === 'e') && /^[+-]?0/.test(f.slice(i))) { if (f[i] !== '0') i++; while (f[i] === '0') i++; sci = true; }
    }
    if (dot < 0) dot = digits; if (comma >= 0) { if (comma === dot) more -= commas * 3; else sep = true; }
    if (d) {
      scale += more; const keep = sci ? digits : scale + digits - dot;
      if (keep < d.length) { if (keep < 0 || keep === 0 && d[0] < '5') { d = ''; } else { const up = d[keep] >= '5'; let s = BigInt(d.slice(0, keep) || '0') + (up ? 1n : 0n), t = s.toString(); if (keep > 0) t = pad(t, keep); if (t.length > keep) scale++; d = s === 0n ? '' : t.replace(/0+$/, ''); } if (!d) { scale = 0; if (bits === 0) neg = false; } }
      if (!d) { const z = section(f, 2); if (z !== at) { at = z; continue; } }
    } else { scale = 0; if (bits === 0) neg = false; }
    break;
  }
  lead = lead < dot ? dot - lead : 0; last = last > dot ? dot - last : 0; let place = sci ? dot : Math.max(scale, dot), over = sci ? 0 : scale - dot, next = 0, out = '', wrote = false;
  if (neg && at === 0 && scale !== 0) out = '-'; const put = c => { out += c; if (sep && place > 1 && (place - 1) % 3 === 0) out += ','; };
  for (let i = at; i < f.length && f[i] !== ';';) {
    const c = f[i++]; if (over > 0 && (c === '#' || c === '0' || c === '.')) for (; over > 0; over--) { put(d[next] ?? '0'); next++; place--; }
    if (c === '#' || c === '0') { let k; if (over < 0) { over++; k = place <= lead ? '0' : ''; } else k = next < d.length ? d[next++] : place > last ? '0' : ''; if (k) put(k); place--; }
    else if (c === '.') { if (place === 0 && !wrote && (last < 0 || dot < digits && next < d.length)) { out += '.'; wrote = true; } }
    else if (c === ',') { /* it only turns the groups on */ } else if (c === "'" || c === '"') { while (i < f.length && f[i] !== c) out += f[i++]; i++; } else if (c === '\\') out += f[i++] ?? '';
    else if ((c === 'E' || c === 'e') && sci && /^[+-]?0/.test(f.slice(i))) { const plus = f[i] === '+'; let n = 0; if (f[i] !== '0') i++; while (f[i] === '0') { i++; n++; } out += power(d ? scale - dot : 0, c, Math.min(n, 10), plus); sci = false; }
    else out += c;
  }
  return neg && at === 0 && scale === 0 && out ? '-' + out : out;
}
