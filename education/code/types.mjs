// The types of C# as the lab knows them, how one turns into another, and how a value is written as text.

import { parseType, CompileError } from './parse.mjs';
import { write, BadFormat } from './numbers.mjs';

const NUM = ['sbyte', 'byte', 'short', 'ushort', 'int', 'uint', 'long', 'ulong', 'float', 'double'];
const pool = new Map();
const mk = t => { const old = pool.get(t.s); if (old) return old; pool.set(t.s, t); return t; };
export const T = Object.fromEntries([...NUM.map(s => [s, mk({ s, k: 'num' })]), ...['bool', 'char', 'string', 'void', 'object', 'null'].map(s => [s, mk({ s, k: s })])]);
export const arr = of => mk({ s: of.s + '[]', k: 'array', of });
export const gen = (name, ...args) => mk({ s: `${name}<${args.map(a => a.s).join(', ')}>`, k: 'gen', name, args });
export const nullable = of => isValue(of) ? mk({ s: of.s + '?', k: 'nullable', of }) : of;
export const typeVar = name => mk({ s: '\u0000' + name, k: 'var', name });
export const isNum = t => t.k === 'num';
export const isInt = t => t.k === 'num' && t !== T.float && t !== T.double;
export const isValue = t => t.k === 'num' || t.k === 'bool' || t.k === 'char' || t.k === 'enum' || t.k === 'nullable' || (t.k === 'cls' && t.struct);
export const isFunc = t => t.k === 'gen' && (t.name === 'Func' || t.name === 'Action' || t.name === 'Predicate') || t.k === 'cls' && t.s === 'Action';
export const Action0 = mk({ s: 'Action', k: 'cls', name: 'Action' });

/** The inputs and the result of a function type. */
export function funcOf(t) {
  if (t === Action0) return { ins: [], out: T.void };
  if (t.name === 'Action') return { ins: t.args, out: T.void };
  if (t.name === 'Predicate') return { ins: t.args, out: T.bool };
  return { ins: t.args.slice(0, -1), out: t.args[t.args.length - 1] };
}

const RANGE = { sbyte: [-128, 127], byte: [0, 255], short: [-32768, 32767], ushort: [0, 65535], int: [-2147483648, 2147483647], uint: [0, 4294967295], long: [-9223372036854775808, 9223372036854775807], ulong: [0, 18446744073709551615], char: [0, 65535] };
const WIDER = { sbyte: ['short', 'int', 'long', 'float', 'double'], byte: ['short', 'ushort', 'int', 'uint', 'long', 'ulong', 'float', 'double'], short: ['int', 'long', 'float', 'double'], ushort: ['int', 'uint', 'long', 'ulong', 'float', 'double'], int: ['long', 'float', 'double'], uint: ['long', 'ulong', 'float', 'double'], long: ['float', 'double'], ulong: ['float', 'double'], char: ['ushort', 'int', 'uint', 'long', 'ulong', 'float', 'double'], float: ['double'], double: [] };
export const inRange = (v, t) => { const r = RANGE[t.s]; return !!r && v >= r[0] && v <= r[1]; };

export class RunError extends Error {
  constructor(type, message, hint) { super(message); this.name = 'RunError'; this.type = type; this.hint = hint ?? ''; }
  toText() { return `${this.type}: ${this.message}`; }
}
const tooLong = () => new RunError('LabLimit', 'The lab counts with whole numbers up to 9,007,199,254,740,991.', 'A PC goes further.');

/** Cuts a whole number to the size of its type, as the processor does. */
export const wrap = {
  int: x => x | 0, uint: x => x >>> 0, byte: x => x & 255, sbyte: x => x << 24 >> 24, short: x => x << 16 >> 16, ushort: x => x & 65535, char: x => x & 65535,
  long: x => { if (!Number.isSafeInteger(x)) throw tooLong(); return x; }, ulong: x => { if (!Number.isSafeInteger(x)) throw tooLong(); return x < 0 ? (() => { throw tooLong(); })() : x; },
  float: Math.fround, double: x => x,
};

/** From a number of one type to another with a cast. A real number loses what is behind the point. */
export function castNum(from, to) {
  const real = from === T.float || from === T.double;
  if (to === T.double) return x => x;
  if (to === T.float) return Math.fround;
  if (!real) return to === T.long || to === T.ulong ? wrap[to.s] : x => wrap[to.s](Math.abs(x) > 4294967295 ? Number(BigInt.asIntN(32, BigInt(x))) : x);
  const [lo, hi] = RANGE[to.s === 'long' || to.s === 'ulong' || to.s === 'uint' ? to.s : 'int'];
  return x => { const v = Number.isNaN(x) ? 0 : Math.min(hi, Math.max(lo, Math.trunc(x))) + 0; return wrap[to.s](v === 0 ? 0 : v); };
}

