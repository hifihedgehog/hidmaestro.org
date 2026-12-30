// Runs the steps of a program on a clock of its own. The clock counts in units of 100 ns, as Windows does,
// so a run gives the same numbers every time, in the page, in the quiz maker and in the tests.

import { RunError, format, itemOf } from './types.mjs';

export const MS = 10000, SECOND = 10000000, WINDOWS_TICK = 156250;      // 15.625 ms

/** An object of a class, struct or record that the program declares. */
export class CsObject {
  constructor(u) { this.u = u; this.f = {}; }
  copy() { const o = new CsObject(this.u); for (const k in this.f) { const v = this.f[k]; o.f[k] = v instanceof CsObject && v.u.type.struct ? v.copy() : v && v.isStruct ? v.copy() : v; } return o; }
  same(o) { if (!(o instanceof CsObject) || o.u !== this.u) return false; return Object.keys(this.f).every(k => { const a = this.f[k], b = o.f[k]; return a === b || a instanceof CsObject && a.u.type.record && a.same(b); }); }
  toText() {
    const own = this.u.items.get('ToString'); if (own?.kind === 'method') return runNow(own.list[0].fn(null, this));
    if (!this.u.type.record) return this.u.name;
    const shown = [...this.u.fields.filter(f => f.record), ...this.u.also ?? []]; return `${this.u.name} { ${shown.map(f => `${f.name} = ${format(f.get ? runNow(f.get.get(null, this)) : this.f[f.name], f.type)}`).join(', ')} }`.replace('{  }', '{ }');
  }
}
/** Runs a piece of a program to its end, without a pause in between. */
export function runNow(g) { for (let i = 0; i < 1e6; i++) { const r = g.next(); if (r.done) return r.value; } throw new RunError('LabLimit', 'This function takes too long here.'); }
/** Calls a function that a variable holds. */
export function* invoke(d, args) { return d.g ? yield* d.call(...args) : d.call(...args); }

class Task {
  constructor(vm, code, name, frame, back) { this.id = ++vm.count; this.code = code; this.name = name; this.wake = vm.now; this.turn = ++vm.turns; this.back = back; this.frame = frame; this.deep = 0; this.line = 0; this.done = false; this.waits = null; this.after = null; this.ready = false; }
}

export class Machine {
  /**
   * `ticks`: a nap ends on a tick of Windows' clock, 64 of them in a second, as on a PC.
   * `io`: what the page does with the program's output: write, submit, raw, created, disposed, clear, place.
   */
  constructor({ ticks = true, seed = 20261229, io = {}, args = [], profiles = [] } = {}) { this.ticks = ticks; this.seed = seed; this.io = io; this.args = args; this.profiles = profiles; this.reset(); }

  reset() {
    this.now = 0; this.count = 0; this.turns = 0; this.steps = 0; this.still = 0; this.tasks = []; this.current = null; this.main = null; this.frame = null; this.deep = 0; this.line = 0;
    this.left = 0; this.keys = []; this.lines = []; this.locks = new Map(); this.queues = new Map(); this.pads = []; this.failed = null; this.ended = false; this.why = ''; this.focus = null; this.marked = null; this.used = false; this.stop = false; this.rng = mulberry(this.seed); this.later = [];
  }

  /** Starts a thread. `back` marks one that ends with the program. */
  spawn(code, name, frame = null, back = false) { const t = new Task(this, code, name, frame, back); this.tasks.push(t); this.main ??= t; return t; }

  /** Every statement asks here first. True means: let others have a turn, or stop for the step mode. */
  due(line, fr) { this.line = line; this.frame = fr; this.steps++; if (--this.left > 0) return false; this.why = 'due'; return true; }

  /** Between the read and the write of x++ another thread can have its turn, as on a PC. */
  split() { if (this.tasks.length < 2 || this.steppedNow(this.current) || --this.left > 0) return false; this.why = 'due'; return true; }
  /** The program waits. It gets its next turn at the time `wake`. */
  wait(wake) { this.current.wake = wake; this.why = 'wait'; }
  /** The program waits until someone calls `release` with the same thing. */
  hold(thing) { this.current.waits = thing; this.why = 'hold'; }
  release(thing) { for (const t of this.tasks) if (t.waits === thing) { t.waits = null; t.wake = this.now; t.turn = ++this.turns; } }
  /** When a nap of so many milliseconds ends. */
  napEnd(ms) { const end = this.now + Math.round(ms * MS); return this.ticks && ms > 0 ? Math.ceil(end / WINDOWS_TICK) * WINDOWS_TICK : end; }
  /** A call that takes a moment, such as reading the clock. */
  spend(units) { this.now += units; }

  enter(o) { const l = this.locks.get(o); if (!l) { this.locks.set(o, { by: this.current, n: 1 }); return true; } if (l.by === this.current) { l.n++; return true; } this.hold(o); return false; }
  leave(o) { const l = this.locks.get(o); if (!l || l.by !== this.current) return; if (--l.n === 0) { this.locks.delete(o); this.release(o); } }

  /** Runs a function of the program for an event. Events of one sender run one after the other. */
  post(sender, make, name) { let q = this.queues.get(sender); if (!q) this.queues.set(sender, q = { list: [], busy: false }); q.list.push({ make, name }); this.pump(q); }
  pump(q) { if (q.busy || !q.list.length) return; q.busy = true; const { make, name } = q.list.shift(); const t = this.spawn(make(), name, null, true); t.after = () => { q.busy = false; this.pump(q); }; }

