// Reads the part of C# that the lessons use and turns it into a tree.
// No page and no other file needed, so the lab, the quiz maker and the tests share it.

/** A mistake in the program, found before it runs. `code` is the number the C# compiler gives it. */
export class CompileError extends Error {
  constructor(code, message, at, hint) {
    super(message);
    this.name = 'CompileError';
    this.code = code; this.line = at?.line ?? 1; this.col = at?.col ?? 1; this.hint = hint ?? '';
  }
}

const KEYWORDS = new Set(('bool byte sbyte short ushort int uint long ulong float double decimal char string object void ' +
  'if else while do for foreach in break continue return switch case default new true false null const static using ' +
  'class struct enum record public private internal readonly ref out params this base is as throw try catch finally lock ' +
  'namespace interface event delegate checked unchecked sizeof typeof goto operator override virtual abstract sealed').split(' '));
export const PREDEFINED = new Set('bool byte sbyte short ushort int uint long ulong float double decimal char string object void'.split(' '));

// Longest first, so that <<= is not read as << and =.
const PUNCT = ['>>>=', '<<=', '>>=', '??=', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=',
  '&=', '|=', '^=', '<<', '..', '::', '{', '}', '(', ')', '[', ']', ';', ',', '.', '+', '-', '*', '/', '%', '=', '<', '>', '!', '~', '&', '|', '^', '?', ':', '@', '#', '$'];

const isLetter = c => /[\p{L}_]/u.test(c), isDigit = c => c >= '0' && c <= '9', isPart = c => /[\p{L}\p{Nd}_]/u.test(c);