const LISTLIKE = new Set(['IEnumerable', 'IReadOnlyList', 'IList', 'ReadOnlySpan', 'Span', 'ReadOnlyMemory', 'ICollection', 'IReadOnlyCollection']);
const SEQ = new Set(['List', 'IEnumerable', 'IReadOnlyList', 'IGrouping', 'IOrderedEnumerable', 'IList', 'HashSet', 'ReadOnlySpan', 'Span', 'ICollection']);
/** What a list, an array or a text is made of, or null. */
export function itemOf(t) {
  if (t.k === 'array') return t.of; if (t === T.string) return T.char;
  if (t.k === 'gen' && t.name === 'IGrouping') return t.args[1];
  if (t.k === 'gen' && t.name === 'Dictionary') return gen('KeyValuePair', ...t.args);
  return t.k === 'gen' && SEQ.has(t.name) ? t.args[0] : null;
}

/** How a value of one type becomes another without a cast: 0 the same, then ever further, or -1. */
export function distance(from, to, constant) {
  if (from === to) return 0;
  if (to === T.object) return from === T.void ? -1 : 20;
  if (from === T.null) return isValue(to) && to.k !== 'nullable' ? -1 : 1;
  if (to.k === 'nullable') { const d = distance(from.k === 'nullable' ? from.of : from, to.of, constant); return d < 0 ? -1 : d + 1; }
  if ((from.k === 'num' || from === T.char) && to.k === 'num') {
    const i = (WIDER[from.s] ?? []).indexOf(to.s); if (i >= 0) return 2 + i;
    if (constant !== undefined && from === T.int && isInt(to) && inRange(constant, to)) return 3;
    if (constant !== undefined && from === T.long && to === T.ulong && constant >= 0) return 3;
    return -1;
  }
  if (to.k === 'enum' && from === T.int && constant === 0) return 4;
  if (to.k === 'gen' && LISTLIKE.has(to.name)) { const it = from === T.string && to.name !== 'IEnumerable' && to.name !== 'ReadOnlySpan' ? null : itemOf(from); if (it && it === to.args[0] && !(from.k === 'gen' && from.name === 'IEnumerable')) return 5; if (it && from.k === 'gen' && to.name === 'IEnumerable' && it === to.args[0]) return 5; }
  if (to.k === 'cls' && to.name === 'IDisposable' && from.k === 'cls') return 6;
  if (to.k === 'cls' && to.name === 'Exception' && from.k === 'cls' && /Exception$/.test(from.name)) return 6;
  return -1;
}
/** The change of the value itself that goes with it. */
export function convert(from, to) {
  if (to.k === 'nullable') to = to.of;
  return to === T.float && from !== T.float ? Math.fround : null;
}

// Text

const pad = (s, n) => { while (s.length < n) s = '0' + s; return s; };

