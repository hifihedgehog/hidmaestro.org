// The lab's way in: compile a program, run it, hear what it says.
//   import { compile, runAll } from './lab.mjs'
//   const p = compile(text, { profiles, args: ['5'], io: { write, submit } });   throws a CompileError with code, line, col, hint
//   p.notes                                                                       the warnings of C#, with code, line, col, message, hint
//   const vm = p.start(); vm.run(vm.now + 160000)                                 160,000 units are 16 ms

import { Program } from './check.mjs';
import { makeLibrary, KEYS } from './host.mjs';
import { CompileError } from './parse.mjs';
import { RunError, format, T } from './types.mjs';
import ds4 from './ds4.mjs';

let shared = null;
export const library = () => shared ??= makeLibrary();
export function compile(source, options = {}) { return new Program(source, library(), options); }

/** Runs a program to its end or to a time (in seconds) without a page. For tests, quizzes and printed output.
 *  It knows one controller, the DualShock 4 of `new Pad()`. A program with another one needs `profiles` from devices.json. */
export function runAll(source, { profiles = [ds4], args = [], seconds = 600, steps = 5e6, script = null, ...rest } = {}) {
  let text = ''; const sent = [], hints = []; const io = { write: s => { text += s; }, submit: (p, seen) => sent.push({ at: p.vm.now, pad: p.index, ...seen }), raw: (p, b) => sent.push({ at: p.vm.now, pad: p.index, bytes: b }), hint: (h, line) => hints.push({ h, line }) };
  let program; try { program = compile(source, { profiles, args, io, ...rest }); } catch (e) { if (!(e instanceof CompileError)) throw e; return { ok: false, error: { code: e.code, line: e.line, col: e.col, message: e.message, hint: e.hint }, text, sent, hints }; }
  const vm = program.start(); script?.(vm); const how = vm.run(seconds * 1e7, steps);
  return { ok: how === 'end', how, error: vm.failed && { type: vm.failed.type, message: vm.failed.message, hint: vm.failed.hint, line: vm.failed.line }, text, sent, hints, notes: program.notes, time: vm.now / 1e7, steps: vm.steps, vm };
}
// The arrows of the D-pad are one number from 1 (up) around the clock to 8. The other buttons have a bit each.
const HATS = { 1: ['Up'], 2: ['Up', 'Right'], 3: ['Right'], 4: ['Down', 'Right'], 5: ['Down'], 6: ['Down', 'Left'], 7: ['Left'], 8: ['Up', 'Left'] };
const BITS = Object.fromEntries(KEYS.map((k, i) => [k, [1, 2, 4, 8, 0, 0, 0, 0, 16, 32, 8388608, 16777216, 256, 512, 64, 128][i]]).filter(([, b]) => b));
/** The buttons that went down in a program that runAll has run, in their order: [[seconds, 'Up'], ...]. */
export function presses(result) {
  const out = []; let was = new Set();
  for (const s of result.sent) { if (s.bytes) continue; const now = new Set([...(HATS[s.hat] ?? []), ...Object.keys(BITS).filter(k => Math.floor(s.buttons / BITS[k]) % 2)]); for (const k of now) if (!was.has(k)) out.push([s.at / 1e7, k]); was = now; }
  return out;
}
export { CompileError, RunError, format, T };