/** Cuts the text into words. Every word knows its line and its column. */
export function lex(src, base = { pos: 0, line: 1, col: 1 }) {
  const out = []; let i = 0, line = base.line, col = base.col;
  const step = n => { for (let k = 0; k < n; k++) { if (src[i] === '\n') { line++; col = 1; } else col++; i++; } };
  const at = () => ({ line, col });
  const escape = (quote, where) => {                          // after a backslash
    const c = src[i];
    const simple = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', '"': '"', "'": "'", a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b' };
    if (c === 'u') { const h = src.slice(i + 1, i + 5); if (!/^[0-9a-fA-F]{4}$/.test(h)) throw new CompileError('CS1009', 'Unrecognized escape sequence', where); step(5); return String.fromCharCode(parseInt(h, 16)); }
    if (c === 'x') { const m = /^[0-9a-fA-F]{1,4}/.exec(src.slice(i + 1)); if (!m) throw new CompileError('CS1009', 'Unrecognized escape sequence', where); step(1 + m[0].length); return String.fromCharCode(parseInt(m[0], 16)); }
    if (!(c in simple)) throw new CompileError('CS1009', 'Unrecognized escape sequence', where, 'After a backslash comes a letter such as n for a new line. For the sign itself write two of them.');
    step(1); return simple[c];
  };
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n' || c === '\uFEFF') { step(1); continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') step(1); continue; }
    if (c === '/' && src[i + 1] === '*') {
      const w = at(); step(2);
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) step(1);
      if (i >= src.length) throw new CompileError('CS1035', 'End-of-file found, \'*/\' expected', w, 'This comment never ends. Close it with */');
      step(2); continue;
    }
    if (c === '#' && (out.length === 0 || out[out.length - 1].line < line)) { if (!/^#\s*(:|!|region|endregion|nullable|pragma|warning|line)/.test(src.slice(i, i + 20))) throw new CompileError('CS1024', 'Preprocessor directive expected', at(), 'A comment starts with two slashes: //'); while (i < src.length && src[i] !== '\n') step(1); continue; }   // #:property and #region
    const w = at(), startLine = line;
    if (isLetter(c) || (c === '@' && isLetter(src[i + 1] ?? ''))) {
      const verb = c === '@'; if (verb) step(1);
      let s = ''; while (i < src.length && isPart(src[i])) { s += src[i]; step(1); }
      out.push({ t: !verb && KEYWORDS.has(s) ? 'kw' : 'id', v: s, ...w, end: { line, col } }); continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(src[i + 1] ?? ''))) {
      const rest = src.slice(i); let m, value, kind = 'int';
      if ((m = /^0[xX]([0-9a-fA-F_]+)([uUlL]*)/.exec(rest))) value = parseInt(m[1].replace(/_/g, ''), 16);
      else if ((m = /^0[bB]([01_]+)([uUlL]*)/.exec(rest))) value = parseInt(m[1].replace(/_/g, ''), 2);
      else if ((m = /^(\d[\d_]*)?(\.\d[\d_]*)?([eE][+-]?\d+)?([fFdDmM]|[uUlL]{1,2})?/.exec(rest))) {
        const real = m[2] !== undefined || m[3] !== undefined; value = Number((m[0].replace(/_/g, '')).replace(/[fFdDmMuUlL]+$/, ''));
        const suffix = (m[4] ?? '').toLowerCase(); kind = suffix === 'f' ? 'float' : suffix === 'd' || real ? 'double' : 'int';
        if (suffix === 'm') kind = 'decimal';
        if (suffix === 'f') value = Math.fround(value);
      }
      const suf = (/[uUlL]+$/.exec(m[0]) ?? [''])[0].toLowerCase();
      if (kind === 'int') {
        const hex = /^0[xXbB]/.test(m[0]);
        if (value > 18446744073709551615) throw new CompileError('CS1021', 'Integral constant is too large', w);
        kind = suf.includes('u') && suf.includes('l') ? 'ulong' : suf === 'l' ? (value > 9223372036854775807 ? 'ulong' : 'long')
          : suf === 'u' ? (value > 4294967295 ? 'ulong' : 'uint') : value <= 2147483647 ? 'int' : value <= 4294967295 ? 'uint' : 'long';
        void hex;
      }
      step(m[0].length);
      out.push({ t: 'num', v: value, kind, text: m[0], ...w, end: { line, col } }); continue;
    }
    if (c === "'") {
      step(1); let v;
      if (src[i] === "'") throw new CompileError('CS1011', 'Empty character literal', w);
      if (!/^(\\.|[^\n\\])[^\n]*'/.test(src.slice(i, i + 200).split('\n')[0]) ) throw new CompileError('CS1010', 'Newline in constant', w, 'This character has no closing quote.');
      if (src[i] === '\\') { step(1); v = escape("'", w); } else { v = src[i]; step(1); }
      if (src[i] !== "'") throw new CompileError('CS1012', 'Too many characters in character literal', w, 'Single quotes hold one character. For text use double quotes: "text".');
      step(1); out.push({ t: 'chr', v, ...w, end: { line, col } }); continue;
    }
    const verbatim = c === '@' && src[i + 1] === '"', inter = c === '$' && src[i + 1] === '"', both = (c === '$' && src[i + 1] === '@' || c === '@' && src[i + 1] === '$') && src[i + 2] === '"';
    if (c === '"' || verbatim || inter || both) {
      const raw = verbatim || both, holes = inter || both; step(c === '"' ? 1 : both ? 3 : 2);
      const parts = []; let text = '';
      const unfinished = () => new CompileError('CS1010', 'Newline in constant', w, 'This text has no closing quote.');
      for (;;) {
        if (i >= src.length || (!raw && src[i] === '\n')) throw holes ? new CompileError('CS1039', 'Unterminated string literal', w, 'This text has no closing quote.') : unfinished();
        const ch = src[i];
        if (ch === '"') { if (raw && src[i + 1] === '"') { text += '"'; step(2); continue; } step(1); break; }
        if (ch === '\\' && !raw) { step(1); text += escape('"', { line, col: col - 1 }); continue; }
        if (holes && ch === '{') {
          if (src[i + 1] === '{') { text += '{'; step(2); continue; }
          if (text) { parts.push(text); text = ''; }
          step(1); const from = i, fromAt = at(); let depth = 0, cut = -1, colon = -1;
          for (; i < src.length; step(1)) {
            const x = src[i];
            if (x === '"') { step(1); while (i < src.length && src[i] !== '"' && src[i] !== '\n') { if (src[i] === '\\') step(1); step(1); } continue; }
            if ('([{'.includes(x)) depth++;
            else if (x === ')' || x === ']') depth--;
            else if (x === '}') { if (depth === 0) break; depth--; }
            else if (depth === 0 && x === ',' && cut < 0 && colon < 0) cut = i;
            else if (depth === 0 && x === ':' && colon < 0) colon = i;
            else if (x === '\n' && !raw) break;
          }
          if (src[i] !== '}') throw new CompileError('CS8076', 'Missing close delimiter \'}\' for interpolated expression started with \'{\'.', fromAt, 'A { inside $"..." needs a } after the value.');
          const stop = cut >= 0 ? cut : colon >= 0 ? colon : i, code = src.slice(from, stop);
          if (colon >= 0 && /\?(?![?.[])/.test(code.replace(/\?\?/g, '').replace(/"[^"]*"|'[^']*'|\([^()]*\)/g, ''))) throw new CompileError('CS8361', "A conditional expression cannot be used directly in a string interpolation because the ':' ends the interpolation. Parenthesize the conditional expression.", { line: fromAt.line, col: fromAt.col + (code.length - code.trimStart().length) }, 'Put parentheses around it: {(a ? b : c)}');
          if (cut >= 0 && !src.slice(cut + 1, colon >= 0 ? colon : i).trim()) throw new CompileError('CS1733', 'Expected expression', at(), 'A width belongs after the comma.');
          if (!code.trim()) throw new CompileError('CS1733', 'Expected expression', fromAt, 'Put a value between { and }.');
          const align = cut >= 0 ? src.slice(cut + 1, colon >= 0 ? colon : i).trim() : null;
          parts.push({ tokens: lex(code, { line: fromAt.line, col: fromAt.col }), align: align === null ? null : Number(align), format: colon >= 0 ? src.slice(colon + 1, i) : null, ...fromAt });
          step(1); continue;
        }
        if (holes && ch === '}') { if (src[i + 1] === '}') { text += '}'; step(2); continue; } throw new CompileError('CS8086', 'A \'}\' character must be escaped (by doubling) in an interpolated string.', at()); }
        text += ch; step(1);
      }
      if (text || !holes) parts.push(text);
      out.push(holes ? { t: 'istr', parts, ...w, end: { line, col } } : { t: 'str', v: parts[0] ?? '', ...w, end: { line, col } });
      continue;
    }
    const p = PUNCT.find(x => src.startsWith(x, i));
    if (!p) throw new CompileError('CS1056', `Unexpected character '${c}'`, w, /[\u2018\u2019\u201C\u201D]/.test(c) ? 'These are printed quotes. Type the straight ones: "' : '');
    step(p.length); out.push({ t: 'p', v: p, ...w, end: { line, col }, startLine });
  }
  out.push({ t: 'eof', v: '', line, col, end: { line, col } });
  return out;
}

const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '??=']);
const BINARY = { '??': 1, '||': 2, '&&': 3, '|': 4, '^': 5, '&': 6, '==': 7, '!=': 7, '<': 8, '>': 8, '<=': 8, '>=': 8, is: 8, as: 8, '<<': 9, '>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11 };

/** Reads a whole program. Returns the statements in order, the functions and the types it declares. */
export function parse(src) { return new Parser(lex(src)).program(); }
/** Reads one type, such as Dictionary<HMAxis, float>. */
export function parseType(text) { const p = new Parser(lex(text)); return p.type(); }

class Parser {
  constructor(tokens) { this.k = tokens; this.i = 0; this.notes = []; }
  get tok() { return this.k[this.i]; }
  peek(n = 1) { return this.k[Math.min(this.i + n, this.k.length - 1)]; }
  is(v) { const t = this.tok; return (t.t === 'p' || t.t === 'kw') && t.v === v; }
  isId(v) { const t = this.tok; return t.t === 'id' && (v === undefined || t.v === v); }
  eat(v) { if (this.is(v)) { this.i++; return true; } return false; }
  prevEnd() { const p = this.k[this.i - 1]; return p ? p.end : { line: 1, col: 1 }; }
  here() { const p = this.prevEnd(), t = this.tok; return t.t !== 'eof' && t.line === p.line ? t : p; }
  /** 2x: a number and a name without a sign between them. */
  times() { const p = this.k[this.i - 1], t = this.tok; return p?.t === 'num' && (t.t === 'id' || t.v === '(') && t.line === p.end.line && t.col === p.end.col ? `C# has no hidden multiplication. Write ${p.text} * ${t.v === '(' ? '(...)' : t.v}.` : null; }
  need(v) {
    if (this.is(v)) return this.k[this.i++];
    if (v === ';') throw new CompileError('CS1002', '; expected', this.here(), this.times() ?? 'A statement ends with a semicolon.');
    const code = v === ')' ? 'CS1026' : v === '}' ? 'CS1513' : v === '{' ? 'CS1514' : v === ']' ? 'CS1003' : 'CS1003';
    const missing = { ')': 'A parenthesis is open here and never closed.', '}': 'A { above has no } of its own.', '{': 'A { belongs here.' }[v] ?? '';
    throw new CompileError(code, code === 'CS1003' ? `Syntax error, '${v}' expected` : `${v} expected`, this.here(), missing);
  }
  /** Between the items of a list: true when another one follows. */
  more(end) {
    if (this.eat(',')) return true; const t = this.tok;
    if (t.t !== 'eof' && !(t.t === 'p' && [';', ')', ']', '}'].includes(t.v))) throw new CompileError('CS1003', "Syntax error, ',' expected", this.here(), this.times() ? this.times() : end === ')' && this.k[this.i - 1].t === 'str' ? 'Texts and values are joined with +, and inputs are separated by commas.' : 'A comma separates the items.');
    return false;
  }
  /** A ) or ] where a line should begin. Inside a call, a } before it is missing. C# says so in both cases. */
  stray() {
    const t = this.tok; if (!this.is(')') && !this.is(']')) return; const n = v => this.k.slice(0, this.i).filter(q => q.t === 'p' && q.v === v).length;
    const more = `There is one ${t.v} too many here.`; if (!this.deep) throw new CompileError('CS1022', 'Type or namespace definition, or end-of-file expected', t, more);
    const open = []; for (const q of this.k.slice(0, this.i)) if (q.t === 'p') { if (q.v === '{') open.push(q); else if (q.v === '}') open.pop(); }
    throw new CompileError('CS1513', '} expected', this.prevEnd(), t.v === ')' && n('(') > n(')') && open.length ? `The { in line ${open.at(-1).line} has no } of its own.` : more);
  }
  /** A word that was meant as a word of the language, such as whille or elif. */
  meant(word) {
    if (this.k.some((t, j) => j > 0 && t.t === 'id' && t.v === word && this.k[j + 1]?.v === '(' && (this.k[j - 1].t === 'id' || this.k[j - 1].t === 'kw' && (PREDEFINED.has(this.k[j - 1].v) || this.k[j - 1].v === 'void') || ['>', ']'].includes(this.k[j - 1].v)))) return null;
    const known = { elif: 'else if', elseif: 'else if', elsif: 'else if', def: 'void', function: 'void', func: 'void', until: 'while', unless: 'if', then: '{', repeat: 'for', loop: 'while', begin: '{', end: '}' }; if (Object.hasOwn(known, word)) return known[word];
    const near = (a, b) => { const r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const q = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return r[b.length]; };
    let best = null, top = 3; for (const w of ['while', 'for', 'foreach', 'if', 'else', 'switch', 'return', 'break', 'continue', 'using', 'const']) { const low = word.toLowerCase(), d = low === w ? 0 : [...low].sort().join('') === [...w].sort().join('') ? 1 : near(low, w); if (d < top && d <= (w.length < 4 ? 1 : 2)) { top = d; best = w; } } return best;
  }
  name() {
    const t = this.tok;
    if (t.t === 'id') { this.i++; return t; }
    throw new CompileError('CS1001', 'Identifier expected', t, t.t === 'kw' ? `"${t.v}" is a word of the language, so it can't be a name.` : 'A name belongs here.');
  }

  program() {
    const stmts = [], funcs = [], types = [];
    while (this.tok.t !== 'eof') {
      if (this.is('using') && !(this.peek().v === '(' || this.peek().v === 'var' || (this.peek().t === 'id' && this.peek(2).t === 'id'))) {   // using System;
        if (stmts.length || types.length) throw new CompileError('CS1529', 'A using clause must precede all other elements defined in the namespace except extern alias declarations', this.tok, 'Lines such as using System; stand at the top.');
        this.i++; this.eat('static'); this.type(); if (this.eat('=')) this.type(); this.need(';'); continue;
      }
      if (this.isTypeDecl()) { types.push(this.typeDecl()); continue; }
      if (types.length) throw new CompileError('CS8803', 'Top-level statements must precede namespace and type declarations.', this.tok, 'Put this line above the enum, class or record.');
      this.stray(); const s = this.statement(); if (s.k === 'func') funcs.push(s); stmts.push(s);
    }
    return { k: 'program', stmts, types, notes: this.notes };
  }

  isTypeDecl() {
    let j = this.i; const mod = new Set(['public', 'internal', 'static', 'sealed', 'readonly', 'abstract', 'private']);
    while (this.k[j].t === 'kw' && mod.has(this.k[j].v)) j++;
    const t = this.k[j]; return t.t === 'kw' && (t.v === 'enum' || t.v === 'class' || t.v === 'struct' || t.v === 'record' || t.v === 'interface');
  }
  typeDecl() {
    while (!['enum', 'class', 'struct', 'record', 'interface'].includes(this.tok.v)) this.i++;
    const at = this.tok, kind = this.k[this.i++].v; if (kind === 'interface') throw new CompileError('LAB01', 'The lab does not run interfaces.', at);
    if (kind === 'record' && (this.is('struct') || this.is('class'))) this.i++;
    const name = this.name();
    if (kind === 'enum') {
      let under = null; if (this.eat(':')) under = this.type();
      this.need('{'); const members = [];
      while (!this.is('}')) { const n = this.name(); let value = null; if (this.eat('=')) value = this.expr(); members.push({ name: n.v, at: n, value }); if (!this.eat(',')) break; }
      this.need('}'); this.eat(';'); return { k: 'enum', name: name.v, at: name, under, members };
    }
    let params = null; if (this.is('(')) params = this.params();
    if (this.eat(':')) throw new CompileError('LAB02', 'The lab does not run classes built on other classes.', this.tok);
    const members = [];
    if (this.eat(';')) return { k: 'class', kind, name: name.v, at: name, params, members };
    this.need('{');
    while (!this.is('}') && this.tok.t !== 'eof') members.push(...this.member(name.v));
    this.need('}'); this.eat(';'); return { k: 'class', kind, name: name.v, at: name, params, members };
  }
  member(cls) {
    let isStatic = false, isConst = false, access = 'private';
    for (;;) { if (this.eat('public')) access = 'public'; else if (this.eat('internal')) access = 'public'; else if (this.eat('private')) access = 'private'; else if (this.eat('readonly')) { /* noted by C#, not needed here */ } else if (this.eat('static')) isStatic = true; else if (this.eat('const')) { isConst = true; isStatic = true; } else if (this.eat('override')) { /* ToString is the only one here */ } else if (this.is('virtual') || this.is('abstract') || this.is('sealed')) throw new CompileError('LAB02', 'The lab does not run classes built on other classes.', this.tok); else break; }
    if (this.isId(cls) && this.peek().v === '(') { const at = this.tok; this.i++; const params = this.params(); return [{ m: 'ctor', at, params, access, body: this.block() }]; }
    const type = this.type(), nm = this.name();
    if (this.is('(')) { const params = this.params(); const body = this.body(); return [{ m: 'method', name: nm.v, at: nm, type, params, body, isStatic, access }]; }
    if (this.is('{')) {                                                            // { get; set; }
      this.i++; const acc = []; let set = null, get = null;
      while (!this.is('}')) { for (const w of ['private', 'public', 'internal']) this.eat(w); const w = this.name(); acc.push(w.v); if (this.is('{')) { const b = this.block(); if (w.v === 'get') get = b; else set = b; } else if (this.eat('=>')) { const e = this.expr(); this.need(';'); const b = { k: 'block', body: [{ k: 'return', value: e, line: e.line, col: e.col }], line: e.line, col: e.col }; if (w.v === 'get') get = b; else set = b; } else this.need(';'); }
      this.need('}'); let init = null; if (this.eat('=')) { init = this.expr(); this.need(';'); }
      return [{ m: get ? 'getter' : 'field', auto: true, name: nm.v, at: nm, type, init, isStatic, access, body: get, readOnly: !acc.includes('set') && !acc.includes('init') }];
    }
    if (this.eat('=>')) { const e = this.expr(); this.need(';'); return [{ m: 'getter', name: nm.v, at: nm, type, isStatic, access, body: { k: 'block', body: [{ k: 'return', value: e, line: e.line, col: e.col }], line: e.line, col: e.col } }]; }
    const list = []; let n = nm;
    for (;;) { let init = null; if (this.eat('=')) init = this.expr(); list.push({ m: 'field', name: n.v, at: n, type, init, isStatic, isConst, access }); if (!this.eat(',')) break; n = this.name(); }
    this.need(';'); return list;
  }

  // Types
  type() {
    const t = this.tok; let node;
    if (t.t === 'kw' && PREDEFINED.has(t.v)) { this.i++; node = { k: 'type', name: t.v, args: [], line: t.line, col: t.col }; }
    else if (t.t === 'id') {
      let n = this.name(); while (this.is('.') && this.peek().t === 'id') { this.i++; n = this.name(); }          // System.Diagnostics.Stopwatch
      node = { k: 'type', name: n.v, args: [], line: t.line, col: t.col };
      if (this.is('<')) { this.i++; do node.args.push(this.type()); while (this.eat(',')); if (!this.eat('>')) throw new CompileError('CS1003', "Syntax error, '>' expected", this.tok); }
    } else throw new CompileError('CS1031', 'Type expected', t, 'The name of a type belongs here, such as int or double.');
    for (;;) {
      if (this.is('?') ) { this.i++; node = { ...node, nullable: true }; }
      else if (this.is('[') && this.peek().v === ']') { this.i += 2; node = { k: 'type', name: '[]', args: [node], line: t.line, col: t.col }; }
      else return node;
    }
  }
  tryType() { const save = this.i; try { return this.type(); } catch (e) { if (!(e instanceof CompileError)) throw e; this.i = save; return null; } }

  params() {
    this.need('('); const list = [];
    if (!this.is(')')) do {
      for (const m of ['ref', 'out', 'in', 'params']) if (this.is(m)) { if (m === 'ref' || m === 'out') throw new CompileError('LAB03', `The lab does not run ${m} parameters.`, this.tok); this.i++; }
      const type = this.type(), n = this.name(); let def = null; if (this.eat('=')) def = this.expr();
      list.push({ name: n.v, at: n, type, def });
    } while (this.more(')'));
    this.need(')'); return list;
  }
  body() {
    if (this.is('=>')) { this.i++; const e = this.expr(); this.need(';'); return { k: 'arrow', value: e, line: e.line, col: e.col }; }
    return this.block();
  }
  block() {
    const at = this.need('{'), body = []; this.deep = (this.deep ?? 0) + 1;
    while (!this.is('}')) { if (this.tok.t === 'eof') throw new CompileError('CS1513', '} expected', this.prevEnd(), `The { in line ${at.line} has no } of its own.`); this.stray(); body.push(this.statement()); }
    const end = this.need('}'); this.deep--; return { k: 'block', body, line: at.line, col: at.col, end: { line: end.line, col: end.col } };
  }

  // Statements
  statement() {
    const t = this.tok, at = { line: t.line, col: t.col };
    if (this.is('{')) return this.block();
    if (this.eat(';')) return { k: 'empty', ...at };
    if (this.isId('var') && this.peek().v === '(' || this.is('(') && PREDEFINED.has(this.peek().v) && this.peek(2).v !== ')' && this.peek(2).v !== '.') throw new CompileError('LAB13', 'The lab does not run pairs such as var (a, b). They work on a PC.', t, 'Write one line for each name.');
    if (t.t === 'kw') switch (t.v) {
      case 'if': {
        this.i++; this.need('('); const cond = this.expr(); this.need(')');
        const then = this.embedded('if'); let other = null; if (this.eat('else')) other = this.embedded('else'); return { k: 'if', cond, then, other, ...at };
      }
      case 'while': { this.i++; this.need('('); const cond = this.expr(); this.need(')'); return { k: 'while', cond, body: this.embedded('while'), ...at }; }
      case 'do': { this.i++; const body = this.embedded(); if (!this.eat('while')) throw new CompileError('CS1003', "Syntax error, 'while' expected", this.here()); this.need('('); const cond = this.expr(); this.need(')'); this.need(';'); return { k: 'do', cond, body, ...at }; }
      case 'for': {
        this.i++; this.need('('); let init = []; if (!this.is(';')) { const d = this.declaration(); init = d ? [d] : this.exprList(); } this.need(';');
        const cond = this.is(';') ? null : this.expr(); this.need(';'); const update = this.is(')') ? [] : this.exprList(); const n = this.tok; if (update.length && !this.is(')') && (['id', 'num', 'str', 'chr'].includes(n.t) || ['(', '++', '--', '!', '-', '+'].includes(n.v) || ['new', 'this', 'true', 'false', 'null'].includes(n.v))) throw new CompileError('CS1003', "Syntax error, ',' expected", this.here(), 'The parenthesis of the for is never closed. A ) belongs here.'); this.need(')'); return { k: 'for', init, cond, update, body: this.embedded('for'), ...at };
      }
      case 'foreach': { this.i++; this.need('('); if (this.is('(') || this.isId('var') && this.peek().v === '(') throw new CompileError('LAB13', 'The lab does not take pairs apart here. It works on a PC.', this.tok, 'Write one name, as in foreach (var p in ...). p.Key and p.Value are its parts.'); if (this.peek().v === 'in') { this.i++; throw new CompileError('CS0230', 'Type and identifier are both required in a foreach statement', this.tok, 'Write var in front of the name: foreach (var x in ...)'); } const type = this.isId('var') ? (this.i++, null) : this.type(), n = this.name(); if (!this.eat('in')) throw new CompileError('CS1515', "'in' expected", this.here()); const list = this.expr(); this.need(')'); return { k: 'foreach', type, name: n.v, nameAt: n, list, body: this.embedded('foreach'), ...at }; }
      case 'break': this.i++; this.need(';'); return { k: 'break', ...at };
      case 'continue': this.i++; this.need(';'); return { k: 'continue', ...at };
      case 'return': { this.i++; const value = this.is(';') ? null : this.expr(); this.need(';'); return { k: 'return', value, ...at }; }
      case 'switch': return this.switchStatement(at);
      case 'const': { this.i++; const d = this.declaration(true); if (!d) throw new CompileError('CS1031', 'Type expected', this.tok); this.need(';'); return d; }
      case 'using': { this.i++; if (this.is('(')) throw new CompileError('LAB04', 'The lab runs "using var name = ...", without parentheses.', this.tok); const d = this.declaration(); if (!d) throw new CompileError('CS1031', 'Type expected', this.tok); this.need(';'); return { ...d, using: true }; }
      case 'throw': { this.i++; const value = this.is(';') ? null : this.expr(); this.need(';'); return { k: 'throw', value, ...at }; }
      case 'try': {
        this.i++; const body = this.block(), catches = []; let last = null;
        while (this.eat('catch')) { let type = null, name = null, nameAt = null; if (this.eat('(')) { type = this.type(); if (this.tok.t === 'id') { nameAt = this.name(); name = nameAt.v; } this.need(')'); } catches.push({ type, name, nameAt, body: this.block() }); }
        if (this.eat('finally')) last = this.block(); if (!catches.length && !last) throw new CompileError('CS1524', 'Expected catch or finally', this.tok); return { k: 'try', body, catches, last, ...at };
      }
      case 'lock': { this.i++; this.need('('); const value = this.expr(); this.need(')'); return { k: 'lock', value, body: this.embedded('lock'), ...at }; }
      case 'goto': case 'checked': case 'unchecked': throw new CompileError('LAB05', `The lab does not run ${t.v}. It works on a PC.`, t);
      case 'static': if (this.peek().t !== 'p') { this.i++; const f = this.localFunction(); if (f) return { ...f, isStatic: true }; } break;
      case 'else': throw new CompileError('CS8641', "'else' cannot start a statement.", this.i ? this.here() : t, 'This else has no if. Look for a semicolon after the parentheses of the if.');
      case 'case': case 'default': throw new CompileError('CS1513', '} expected', t);
      case 'catch': case 'finally': throw new CompileError('CS1003', "Syntax error, 'try' expected", t);
    }
    if (this.is('}') || this.is(')')) throw new CompileError(this.is('}') ? 'CS1022' : 'CS1525', this.is('}') ? 'Type or namespace definition, or end-of-file expected' : `Invalid expression term '${t.v}'`, t, `There is one ${t.v} too many here.`);
    if (this.isId('await') || this.isId('async')) throw new CompileError('LAB06', `The lab does not run ${t.v}. It works on a PC.`, t);
    if (t.t === 'id' && this.peek().v === '(' && (this.peek(2).t === 'kw' && PREDEFINED.has(this.peek(2).v) && this.peek(2).v !== 'string' || this.peek(2).v === 'var') && this.peek(3).t === 'id') { const m = this.meant(t.v); if (m) throw new CompileError('CS0103', `The name '${t.v}' does not exist in the current context`, t, `Did you mean ${m}?`); }
    const f = this.localFunction(); if (f) return f;
    const d = this.declaration(); if (d) {
      const n = this.tok; if (!this.is(';') && !this.deep && n.t !== 'eof' && !(n.t === 'p' && ['}', ':'].includes(n.v))) throw new CompileError('CS1003', "Syntax error, ',' expected", this.here(), n.line > this.prevEnd().line ? 'The semicolon at the end of this line is missing.' : this.times() ?? 'Something is missing here: a semicolon, a comma or a +.');
      this.need(';'); return d;
    }
    const e = this.expr(), odd = e.k === 'call' && e.f.k === 'name' ? e.f.name : e.k === 'name' ? e.name : null;
    if (odd && !this.is(';')) { const m = this.meant(odd); if (m && (e.k === 'call' ? this.is('{') || this.tok.line === e.endLine : this.tok.line === e.endLine)) throw e.k === 'name' && this.is('{') ? new CompileError('CS0246', `The type or namespace name '${odd}' could not be found (are you missing a using directive or an assembly reference?)`, e, `Did you mean ${m}?`) : new CompileError('CS0103', `The name '${odd}' does not exist in the current context`, e, `Did you mean ${m}?`); }
    if (e.k === 'name' && this.is(',')) { const next = this.peek().t === 'id' ? this.peek().v : null; while (!this.is(';') && this.tok.t !== 'eof' && this.tok.line === e.line) this.i++; this.eat(';'); return { k: 'comma', name: e.name, args: [], next, line: e.line, col: e.col }; }
    if (!['assign', 'call', 'incdec', 'new'].includes(e.k)) {
      if (!this.is(';') && this.tok.line === e.endLine && this.tok.t !== 'eof' && e.k !== 'name') this.need(';');
      if (e.k === 'name' && this.tok.t === 'id') this.need(';');
      throw new CompileError('CS0201', 'Only assignment, call, increment, decrement, await, and new object expressions can be used as a statement', e,
        e.k === 'binary' && e.op === '==' ? 'Two equal signs compare. One equal sign stores a value.' : e.k === 'member' || e.k === 'name' ? 'To run it, put parentheses after its name: ().' : 'This line works something out and does nothing with it.');
    }
    this.need(';'); return { k: 'expr', e, ...at };
  }
  embedded(of) {
    // A semicolon in the place of the body. C# warns, and after a loop only when a block follows.
    if (this.is(';') && of && (['if', 'else', 'lock'].includes(of) || this.peek().v === '{')) { const t = this.tok; this.notes.push({ code: 'CS0642', message: 'Possible mistaken empty statement', line: t.line, col: t.col, hint: of === 'lock' ? 'The semicolon ends the lock at once. What follows runs without it.' : of === 'if' || of === 'else' ? `The semicolon ends the ${of}. What follows runs every time.` : 'The semicolon is the whole body of the loop. The block after it is not part of the loop.' }); }
    const s = this.statement();
    if (s.k === 'local' || s.k === 'func') throw new CompileError('CS1023', 'Embedded statement cannot be a declaration or labeled statement', s, 'Put { and } around it.');
    return s;
  }
  exprList() { const list = []; do { const e = this.expr(); list.push({ k: 'expr', e, line: e.line, col: e.col }); } while (this.eat(',')); return list; }
  switchStatement(at) {
    this.i++; if (!this.is('(')) throw new CompileError('CS8515', 'Parentheses are required around the switch governing expression.', this.here(), 'Write switch (value) { ... }'); this.need('('); const value = this.expr(); this.need(')'); this.need('{'); const groups = [];
    while (!this.is('}')) {
      const labels = [], where = this.tok;
      while (this.is('case') || this.is('default')) { if (this.eat('default')) labels.push({ pat: 'default', line: where.line, col: where.col }); else { this.i++; const p = this.pattern(); let when = null; if (this.isId('when')) { this.i++; when = this.expr(); } labels.push({ ...p, when }); } this.need(':'); }
      if (!labels.length) throw new CompileError('CS1513', '} expected', this.tok, 'A line in a switch starts with case, for example case 1:');
      const body = []; while (!this.is('case') && !this.is('default') && !this.is('}')) { if (this.tok.t === 'eof') this.need('}'); body.push(this.statement()); } groups.push({ labels, body, line: where.line, col: where.col });
    }
    this.need('}'); return { k: 'switch', value, groups, ...at };
  }
  pattern() {
    const one = () => {
      const t = this.tok, at = { line: t.line, col: t.col };
      if (this.isId('_')) { this.i++; return { pat: 'any', ...at }; }
      if (this.isId('not')) { this.i++; return { pat: 'not', of: one(), ...at }; }
      for (const op of ['<=', '>=', '<', '>']) if (this.eat(op)) return { pat: 'rel', op, value: this.binary(9), ...at };
      if (this.eat('(')) { const p = this.pattern(); this.need(')'); return p; }
      const named = i => this.k[i].t === 'id' && !['and', 'or', 'when'].includes(this.k[i].v);
      if (this.isId('var') && named(this.i + 1)) { this.i++; const n = this.name(); return { pat: 'var', name: n.v === '_' ? null : n.v, at: n, ...at }; }
      if (t.t === 'id' || t.t === 'kw' && PREDEFINED.has(t.v)) { const save = this.i, type = this.tryType(); if (type && named(this.i)) { const n = this.name(); return { pat: 'type', type, name: n.v === '_' ? null : n.v, at: n, ...at }; } if (type && t.t === 'kw' && !this.is('.')) return { pat: 'type', type, name: null, ...at }; this.i = save; }
      return { pat: 'const', value: this.binary(9), ...at };
    };
    let p = one(); const both = () => { let a = p; while (this.isId('and')) { this.i++; a = { pat: 'and', a, b: one(), line: a.line, col: a.col }; } return a; };
    p = both(); while (this.isId('or')) { this.i++; const left = p; p = one(); p = { pat: 'or', a: left, b: both(), line: left.line, col: left.col }; } return p;
  }
  localFunction() {
    const save = this.i, at = this.tok, type = this.tryType();
    if (type && this.tok.t === 'id' && this.peek().v === '(' && !type.isVar) {
      const n = this.name(), mark = this.i; let params = null; try { params = this.params(); } catch (e) { if (!(e instanceof CompileError)) throw e; if (type.name === 'new') { this.i = save; return null; } throw e; }
      if (this.is('{') || this.is('=>')) return { k: 'func', name: n.v, at: n, type, params, body: this.body(), line: at.line, col: at.col };
      void mark; throw this.is(';') ? new CompileError('CS8112', `Local function '${n.v}(${params.map(p => p.type.name).join(', ')})' must declare a body because it is not marked 'static extern'.`, n) : new CompileError('CS1002', '; expected', this.prevEnd());
    }
    this.i = save; return null;
  }
  declaration(isConst = false) {
    const save = this.i, at = this.tok;
    if (at.t !== 'id' && !(at.t === 'kw' && PREDEFINED.has(at.v))) return null;
    const type = this.tryType();
    if (!type || this.tok.t !== 'id' || !['=', ';', ',', 'in', ')'].includes(this.peek().v)) {
      if (type && this.tok.t === 'kw' && at.t === 'kw' && !['in', 'is', 'as'].includes(this.tok.v)) this.name();                 // int for = 3;
      if (type && this.tok.t === 'num' && at.t === 'kw') throw new CompileError('CS1001', 'Identifier expected', this.tok, 'A name can\'t start with a digit.');
      if (type && at.t === 'kw' && this.tok.t === 'id') {                                                                     // int x 3;
        this.name(); const n = this.tok, end = this.prevEnd();
        if (n.t === 'p' && n.v === '[') throw new CompileError('CS0650', "Bad array declarator: To declare a managed array the rank specifier precedes the variable's identifier. To declare a fixed size buffer field, use the fixed keyword before the field type.", n, 'The brackets belong to the type: int[] a = new int[3];');
        if (n.line === end.line && (['num', 'str', 'istr', 'chr'].includes(n.t) || n.t === 'p' && ['-', '+', '*', '/', '%', '!', '~', '('].includes(n.v))) throw new CompileError('CS1003', "Syntax error, '=' expected", this.here(), n.v === '-' ? 'A name has no minus sign. An underscore works: my_number.' : 'An equal sign belongs between the name and its value.');
        if (!this.deep && n.t !== 'eof' && !(n.t === 'p' && ['}', ':', ';'].includes(n.v))) throw new CompileError('CS1003', "Syntax error, ',' expected", this.here(), n.line > end.line ? 'The semicolon at the end of this line is missing.' : n.t === 'id' ? 'A name is one word. An underscore works: my_number.' : ''); this.need(';');
      }
      if (type && at.v === 'var' && this.is('=')) throw new CompileError('CS0103', "The name 'var' does not exist in the current context", at, 'A name belongs between var and the equal sign.');
      if (type && at.t === 'kw' && this.is('=')) this.name();
      if (type && at.t === 'kw' && this.is('[')) throw new CompileError('CS0270', "Array size cannot be specified in a variable declaration (try initializing with a 'new' expression)", this.tok, 'The size comes later: int[] a = new int[3];');
      this.i = save; return null;
    }
    const isVar = type.name === 'var' && !type.args.length; const vars = [];
    do { const n = this.name(); let init = null; if (this.eat('=')) init = this.is('{') ? this.arrayInit() : this.expr(); vars.push({ name: n.v, at: n, init }); } while (this.eat(','));
    return { k: 'local', type: isVar ? null : type, vars, isConst, line: at.line, col: at.col };
  }
  arrayInit() { const at = this.need('{'), items = []; while (!this.is('}')) { items.push(this.is('{') ? this.arrayInit() : this.expr()); if (!this.more('}')) break; } this.need('}'); return { k: 'list', items, brace: true, line: at.line, col: at.col }; }

  // Expressions
  expr() {
    const lam = this.lambda(); if (lam) return lam;
    const left = this.conditional(); const t = this.tok;
    if (t.t === 'p' && ASSIGN.has(t.v)) { this.i++; const right = this.expr(); return { k: 'assign', op: t.v, left, right, line: left.line, col: left.col, opAt: t, endLine: right.endLine }; }
    if (t.t === 'p' && t.v === '>' && this.peek().v === '>=' && this.adjacent(t, this.peek())) { this.i += 2; const right = this.expr(); return { k: 'assign', op: '>>=', left, right, line: left.line, col: left.col, opAt: t, endLine: right.endLine }; }
    return left;
  }
  adjacent(a, b) { return a.line === b.line && b.col === a.col + a.v.length; }
  lambda() {
    const save = this.i, at = this.tok; let params = null;
    if (this.tok.t === 'id' && this.peek().v === '=>') { params = [{ name: this.tok.v, at: this.tok, type: null }]; this.i += 2; }
    else if (this.is('(')) {
      this.i++; params = [];
      if (!this.eat(')')) for (;;) {
        let type = null; const here = this.i;
        if (this.tok.t === 'id' && (this.peek().v === ',' || this.peek().v === ')')) { /* a name alone */ } else { type = this.tryType(); }
        if (this.tok.t !== 'id') { this.i = save; return null; } void here;
        const n = this.name(); params.push({ name: n.v, at: n, type }); if (this.eat(')')) break; if (!this.eat(',')) { this.i = save; return null; }
      }
      if (!this.eat('=>')) { this.i = save; return null; }
    } else return null;
    const arrow = this.k[this.i - 1];
    const body = this.is('{') ? this.block() : { k: 'arrow', value: this.expr(), line: this.tok.line, col: this.tok.col };
    return { k: 'lambda', params, body, arrow, line: at.line, col: at.col, endLine: this.prevEnd().line };
  }
  conditional() {
    const c = this.binary(1);
    if (this.is('?')) { this.i++; const a = this.expr(); if (!this.is(':')) this.need(':'); this.i++; const b = this.expr(); return { k: 'cond', cond: c, a, b, line: c.line, col: c.col, endLine: b.endLine }; }
    return c;
  }
  op() {
    const t = this.tok; if (t.t === 'kw' && (t.v === 'is' || t.v === 'as')) return t.v; if (t.t !== 'p') return null;
    if (t.v === '>' && this.peek().v === '>' && this.adjacent(t, this.peek())) return '>>';                                       // kept apart for List<List<int>>
    return t.v in BINARY ? t.v : null;
  }
  binary(min) {
    let left = this.unary();
    for (;;) {
      const op = this.op(), at = this.tok; if (!op || BINARY[op] < min) break;
      this.i += op === '>>' ? 2 : 1;
      if (op === 'is') { const p = this.pattern(); left = { k: 'is', e: left, p, line: left.line, col: left.col, endLine: this.prevEnd().line }; continue; }
      if (op === 'as') throw new CompileError('LAB07', 'The lab does not run "as".', at);
      const right = op === '??' ? this.binary(BINARY[op]) : this.binary(BINARY[op] + 1);
      left = { k: 'binary', op, a: left, b: right, line: left.line, col: left.col, opAt: at, endLine: right.endLine };
    }
    if (this.is('switch') && this.peek().v === '{') {
      this.i += 2; const arms = [];
      while (!this.is('}')) { const p = this.pattern(); let when = null; if (this.isId('when')) { this.i++; when = this.expr(); } if (!this.eat('=>')) throw new CompileError('CS1003', "Syntax error, '=>' expected", this.tok); arms.push({ p, when, value: this.expr() }); if (!this.more('}')) break; }
      this.need('}'); left = { k: 'switchx', value: left, arms, line: left.line, col: left.col, endLine: this.prevEnd().line };
    }
    return left;
  }
  unary() {
    const t = this.tok;
    if (t.t === 'p') {
      if (t.v === '*') throw new CompileError('CS0193', 'The * or -> operator must be applied to a pointer', t, 'A value belongs in front of the *.');
      if (t.v === '-' || t.v === '+' || t.v === '!' || t.v === '~') { this.i++; const e = this.unary(); return { k: 'unary', op: t.v, e, line: t.line, col: t.col, endLine: e.endLine }; }
      if (t.v === '++' || t.v === '--') { this.i++; const e = this.unary(); return { k: 'incdec', op: t.v, prefix: true, e, line: t.line, col: t.col, endLine: e.endLine }; }
      if (t.v === '^') { this.i++; const e = this.unary(); return { k: 'fromEnd', e, line: t.line, col: t.col, endLine: e.endLine }; }
      if (t.v === '(') {
        const save = this.i; this.i++; const inner = this.tok, type = this.tryType();
        if (type && this.eat(')')) {
          const n = this.tok, sure = inner.t === 'kw' && PREDEFINED.has(inner.v), starts = n.t === 'id' || n.t === 'num' || n.t === 'str' || n.t === 'istr' || n.t === 'chr' || (n.t === 'p' && ['(', '!', '~'].includes(n.v)) || (n.t === 'kw' && ['new', 'true', 'false', 'null', 'this', 'default'].includes(n.v));
          if (sure || starts) { const e = this.unary(); return { k: 'cast', type, e, line: t.line, col: t.col, endLine: e.endLine }; }
        }
        this.i = save;
      }
    }
    return this.postfix(this.primary());
  }
  primary() {
    const t = this.tok, at = { line: t.line, col: t.col, endLine: t.end.line };
    switch (t.t) {
      case 'num': this.i++; if (t.kind === 'decimal') throw new CompileError('LAB08', 'The lab does not run decimal numbers. Use double.', t); return { k: 'lit', type: t.kind, v: t.v, text: t.text, ...at };
      case 'str': this.i++; return { k: 'lit', type: 'string', v: t.v, ...at };
      case 'chr': this.i++; return { k: 'lit', type: 'char', v: t.v.charCodeAt(0), ...at };
      case 'istr': this.i++; return { k: 'interp', parts: t.parts.map(p => { if (typeof p === 'string') return p; const sub = new Parser(p.tokens), e = sub.expr(); if (sub.tok.t !== 'eof') throw new CompileError('CS1003', "Syntax error, ',' expected", sub.tok); return { e, align: p.align, format: p.format }; }), ...at };
      case 'id': this.i++;
        if (this.is('<')) { const save = this.i; this.i++; const args = []; let ok = true; for (;;) { const ty = this.tryType(); if (!ty) { ok = false; break; } args.push(ty); if (!this.eat(',')) break; } if (ok && this.is('>') && ['(', '.', ')', ';', ',', '['].includes(this.peek().v)) { this.i++; return { k: 'name', name: t.v, targs: args, ...at }; } this.i = save; }
        return { k: 'name', name: t.v, ...at };
      case 'p':
        if (t.v === '(') { this.i++; const e = this.expr(); if (this.is(',')) throw new CompileError('LAB13', 'The lab does not run pairs such as (a, b). They work on a PC.', t, 'Two values trade places with a third name: var t = a; a = b; b = t;'); this.need(')'); return { k: 'paren', e, ...at, endLine: this.prevEnd().line }; }
        if (t.v === '[') { this.i++; const items = []; while (!this.is(']')) { if (this.is('..')) { const s = this.tok; this.i++; items.push({ k: 'spread', e: this.expr(), line: s.line, col: s.col }); } else items.push(this.expr()); if (!this.more(']')) break; } this.need(']'); return { k: 'list', items, ...at, endLine: this.prevEnd().line }; }
        break;
      case 'kw':
        if (t.v === 'true' || t.v === 'false') { this.i++; return { k: 'lit', type: 'bool', v: t.v === 'true', ...at }; }
        if (t.v === 'null') { this.i++; return { k: 'lit', type: 'null', v: null, ...at }; }
        if (t.v === 'this') { this.i++; return { k: 'this', ...at }; }
        if (t.v === 'default') { this.i++; let type = null; if (this.eat('(')) { type = this.type(); this.need(')'); } return { k: 'default', type, ...at }; }
        if (t.v === 'new') return this.creation(at);
        if (PREDEFINED.has(t.v) && this.peek().v === '.') { this.i++; return { k: 'name', name: t.v, predefined: true, ...at }; }
        if (t.v === 'throw' || t.v === 'typeof' || t.v === 'checked' || t.v === 'ref' || t.v === 'out' || t.v === 'sizeof') throw new CompileError('LAB09', `The lab does not run ${t.v} here.`, t);
    }
    const what = t.t === 'eof' ? '' : t.v;
    throw new CompileError(t.t === 'eof' ? 'CS1733' : 'CS1525', t.t === 'eof' ? 'Expected expression' : `Invalid expression term '${what}'`, t, t.t === 'eof' ? 'The program ends in the middle of a line.' : `A value belongs before "${what}".`);
  }
  creation(at) {
    this.i++; let type = null, args = null, size = null, init = null;
    if (this.is('[') && this.peek().v === ']') { this.i += 2; init = this.arrayInit(); return { k: 'newarr', type: null, size: null, init, ...at, endLine: this.prevEnd().line }; }
    if (!this.is('(')) {
      const t = this.tok; const el = t.t === 'kw' && PREDEFINED.has(t.v) ? (this.i++, { k: 'type', name: t.v, args: [], line: t.line, col: t.col }) : this.typeNoArray(); type = el;
      if (this.is('[')) {
        this.i++; if (!this.is(']')) { size = this.expr(); this.more(']'); } this.need(']');
        while (this.is('[') && this.peek().v === ']') { this.i += 2; type = { k: 'type', name: '[]', args: [type], line: t.line, col: t.col }; }
        if (this.is('{')) init = this.arrayInit(); if (!size && !init) throw new CompileError('CS1586', 'Array creation must have array size or array initializer', at); return { k: 'newarr', type, size, init, ...at, endLine: this.prevEnd().line };
      }
    }
    if (this.is('(')) args = this.args();
    if (this.is('{')) init = this.objectInit();
    if (!args && !init) throw new CompileError('CS1526', 'A new expression requires an argument list or (), [], or {} after type', this.tok, 'Put () after the name of the type.');
    return { k: 'new', type, args: args ?? [], init, ...at, endLine: this.prevEnd().line };
  }
  typeNoArray() { const t = this.tok; let n = this.name(); while (this.is('.') && this.peek().t === 'id') { this.i++; n = this.name(); } const node = { k: 'type', name: n.v, args: [], line: t.line, col: t.col }; if (this.is('<')) { this.i++; do node.args.push(this.type()); while (this.eat(',')); if (!this.eat('>')) throw new CompileError('CS1003', "Syntax error, '>' expected", this.tok); } return node; }
  objectInit() {
    const at = this.need('{'), items = [];
    while (!this.is('}')) {
      if (this.is('[')) { this.i++; const key = this.expr(); this.need(']'); if (!this.eat('=')) throw new CompileError('CS1003', "Syntax error, '=' expected", this.tok); items.push({ kind: 'index', key, value: this.is('{') ? this.objectInit() : this.expr() }); }
      else if (this.tok.t === 'id' && this.peek().v === '=') { const n = this.name(); this.i++; items.push({ kind: 'member', name: n.v, at: n, value: this.is('{') ? this.objectInit() : this.expr() }); }
      else if (this.is('{')) { this.i++; const pair = [this.expr()]; while (this.eat(',')) pair.push(this.expr()); this.need('}'); items.push({ kind: 'add', values: pair }); }
      else if (this.tok.t === 'id' && this.peek().v === ':') { this.i++; throw new CompileError('CS1003', "Syntax error, '=' expected", this.tok, 'Between { and } an equal sign gives a field its value.'); }
      else { const from = this.tok, e = this.expr(); if (items.some(x => x.kind === 'member') && (this.is(',') || this.is('}'))) throw new CompileError('CS0747', 'Invalid initializer member declarator', from, 'Each entry needs a name and a value: Name = value.'); items.push({ kind: 'add', values: [e] }); }
      if (this.is(';')) throw new CompileError('CS1003', "Syntax error, ',' expected", this.here(), 'Between { and } commas separate the entries.'); if (!this.more('}')) break;
    }
    this.need('}'); return { k: 'init', items, line: at.line, col: at.col };
  }
  args() {
    this.need('('); const list = [];
    if (!this.is(')')) do {
      let name = null; if (this.tok.t === 'id' && this.peek().v === ':' ) { name = this.tok; this.i += 2; }
      if (this.is('in')) this.i++; if (this.is('out') || this.is('ref')) throw new CompileError('LAB03', `The lab does not run ${this.tok.v} arguments.`, this.tok);
      list.push({ name: name?.v ?? null, at: name ?? this.tok, e: this.expr() });
    } while (this.more(')'));
    this.need(')'); return list;
  }
  postfix(e) {
    for (;;) {
      const t = this.tok, base = { line: e.line, col: e.col };
      if (this.is('.')) { this.i++; const n = this.name(); let targs = null; if (this.is('<')) { const save = this.i; this.i++; const a = []; let ok = true; for (;;) { const ty = this.tryType(); if (!ty) { ok = false; break; } a.push(ty); if (!this.eat(',')) break; } if (ok && this.is('>') && this.peek().v === '(') { this.i++; targs = a; } else this.i = save; } e = { k: 'member', e, name: n.v, at: n, targs, ...base, endLine: n.end.line }; }
      else if (this.is('?.')) { this.i++; const n = this.name(); e = { k: 'member', e, name: n.v, at: n, maybe: true, ...base, endLine: n.end.line }; }
      else if (this.is('(')) { const args = this.args(); e = { k: 'call', f: e, args, ...base, at: e.at ?? base, endLine: this.prevEnd().line }; }
      else if (this.is('[')) {
        this.i++; const range = () => { const s = this.tok; if (this.is('..')) { this.i++; return { k: 'range', from: null, to: this.is(']') ? null : this.expr(), line: s.line, col: s.col }; } const a = this.expr(); if (this.eat('..')) return { k: 'range', from: a, to: this.is(']') ? null : this.expr(), line: a.line, col: a.col }; return a; };
        const index = range(); this.need(']'); e = { k: 'index', e, index, ...base, endLine: this.prevEnd().line };
      }
      else if ((this.is('++') || this.is('--'))) { this.i++; e = { k: 'incdec', op: t.v, prefix: false, e, ...base, endLine: t.end.line }; }
      else if (this.is('!') && !(this.peek().v === '=' && this.adjacent(t, this.peek()))) { this.i++; e = { k: 'notNull', e, ...base, endLine: t.end.line }; }
      else return e;
    }
  }
}
