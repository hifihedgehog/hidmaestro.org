// Checks a program the way the C# compiler does and turns it into steps the machine can run.

import { parse, CompileError } from './parse.mjs';
import { T, arr, gen, nullable, clrName, isNum, isInt, isValue, isFunc, funcOf, Action0, distance, convert, castNum, wrap, inRange, itemOf, resolve, fill, hasVar, unify, format, fullName, RunError } from './types.mjs';
import { Machine, invoke, CsObject } from './machine.mjs';

const fail = (code, message, at, hint) => { throw new CompileError(code, message, at, hint); };
const list = a => a.map(p => p.s).join(', ');
const shape = (type, name, one) => `${type ? type + '.' : ''}${name}(${list(one.params.map(p => p.type))})`;

export class Program {
  constructor(source, library, options = {}) {
    this.lib = library; this.vm = new Machine(options); this.tree = parse(source); this.notes = this.tree.notes; this.user = new Map(); this.done = new Set();
    this.fn = null; this.scope = null; this.cls = null; this.loop = 0; this.breaks = []; this.threads = /\bnew\s+Thread\s*\(|\bThread\s+\w+\s*=\s*new\s*\(|\bOutputReceived\b/.test(source);
    this.vm.program = this; this.build();
  }
  find(name, n) { const u = this.user.get(name); return u ? { type: u.type } : this.lib.find(name, n); }
  type(node) { return resolve(node, (n, k) => this.find(n, k) ?? this.notType(n, node)); }
  onlyHook(m, type, name, at, hint) { fail(m.plain ? 'CS0070' : 'CS0079', `The event '${type}.${name}' can only appear on the left hand side of += or -=${m.plain ? ` (except when used from within the type '${type}')` : ''}`, at, hint); }
  /** A variable where a type belongs: new pad() in the place of new Pad(). */
  notType(name, node) {
    let here = !!this.fn && !!this.scope && !!this.lookup(name); for (let s = this.scope; s && !here; s = s.up) here = !!s.later?.has(name); if (!here) return null;
    const big = name[0].toUpperCase() + name.slice(1); fail('CS0118', `'${name}' is a variable but is used like a type`, node, this.find(big, 0) ? `Capital letters count. The type is ${big}, the variable is ${name}.` : `${name} is a variable here. A type belongs in this place.`);
  }

  build() {
    for (const d of this.tree.types) this.declareType(d);
    this.fn = { up: null, slots: 0, names: [], ret: T.void, name: '' }; this.top = this.fn; this.topNames = new Set(this.tree.stmts.flatMap(s => s.k === 'local' ? s.vars.map(v => v.name) : s.k === 'func' ? [s.name] : []));
    for (const d of this.tree.types) if (d.k === 'class') this.fillType(d);
    this.open(); this.args = this.declare('args', arr(T.string)); this.done.add(this.args);
    const main = this.block({ k: 'block', body: this.tree.stmts, line: 1, col: 1 }, true); this.close();
    for (const d of this.tree.types) if (d.k === 'class') this.typeBodies(d);
    this.main = main;
  }
  /** Starts over from the first line. */
  start() { const vm = this.vm; vm.reset(); for (const u of this.user.values()) if (u.initStatics) u.initStatics(); vm.root = { v: [], up: null, fn: this.top }; vm.root.v[this.args.slot] = { x: [...vm.args] }; vm.spawn(this.main.f(vm.root), 'main', vm.root); return vm; }

  // Types the program declares
  declareType(d) {
    if (this.user.has(d.name)) fail('CS0101', `The namespace '<global namespace>' already contains a definition for '${d.name}'`, d.at);
    if (d.k === 'enum') {
      const members = new Map(); let next = 0; const under = d.under ? this.type(d.under) : T.int;
      const type = { s: d.name, k: 'enum', name: d.name, members, flags: false, under }; const u = { name: d.name, type, statics: new Map(), items: new Map(), ctors: [] }; this.user.set(d.name, u);
      for (const m of d.members) { if (members.has(m.name)) fail('CS0102', `The type '${d.name}' already contains a definition for '${m.name}'`, m.at); if (m.value) { const e = this.ex(m.value, under); if (e.c === undefined) fail('CS0133', `The expression being assigned to '${d.name}.${m.name}' must be constant`, m.value); next = e.c; } members.set(m.name, next); u.statics.set(m.name, { kind: 'const', type, v: next }); next++; }
      return;
    }
    const struct = d.kind === 'struct', type = { s: d.name, k: 'cls', name: d.name, struct, user: true, record: d.kind === 'record', copy: struct ? o => o.copy() : null };
    this.user.set(d.name, { name: d.name, type, statics: new Map(), items: new Map(), ctors: [], fields: [], decl: d });
  }
  fillType(d) {
    const u = this.user.get(d.name), add = (to, name, m, at) => { if (u.statics.has(name) || u.items.has(name)) fail('CS0102', `The type '${d.name}' already contains a definition for '${name}'`, at); to.set(name, m); };
    if (d.params) {
      const params = d.params.map(p => ({ type: this.type(p.type), name: p.name, optional: !!p.def, node: p.def })); u.primary = params;
      u.ctors.push({ params, primary: true });
      if (d.kind === 'record') for (const p of params) { add(u.items, p.name, this.fieldProp(p.name, p.type, true), d.at); u.fields.push({ name: p.name, type: p.type, record: true }); }
      else for (const p of params) u.fields.push({ name: '\u0001' + p.name, type: p.type });
    }
    for (const m of d.members) {
      if (m.m === 'ctor') { u.ctors.push({ params: m.params.map(p => ({ type: this.type(p.type), name: p.name, optional: !!p.def, node: p.def })), body: m.body, at: m.at, access: m.access }); continue; }
      const type = this.type(m.type), to = m.isStatic ? u.statics : u.items;
      if (m.m === 'field') { add(to, m.name, m.isStatic ? this.staticProp(u, m.name, type) : { ...this.fieldProp(m.name, type, m.readOnly), auto: m.auto }, m.at); to.get(m.name).access = m.access; if (m.isStatic) (u.staticFields ??= []).push({ name: m.name, type, init: m.init, isConst: m.isConst }); else { u.fields.push({ name: m.name, type, init: m.init }); if (d.kind === 'record' && m.access === 'public') (u.also ??= []).push({ name: m.name, type }); } }
      else if (m.m === 'getter') { const g = { kind: 'prop', type, getBody: m, static: m.isStatic, access: m.access, auto: true }; add(to, m.name, g, m.at); if (d.kind === 'record' && !m.isStatic && m.access === 'public') (u.also ??= []).push({ name: m.name, type, get: g }); }
      else { const one = { params: m.params.map(p => ({ type: this.type(p.type), name: p.name, optional: !!p.def, node: p.def })), ret: type, vars: [], decl: m, user: true, static: m.isStatic }; const old = to.get(m.name); if (old) old.list.push(one); else add(to, m.name, { kind: 'method', name: m.name, list: [one], access: m.access }, m.at); }
    }
    if (!u.ctors.length || (d.kind === 'struct' && !u.ctors.some(c => !c.params.length))) u.ctors.push({ params: [], implicit: true });
  }
  fieldProp(name, type, readOnly) { return { kind: 'prop', type, get: (vm, o) => o.f[name], set: (vm, o, v) => { o.f[name] = v; }, readOnly }; }
  staticProp(u, name, type) { return { kind: 'prop', type, get: () => u.values[name], set: (vm, o, v) => { u.values[name] = v; } }; }
  typeBodies(d) {
    const u = this.user.get(d.name), save = [this.fn, this.scope, this.cls, this.done]; this.done = new Set(); this.scope = null; this.cls = u;
    const body = (params, node, ret, name, isStatic) => this.functionBody({ params, node, ret, name, up: null, isStatic });
    this.fn = { up: null, slots: 0, names: [], ret: T.void, name: d.name, inClass: true };
    const make = f => f.init ? this.to(this.ex(f.init, f.type), f.type, f.init) : null, inits = u.fields.map(f => {
      if (!f.init) return { ...f, v: null };
      const fn = { up: null, slots: 0, names: [], ret: f.type, name: f.name, inClass: true }, was = [this.fn, this.scope]; this.fn = fn; this.scope = { up: null, vars: new Map(), fn };
      if (u.primary && d.kind !== 'record') { /* the parameters are fields here */ } const e = make(f); [this.fn, this.scope] = was; return { ...f, v: e };
    });
    u.fresh = () => { const o = new CsObject(u); for (const f of inits) o.f[f.name] = zero(f.type); return o; };
    const fieldSteps = inits.filter(f => f.v);
    for (const c of u.ctors) {
      const run = c.body ? body(c.params, c.body, T.void, d.name) : null;
      c.fn = function* (vm, _, ...args) {
        const o = u.fresh(); if (c.primary) c.params.forEach((p, i) => { o.f[d.kind === 'record' ? p.name : '\u0001' + p.name] = args[i]; });
        for (const f of fieldSteps) { const fr = { v: [], up: null, self: o }; o.f[f.name] = f.v.g ? yield* f.v.f(fr) : f.v.f(fr); }
        if (run) yield* run(null, o, args); return o;
      }; c.gen = true;
    }
    for (const map of [u.items, u.statics]) for (const m of map.values()) {
      if (m.getBody) { const run = body([], m.getBody.body, m.type, m.getBody.name, m.static); m.get = function* (vm, o) { return yield* run(null, o, []); }; m.genGet = true; }
      if (m.kind === 'method') for (const one of m.list) if (one.user) { const run = body(one.params, one.decl.body, one.ret, one.decl.name, one.static); one.fn = function* (vm, o, ...args) { return yield* run(null, o, args); }; one.gen = true; }
    }
    const statics = (u.staticFields ?? []).map(f => ({ ...f, v: make(f) }));
    for (const f of statics) if (f.isConst) { if (f.v?.c === undefined) fail('CS0133', `The expression being assigned to '${d.name}.${f.name}' must be constant`, f.init); u.statics.set(f.name, { kind: 'const', type: f.type, v: f.v.c }); }
    u.initStatics = () => { u.values = {}; for (const f of statics) u.values[f.name] = f.v && !f.v.g ? f.v.f({ v: [], up: null }) : zero(f.type); };
    if (d.kind === 'struct') u.type.fresh = u.fresh; [this.fn, this.scope, this.cls, this.done] = save;
  }

  // Names
  open() { this.scope = { up: this.scope, vars: new Map(), fn: this.fn }; }
  close() { this.scope = this.scope.up; }
  declare(name, type, at, more = {}) {
    if (this.scope.vars.has(name)) fail(more.param ? 'CS0100' : 'CS0128', more.param ? `The parameter name '${name}' is a duplicate` : `A local variable or function named '${name}' is already defined in this scope`, at, `The name ${name} is taken. Pick another one, or leave out the type to change the first one.`);
    for (let s = this.scope.up; s && s.fn === this.fn; s = s.up) if (s.vars.has(name)) fail('CS0136', `A local or parameter named '${name}' cannot be declared in this scope because that name is used in an enclosing local scope to define a local or parameter`, at, `The name ${name} is already in use outside of these braces.`);
    const sym = { name, type, slot: this.fn.slots++, fn: this.fn, ...more }; this.fn.names.push(sym); this.scope.vars.set(name, sym); return sym;
  }
  lookup(name) { for (let s = this.scope; s; s = s.up) { const v = s.vars.get(name); if (v) return v; } return null; }
  depth(sym) { let n = 0; for (let f = this.fn; f && f !== sym.fn; f = f.up) n++; return n; }
  cell(sym) { const n = sym.slot; switch (this.depth(sym)) { case 0: return fr => fr.v[n]; case 1: return fr => fr.up.v[n]; case 2: return fr => fr.up.up.v[n]; default: { const d = this.depth(sym); return fr => { for (let i = 0; i < d; i++) fr = fr.up; return fr.v[n]; }; } } }

  // Statements. Each one becomes { f, g, line, ends }: g says that it can pause, ends that the line after it can be reached.
  block(node, top = false) {
    this.open(); const vm = this.vm;
    for (const s of node.body) if (s.k === 'func') { const f = this.declare(s.name, null, s.at, { kind: 'func', decl: s }); f.params = s.params.map(p => ({ type: this.type(p.type), name: p.name, optional: !!p.def, node: p.def })); f.ret = this.type(s.type); }
    for (const s of node.body) if (s.k === 'local') for (const v of s.vars) (this.scope.later ??= new Map()).set(v.name, v.at);
    const steps = [], frees = []; let ends = true;
    for (const s of node.body) {
      if (s.k === 'func') { this.function(this.scope.vars.get(s.name)); continue; }
      const c = this.statement(s); if (c) { steps.push(c); if (c.free) frees.push(c.free); if (!c.ends) ends = false; }
    }
    this.close(); const n = steps.length;
    const f = function* (fr) { for (let i = 0; i < n; i++) { const s = steps[i]; if (s.line && vm.due(s.line, fr)) yield; const r = s.g ? yield* s.f(fr) : s.f(fr); if (r) return r; } return 0; };
    if (!frees.length) return { f, g: true, line: top ? 0 : 0, ends };
    return { g: true, ends, line: 0, f: function* (fr) { try { return yield* f(fr); } finally { for (let i = frees.length - 1; i >= 0; i--) { const o = frees[i](fr)?.x; if (o) vm.dispose(o); } } } };
  }
  statement(s) {
    const vm = this.vm, line = s.line;
    switch (s.k) {
      case 'empty': return null;
      case 'comma': { const v = this.lookup(s.name) || this.scope.later?.has(s.name); if (v) fail('CS0118', `'${s.name}' is a variable but is used like a type`, s, s.next ? `A dot goes between them: ${s.name}.${s.next}` : 'The comma is in the wrong place.'); this.type({ k: 'type', ...s, nullable: false }); return null; }
      case 'block': { const save = this.done; const b = this.block(s); void save; return b; }
      case 'expr': { const e = this.ex(s.e, null, true); return { g: e.g, line, ends: true, f: e.g ? function* (fr) { yield* e.f(fr); return 0; } : fr => { e.f(fr); return 0; } }; }
      case 'local': return this.local(s);
      case 'if': {
        const c = this.cond(s.cond), before = new Set(this.done); const a = this.inner(s.then), afterA = this.done; this.done = new Set(before); const b = s.other ? this.inner(s.other) : null, afterB = this.done;
        this.done = !a.ends ? afterB : b && !b.ends ? afterA : new Set([...afterA].filter(x => afterB.has(x)));
        const ends = a.ends || (b ? b.ends : true), g = c.g || a.g || !!b?.g;
        if (!g) return { g, line, ends, f: fr => c.f(fr) ? a.f(fr) : b ? b.f(fr) : 0 };
        return { g, line, ends, f: function* (fr) { const x = (c.g ? yield* c.f(fr) : c.f(fr)) ? a : b; if (!x) return 0; if (x.line && vm.due(x.line, fr)) yield; return x.g ? yield* x.f(fr) : x.f(fr); } };
      }
      case 'while': case 'do': {
        const first = s.k === 'do'; let c = first ? null : this.cond(s.cond); const before = new Set(this.done); this.breaks.push(false); this.loop++; const b = this.inner(s.body); this.loop--; const broke = this.breaks.pop();
        if (first) c = this.cond(s.cond); const forever = c.c === true; if (!forever && !first) this.done = before;
        const cl = s.cond.line;
        return { g: true, line, ends: !forever || broke, f: function* (fr) {
          let go = first; for (;;) { if (!go) { if (!(c.g ? yield* c.f(fr) : c.f(fr))) return 0; } go = false; if (b.line && vm.due(b.line, fr)) yield; const r = b.g ? yield* b.f(fr) : b.f(fr); if (r === 1) return 0; if (r === 3) return 3; if (vm.due(cl, fr)) yield; }
        } };
      }
      case 'for': {
        this.open(); const init = s.init.map(x => this.statement(x)), c = s.cond ? this.cond(s.cond) : null, before = new Set(this.done); this.breaks.push(false); this.loop++; const b = this.inner(s.body); this.loop--; const broke = this.breaks.pop(), up = s.update.map(x => this.statement(x)); if (c && c.c !== true) this.done = before; this.close();
        const forever = !c || c.c === true;
        return { g: true, line, ends: !forever || broke, f: function* (fr) {
          for (const x of init) x.g ? yield* x.f(fr) : x.f(fr);
          for (;;) { if (c && !(c.g ? yield* c.f(fr) : c.f(fr))) return 0; if (b.line && vm.due(b.line, fr)) yield; const r = b.g ? yield* b.f(fr) : b.f(fr); if (r === 1) return 0; if (r === 3) return 3; if (vm.due(line, fr)) yield; for (const x of up) x.g ? yield* x.f(fr) : x.f(fr); }
        } };
      }
      case 'foreach': {
        const l = this.ex(s.list), item = itemOf(l.t); if (!item) fail('CS1579', `foreach statement cannot operate on variables of type '${l.t.s}' because '${l.t.s}' does not contain a public instance or extension definition for 'GetEnumerator'`, s.list, 'foreach goes through a list, an array or a text.');
        const type = s.type ? this.type(s.type) : item; if (s.type && distance(item, type) < 0 && !explicit(item, type)) fail('CS0030', `Cannot convert type '${item.s}' to '${type.s}'`, s.type); const conv = item !== type && isNum(type) ? castNum(item, type) : null;
        this.open(); const v = this.declare(s.name, type, s.nameAt, { fixed: 'foreach iteration variable' }); this.done.add(v); const before = new Set(this.done); this.breaks.push(false); this.loop++; const b = this.inner(s.body); this.loop--; this.breaks.pop(); this.done = before; this.close(); const n = v.slot, text = l.t === T.string, grows = l.t.k === 'gen' && l.t.name === 'List', dict = l.t.k === 'gen' && l.t.name === 'Dictionary';
        return { g: true, line, ends: true, f: function* (fr) {
          const src = l.g ? yield* l.f(fr) : l.f(fr); if (src === null) throw new RunError('System.NullReferenceException', 'Object reference not set to an instance of an object.', 'The list here is null. There is no list.');
          const items = dict ? src.pairs() : text ? [...src].map(c => c.charCodeAt(0)) : src, count = items.length;
          for (let i = 0; i < count; i++) { fr.v[n] = { x: conv ? conv(items[i]) : items[i] }; if (b.line && vm.due(b.line, fr)) yield; const r = b.g ? yield* b.f(fr) : b.f(fr); if (r === 1) return 0; if (r === 3) return 3; if (grows && items.length !== count) throw new RunError('System.InvalidOperationException', 'Collection was modified; enumeration operation may not execute.', 'The list changed while foreach went through it. Collect the changes first and make them after the loop.'); if (vm.due(line, fr)) yield; }
          return 0;
        } };
      }
      case 'break': if (!this.breaks.length) fail('CS0139', 'No enclosing loop out of which to break or continue', s, 'break works inside of a loop or a switch.'); this.breaks[this.breaks.length - 1] = true; return { g: false, line, ends: false, f: () => 1 };
      case 'continue': if (!this.loop) fail('CS0139', 'No enclosing loop out of which to break or continue', s, 'continue works inside of a loop.'); return { g: false, line, ends: false, f: () => 2 };
      case 'return': return this.returns(s);
      case 'switch': return this.switches(s);
      case 'throw': { const e = s.value ? this.ex(s.value) : null; return { g: true, line, ends: false, f: function* (fr) { const o = e ? e.g ? yield* e.f(fr) : e.f(fr) : fr.caught; throw o instanceof RunError ? o : new RunError(o?.name ?? 'System.Exception', o?.message ?? 'Exception of type \'System.Exception\' was thrown.'); } }; }
      case 'try': {
        const b = this.block(s.body), cs = s.catches.map(c => { this.open(); const type = c.type ? this.type(c.type) : null; let v = null; if (c.name) { v = this.declare(c.name, type, c.nameAt); this.done.add(v); } const body = this.block(c.body); this.close(); return { type, v, body }; }), l = s.last ? this.block(s.last) : null;
        return { g: true, line, ends: (b.ends || cs.some(c => c.body.ends)) && (!l || l.ends), f: function* (fr) {
          let r; try { r = yield* b.f(fr); } catch (e) { if (!(e instanceof RunError) || e.type === 'LabLimit') throw e; const c = cs.find(c => !c.type || c.type.name === 'Exception' || e.type.endsWith('.' + c.type.name) || e.type === c.type.name); if (!c) throw e; if (c.v) fr.v[c.v.slot] = { x: e }; fr.caught = e; r = yield* c.body.f(fr); } finally { if (l) yield* l.f(fr); } return r;
        } };
      }
      case 'lock': {
        const o = this.ex(s.value); if (isValue(o.t)) fail('CS0185', `'${o.t.s}' is not a reference type as required by the lock statement`, s.value, 'Lock an object: object gate = new();'); const b = this.inner(s.body);
        return { g: true, line, ends: b.ends, f: function* (fr) { const x = o.g ? yield* o.f(fr) : o.f(fr); if (x === null) throw new RunError('System.ArgumentNullException', 'Value cannot be null.'); while (!vm.enter(x)) yield; try { if (b.line && vm.due(b.line, fr)) yield; return b.g ? yield* b.f(fr) : b.f(fr); } finally { vm.leave(x); } } };
      }
      case 'func': return null;
    }
    fail('LAB10', 'The lab does not run this statement.', s);
  }
  inner(s) { const c = this.statement(s); return c ?? { f: () => 0, g: false, line: 0, ends: true }; }
  cond(node) {
    if (node.k === 'lambda') fail('CS1660', "Cannot convert lambda expression to type 'bool' because it is not a delegate type", node.arrow, 'Greater or equal is written >= and less or equal <=.'); const e = this.ex(node); if (e.t === T.bool) return e;
    if (node.k === 'assign') fail('CS0029', `Cannot implicitly convert type '${e.t.s}' to 'bool'`, node, 'One equal sign stores a value. Two of them compare: ==');
    fail(explicit(e.t, T.bool) ? 'CS0266' : 'CS0029', `Cannot implicitly convert type '${e.t.s}' to 'bool'`, node, 'A question belongs between these parentheses, one that is true or false.');
  }
  local(s) {
    const steps = [], given = s.type ? this.type(s.type) : null; if (given === T.void) fail('CS1547', "Keyword 'void' cannot be used in this context", s.type);
    if (!given && s.vars.length > 1) fail('CS0819', 'Implicitly-typed variables cannot have multiple declarators', s.vars[1].at); let free = null;
    for (const v of s.vars) {
      if (!v.init) { if (!given) fail('CS0818', 'Implicitly-typed variables must be initialized', v.at, `var takes its type from the value. Write one: var ${v.name} = 0;`); if (s.isConst) fail('CS0145', 'A const field requires a value to be provided', v.at); const sym = this.declare(v.name, given, v.at), n = sym.slot; this.scope.later?.delete(v.name); steps.push({ g: false, f: fr => { fr.v[n] = { x: undefined }; } }); continue; }
      if (!given && v.init.k === 'list') fail(v.init.brace ? 'CS0820' : 'CS9176', v.init.brace ? 'Cannot initialize an implicitly-typed variable with an array initializer' : 'There is no target type for the collection expression.', v.init, 'Write the type in the place of var, such as int[].');
      this.scope.making = given ? v.name : null; let e = this.ex(v.init, given); this.scope.making = null; const type = given ?? e.t;
      if (!given && (e.t === T.null || e.t === T.void)) fail('CS0815', `Cannot assign ${e.t === T.void ? 'void' : '<null>'} to an implicitly-typed variable`, v.at, e.t === T.void ? 'This call gives nothing back.' : 'Write the type in the place of var.');
      if (!given && e.t.k === 'group') fail('CS8917', 'The delegate type could not be inferred.', v.init, 'To run a function, put parentheses after its name: ().');
      e = this.to(e, type, v.init); if (s.isConst && e.c === undefined) fail('CS0133', `The expression being assigned to '${v.name}' must be constant`, v.init);
      const sym = this.declare(v.name, type, v.at, s.isConst ? { constant: e.c } : s.using ? { fixed: 'using variable' } : {}), n = sym.slot; this.scope.later?.delete(v.name); this.done.add(sym); const val = this.copied(e); steps.push(val.g ? { g: true, f: function* (fr) { fr.v[n] = { x: yield* val.f(fr) }; } } : { g: false, f: fr => { fr.v[n] = { x: val.f(fr) }; } });
      if (s.using) { if (type.k !== 'cls') fail('CS1674', `'${type.s}': type used in a using statement must be implicitly convertible to 'System.IDisposable'.`, s); free = fr => fr.v[n]; }
    }
    if (steps.length === 1) { const st = steps[0]; return { g: st.g, line: s.line, ends: true, free, f: st.g ? function* (fr) { yield* st.f(fr); return 0; } : fr => { st.f(fr); return 0; } }; }
    return { g: true, line: s.line, ends: true, free, f: function* (fr) { for (const st of steps) st.g ? yield* st.f(fr) : st.f(fr); return 0; } };
  }
  returns(s) {
    const fn = this.fn, line = s.line;
    if (fn.guess) { const e = s.value ? this.ex(s.value, null) : null; fn.guess.push(e ? { t: e.t, c: e.c } : { t: T.void }); if (!e) return { g: false, line, ends: false, f: () => 3 }; return { g: true, line, ends: false, f: function* (fr) { fr.ret = e.g ? yield* e.f(fr) : e.f(fr); return 3; } }; }
    if (!s.value) { if (fn.ret !== T.void) fail('CS0126', `An object of a type convertible to '${fn.ret.s}' is required`, s, `${fn.name || 'This function'} promises a value of the type ${fn.ret.s}.`); return { g: false, line, ends: false, f: () => 3 }; }
    if (fn.ret === T.void) { if (fn === this.top) { const e = this.to(this.ex(s.value, T.int), T.int, s.value); return { g: true, line, ends: false, f: function* (fr) { fr.ret = e.g ? yield* e.f(fr) : e.f(fr); return 3; } }; } fail('CS0127', `Since '${fn.shape ?? fn.name}' returns void, a return keyword must not be followed by an object expression`, s, 'A function of the type void gives nothing back.'); }
    const e = this.copied(this.to(this.ex(s.value, fn.ret), fn.ret, s.value)); return { g: e.g, line, ends: false, f: e.g ? function* (fr) { fr.ret = yield* e.f(fr); return 3; } : fr => { fr.ret = e.f(fr); return 3; } };
  }
  switches(s) {
    const v = this.ex(s.value), vm = this.vm, seen = new Set(); const before = new Set(this.done); let all = null, hasDefault = false, anyEnds = false; this.breaks.push(false);
    this.open(); const groups = s.groups.map(g => {
      const tests = g.labels.map(l => { if (l.pat === 'default') { hasDefault = true; return { def: true }; } const p = this.pattern(l, v.t); if (l.pat === 'const' && p.c !== undefined && !l.when) { if (seen.has(p.c)) fail('CS0152', `The switch statement contains multiple cases with the label value '${format(p.c, v.t)}'`, l); seen.add(p.c); } const w = l.when ? this.cond(l.when) : null; return { p, w }; });
      this.done = new Set(before); const was = this.breaks[this.breaks.length - 1]; this.breaks[this.breaks.length - 1] = false; const b = this.block({ k: 'block', body: g.body, line: g.line, col: g.col }); const broke = this.breaks[this.breaks.length - 1]; this.breaks[this.breaks.length - 1] = was;
      if (b.ends) fail('CS0163', `Control cannot fall through from one case label ('${g.labels[0].pat === 'default' ? 'default' : 'case ' + (g.labels[0].value?.text ?? '')}:') to another`, g.labels[0], 'Each case ends with break;'); if (broke) { anyEnds = true; all = all ? new Set([...all].filter(x => this.done.has(x))) : this.done; } return { tests, b };
    }); this.close(); this.breaks.pop(); this.done = hasDefault && all ? all : before;
    return { g: true, line: s.line, ends: anyEnds || !hasDefault, f: function* (fr) {
      const x = v.g ? yield* v.f(fr) : v.f(fr); let hit = null;
      for (const g of groups) { for (const t of g.tests) if (!t.def && (yield* t.p.f(x, fr)) && (!t.w || (t.w.g ? yield* t.w.f(fr) : t.w.f(fr)))) { hit = g; break; } if (hit) break; }
      hit ??= groups.find(g => g.tests.some(t => t.def)); if (!hit) return 0; const r = yield* hit.b.f(fr); void vm; return r === 1 ? 0 : r;
    } };
  }
  pattern(p, t) {
    switch (p.pat) {
      case 'any': return { f: function* () { return true; } };
      case 'var': { if (!p.name) return { f: function* () { return true; } }; const s = this.declare(p.name, t, p.at); this.done.add(s); return { f: function* (x, fr) { fr.v[s.slot] = { x }; return true; } }; }
      case 'type': {
        const want = this.type(p.type), fits = t === T.object ? x => x?.box ? x.box === want : want === T.string || typeof x === 'string' ? want === T.string && typeof x === 'string' : x instanceof CsObject ? x.u.type === want : !!x && x.type === want.full : (t.k === 'nullable' ? t.of : t) === want ? x => x !== null : want.full && /Exception$/.test(t.name ?? '') ? x => x !== null && (x.type === want.full || want.name === 'Exception') : null;
        if (!fits) fail('CS8121', `An expression of type '${t.s}' cannot be handled by a pattern of type '${want.s}'.`, p.type); const bare = x => x?.box ? x.v : x; if (!p.name) return { f: function* (x) { return fits(x); } };
        const s = this.declare(p.name, want, p.at); this.done.add(s); return { f: function* (x, fr) { if (!fits(x)) return false; fr.v[s.slot] = { x: bare(x) }; return true; } };
      }
      case 'const': { if (p.value.k === 'name' && !this.lookup(p.value.name) && !this.cls?.items.has(p.value.name) && this.find(p.value.name, 0)) return this.pattern({ pat: 'type', type: { k: 'type', name: p.value.name, args: [], line: p.value.line, col: p.value.col }, name: null }, t); const e = this.to(this.ex(p.value, t), t.k === 'nullable' && p.value.k !== 'lit' ? t.of : t, p.value); if (e.c === undefined && e.t !== T.null && p.value.type !== 'null') fail('CS0150', 'A constant value is expected', p.value); return { c: e.c, f: function* (x) { return x === e.c; } }; }
      case 'rel': { const e = this.to(this.ex(p.value, t), t, p.value); if (e.c === undefined) fail('CS0150', 'A constant value is expected', p.value); const f = { '<': x => x < e.c, '>': x => x > e.c, '<=': x => x <= e.c, '>=': x => x >= e.c }[p.op]; return { f: function* (x) { return f(x); } }; }
      case 'not': { const a = this.pattern(p.of, t); return { f: function* (x, fr) { return !(yield* a.f(x, fr)); } }; }
      case 'and': case 'or': { const a = this.pattern(p.a, t), b = this.pattern(p.b, t), or = p.pat === 'or'; return { f: function* (x, fr) { const l = yield* a.f(x, fr); return or ? l || (yield* b.f(x, fr)) : l && (yield* b.f(x, fr)); } }; }
    }
  }

  // Functions
  function(sym) { const d = sym.decl, run = this.functionBody({ params: sym.params, node: d.body, ret: sym.ret, name: d.name, up: this.fn, at: d.at, decl: d }); sym.run = run; }
  functionBody({ params, node, ret, name, up, at, isStatic, guess, decl }) {
    const save = [this.fn, this.scope, this.loop, this.breaks, this.done, this.inStatic]; const fn = { up, slots: 0, names: [], ret, name, guess, inClass: !up && !!this.cls, isStatic: !!decl?.isStatic, shape: name === 'lambda expression' ? name : shape(!up && this.cls ? this.cls.name : null, name, { params }) }; this.fn = fn; this.loop = 0; this.breaks = []; this.done = new Set(this.done); this.inStatic = isStatic; this.scope = { up: up ? this.scope : null, vars: new Map(), fn };
    params.forEach((p, i) => { const s = this.declare(p.name, p.type, decl?.params?.[i]?.at ?? p.at ?? at, { param: true }); this.done.add(s); if (p.node) p.def = this.constant(p.node, p.type); }); const n = params.length;
    let body, ends = false; try {
    if (node.k === 'arrow') { if (guess) { const e = this.ex(node.value, null, true); guess.push({ t: e.t, c: e.c }); body = arrow(e); } else if (ret === T.void) { const e = this.ex(node.value, null, true); body = arrow(e); } else body = arrow(this.copied(this.to(this.ex(node.value, ret), ret, node.value))); }
    else { const b = this.block(node); ends = b.ends; body = b; }
    if (ends && ret !== T.void && !guess) fail('CS0161', `'${name}(${list(params.map(p => p.type))})': not all code paths return a value`, at ?? node, `${name} promises a value of the type ${ret?.s}. One way through it ends without return.`);
    if (guess && ends && guess.length === 0) guess.push({ t: T.void });
    } finally { [this.fn, this.scope, this.loop, this.breaks, this.done, this.inStatic] = save; } const vm = this.vm, line = node.line, block = node.k !== 'arrow';                    // Step doesn't stop at the brace, the lines inside have their own
    return function* (upFrame, self, args) {
      const fr = { v: [], up: upFrame, self, ret: undefined, fn, caller: vm.frame }; for (let i = 0; i < n; i++) fr.v[i] = { x: args[i] };
      if (++vm.deep > 1500) { vm.deep = 0; throw new RunError('System.StackOverflowException', 'The function calls itself without an end.', 'A function that calls itself needs a way out.'); } const was = vm.frame; vm.frame = fr; if (!(block && vm.focus) && vm.due(line, fr)) yield;
      try { yield* body.f(fr); } finally { vm.deep--; vm.frame = was; } return fr.ret;
    };
    function arrow(e) { return { f: function* (fr) { fr.ret = e.g ? yield* e.f(fr) : e.f(fr); return 3; } }; }
  }
  constant(node, type) { const e = this.to(this.ex(node, type), type, node); if (e.c === undefined && node.k !== 'default' && node.type !== 'null') fail('CS1736', 'Default parameter value must be a compile-time constant', node); return e.c === undefined ? null : e.c; }
  lambda(node, want) {
    if (!want || !isFunc(want)) {
      if (want && want !== T.object) fail('CS1660', `Cannot convert lambda expression to type '${want.s}' because it is not a delegate type`, node);
      if (node.params.some(p => !p.type)) fail('CS8917', 'The delegate type could not be inferred.', node, 'Write the types of the inputs: (int x) => x + 1');
      const ins = node.params.map(p => this.type(p.type)), guess = [], got = this.lambdaBody(node, ins, null, guess), out = got.out; want = out === T.void ? ins.length ? gen('Action', ...ins) : Action0 : gen('Func', ...ins, out);
      return { ...got.e, t: want };
    }
    const { ins, out } = funcOf(want); if (ins.length !== node.params.length) fail('CS1593', `Delegate '${want.s}' does not take ${node.params.length} arguments`, node, `It gets ${ins.length} here.`);
    node.params.forEach((p, i) => { if (p.type && this.type(p.type) !== ins[i]) fail('CS1678', `Parameter ${i + 1} is declared as type '${fullName(this.type(p.type))}' but should be '${fullName(ins[i])}'`, p.at); });
    if (hasVar(out)) { const guess = [], got = this.lambdaBody(node, ins, null, guess); return { ...got.e, t: gen('Func', ...ins, got.out) }; }
    const got = this.lambdaBody(node, ins, out); return { ...got.e, t: want };
  }
  lambdaBody(node, ins, out, guess) {
    const params = node.params.map((p, i) => ({ type: ins[i], name: p.name === '_' && node.params.filter(q => q.name === '_').length > 1 ? '_\u0001' + i : p.name, at: p.at })), run = this.functionBody({ params, node: node.body, ret: out, name: 'lambda expression', up: this.fn, at: node, guess });
    let result = out; if (guess) { result = guess[0].t; for (const g of guess) if (g.t !== result) { if (distance(result, g.t) >= 0) result = g.t; else if (distance(g.t, result) < 0) fail('CS8917', 'The delegate type could not be inferred.', node); } }
    return { out: result, e: { g: false, f: fr => { const kept = { v: fr.v.slice(), up: fr.up, self: fr.self, fn: fr.fn }; return { g: true, call: function* (...args) { return yield* run(kept, fr.self, args); } }; } } };
  }

  // Expressions. Each one becomes { t, f, g, c }: its type, its code, whether it can pause, and its value if it is fixed.
  lit(t, v) { return { t, c: v, g: false, f: () => v }; }
  lift(t, parts, fn) {
    if (!parts.some(p => p.g)) {
      const [a, b] = parts.map(p => p.f); if (parts.length === 1) return { t, g: false, f: fr => fn(a(fr)) }; if (parts.length === 2) return { t, g: false, f: fr => fn(a(fr), b(fr)) };
      const all = parts.map(p => p.f); return { t, g: false, f: fr => fn(...all.map(f => f(fr))) };
    }
    return { t, g: true, f: function* (fr) { const v = []; for (const p of parts) v.push(p.g ? yield* p.f(fr) : p.f(fr)); return fn(...v); } };
  }
  liftG(t, parts, fn) { return { t, g: true, f: function* (fr) { const v = []; for (const p of parts) v.push(p.g ? yield* p.f(fr) : p.f(fr)); return yield* fn(...v); } }; }
  copied(e) { return e.t.k === 'cls' && e.t.copy ? { ...this.lift(e.t, [e], v => e.t.copy(v)) } : e; }

  /** Turns a value into the type that is needed, or says why it can't be. */
  to(e, want, node) {
    if (e.t === want) return e; if (e.t.k === 'group') return this.groupTo(e, want, node);
    const d = distance(e.t, want, e.c);
    if (d >= 0) {
      if (want === T.object && e.t !== T.null && e.t !== T.string) { const t = e.t.k === 'nullable' ? e.t.of : e.t; return this.lift(want, [e], v => v === null ? null : { box: t, v }); }
      const c = convert(e.t, want); if (!c) return { ...e, t: want }; const r = this.lift(want, [e], c); if (e.c !== undefined) r.c = c(e.c); return r;
    }
    this.wrong(e, want, node);
  }
  wrong(e, want, node) {
    const n = node.k === 'paren' ? node.e : node, lit = n.k === 'lit' || (n.k === 'unary' && n.op === '-' && n.e.k === 'lit');
    if (e.t === T.double && want === T.float && lit) fail('CS0664', "Literal of type double cannot be implicitly converted to type 'float'; use an 'F' suffix to create a literal of this type", node, `Write an f after the number: ${(n.k === 'lit' ? n.text : '-' + n.e.text) ?? ''}f`);
    if (e.t === T.int && e.c !== undefined && isInt(want)) fail('CS0031', `Constant value '${e.c}' cannot be converted to a '${want.s}'`, node, `A ${want.s} goes from ${inRange(-1, want) ? 'a number below zero' : '0'} to ${{ byte: '255', sbyte: '127', short: '32,767', ushort: '65,535', uint: '4,294,967,295', ulong: 'very large numbers' }[want.s] ?? 'its limit'}.`);
    if (e.t === T.null) fail('CS0037', `Cannot convert null to '${want.s}' because it is a non-nullable value type`, node);
    if (explicit(e.t, want)) fail('CS0266', `Cannot implicitly convert type '${fullName(e.t)}' to '${fullName(want)}'. An explicit conversion exists (are you missing a cast?)`, node, isNum(want) ? isInt(want) && !isInt(e.t) ? `A ${e.t.s} can have digits behind the point, a ${want.s} can't. Write (${want.s}) in front to cut them off.` : `Write (${want.s}) in front of the value.` : '');
    if (n.k === 'lit' && n.type === 'string' && isNum(want)) fail('CS0029', `Cannot implicitly convert type 'string' to '${want.s}'`, node, 'This is a text, because it stands in quotes. Leave the quotes out for a number.');
    fail('CS0029', `Cannot implicitly convert type '${fullName(e.t)}' to '${fullName(want)}'`, node, want === T.string ? 'To make a text from it, write .ToString() behind it or put it into $"{ }".' : '');
  }

  ex(node, want = null, statement = false) {
    switch (node.k) {
      case 'lit': return node.type === 'null' ? { t: T.null, g: false, f: () => null } : this.lit(T[node.type], node.v);
      case 'paren': return this.ex(node.e, want, statement);
      case 'interp': return this.interp(node);
      case 'name': return this.nameEx(node, want);
      case 'this': if (!this.cls || this.inStatic) fail('CS0026', "Keyword 'this' is not valid in a static property, static method, or static field initializer", node); return { t: this.cls.type, g: false, f: fr => fr.self };
      case 'member': return this.memberEx(node);
      case 'index': { const t = this.target(node); return this.read(t); }
      case 'call': return this.call(node, want);
      case 'new': return this.create(node, want);
      case 'newarr': return this.newArray(node, want);
      case 'list': return this.listEx(node, want);
      case 'lambda': return this.lambda(node, want);
      case 'unary': return this.unaryEx(node);
      case 'binary': return this.binaryEx(node);
      case 'assign': return this.assign(node);
      case 'incdec': return this.incdec(node);
      case 'cast': return this.cast(node);
      case 'cond': return this.condEx(node, want);
      case 'default': { const t = node.type ? this.type(node.type) : want; if (!t) fail('CS8716', "There is no target type for the default literal.", node); const v = zero(t); return isValue(t) && t.k !== 'cls' ? this.lit(t, v) : t.k === 'cls' && t.struct ? this.create({ k: 'new', type: null, args: [], init: null, line: node.line, col: node.col }, t) : { t, g: false, f: () => v }; }
      case 'is': { const e = this.ex(node.e), p = node.p.pat === 'const' && node.p.value.k === 'lit' && node.p.value.type === 'null' ? { f: function* (x) { return x === null; } } : node.p.pat === 'not' && node.p.of.pat === 'const' && node.p.of.value.type === 'null' ? { f: function* (x) { return x !== null; } } : this.pattern(node.p, e.t); return this.liftG2(T.bool, e, p); }
      case 'switchx': return this.switchEx(node, want);
      case 'notNull': { const e = this.ex(node.e, want); return { ...e, t: e.t.k === 'nullable' ? e.t : e.t }; }
      case 'fromEnd': fail('LAB11', 'The lab reads ^1 only between [ and ].', node); break;
      case 'range': fail('LAB11', 'The lab reads .. only between [ and ].', node); break;
      case 'init': fail('CS1525', "Invalid expression term '{'", node);
    }
    fail('LAB12', 'The lab does not run this yet.', node);
  }
  liftG2(t, e, p) { return { t, g: true, f: function* (fr) { return yield* p.f(e.g ? yield* e.f(fr) : e.f(fr), fr); } }; }
  interp(node) {
    const parts = [], holes = []; for (const p of node.parts) { if (typeof p === 'string') { parts.push(p); continue; } const e = this.ex(p.e); if (e.t === T.void) fail('CS0029', "Cannot implicitly convert type 'void' to 'object'", p.e, 'This call gives nothing back, so there is nothing to print.'); if (e.t.k === 'group') fail('CS8917', 'The delegate type could not be inferred.', p.e, 'To run a function, put parentheses after its name: ().'); parts.push({ i: holes.length, t: e.t, align: p.align, f: p.format }); holes.push(e); }
    const join = (...v) => { let s = ''; for (const p of parts) if (typeof p === 'string') s += p; else { let x = format(v[p.i], p.t, p.f); if (p.align) x = p.align > 0 ? x.padStart(p.align) : x.padEnd(-p.align); s += x; } return s; };
    if (!holes.length) return this.lit(T.string, join()); return this.lift(T.string, holes, join);
  }

  /* C# looks for a name in the nearest block that has it on any line. An outer one of the same name doesn't count, even above that line. */
  early(node) {
    for (let sc = this.scope; sc && !sc.vars.has(node.name); sc = sc.up) if (sc.later?.has(node.name)) sc.making === node.name ? fail('CS0165', `Use of unassigned local variable '${node.name}'`, node, `${node.name} has no value yet in the line that makes it.`) : fail('CS0841', `Cannot use local variable '${node.name}' before it is declared`, node, `The line that makes ${node.name} comes later. Move it up.`);
  }
  nameEx(node, want) {
    this.early(node); const s = this.lookup(node.name);
    if (s) {
      if (s.fn !== this.fn && s.constant === undefined && !(s.kind === 'func' && s.decl.isStatic)) for (let f = this.fn; f && f !== s.fn; f = f.up) if (f.isStatic) fail('CS8421', `A static local function cannot contain a reference to '${s.name}'.`, node, `Leave out the word static, or hand ${s.name} over as an input.`);
      if (s.kind === 'func') return { t: { s: 'method group', k: 'group' }, group: s, node, g: false };
      if (s.constant !== undefined) return this.lit(s.type, s.constant);
      if (s.fn === this.fn && !this.done.has(s)) fail('CS0165', `Use of unassigned local variable '${s.name}'`, node, `${s.name} has no value yet. Give it one where you declare it: ${s.type.s} ${s.name} = ...;`);
      const c = this.cell(s), name = s.name; return { t: s.type, g: false, f: fr => { const k = c(fr); if (k === undefined || k.x === undefined) throw new RunError('LabUnassigned', `Use of unassigned local variable '${name}'`, `${name} has no value yet.`); return k.x; }, sym: s };
    }
    if (this.cls) {
      const m = this.cls.items.get(node.name) ?? this.cls.statics.get(node.name), own = this.cls.items.has(node.name);
      if (m) { if (own && this.inStatic) fail('CS0120', `An object reference is required for the non-static field, method, or property '${m.kind === 'method' ? shape(this.cls.name, node.name, m.list[0]) : this.cls.name + '.' + node.name}'`, node); return this.memberOf(own ? { t: this.cls.type, g: false, f: fr => fr.self } : null, m, node, node.name, node); }
      if (this.cls.primary?.some(p => p.name === node.name)) { const p = this.cls.primary.find(p => p.name === node.name), key = this.cls.type.record ? p.name : '\u0001' + p.name; return { t: p.type, g: false, f: fr => fr.self.f[key] }; }
      if (this.topNames.has(node.name)) fail('CS8801', `Cannot use local variable or local function '${node.name}' declared in a top-level statement in this context.`, node, 'A class does not see the variables of the main program. Hand them over as inputs.');
    }
    const k = this.find(node.name, 0); if (k && node.called) fail('CS1955', `Non-invocable member '${node.name}' cannot be used like a method.`, node, `To make a new ${node.name}, write new in front: new ${node.name}(...)`); if (k || node.targs) fail('CS0119', `'${node.name}' is a type, which is not valid in the given context`, node, `${node.name} is a type. A value belongs here.`);
    void want; const near = this.near(node.name);
    fail('CS0103', `The name '${node.name}' does not exist in the current context`, node, near ? `Did you mean ${near}?` : 'Check the spelling. Capital letters count, and a name made between { and } ends there.');
  }
  near(name) { const all = new Set(); for (let s = this.scope; s; s = s.up) for (const n of s.vars.keys()) all.add(n); for (const n of this.lib.types.keys()) all.add(n); for (const n of this.user.keys()) all.add(n); return nearest(name, all); }

  staticOf(node) {                                              // the type in front of a point, or null
    if (node.k !== 'name' || this.lookup(node.name)) return null; if (this.cls && (this.cls.items.has(node.name) || this.cls.primary?.some(p => p.name === node.name)) && !this.user.has(node.name)) return null;
    const u = this.user.get(node.name); if (u) return u; const d = this.lib.types.get(node.name); return d ?? null;
  }
  memberEx(node) {
    if (node.e.k === 'member' || node.e.k === 'name') { const path = pathOf(node.e); if (path && !this.lookup(path[0]) && !this.cls?.items.has(path[0]) && !this.find(path[0], 0) && /^(System|HIDMaestro)$/.test(path[0])) { return this.memberEx2(node, null); } }
    return this.memberEx2(node, null);
  }
  memberEx2(node) {
    let d = this.staticOf(node.e); if (!d && node.e.k === 'member') { const path = pathOf(node.e); if (path && path[0] === 'System' && !this.lookup('System')) d = this.user.get(path[path.length - 1]) ?? this.lib.types.get(path[path.length - 1]) ?? null; }
    if (d) {
      if (d.decl) this.hidden(d, node.name, node.at); const m = d.statics.get(node.name); if (m) return this.memberOf(null, m, node, `${d.name}.${node.name}`, node, d);
      if (d.items.has(node.name)) fail('CS0120', `An object reference is required for the non-static field, method, or property '${d.items.get(node.name).kind === 'method' ? shape(d.name, node.name, d.items.get(node.name).list[0]) : d.name + '.' + node.name}'`, node.at, `${node.name} belongs to one object. Make one first, then write its name in front.`);
      const near = nearest(node.name, d.statics.keys()); fail('CS0117', `'${d.name}' does not contain a definition for '${node.name}'`, node.at, near ? `Did you mean ${d.name}.${near}?` : '');
    }
    const e = this.ex(node.e); if (e.t.k === 'group') fail('CS0119', `'${node.e.name}' is a method, which is not valid in the given context`, node.e);
    if (e.t.user) this.hidden(this.user.get(e.t.name), node.name, node.at); const m = this.member(e.t, node.name, node.called); if (!m) this.noMember(e.t, node);
    return this.memberOf(e, m, node, `${e.t.s}.${node.name}`, node);
  }
  hidden(u, name, at, one) { const m = u.items.get(name) ?? u.statics.get(name); if (m?.access === 'private' && this.cls !== u) fail('CS0122', `'${m.kind === 'method' ? shape(u.name, name, one ?? m.list[0]) : u.name + '.' + name}' is inaccessible due to its protection level`, at, `Write public in front of ${name} to use it outside of ${u.name}.`); }
  noMember(t, node) {
    const own = this.defOf(t), names = [...own.flatMap(d => [...d.def.items.keys()])], near = nearest(node.name, names); if (own.some(d => d.def.statics.has(node.name))) fail('CS0176', `Member '${t.s}.${node.name}' cannot be accessed with an instance reference; qualify it with a type name instead`, node, `Write ${t.s}.${node.name}.`);
    fail('CS1061', `'${t.s}' does not contain a definition for '${node.name}' and no accessible extension method '${node.name}' accepting a first argument of type '${t.s}' could be found (are you missing a using directive or an assembly reference?)`, node.at, near ? `Did you mean ${near}?` : node.name === 'length' ? 'C# writes Length.' : '');
  }
  /** The library parts that describe a type, with what its letters stand for. */
  defOf(t) {
    const out = [], lib = this.lib.types, all = { def: lib.get('object'), map: {} };
    if (t.k === 'cls' || t.k === 'enum') { const u = this.user.get(t.name) ?? lib.get(t.name); if (u) out.push({ def: u, map: {} }); if (t.k === 'enum' && lib.get('Enum')) out.push({ def: lib.get('Enum'), map: {} }); if (/Exception$/.test(t.name) && lib.get('Exception')) out.push({ def: lib.get('Exception'), map: {} }); }
    else if (t.k === 'array') out.push({ def: lib.get('Array'), map: { T: t.of } }); else if (t.k === 'gen') { const d = lib.get(t.name), L = { Dictionary: ['K', 'V'], IReadOnlyDictionary: ['K', 'V'], IGrouping: ['K', 'T'], KeyValuePair: ['K', 'V'] }[t.name] ?? ['T']; if (d) out.push({ def: d, map: Object.fromEntries(L.map((l, i) => [l, t.args[i]])) }); }
    else if (t.k === 'nullable') out.push({ def: lib.get('Nullable'), map: { T: t.of } }); else if (lib.get(t.s)) out.push({ def: lib.get(t.s), map: {} });
    const item = itemOf(t); if (item && lib.get('Numbers:' + item.s)) out.push({ def: lib.get('Numbers:' + item.s), map: {} }); if (item && lib.get('Sequence')) out.push({ def: lib.get('Sequence'), map: { T: item } }); if (all.def) out.push(all); return out.filter(d => d.def);
  }
  member(t, name, called = false) {
    let found = null; const own = this.user.get(t.name)?.items.get(name);
    if (name === 'ToString' && !own) { const one = { params: [], ret: T.string, vars: [], fn: (vm, o) => format(o, t) }, two = { params: [{ type: T.string, name: 'format' }], ret: T.string, vars: [], fn: (vm, o, f) => format(o, t, f) }, plain = t.k === 'num' || t.k === 'enum' || t.name === 'TimeSpan'; return { kind: 'method', name, list: plain ? [one, two] : [one] }; }
    if (name === 'GetType' && !own && !/Exception$/.test(t.name ?? '')) return { kind: 'method', name, list: [{ params: [], ret: this.lib.types.get('Type').type, vars: [], fn: (vm, o) => { const k = o?.box ?? t, full = clrName(k); return { full, toText() { return full; } }; } }] }; for (const { def, map } of this.defOf(t)) { const m = def.items.get(name); if (!m) continue; if (m.kind !== 'method') { if (called && !found && !isFunc(m.type) && this.defOf(t).some(d => d.def.items.get(name)?.kind === 'method')) continue; return found ?? { ...m, src: m, type: fill(m.type, map) }; } const mapped = m.list.map(o => ({ ...o, src: o, map, params: o.params.map(p => ({ ...p, type: fill(p.type, map) })), ret: fill(o.ret, map) })); if (!found) found = { kind: 'method', name, list: mapped }; else if (def.name !== 'object') found = { ...found, list: [...found.list, ...mapped] }; } return found; }
  memberOf(obj, m, node, label, at) {
    const vm = this.vm; if (m.kind === 'const') return this.lit(m.type, m.v);
    if (m.kind === 'method') return { t: { s: 'method group', k: 'group' }, method: m, obj, node, label, g: false, maybe: node.maybe };
    if (m.kind === 'event') { if (!node.hook) this.onlyHook(m, obj?.t.s ?? '', node.name, at, `${node.name} happens by itself. Add a function to it with +=, and that function runs each time.`); return { t: m.type, event: m, obj, node, g: false, f: () => null }; }
    const get = m.get; if (!get && !m.genGet && !m.getBody) fail('CS0154', `The property or indexer '${label}' cannot be used in this context because it lacks the get accessor`, at);
    const soft = obj?.t.k === 'nullable', check = (o, name) => { if (!soft && (o === null || o === undefined)) throw new RunError('System.NullReferenceException', 'Object reference not set to an instance of an object.', `There is nothing in front of .${name}. The value there is null.`); return o; };
    if (m.getBody) { const run = function* (o) { return yield* (m.src ?? m).get(vm, o); }; return { ...(obj ? this.liftG(m.type, [obj], o => run(check(o, node.name))) : this.liftG(m.type, [], () => run(null))), prop: m, obj }; }
    if (!obj) return { t: m.type, g: false, f: () => get(vm), prop: m, obj: null };
    if (node.maybe) return { ...this.lift(nullable(m.type), [obj], o => o === null ? null : get(vm, o)), prop: m, obj };
    return { ...this.lift(m.type, [obj], o => get(vm, check(o, node.name))), prop: m, obj };
  }

  // Calls
  call(node, want) {
    const f = node.f, vm = this.vm; let e;
    if (f.k === 'name') { const s = this.lookup(f.name); if (s?.kind === 'func') { const { args } = this.pick([{ params: s.params, ret: s.ret, vars: [] }], node, f.name, f), dep = this.depth(s); return this.liftG(s.ret, args, function* (...v) { return yield* v.pop()(...v); }, null) && this.userCall(s, args, dep); } }
    f.called = true; e = f.k === 'name' ? this.nameEx(f) : f.k === 'member' ? this.memberEx(f) : this.ex(f);
    if (e.t.k !== 'group') {
      if (isFunc(e.t)) { const { ins, out } = funcOf(e.t); const { args } = this.pick([{ params: ins.map((t, i) => ({ type: t, name: 'arg' + (i + 1) })), ret: out, vars: [] }], node, 'delegate', f); return this.liftG(out, [e, ...args], function* (d, ...v) { if (d === null) throw new RunError('System.NullReferenceException', 'Object reference not set to an instance of an object.', 'There is no function in this variable.'); return yield* invoke(d, v); }); }
      const n = f.name ?? 'This'; fail(f.k === 'member' ? 'CS1955' : 'CS0149', f.k === 'member' ? `Non-invocable member '${e.obj ? e.obj.t.s : f.e.name ?? e.t.s}.${n}' cannot be used like a method.` : 'Method name expected', f.k === 'member' ? f.at : f, `${n} is a value and not a function. Leave out the parentheses.`);
    }
    const label = f.name, got = this.pick(e.method.list, node, label, f, e.obj ? e.obj.t.s : f.k === 'member' ? this.staticOf(f.e)?.name ?? pathOf(f.e)?.at(-1) : this.cls?.name), one = got.one, obj = e.obj, map = { ...one.map, ...got.map }, raw = one.fn, fn = one.typed ? (raw.constructor.name === 'GeneratorFunction' ? function* (vm, o, ...a) { return yield* raw(vm, o, map, ...a); } : (vm, o, ...a) => raw(vm, o, map, ...a)) : raw, parts = obj ? [obj, ...got.args] : got.args; const ret = got.ret; void want;
    const soft = obj?.t.k === 'nullable', nil = o => { if (!soft && (o === null || o === undefined)) throw new RunError('System.NullReferenceException', 'Object reference not set to an instance of an object.', `There is nothing in front of .${label}(). The value there is null.`); return o; };
    if (one.user || one.gen) { const run = one.user ? () => (one.src ?? one).fn : () => fn; return this.liftG(ret, parts, obj ? function* (o, ...v) { if (e.maybe && o === null) return null; return yield* run()(vm, nil(o), ...v); } : function* (...v) { return yield* run()(vm, null, ...v); }); }
    if (!parts.length) return { t: ret, g: false, f: () => fn(vm, null) };
    return this.lift(ret, parts, obj ? (o, ...v) => e.maybe && o === null ? null : fn(vm, nil(o), ...v) : (...v) => fn(vm, null, ...v));
  }
  userCall(s, args, dep) { return { t: s.ret, g: true, f: function* (fr) { const v = []; for (const p of args) v.push(p.g ? yield* p.f(fr) : p.f(fr)); let up = fr; for (let i = 0; i < dep; i++) up = up.up; return yield* s.run(up, up.self, v); } }; }
  /** A function handed over by its name where a type is still open: its result says what the type is. */
  openGroup(e, want, map) {
    const { ins, out } = funcOf(want), one = (e.group ? [e.group] : e.method.list).find(o => !o.vars?.length && o.params.length === ins.length && o.params.every((p, i) => hasVar(ins[i]) || distance(ins[i], p.type) >= 0));
    if (!one || one.ret === T.void) return; one.params.forEach((p, i) => { if (hasVar(ins[i])) unify(ins[i], p.type, map); }); unify(out, one.ret, map);
  }
  /** The named function does not fit where its result would have said what an open type is. */
  notOpened({ form, e, p }, type, label, at) {
    const s = e.group, ins = funcOf(p.type).ins, i = s.params.findIndex((q, i) => ins[i] && !hasVar(ins[i]) && distance(ins[i], q.type) < 0);
    fail('CS0411', `The type arguments for method '${type ? type + '.' : ''}${label}<${form.vars.join(', ')}>(${list(form.params.map(p => p.type))})' cannot be inferred from the usage. Try specifying the type arguments explicitly.`, at, s.params.length !== ins.length ? `${label} hands over ${ins.length === 1 ? 'one value' : ins.length + ' values'}. ${s.name} takes ${s.params.length || 'none'}.` : i >= 0 ? `${label} hands over a value of type ${ins[i].s}. ${s.name} takes ${s.params[i].type.s}.` : `${label} needs a function that gives a result. ${s.name} gives none.`);
  }
  groupTo(e, want, node) {
    if (!isFunc(want)) { if (want === T.object || !want) fail('CS8917', 'The delegate type could not be inferred.', node); fail('CS0428', `Cannot convert method group '${e.node.name}' to non-delegate type '${want.s}'. Did you intend to invoke the method?`, node, `To run ${e.node.name}, put parentheses after it: ${e.node.name}()`); }
    const { ins, out } = funcOf(want), takes = o => o.params.length === ins.length && o.params.every((p, i) => distance(ins[i], p.type) >= 0), ok = o => takes(o) && (out === T.void || o.ret === out || distance(o.ret, out) >= 0);
    const near = e.group ? takes(e.group) && e.group : !e.method.list.some(ok) && e.method.list.find(takes); if (near && !ok(near)) fail('CS0407', `'${near.ret.s} ${e.node.name}(${list(near.params.map(p => p.type))})' has the wrong return type`, node, `A function that gives ${out.s} fits here. ${e.node.name} gives ${near.ret === T.void ? 'nothing' : near.ret.s}.`);
    if (e.group) { const s = e.group; if (!ok(s)) fail('CS0123', `No overload for '${s.name}' matches delegate '${want.s}'`, node); const dep = this.depth(s); return { t: want, g: false, f: fr => { let up = fr; for (let i = 0; i < dep; i++) up = up.up; const kept = { v: up.v, up: up.up, self: up.self, fn: up.fn }; return { g: true, call: function* (...v) { return yield* s.run(kept, up.self, v); } }; } }; }
    const one = e.method.list.find(ok); if (!one) fail('CS0123', `No overload for '${e.node.name}' matches delegate '${want.s}'`, node); const vm = this.vm, wrapFn = o => ({ g: true, call: function* (...v) { return one.gen || one.user ? yield* (one.src ?? one).fn(vm, o, ...v) : one.fn(vm, o, ...v); } });
    return e.obj ? this.lift(want, [e.obj], wrapFn) : { t: want, g: false, f: () => wrapFn(null) };
  }
  /** Finds the form of a function that fits what the call hands over. */
  pick(forms, node, label, at, type = null) {
    const given = node.args, tries = [], named = forms[0]?.map?.T ? null : node.f?.targs?.map(a => this.type(a)); let wrongName = null, best = null;
    if (named) { const fit = forms.filter(f => (f.vars?.length ?? 0) === named.length); if (!fit.length) fail('CS0308', `The non-generic method '${shape(type, label, forms[0])}' cannot be used with type arguments`, node.f.at ?? at, `Leave out the part between < and >.`); forms = fit; }
    for (const form of forms) {
      const order = new Array(form.params.length).fill(null); let bad = null, extra = null; const many = form.params[form.params.length - 1]?.many;
      given.forEach((a, i) => { if (bad) return; if (a.name) { const k = form.params.findIndex(p => p.name === a.name); if (k < 0) { bad = { code: 'CS1739', a }; return; } if (order[k]) { bad = { code: 'CS1744', a }; return; } order[k] = a; } else if (many && i >= form.params.length - 1) (extra ??= []).push(a); else if (i >= form.params.length) bad = { code: 'CS1501' }; else order[i] = a; });
      if (bad?.code === 'CS1739') wrongName ??= bad.a; if (!bad) { const miss = form.params.findIndex((p, i) => !order[i] && !p.optional && !p.many); if (miss >= 0) bad = { code: given.length < form.params.length && forms.length === 1 && !form.more ? 'CS7036' : 'CS1501', miss: form.params[miss] }; }
      tries.push({ form, order, bad, extra });
    }
    const open = tries.filter(t => !t.bad);
    if (!open.length) {
      const t = tries[0]; if (wrongName) fail('CS1739', `The best overload for '${label}' does not have a parameter named '${wrongName.name}'`, wrongName.at, `Its inputs are named ${forms[0].params.map(p => p.name).join(', ')}.`);
      const needs = `${label} needs ${t.form.params.length === 1 ? 'a value' : t.form.params.length + ' values'}: ${t.form.params.map(p => p.name).join(', ')}.`; if (t.bad.code === 'CS7036') fail('CS7036', `There is no argument given that corresponds to the required parameter '${t.bad.miss.name}' of '${shape(type, label, t.form)}'`, node.f?.at ?? at, needs);
      fail('CS1501', `No overload for method '${label}' takes ${given.length} arguments`, node.f?.at ?? at, forms.length === 1 && t.bad.miss ? needs : `${label} takes ${[...new Set(forms.map(f => f.params.length))].sort((a, b) => a - b).join(' or ')}.`);
    }
    let firstWrong = null;
    for (const t of open) {
      const map = named ? Object.fromEntries(t.form.vars.map((v, i) => [v, named[i]])) : {}; let cost = 0, wrongAt = null; const vals = [];
      const lambdaLast = t.order.map((a, i) => ({ a, i })).sort((x, y) => (x.a?.e.k === 'lambda' ? 1 : 0) - (y.a?.e.k === 'lambda' ? 1 : 0));
      try {
        for (const { a, i } of lambdaLast) {
          const p = t.form.params[i]; if (p.many) continue; if (!a) { const v = p.def === undefined ? null : p.def, tt = p.type; vals[i] = { t: tt, g: false, c: v, f: () => v }; cost += 0.01; continue; }
          let wantT = fill(p.type, map); let e;
          if (a.e.k === 'lambda') { e = this.lambda(a.e, isFunc(wantT) ? partial(wantT) : wantT); if (hasVar(wantT)) { unify(wantT, e.t, map); wantT = fill(p.type, map); } else if (isFunc(wantT) && funcOf(wantT).out !== T.void) { const free = this.freeOut(a.e, funcOf(wantT).ins); const dd = free ? distance(free.t, funcOf(wantT).out, free.c) : 0; if (dd < 0) { wrongAt = { a, i, t: e.t, p }; break; } cost += dd; } }
          else { e = this.ex(a.e, hasVar(wantT) ? null : wantT); if (hasVar(wantT)) { if (e.t.k === 'group' && isFunc(wantT)) this.openGroup(e, wantT, map); else unify(wantT, e.t, map); wantT = fill(p.type, map); if (hasVar(wantT)) { wrongAt = { a, i, t: e.t, p, form: t.form, e }; break; } } }
          if (e.t.k === 'group') { if (!isFunc(wantT)) { wrongAt = { a, i, t: e.t, p }; break; } vals[i] = this.groupTo(e, wantT, a.e); continue; }
          const d = distance(e.t, wantT, e.c); if (d < 0) { wrongAt = { a, i, t: e.t, p: { ...p, type: wantT } }; break; } cost += d; vals[i] = this.copied(this.to(e, wantT, a.e));
        }
        if (!wrongAt && t.form.params[t.form.params.length - 1]?.many) {
          const p = t.form.params[t.form.params.length - 1], ex = t.extra ?? [], el = p.type.of; const single = ex.length === 1 ? this.ex(ex[0].e, p.type) : null;
          if (single && distance(single.t, p.type) >= 0 && single.t !== T.null) vals.push(this.to(single, p.type, ex[0].e)); else { cost += 1; const items = []; for (const [k, a] of ex.entries()) { const e = this.ex(a.e, el); const d = e.t.k === 'group' ? -1 : distance(e.t, el, e.c); if (d < 0) { wrongAt = { a, i: t.form.params.length - 1 + k, t: e.t, p: { type: el } }; break; } cost += d; items.push(this.to(e, el, a.e)); } if (!wrongAt) vals.push(this.lift(p.type, items, (...v) => v)); }
        }
      } catch (err) { if (!(err instanceof CompileError) || open.length === 1) throw err; firstWrong ??= { err }; continue; }
      if (wrongAt) { if (!firstWrong || firstWrong.err || wrongAt.i > firstWrong.i) firstWrong = wrongAt; continue; }
      const open1 = t.form.vars?.find(v => !map[v]); if (open1 && !t.form.map?.[open1]) { if (open.length === 1) fail('CS0411', `The type arguments for method '${type ? type + '.' : ''}${label}<${t.form.vars.join(', ')}>(${list(t.form.params.map(p => p.type))})' cannot be inferred from the usage. Try specifying the type arguments explicitly.`, node.f?.at ?? at, `Write the type between < and >: ${label}<...>()`); continue; }
      if (!best || cost < best.cost) { best = { one: t.form, args: vals, cost, map, ret: fill(t.form.ret ?? T.void, map) }; }
    }
    if (best) return best; if (firstWrong.err) throw firstWrong.err;
    const w = firstWrong; if (w.form && w.e.group) this.notOpened(w, type, label, node.f?.at ?? at); const tn = w.t.k === 'group' ? 'method group' : w.t === T.null ? '<null>' : w.t.s; fail('CS1503', `Argument ${w.i + 1}: cannot convert from '${w.t.k === 'group' || w.t === T.null ? tn : fullName(w.t)}' to '${fullName(w.p.type)}'`, w.a.e, w.t.k === 'group' ? 'To run a function, put parentheses after its name: ().' : explicit(w.t, w.p.type) ? `Write (${w.p.type.s}) in front of the value.` : `${label} needs a ${w.p.type.s} here.`);
  }
  freeOut(node, ins) { try { const guess = []; const got = this.lambdaBody(node, ins, null, guess); return { t: got.out, c: guess.length === 1 ? guess[0].c : undefined }; } catch (e) { if (e instanceof CompileError) return null; throw e; } }

  create(node, want) {
    const t = node.type ? this.type(node.type) : want; if (!t) fail('CS8754', "There is no target type for 'new()'", node, 'Write the name of the type after new.'); const vm = this.vm;
    const known = t.k === 'gen' || t.k === 'cls' ? this.user.get(t.name) ?? this.lib.types.get(t.name) : t === T.string ? this.lib.types.get('string') : null; if (t === T.object) return { t, g: false, f: () => ({ box: t, v: {} }) }; if (t.k === 'enum' || t.k === 'num' || t.k === 'bool') { if (node.args.length) fail('CS1729', `'${t.s}' does not contain a constructor that takes ${node.args.length} arguments`, node.type ?? node, t.k === 'num' ? 'A list of numbers takes brackets: new int[3]' : ''); return this.lit(t, zero(t)); } if (!known?.ctors.length) fail(known ? 'CS0712' : 'CS0144', known ? `Cannot create an instance of the static class '${t.s}'` : `Cannot create an instance of the abstract type or interface '${t.s}'`, node);
    const map = t.k === 'gen' ? Object.fromEntries(({ Dictionary: ['K', 'V'] }[t.name] ?? ['T']).map((l, i) => [l, t.args[i]])) : {};
    const forms = known.ctors.map(c => ({ ...c, src: c, vars: [], ret: t, params: c.params.map(p => ({ ...p, type: fill(p.type, map) })) })), got = this.pick(forms, node, t.s, node.type ?? node, t.s), one = got.one; if (one.access === 'private' && this.cls?.type !== t) fail('CS0122', `'${shape(t.s, t.s, one)}' is inaccessible due to its protection level`, node.type ?? node, `Write public in front of ${t.s}( in the class.`);
    let e = one.src && !known.type?.user && !one.gen ? this.lift(t, got.args.length ? got.args : [{ g: false, f: () => undefined }], (...v) => one.fn(vm, null, ...v)) : this.liftG(t, got.args, function* (...v) { return yield* one.src.fn(vm, null, ...v); });
    if (node.init) e = this.initialize(e, t, node.init); return e;
  }
  initialize(e, t, init) {
    const vm = this.vm, steps = init.items.map(it => {
      if (it.kind === 'member') { if (t.user) this.hidden(this.user.get(t.name), it.name, it.at); const m = this.member(t, it.name); if (!m) this.noInit(t, it); if (m.kind !== 'prop' || !(m.set)) fail('CS0200', `Property or indexer '${t.k === 'array' ? 'Array' : t.s}.${it.name}' cannot be assigned to -- it is read only`, it.at); const v = it.value.k === 'init' ? this.initialize({ t: m.type, g: false, f: () => null }, m.type, it.value) : this.copied(this.to(this.ex(it.value, m.type), m.type, it.value)); return { v: [v], f: (o, x) => m.set(vm, o, x) }; }
      if (it.kind === 'index') { const d = this.indexer(t, it.key); const v = this.copied(this.to(this.ex(it.value, d.item), d.item, it.value)); return { v: [d.key, v], f: (o, k, x) => d.set(o, k, x) }; }
      const add = this.member(t, 'Add'); if (!add) fail('CS1922', `Cannot initialize type '${t.s}' with a collection initializer because it does not implement 'System.Collections.IEnumerable'`, init); const got = this.pick(add.list, { args: it.values.map(x => ({ name: null, e: x, at: x })), f: { at: it.values[0] } }, 'Add', it.values[0]); return { v: got.args, f: (o, ...x) => got.one.fn(vm, o, ...x) };
    });
    const all = steps.flatMap(s => s.v), g = e.g || all.some(p => p.g);
    if (!g) return { t: e.t, g, f: fr => { const o = e.f(fr); for (const s of steps) s.f(o, ...s.v.map(p => p.f(fr))); return o; } };
    return { t: e.t, g, f: function* (fr) { const o = e.g ? yield* e.f(fr) : e.f(fr); for (const s of steps) { const v = []; for (const p of s.v) v.push(p.g ? yield* p.f(fr) : p.f(fr)); s.f(o, ...v); } return o; } };
  }
  noInit(t, it) { const names = this.defOf(t).flatMap(d => [...d.def.items.keys()]), near = nearest(it.name, names); fail('CS0117', `'${t.s}' does not contain a definition for '${it.name}'`, it.at, near ? `Did you mean ${near}?` : ''); }
  newArray(node, want) {
    let of = node.type ? this.type(node.type) : null; const items = node.init?.items;
    if (!of) { const es = items.map(x => this.ex(x)); of = bestOf(es); if (!of) fail('CS0826', 'No best type found for implicitly-typed array', node); }
    const t = arr(of); void want;
    if (node.size) { const n = this.to(this.ex(node.size, T.int), T.int, node.size); if (items && n.c !== undefined && n.c !== items.length) fail('CS0847', `An array initializer of length '${n.c}' is expected`, node.init); if (!items) return this.lift(t, [n], k => { if (k < 0) throw new RunError('System.OverflowException', 'Arithmetic operation resulted in an overflow.', 'An array can\'t have a size below zero.'); if (k > 5e6) throw new RunError('LabLimit', 'The lab makes arrays of up to 5,000,000 items.'); const a = new Array(k); for (let i = 0; i < k; i++) a[i] = zero(of, this); return a; }); }
    return this.items(items, of, t);
  }
  /** An item between [ and ]: C# has only one message for a value that does not fit. */
  item(e, of, x) { try { return this.to(e, of, x); } catch (err) { if (this.inList && err instanceof CompileError && ['CS0266', 'CS0031', 'CS0664'].includes(err.code)) err.message = `Cannot implicitly convert type '${fullName(e.t)}' to '${fullName(of)}'`, err.code = 'CS0029'; throw err; } }
  items(items, of, t) { const es = items.map(x => x.k === 'spread' ? { spread: true, ...this.ex(x.e) } : x.k === 'list' && x.brace ? this.items(x.items, of.of ?? of, of) : this.copied(this.item(this.ex(x, of), of, x, t))); if (!es.length) return { t, g: false, f: () => [] }; return this.lift(t, es, (...v) => v.flatMap((x, i) => es[i].spread ? x : [x])); }
  listEx(node, want) {
    if (!want) fail('CS9176', 'There is no target type for the collection expression.', node, 'Write the type in the place of var, such as int[].');
    const of = itemOf(want); if (!of || want === T.string) fail(node.brace ? 'CS0622' : 'CS9174', node.brace ? 'Can only use array initializer expressions to assign to array types. Try using a new expression instead.' : `Cannot initialize type '${want.s}' with a collection expression because the type is not constructible.`, node); const was = this.inList; this.inList = !node.brace; try { return this.items(node.items, of, want); } finally { this.inList = was; }
  }

  // Places that can hold a value
  /** Is this a value that some code handed over, and not a variable, a field or a place in an array? */
  isCopy(n, e) { if (n.k === 'paren') return this.isCopy(n.e, e); if (n.k === 'name' || n.k === 'this') return !!e.prop?.auto; if (n.k === 'index') return this.ex(n.e).t.k !== 'array'; if (n.k === 'member') return !e.prop || !!e.prop.auto || !this.user.has(this.ex(n.e).t.name); return true; }
  copyName(n, e) { if (n.k === 'index') return `${this.ex(n.e).t.s}.this[int]`; if (n.k === 'member') return `${this.staticOf(n.e)?.name ?? this.ex(n.e).t.s}.${n.name}`; if (n.k === 'name') return `${this.cls?.name}.${n.name}`; return e.t.s; }
  target(node) {
    const vm = this.vm;
    if (node.k === 'paren') return this.target(node.e);
    if (node.k === 'name') {
      this.early(node); const s = this.lookup(node.name); if (s && s.kind !== 'func') { if (s.constant !== undefined) fail('CS0131', 'The left-hand side of an assignment must be a variable, property or indexer', node, `${s.name} is a constant. Its value stays.`); if (s.fixed) fail(s.fixed === 'using variable' ? 'CS1656' : 'CS1656', `Cannot assign to '${s.name}' because it is a '${s.fixed}'`, node); const c = this.cell(s); return { t: s.type, parts: [], sym: s, get: fr => c(fr).x, set: (fr, v) => { c(fr).x = v; } }; }
      if (s) fail('CS1656', `Cannot assign to '${s.name}' because it is a 'method group'`, node);
      if (this.cls && !this.inStatic && this.cls.primary?.some(p => p.name === node.name) && !this.cls.items.has(node.name)) { const p = this.cls.primary.find(p => p.name === node.name), key = '\u0001' + p.name; return { t: p.type, parts: [], get: fr => fr.self.f[key], set: (fr, v) => { fr.self.f[key] = v; } }; }
    }
    if (node.k === 'index') {
      const a = this.ex(node.e), d = this.indexer(a.t, node.index, a, node); if (d.range) return { t: d.item, parts: [a, ...d.keys], get: (fr, o, ...k) => d.get(o, ...k), set: null };
      return { t: d.item, parts: [a, d.key], get: (fr, o, k) => d.get(o, k), set: d.set ? (fr, v, o, k) => d.set(o, k, v) : null, readOnly: `Property or indexer '${a.t.s}.this[int]' cannot be assigned to -- it is read only` };
    }
    if (node.k === 'name' || node.k === 'member') {
      node.hook = true; const e = node.k === 'name' ? this.nameEx(node) : this.memberEx(node); if (e.event) return { t: e.t, event: e.event, parts: e.obj ? [e.obj] : [] };
      if (e.prop) {
        const m = e.prop, inCtor = this.cls && this.fn.name === this.cls.name; const obj = e.obj; if (node.k === 'member' && obj && obj.t.k === 'cls' && obj.t.struct && this.isCopy(node.e, obj)) fail('CS1612', `Cannot modify the return value of '${this.copyName(node.e, obj)}' because it is not a variable`, node.e, 'This is a copy. Store it in a variable first, change that, and put it back.');
        const ro = !m.set || (m.readOnly && !inCtor); const nil = o => { if (o === null) throw new RunError('System.NullReferenceException', 'Object reference not set to an instance of an object.', `There is nothing in front of .${node.name}. The value there is null.`); return o; };
        return { t: m.type, parts: obj ? [obj] : [], get: m.genGet ? null : (fr, o) => m.get(vm, obj ? nil(o) : undefined), set: ro ? null : obj ? (fr, v, o) => m.set(vm, nil(o), v) : (fr, v) => m.set(vm, null, v), readOnly: `Property or indexer '${node.k === 'member' ? (obj ? obj.t.k === 'array' ? 'Array' : obj.t.s : node.e.name) + '.' : ''}${node.name}' cannot be assigned to -- it is read only`, evt: null };
      }
      if (e.method || e.group) fail('CS1656', `Cannot assign to '${node.name}' because it is a 'method group'`, node);
    }
    fail('CS0131', 'The left-hand side of an assignment must be a variable, property or indexer', node, node.k === 'lit' ? 'A number can\'t take a value. The name goes on the left, the value on the right.' : 'The name goes on the left, the value on the right.');
  }
  read(t) { return this.lift(t.t, t.parts, (...o) => t.get(null, ...o)); }
  indexer(t, index, a, node) {
    const outside = (k, n) => new RunError('System.IndexOutOfRangeException', 'Index was outside the bounds of the array.', n === 0 ? 'The list is empty.' : `There is no item ${k} in a list of ${n}. The first one is number 0, the last one number ${n - 1}.`);
    const outList = (k, n) => new RunError('System.ArgumentOutOfRangeException', "Index was out of range. Must be non-negative and less than the size of the collection. (Parameter 'index')", n === 0 ? 'The list is empty.' : `There is no item ${k} in a list of ${n}. The first one is number 0, the last one number ${n - 1}.`);
    if (t.k === 'gen' && t.name === 'Dictionary') { const [K, V] = t.args, key = this.to(this.ex(index, K), K, index); return { key, item: V, get: (o, k) => { if (!o.m.has(k)) throw new RunError('System.Collections.Generic.KeyNotFoundException', `The given key '${format(k, K)}' was not present in the dictionary.`, 'Nothing was stored under this name.'); return o.m.get(k); }, set: (o, k, v) => { o.m.set(k, v); } }; }
    const seq = t.k === 'array' || t === T.string || (t.k === 'gen' && ['List', 'IReadOnlyList', 'IList', 'ReadOnlySpan', 'Span'].includes(t.name)); if (!seq) { if (t.k === 'group') fail('CS0021', `Cannot apply indexing with [] to an expression of type 'method group'`, node ?? index); fail('CS0021', `Cannot apply indexing with [] to an expression of type '${t.s}'`, node ?? index); }
    const item = itemOf(t), text = t === T.string, isList = t.k === 'gen' && !t.name.endsWith('Span'), err = isList ? outList : outside;
    if (index.k === 'range') { const ends = [index.from, index.to].map(x => x ? x.k === 'fromEnd' ? { end: true, e: this.to(this.ex(x.e, T.int), T.int, x.e) } : { e: this.to(this.ex(x, T.int), T.int, x) } : null); const keys = ends.filter(Boolean).map(x => x.e), res = text ? T.string : t; return { range: true, item: res, keys, get: (o, ...k) => { let i = 0; const n = o.length, p = ends.map((x, w) => x ? x.end ? n - k[i++] : k[i++] : w ? n : 0); if (p[0] < 0 || p[1] > n || p[0] > p[1]) throw new RunError('System.ArgumentOutOfRangeException', 'Specified argument was out of the range of valid values.', `The range does not fit into ${n} items.`); return o.slice(p[0], p[1]); } }; }
    const back = index.k === 'fromEnd', n = back ? index.e : index, key = this.to(this.ex(n, T.int), T.int, n), at = back ? (o, k) => o.length - k : (o, k) => k; void a;
    const nil = o => { if (o === null) throw new RunError('System.NullReferenceException', 'Object reference not set to an instance of an object.', 'There is no list here. The value is null.'); return o; };
    return { key, item, get: (o, k) => { k = at(nil(o), k); if (k < 0 || k >= o.length) throw err(k, o.length); return text ? o.charCodeAt(k) : o[k]; }, set: text || (t.k === 'gen' && (t.name === 'IReadOnlyList' || t.name === 'ReadOnlySpan')) ? null : (o, k, v) => { k = at(nil(o), k); if (k < 0 || k >= o.length) throw err(k, o.length); o[k] = v; } };
  }
  assign(node) {
    const t = this.target(node.left), vm = this.vm;
    if (t.event) { if (node.op !== '+=' && node.op !== '-=') this.onlyHook(t.event, t.parts[0]?.t.s ?? '', node.left.name, node.left.at ?? node.left, 'Add your function with +='); const h = this.to(this.ex(node.right, t.t), t.t, node.right); return this.lift(T.void, [...t.parts, h], (...v) => { const d = v.pop(); t.event.add(vm, v[0], d, node.op === '-='); }); }
    if (!t.set) fail('CS0200', t.readOnly ?? 'It is read only', node.left, 'This value can be read, but not changed.');
    if (node.op === '=') {
      let v; if (t.sym) { v = this.copied(this.to(this.ex(node.right, t.t), t.t, node.right)); this.done.add(t.sym); } else v = this.copied(this.to(this.ex(node.right, t.t), t.t, node.right));
      const k = t.parts.length, parts = [...t.parts, v];
      if (!parts.some(p => p.g)) { const vf = v.f; if (k === 0) return { t: t.t, g: false, f: fr => { const x = vf(fr); t.set(fr, x); return x; } }; const fs = t.parts.map(p => p.f); return { t: t.t, g: false, f: fr => { const o = fs.map(f => f(fr)), x = vf(fr); t.set(fr, x, ...o); return x; } }; }
      return { t: t.t, g: true, f: function* (fr) { const o = []; for (const p of parts) o.push(p.g ? yield* p.f(fr) : p.f(fr)); const x = o.pop(); t.set(fr, x, ...o); return x; } };
    }
    if (t.sym && t.sym.fn === this.fn && !this.done.has(t.sym)) fail('CS0165', `Use of unassigned local variable '${t.sym.name}'`, node.left, `${t.sym.name} has no value yet. Give it one where you declare it: ${t.t.s} ${t.sym.name} = 0;`);
    if (node.op === '??=') { const v = this.to(this.ex(node.right, t.t), t.t, node.right); return { t: t.t, g: true, f: function* (fr) { const o = []; for (const p of t.parts) o.push(p.g ? yield* p.f(fr) : p.f(fr)); let x = t.get(fr, ...o); if (x === null || x === undefined) { x = v.g ? yield* v.f(fr) : v.f(fr); t.set(fr, x, ...o); } return x; } }; }
    const op = node.op.slice(0, -1), right = this.ex(node.right, t.t.k === 'enum' ? t.t : null), old = { t: t.t, g: false, f: null, c: undefined }, res = this.operate(op, old, right, node, node.left, node.right);
    let back = null; if (res.t !== t.t) { if (distance(res.t, t.t) >= 0) back = convert(res.t, t.t); else if (isNum(res.t) && (isNum(t.t) || t.t === T.char) && (distance(right.t, t.t, right.c) >= 0 || op === '<<' || op === '>>')) back = castNum(res.t, t.t); else this.wrong({ t: res.t }, t.t, node); }
    const split = this.threads, g = split || right.g || t.parts.some(p => p.g), k = res.fn; const go = (fr, o, b) => { let x = k(t.get(fr, ...o), b); if (back) x = back(x); t.set(fr, x, ...o); return x; };
    if (!g) { const fs = t.parts.map(p => p.f), rf = right.f; return { t: t.t, g, f: fr => { const o = fs.map(f => f(fr)); const was = t.get(fr, ...o), b = rf(fr); let x = k(was, b); if (back) x = back(x); t.set(fr, x, ...o); return x; } }; }
    void go; return { t: t.t, g: true, f: function* (fr) { const o = []; for (const p of t.parts) o.push(p.g ? yield* p.f(fr) : p.f(fr)); const was = t.get(fr, ...o), b = right.g ? yield* right.f(fr) : right.f(fr); if (split && vm.split()) yield; let x = k(was, b); if (back) x = back(x); t.set(fr, x, ...o); return x; } };
  }
  incdec(node) {
    const t = this.target(node.e); if (!t.set) fail('CS0200', t.readOnly ?? 'It is read only', node.e); if (!isNum(t.t) && t.t !== T.char && t.t.k !== 'enum') fail('CS0023', `Operator '${node.op}' cannot be applied to operand of type '${t.t.s}'`, node);
    if (t.sym && t.sym.fn === this.fn && !this.done.has(t.sym)) fail('CS0165', `Use of unassigned local variable '${t.sym.name}'`, node.e, `${t.sym.name} has no value yet. Give it one where you declare it: ${t.t.s} ${t.sym.name} = 0;`);
    const d = node.op === '++' ? 1 : -1, w = wrap[t.t.k === 'enum' ? 'int' : t.t.s], pre = node.prefix, vm = this.vm; if (this.threads) return { t: t.t, g: true, f: function* (fr) { const o = []; for (const p of t.parts) o.push(p.g ? yield* p.f(fr) : p.f(fr)); const a = t.get(fr, ...o); if (vm.split()) yield; const b = w(a + d); t.set(fr, b, ...o); return pre ? b : a; } }; if (!t.parts.length) return { t: t.t, g: false, f: fr => { const a = t.get(fr), b = w(a + d); t.set(fr, b); return pre ? b : a; } };
    const run = (fr, o) => { const a = t.get(fr, ...o), b = w(a + d); t.set(fr, b, ...o); return pre ? b : a; }; if (!t.parts.some(p => p.g)) { const fs = t.parts.map(p => p.f); return { t: t.t, g: false, f: fr => run(fr, fs.map(f => f(fr))) }; }
    return { t: t.t, g: true, f: function* (fr) { const o = []; for (const p of t.parts) o.push(p.g ? yield* p.f(fr) : p.f(fr)); return run(fr, o); } };
  }

  // Operators
  unaryEx(node) {
    const e = this.ex(node.e), bad = () => fail('CS0023', `Operator '${node.op}' cannot be applied to operand of type '${e.t.s}'`, node, node.op === '!' ? '! turns true into false. It needs a value that is true or false.' : '');
    if (node.op === '!') { if (e.t !== T.bool) bad(); const r = this.lift(T.bool, [e], v => !v); if (e.c !== undefined) r.c = !e.c; return r; }
    if (node.op === '~' && e.t.k === 'enum') { const r = this.lift(e.t, [e], v => ~v); if (e.c !== undefined) r.c = ~e.c; return r; }
    if (!isNum(e.t) && e.t !== T.char) bad(); if (node.op === '-' && node.e.k === 'lit' && node.e.type === 'uint' && node.e.v === 2147483648) return this.lit(T.int, -2147483648);
    const t = node.op === '-' && e.t === T.uint ? T.long : WIDE(e.t); if (node.op === '~' && !isInt(t)) bad(); if (node.op === '-' && t === T.ulong) bad();
    const w = wrap[t.s], fn = node.op === '-' ? isInt(t) ? v => w(0 - v) : v => -v : node.op === '~' ? t === T.long || t === T.ulong ? v => Number(BigInt.asIntN(64, ~BigInt(v))) : v => w(~v) : v => v; const r = this.lift(t, [e], fn); if (e.c !== undefined) r.c = fn(e.c); return r;
  }
  binaryEx(node) {
    const op = node.op;
    if (op === '&&' || op === '||') {
      const a = this.ex(node.a), b = this.ex(node.b); if (a.t !== T.bool || b.t !== T.bool) this.badOp(node, a, b); const or = op === '||'; let c; if (a.c !== undefined && b.c !== undefined) c = or ? a.c || b.c : a.c && b.c;
      if (!a.g && !b.g) return { t: T.bool, c, g: false, f: or ? fr => a.f(fr) || b.f(fr) : fr => a.f(fr) && b.f(fr) }; return { t: T.bool, c, g: true, f: function* (fr) { const x = a.g ? yield* a.f(fr) : a.f(fr); if (x === or) return x; return b.g ? yield* b.f(fr) : b.f(fr); } };
    }
    if (op === '??') { const a = this.ex(node.a); if (a.t.k !== 'nullable' && isValue(a.t)) fail('CS0019', `Operator '??' cannot be applied to operands of type '${a.t.s}' and '${this.ex(node.b).t.s}'`, node); const of = a.t.k === 'nullable' ? a.t.of : a.t, b0 = this.ex(node.b, of), t = distance(b0.t, of, b0.c) >= 0 ? of : a.t, b = this.to(b0, t, node.b); return { t, g: true, f: function* (fr) { const x = a.g ? yield* a.f(fr) : a.f(fr); return x === null || x === undefined ? b.g ? yield* b.f(fr) : b.f(fr) : x; } }; }
    const a = this.ex(node.a), b = this.ex(node.b); const r = this.operate(op, a, b, node, node.a, node.b);
    const out = this.lift(r.t, [a, b], r.fn); if (a.c !== undefined && b.c !== undefined && r.fn && !(r.t === T.string && (a.t !== T.string || b.t !== T.string))) { let c; try { c = r.fn(a.c, b.c); } catch (e) { if (!(e instanceof RunError)) throw e; c = undefined; } if (r.exact !== undefined && (r.t === T.int || r.t === T.uint) && !inRange(r.exact(a.c, b.c), r.t)) fail('CS0220', 'The operation overflows at compile time in checked mode', node, `An ${r.t.s} ends at ${r.t === T.int ? '2,147,483,647' : '4,294,967,295'}.`); out.c = c; } return out;
  }
  badOp(node, a, b) {
    const n = t => t === T.null ? '<null>' : t.s, op = node.op.length > 1 && node.k === 'assign' ? node.op : node.op; let hint = '';
    if ((op === '&&' || op === '||') && (isNum(a.t) || isNum(b.t))) hint = `Each side of ${op} needs its own question. Write x > 1 ${op} x < 5, not x > 1 ${op} 5.`; else if (a.t === T.bool && ['<', '>', '<=', '>='].includes(op)) hint = 'C# compares two values at a time. Write 1 < x && x < 5.'; else if (a.t === T.string && isNum(b.t) || b.t === T.string && isNum(a.t)) hint = 'One side is a text, the other one a number. int.Parse(text) makes a number.'; else if (a.t.k === 'group' || b.t.k === 'group') hint = 'To run a function, put parentheses after its name: ().';
    fail('CS0019', `Operator '${op}' cannot be applied to operands of type '${n(a.t)}' and '${n(b.t)}'`, node, hint);
  }
  /** What an operator gives for two values: its type and a function. */
  operate(op, a, b, node, na, nb) {
    const bad = () => this.badOp(node, a, b), A = a.t, B = b.t; void nb; if (A.k === 'group' || B.k === 'group' || A === T.void || B === T.void) bad(); if (A.ops?.[op] && B === A) return A.ops[op];
    if (op === '+' && (A === T.string || B === T.string)) return { t: T.string, fn: (x, y) => format(x, A) + format(y, B) };
    if (op === '==' || op === '!=') {
      const eq = op === '=='; const nl = A === T.null || B === T.null; const ref = t => !isValue(t) || t.k === 'nullable';
      if (nl) { if (!ref(A) && A !== T.null || !ref(B) && B !== T.null) bad(); return { t: T.bool, fn: (x, y) => (x === y) === eq }; }
      const x0 = A.k === 'nullable' ? A.of : A, y0 = B.k === 'nullable' ? B.of : B; if (isNum(x0) || x0 === T.char) { if (!(isNum(y0) || y0 === T.char)) bad(); this.promote(x0, y0, a, b, bad); return { t: T.bool, fn: (x, y) => (x === y) === eq }; }
      if (x0.k === 'enum' && b.c === 0 && B === T.int || y0.k === 'enum' && a.c === 0 && A === T.int) return { t: T.bool, fn: (x, y) => (x === y) === eq }; if (x0 !== y0 && distance(x0, y0) < 0 && distance(y0, x0) < 0) bad(); if (x0.k === 'cls' && x0.record) return { t: T.bool, fn: (x, y) => (x === y || !!x && !!y && x.same(y)) === eq }; if (x0.k === 'cls' && x0.struct) bad(); if (x0 === T.object) return { t: T.bool, fn: (x, y) => ((x?.box ? x.v : x) === (y?.box ? y.v : y)) === eq }; return { t: T.bool, fn: (x, y) => (x === y) === eq };
    }
    if (['&', '|', '^'].includes(op)) {
      if (A === T.bool && B === T.bool) return { t: T.bool, fn: op === '&' ? (x, y) => x && y : op === '|' ? (x, y) => x || y : (x, y) => x !== y };
      if (A.k === 'enum' && (A === B || b.c === 0) || B.k === 'enum' && a.c === 0) { const t = A.k === 'enum' ? A : B; return { t, fn: op === '&' ? (x, y) => x & y : op === '|' ? (x, y) => x | y : (x, y) => x ^ y }; }
    }
    if (A.k === 'enum' || B.k === 'enum') { if ((op === '+' || op === '-') && (A.k !== 'enum' || B.k !== 'enum')) { const t = A.k === 'enum' ? A : B; return { t, fn: op === '+' ? (x, y) => x + y | 0 : (x, y) => x - y | 0 }; } if (A === B && ['<', '>', '<=', '>='].includes(op)) return { t: T.bool, fn: cmp(op) }; if (op === '-' && A === B) return { t: T.int, fn: (x, y) => x - y }; bad(); }
    const num = t => isNum(t) || t === T.char; if (!num(A) || !num(B)) bad();
    if (op === '<<' || op === '>>') { const t = WIDE(A); if (!isInt(t) || !isInt(B) && B !== T.char || distance(B, T.int, b.c) < 0) bad(); if (t === T.long || t === T.ulong) return { t, fn: (x, n) => { const r = op === '<<' ? BigInt(x) << BigInt(n & 63) : BigInt(x) >> BigInt(n & 63); return wrap[t.s](Number(t === T.long ? BigInt.asIntN(64, r) : BigInt.asUintN(64, r))); } }; return { t, fn: op === '<<' ? t === T.uint ? (x, n) => x << n >>> 0 : (x, n) => x << n : t === T.uint ? (x, n) => x >>> n : (x, n) => x >> n }; }
    const t = this.promote(A, B, a, b, bad); if (['<', '>', '<=', '>='].includes(op)) return { t: T.bool, fn: t === T.float ? ((c, f) => (x, y) => c(f(x), f(y)))(cmp(op), Math.fround) : cmp(op) };
    if (['&', '|', '^'].includes(op)) { if (!isInt(t)) bad(); if (t === T.long || t === T.ulong) return { t, fn: (x, y) => { const p = BigInt(x), q = BigInt(y); return Number(BigInt.asIntN(64, op === '&' ? p & q : op === '|' ? p | q : p ^ q)); } }; const u = t === T.uint; return { t, fn: op === '&' ? u ? (x, y) => (x & y) >>> 0 : (x, y) => x & y : op === '|' ? u ? (x, y) => (x | y) >>> 0 : (x, y) => x | y : u ? (x, y) => (x ^ y) >>> 0 : (x, y) => x ^ y }; }
    if (isInt(t) && (op === '/' || op === '%') && b.c === 0) fail('CS0020', 'Division by constant zero', node, 'Nothing can be split into zero parts.');
    const w = wrap[t.s], big = t === T.long || t === T.ulong, zeroErr = () => { throw new RunError('System.DivideByZeroException', 'Attempted to divide by zero.', 'The number to divide by is 0 here.'); }; void na;
    if (isInt(t)) switch (op) {
      case '+': return { t, fn: (x, y) => w(x + y), exact: (x, y) => x + y }; case '-': return { t, fn: (x, y) => w(x - y), exact: (x, y) => x - y };
      case '*': return { t, exact: (x, y) => x * y, fn: big ? (x, y) => w(x * y) : t === T.uint ? (x, y) => Math.imul(x, y) >>> 0 : Math.imul };
      case '/': return { t, fn: big ? (x, y) => y === 0 ? zeroErr() : Number(BigInt(x) / BigInt(y)) : (x, y) => y === 0 ? zeroErr() : w(Math.trunc(x / y)) }; case '%': return { t, fn: (x, y) => y === 0 ? zeroErr() : (x % y) + 0 };
    }
    const r = t === T.float ? Math.fround : null, one = { '+': (x, y) => x + y, '-': (x, y) => x - y, '*': (x, y) => x * y, '/': (x, y) => x / y, '%': (x, y) => x % y }[op]; if (!one) bad(); return { t, fn: r ? (x, y) => r(one(r(x), r(y))) : one };
  }
  promote(A, B, a, b, bad) {
    if (A === T.double || B === T.double) return T.double; if (A === T.float || B === T.float) return T.float;
    if (A === T.ulong || B === T.ulong) { const o = A === T.ulong ? B : A, oc = A === T.ulong ? b : a; if (['sbyte', 'short', 'int', 'long'].includes(o.s) && !(oc.c !== undefined && oc.c >= 0)) bad(); return T.ulong; }
    if (A === T.long || B === T.long) return T.long; if (A === T.uint || B === T.uint) { const o = A === T.uint ? B : A, oc = A === T.uint ? b : a; if (['sbyte', 'short', 'int'].includes(o.s)) return oc.c !== undefined && oc.c >= 0 ? T.uint : T.long; return T.uint; } return T.int;
  }
  cast(node) {
    const t = this.type(node.type), e = this.ex(node.e, t); if (e.t === t) return e; if (e.t.k === 'group') return this.groupTo(e, t, node.e); if (e.t.k === 'nullable' && e.t.of === t) return this.lift(t, [e], v => { if (v === null) throw new RunError('System.InvalidOperationException', 'Nullable object must have a value.'); return v; });
    const from = e.t.k === 'enum' ? e.t.under : e.t, num = x => isNum(x) || x === T.char; let fn = null;
    if (num(from) && num(t)) fn = t === T.char ? castNum(from, T.ushort) : castNum(from, t); else if (num(from) && t.k === 'enum') fn = castNum(from, t.under); else if (distance(e.t, t, e.c) >= 0) return this.to(e, t, node.e); else if (e.t === T.object) return this.lift(t, [e], v => { if (v?.box) { if (v.box !== t) throw new RunError('System.InvalidCastException', `Unable to cast object of type '${v.box.s}' to type '${t.s}'.`); return v.v; } return v; });
    if (!fn) fail('CS0030', `Cannot convert type '${e.t.s}' to '${t.s}'`, node, e.t === T.string && isNum(t) ? `${t.s}.Parse(text) makes a number from a text.` : t === T.bool ? 'Compare it: x != 0' : ''); if (e.c !== undefined && isInt(from) && isInt(t) && !inRange(e.c, t)) fail('CS0221', `Constant value '${e.c}' cannot be converted to a '${t.s}' (use 'unchecked' syntax to override)`, node, `${e.c} does not fit into a ${t.s}.`);
    if (e.c !== undefined && !isInt(from) && isInt(t) && !inRange(Math.trunc(e.c), t)) fail('CS0221', `Constant value '${format(e.c, from)}' cannot be converted to a '${t.s}' (use 'unchecked' syntax to override)`, node); const r = this.lift(t, [e], fn); if (e.c !== undefined) r.c = fn(e.c); return r;
  }
  condEx(node, want) {
    const c = this.cond(node.cond); let a = this.ex(node.a, want), b = this.ex(node.b, want), t = a.t; if (a.t !== b.t) { const ab = distance(a.t, b.t, a.c), ba = distance(b.t, a.t, b.c); if (ab >= 0 && ba < 0 || ab >= 0 && ba >= 0 && ba > ab && isNum(b.t)) t = b.t; else if (ba >= 0) t = a.t; else if (want && a.t.k !== 'group' && distance(a.t, want, a.c) >= 0 && distance(b.t, want, b.c) >= 0) t = want; else fail('CS0173', `Type of conditional expression cannot be determined because there is no implicit conversion between '${a.t.s}' and '${b.t.s}'`, node, 'Both answers need the same type.'); }
    a = this.to(a, t, node.a); b = this.to(b, t, node.b); let k; if (c.c !== undefined && a.c !== undefined && b.c !== undefined) k = c.c ? a.c : b.c; if (!c.g && !a.g && !b.g) return { t, c: k, g: false, f: fr => c.f(fr) ? a.f(fr) : b.f(fr) }; return { t, c: k, g: true, f: function* (fr) { const x = (c.g ? yield* c.f(fr) : c.f(fr)) ? a : b; return x.g ? yield* x.f(fr) : x.f(fr); } };
  }
  switchEx(node, want) {
    const v = this.ex(node.value), arms = node.arms.map(m => { this.open(); try { return { p: this.pattern(m.p, v.t), w: m.when ? this.cond(m.when) : null, e: this.ex(m.value, want), n: m.value }; } finally { this.close(); } }), t = want && !arms.every(m => m.e.t === arms[0].e.t) ? want : bestOf(arms.map(m => m.e)) ?? want; if (!t) fail('CS8506', 'No best type was found for the switch expression.', node); for (const m of arms) m.e = this.to(m.e, t, m.n);
    return { t, g: true, f: function* (fr) { const x = v.g ? yield* v.f(fr) : v.f(fr); for (const m of arms) if ((yield* m.p.f(x, fr)) && (!m.w || (m.w.g ? yield* m.w.f(fr) : m.w.f(fr)))) return m.e.g ? yield* m.e.f(fr) : m.e.f(fr); throw new RunError('System.Runtime.CompilerServices.SwitchExpressionException', 'Non-exhaustive switch expression failed to match its input.', `No line of the switch fits the value ${format(x, v.t)}. Add one that starts with _ =>`); } };
  }
}

const cmp = op => ({ '<': (x, y) => x < y, '>': (x, y) => x > y, '<=': (x, y) => x <= y, '>=': (x, y) => x >= y })[op];
const WIDE = t => t === T.char || ['byte', 'sbyte', 'short', 'ushort'].includes(t.s) ? T.int : t;
const partial = t => t;
function explicit(a, b) { const n = t => isNum(t) || t === T.char || t.k === 'enum'; return n(a) && n(b) || a === T.object && b !== T.void || a.k === 'nullable' && (a.of === b || explicit(a.of, b)); }
function bestOf(es) { let t = es[0]?.t; if (!t) return null; for (const e of es) { if (e.t === t) continue; if (distance(t, e.t, undefined) >= 0 || t === T.null) t = e.t; } return es.every(e => distance(e.t, t, e.c) >= 0) && t !== T.null ? t : null; }
export function zero(t) { if (t.k === 'num' || t === T.char || t.k === 'enum') return 0; if (t === T.bool) return false; if (t.k === 'cls' && t.struct && t.fresh) return t.fresh(); return null; }
function pathOf(n) { if (n.k === 'name') return [n.name]; if (n.k === 'member') { const p = pathOf(n.e); return p && [...p, n.name]; } return null; }
function nearest(name, all) {
  let best = null, top = 3; const low = name.toLowerCase();
  for (const n of all) { if (n.startsWith('\u0001') || n.startsWith('_')) continue; if (n.toLowerCase() === low) return n; if (Math.abs(n.length - name.length) > 2) continue; const d = edits(low, n.toLowerCase()); if (d < top && d < Math.max(2, name.length / 2)) { top = d; best = n; } }
  return best;
}
function edits(a, b) { const r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const q = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return r[b.length]; }