  /** The person at the keyboard. */
  press(key) { this.keys.push(key); this.release('key'); }
  type(line) { this.lines.push(line); this.release('line'); }
  /** Something that happens at a time of its own, such as a message from the page in a test. */
  at(time, what) { this.later.push({ time, what }); this.later.sort((a, b) => a.time - b.time); }

  next(until) {
    let best = null; for (const t of this.tasks) if (!t.waits && t.wake <= until && (!best || t.wake < best.wake || t.wake === best.wake && t.turn < best.turn)) best = t;
    return best;
  }

  /**
   * Runs up to the time `until` (in units of 100 ns), or for so many statements.
   * Returns 'end' (the program is over), 'fail', 'wait' (all threads sleep past `until`), 'input' (only a key helps),
   * 'busy' (the statements are used up) or 'step' (step mode reached the next line).
   */
  run(until = Infinity, budget = 200000) {
    if (this.ended) return this.failed ? 'fail' : 'end'; const stopAt = this.steps + budget; this.marked = null;
    for (;;) {
      if (!this.tasks.some(t => !t.back)) return this.finish();
      const t = this.next(until), l = this.later[0];
      if (l && l.time <= until && (!t || l.time <= Math.max(t.wake, this.now))) { this.later.shift(); if (l.time > this.now) this.moved(l.time); l.what(this); continue; }
      if (!t) { if (until !== Infinity && until > this.now) this.moved(until); return this.tasks.some(t => !t.waits) || this.later.length ? 'wait' : 'input'; }
      if (t.wake > this.now) this.moved(t.wake);
      if (this.now > until) return 'wait';
      const own = this.steppedNow(t); if (own && this.used && t.ready) { this.line = t.line; this.marked = t; return 'step'; }
      const others = this.tasks.length > 1, was = this.now, from = this.steps; if (own) this.used = true; this.left = own ? 1 : Math.max(1, Math.min(others ? 1 + Math.floor(this.rng() * 40) : budget, stopAt - this.steps));
      this.current = t; this.frame = t.frame; this.deep = t.deep; this.why = 'due'; let r;
      try { r = t.code.next(); } catch (e) { if (!(e instanceof RunError)) throw e; e.line ??= this.line; e.task = t.name; this.failed = e; this.tasks = []; this.ended = true; this.current = null; return 'fail'; }
      t.frame = this.frame; t.deep = this.deep; t.line = this.line; t.ready = this.why === 'due'; this.current = null; if (this.now !== was) this.still = 0; else this.still += this.steps - from;
      if (r.done) { this.tasks.splice(this.tasks.indexOf(t), 1); t.done = true; this.release(t); t.after?.(); if (this.stop) return this.finish(); continue; }
      if (this.stop) return this.finish(); if (this.why === 'due') { t.wake = this.now; t.turn = ++this.turns; }
      if (this.steps >= stopAt) return 'busy';
    }
  }
  moved(time) { this.now = time; this.still = 0; }
  finish() { this.ended = true; this.tasks = []; for (const p of [...this.pads]) this.dispose(p); return this.failed ? 'fail' : 'end'; }
  /**
   * Runs one line of the main thread and stops before its next one. Everything else goes on beside it.
   * While the main thread waits, for a key or for another thread, the lines of the others count. `line` is the one that runs next, `marked` its thread.
   */
  step(budget = 200000) { this.focus = this.main; this.used = false; const r = this.run(Infinity, budget); this.focus = null; return r; }
  steppedNow(t) { const f = this.focus; return !!f && (f === t || f.done || !!f.waits); }
  dispose(o) { if (o && o.dispose) o.dispose(this); }

  /** The names and values that the running line can see, for the page. */
  view(task = this.marked ?? this.main) {
    const out = [], seen = new Set(); let fr = task?.frame; if (fr?.caught) fr = task.frame;
    for (; fr; fr = fr.up) for (const s of fr.fn?.names ?? []) { const c = fr.v[s.slot]; if (!c || s.kind === 'func' || s.constant !== undefined || s === this.program?.args && !c.x.length || seen.has(s.name) || s.name.startsWith('_')) continue; seen.add(s.name); out.push({ name: s.name, type: s.type.s, place: fr.fn.name, text: c.x === undefined ? '' : shown(c.x, s.type) }); }
    return out;
  }
}
/** A value as a line of the list of variables: short, and with quotes where the program would write them. */
export function shown(v, t) {
  if (v === null || v === undefined) return 'null'; if (t.s === 'string') return `"${v}"`; if (t.s === 'char') return `'${String.fromCharCode(v)}'`; if (t.s === 'float' || t.s === 'double') return format(v, t, Number.isFinite(v) && Math.abs(v) < 1e6 && !Number.isInteger(v) ? '0.######' : undefined);
  if (Array.isArray(v)) { const of = itemOf(t) ?? t.args?.[0]; if (t.name === 'IGrouping') return `${shown(v.Key, t.args[0])}: ${v.length} item${v.length === 1 ? '' : 's'}`; const a = v.slice(0, 8).map(x => shown(x, of)); return `[${a.join(', ')}${v.length > 8 ? ', ...' : ''}]${v.length > 8 ? ` ${v.length} items` : ''}`; }
  if (v.m instanceof Map) { const a = [...v.m].slice(0, 6).map(([k, x]) => `${format(k, t.args[0])}: ${shown(x, t.args[1])}`); return `{${a.join(', ')}${v.m.size > 6 ? ', ...' : ''}}`; }
  if (v instanceof CsObject) return v.toText(); return format(v, t);
}
/** A small random number maker with a seed, so that a run can be repeated. */
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