const CLR = { sbyte: 'SByte', byte: 'Byte', short: 'Int16', ushort: 'UInt16', int: 'Int32', uint: 'UInt32', long: 'Int64', ulong: 'UInt64', float: 'Single', double: 'Double', bool: 'Boolean', char: 'Char', string: 'String', object: 'Object' };
/** The full name that .NET gives a type, such as System.Int32. */
export function clrName(t) {
  if (CLR[t.s]) return 'System.' + CLR[t.s]; if (t.k === 'array') return clrName(t.of) + '[]'; if (t.k === 'nullable') return clrName(t.of);
  if (t.k === 'gen') return `${t.name === 'Func' || t.name === 'Action' ? 'System.' : 'System.Collections.Generic.'}${t.name}\`${t.args.length}[${t.args.map(clrName).join(',')}]`;
  return t.full ?? t.name ?? t.s;
}
/** The name of a type with its namespace, as it stands in some of the compiler's messages. */
export function fullName(t) {
  if (t.k === 'array') return fullName(t.of) + '[]'; if (t.k === 'nullable') return fullName(t.of) + '?'; if (t.k === 'enum' || t.k === 'cls') return t.full ?? t.s;
  if (t.k === 'gen') return `${t.name === 'Func' || t.name === 'Action' || t.name === 'Predicate' ? 'System.' : 'System.Collections.Generic.'}${t.name}<${t.args.map(fullName).join(', ')}>`; return t === Action0 ? 'System.Action' : t.s;
}
export function format(v, t, f) {
  if (v === null || v === undefined) return ''; if (typeof v === 'string') return v; if (v.box) return format(v.v, v.box, f);
  if (t.k === 'nullable') return format(v, t.of, f);
  if (t.k === 'enum') return enumText(v, t, f);
  if (t === T.bool) return v ? 'True' : 'False';
  if (t === T.char) return String.fromCharCode(v);
  if (t === T.string) return v;
  if (t.k !== 'num') return typeof v === 'object' && v.toText ? v.toText(f) : t.text ? t.text(v) : t.name === 'KeyValuePair' ? `[${format(v.Key, t.args[0])}, ${format(v.Value, t.args[1])}]` : clrName(t);
  const bits = { sbyte: 8, byte: 8, short: 16, ushort: 16, int: 32, uint: 32, long: 64, ulong: 64 }[t.s];
  try { return write(v, t === T.double ? 64 : t === T.float ? 32 : 0, f, bits); } catch (e) { if (e instanceof BadFormat) throw new RunError('System.FormatException', 'Format specifier was invalid.', e.message); throw e; }
}
function enumText(v, t, f) {
  if (f && /^[dD]$/.test(f)) return String(v); if (f && /^[xX]$/.test(f)) return pad(v.toString(16).toUpperCase(), 8);
  if (t.shown?.[v]) return t.shown[v]; for (const [n, x] of t.members) if (x === v) return n;
  if (t.flags && v !== 0) {
    const parts = []; let left = v; const list = [...t.members].filter(m => m[1] !== 0).sort((a, b) => (b[1] >>> 0) - (a[1] >>> 0)), seen = new Set();
    for (const [n, x] of list) if (!seen.has(x) && (left & x) === x) { seen.add(x); left &= ~x; parts.unshift(t.shown?.[x] ?? n); }
    if (left === 0) return parts.join(', ');
  }
  return String(v);
}

/** The type that a written type means. `find` looks up names the program or the library declares. */
export function resolve(node, find) {
  let t;
  if (node.name === '[]') t = arr(resolve(node.args[0], find));
  else if (node.name in T && node.name !== 'null') t = T[node.name];
  else {
    const known = find(node.name, node.args.length);
    if (!known) {
      const near = { String: 'string', Int: 'int', Double: 'double', Bool: 'bool', Boolean: 'bool', integer: 'int', number: 'double', boolean: 'bool', str: 'string' }[node.name];
      throw new CompileError('CS0246', `The type or namespace name '${node.name}' could not be found (are you missing a using directive or an assembly reference?)`, node, near ? `C# writes ${near}.` : 'Check the spelling. Capital letters count.');
    }
    if (known.typeVar) t = known.typeVar;
    else if (known.generic) { if (node.args.length !== known.generic && known.generic > 0) throw new CompileError('CS0305', `Using the generic type '${node.name}<T>' requires ${known.generic} type arguments`, node); t = gen(node.name, ...node.args.map(a => resolve(a, find))); }
    else t = known.type;
  }
  return node.nullable ? nullable(t) : t;
}
export const typeFrom = (text, find) => resolve(parseType(text), find);
/** Puts real types in the place of the letters of a generic type. */
export function fill(t, map) {
  if (t.k === 'var') return map[t.name] ?? t; if (t.k === 'array') return arr(fill(t.of, map)); if (t.k === 'nullable') return nullable(fill(t.of, map));
  return t.k === 'gen' ? gen(t.name, ...t.args.map(a => fill(a, map))) : t;
}
export const hasVar = t => t.k === 'var' || (t.k === 'array' || t.k === 'nullable') && hasVar(t.of) || t.k === 'gen' && t.args.some(hasVar);
/** Finds what the letters of a generic type stand for, from a real type. */
export function unify(want, have, map) {
  if (want.k === 'var') { if (!map[want.name]) map[want.name] = have; return; }
  if (want.k === 'array' && have.k === 'array') return unify(want.of, have.of, map);
  if (want.k === 'gen') { if (have.k === 'gen' && have.name === want.name) return want.args.forEach((a, i) => unify(a, have.args[i], map)); const it = itemOf(have); if (it && want.args.length === 1) unify(want.args[0], it, map); }
}
