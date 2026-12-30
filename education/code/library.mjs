// How the lab describes the types a program can use. host.mjs fills it.

import { CompileError, lex } from './parse.mjs';
import { T, arr, gen, typeVar, typeFrom, Action0 } from './types.mjs';

/** One type a program can name, with what belongs to the type and what belongs to each object. */
export class Library {
  constructor() { this.types = new Map(); this.funcs = new Map(); for (const [n, g] of Object.entries({ List: 1, Dictionary: 2, IEnumerable: 1, IReadOnlyList: 1, IReadOnlyCollection: 1, ICollection: 1, IList: 1, IReadOnlyDictionary: 2, IGrouping: 2, IOrderedEnumerable: 1, KeyValuePair: 2, ReadOnlySpan: 1, Span: 1, ReadOnlyMemory: 1, Func: -1, Predicate: 1 })) this.types.set(n, { name: n, generic: g, statics: new Map(), items: new Map(), ctors: [] }); this.types.set('Action', { name: 'Action', generic: -1, type: Action0, statics: new Map(), items: new Map(), ctors: [] }); }

  find(name, args = 0) { const k = this.types.get(name); if (!k) return null; if (name === 'Action') return args ? { generic: -1 } : { type: Action0 }; return k.generic ? { generic: k.generic, def: k } : { type: k.type, def: k }; }

  enumeration(name, members, { flags = false, under = T.int, shown = null, full = (/^HM/.test(name) ? 'HIDMaestro.' : 'System.') + name } = {}) {
    const type = Object.freeze({ s: name, k: 'enum', name, members: new Map(Object.entries(members)), flags, under, shown, full });
    this.types.set(name, { name, type, statics: new Map([...type.members].map(([n, v]) => [n, { kind: 'const', type, v }])), items: new Map(), ctors: [] }); return type;
  }

  /** Lines such as "static double Sin(double a)", "int Length", "string Name { get; set; }", "new(int seed)". `more`: a PC has further forms of these functions, so the words about a missing value are other ones. */
  add(name, text, impl = {}, { struct = false, generic = 0, letters = [], copy = null, full = null, more = false } = {}) {
    let def = this.types.get(name);
    if (!def) { const type = name in T ? T[name] : generic ? null : { s: name, k: 'cls', name, struct, copy, full: full ?? 'System.' + name }; def = { name, type, generic, statics: new Map(), items: new Map(), ctors: [] }; this.types.set(name, def); }
    const find = (n, a) => letters.includes(n) || def.method?.includes(n) ? { typeVar: typeVar(n) } : n === name && def.type ? { type: def.type } : this.find(n, a);
    for (const raw of text.split('\n')) {
      let line = raw.trim().replace(/;$/, ''); if (!line || line.startsWith('//')) continue;
      const isStatic = line.startsWith('static '); if (isStatic) line = line.slice(7);
      const isConst = line.startsWith('const '); if (isConst) line = line.slice(6);
      const isEvent = line.startsWith('event '); if (isEvent) line = line.slice(6);
      if (line.startsWith('new(')) { const i = def.ctors.length; def.ctors.push({ ...this.signature(line.slice(3), find), fn: impl['new#' + i] ?? impl.new }); continue; }
      const open = line.indexOf('('), prop = open < 0 || (line.indexOf('{') >= 0 && line.indexOf('{') < open);
      if (prop) {
        const m = /^(.*?)\s+(\w+)\s*(\{.*\})?$/.exec(line), type = typeFrom(m[1], find), w = impl[m[2]], to = isStatic || isConst ? def.statics : def.items;
        if (w === undefined) throw new Error(`${name}.${m[2]} has no code`);
        to.set(m[2], isConst ? { kind: 'const', type, v: w } : isEvent ? { kind: 'event', type, add: w } : { kind: 'prop', type, get: typeof w === 'function' ? w : w.get, set: /set|init/.test(m[3] ?? '') ? w.set : null }); continue;
      }
      const m = /^(.*?)\s+(\w+)(?:<([\w, ]+)>)?$/.exec(line.slice(0, open)); def.method = m[3] ? m[3].split(',').map(s => s.trim()) : [];
      const to = isStatic ? def.statics : def.items, old = to.get(m[2]), n = old ? old.list.length : 0, fn = impl[`${m[2]}#${n}`] ?? impl[m[2]];
      if (!fn) throw new Error(`${name}.${m[2]} has no code`);
      const one = { ...this.signature(line.slice(open), find), ret: typeFrom(m[1], find), fn, gen: fn.constructor.name === 'GeneratorFunction', typed: !!fn.typed, vars: def.method, more };
      if (old) old.list.push(one); else to.set(m[2], { kind: 'method', name: m[2], list: [one] });
    }
    return def;
  }
  signature(text, find) {
    const inner = text.slice(1, text.lastIndexOf(')')), params = []; let depth = 0, start = 0; const cut = [];
    for (let i = 0; i <= inner.length; i++) { const c = inner[i]; if (c === '<' || c === '(' || c === '[') depth++; else if (c === '>' || c === ')' || c === ']') depth--; else if (i === inner.length || (c === ',' && depth === 0)) { cut.push(inner.slice(start, i)); start = i + 1; } }
    for (const p of cut) {
      if (!p.trim()) continue; const many = /^\s*params\s+/.test(p), m = /^\s*(?:params\s+)?(.*?)\s+(\w+)(?:\s*=\s*(.+))?$/.exec(p); const type = typeFrom(m[1], find); let def;
      if (m[3] !== undefined) { const k = lex(m[3].trim()); def = k[0].v === 'null' ? null : k[0].v === 'true' ? true : k[0].v === 'false' ? false : k[0].v === '-' ? -k[1].v : k[0].v; if (type === T.float) def = Math.fround(def); }
      params.push({ type, name: m[2], def, optional: m[3] !== undefined, many });
    }
    return { params };
  }
}
export const listOf = t => gen('List', t);
export { arr, CompileError };
