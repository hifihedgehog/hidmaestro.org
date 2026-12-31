/* The code lab. A student writes C#, a controller on the screen does what the program says, and the stage shows what comes of
   it: a lock opens, a drum plays, a circle is drawn. The same text runs on a PC with HIDMaestro, where the controller is a
   real one. This page then listens to that controller, and the stage works the same way.

   The program runs on a clock of its own (code/machine.mjs) that follows the real one, so naps end where they end on a PC. */

import { Controls, blank } from "../lib/input.js";
import { Pad } from "../lib/pad.js";
import { $, el, setup, keep, choice, button, toggle, tasks, top, say, fmt, big } from "../lib/ui.js";
import { compile, CompileError } from "../../code/lab.mjs";
import { Editor } from "./editor.js";
import { members } from "./members.js";
import { pack, plain, unpack } from "./share.js";
import { NAME } from "./glyphs.js";
import { keysIn, pressed } from "./keys.js";
import { MISSIONS } from "./missions.js";

const UNIT = 1e7, LOOK = 40000;                                    // the machine counts 100 ns. A page looks at a controller every 4 ms.
const profiles = await (await fetch(new URL("../../code/devices.json", import.meta.url))).json();
const controls = new Controls(); top(controls);
const desk = $("#desk"), stage = $("#stage"), hand = $("#hand"), notes = $("#notes"), texts = {};
const missionOf = id => MISSIONS.find(m => m.id === id) ?? MISSIONS[0];

/* ---- the desk: the program, its buttons, its output ---- */

const head = el("div", "desk-head", desk), pickBox = el("label", "pick", head); el("span", "vh", pickBox, "What to do"); const pick = el("select", "", pickBox);
for (const m of MISSIONS) { const o = el("option", "", pick, m.title); o.value = m.id; }
pick.addEventListener("change", () => { for (const k of Object.keys(setup)) if (!["look", "pc"].includes(k)) keep({ [k]: null }); keep({ do: pick.value }); go(pick.value); });
const file = el("span", "desk-file", head);
button(head, "Reset", () => { stop(); ed.replace(mission.program(setup)); fault(null); say("The first version of the program is back. Ctrl+Z takes this back."); }, "small").title = "Back to the first version of this program";
button(head, "Save", () => { const a = el("a"); a.href = URL.createObjectURL(new Blob([ed.text.replace(/\n/g, "\r\n")], { type: "text/plain" })); a.download = file.textContent; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }, "small").title = "Saves the program as a file for a PC";

const ed = new Editor(el("div", "", desk), { label: "Your program", members, onRun: () => run(), onChange: () => { edited(); } });
const faultBox = el("div", "fault", desk); faultBox.hidden = true; faultBox.setAttribute("role", "alert");

const bar = el("div", "desk-run", desk), runB = button(bar, "Run", () => run(), "ember"), stepB = button(bar, "Step", () => step()), stopB = button(bar, "Stop", () => stop()); runB.title = "Ctrl+Enter"; stepB.title = "One line at a time";
const slowly = toggle(bar, "Slowly", setup.slow === "1", v => { keep({ slow: v }); if (mode === "run" || mode === "slow") { mode = v ? "slow" : "run"; base = performance.now() - vm.now / 1e4; } });
const lineB = button(bar, "Insert", () => { lineBox.hidden = !lineBox.hidden; lineB.setAttribute("aria-expanded", !lineBox.hidden); }, ""); lineB.setAttribute("aria-expanded", "false"); lineB.classList.add("push");
const lineBox = el("div", "lines", desk); lineBox.hidden = true;

const strip = el("div", "strip", desk); strip.hidden = true; strip.setAttribute("role", "group"); strip.setAttribute("aria-label", "Keys for the program");
const out = el("div", "out", desk), term = el("div", "term", out), termText = el("pre", "", term), ask = el("form", "ask", term), askField = el("input", "", ask), vars = el("div", "vars", out); vars.hidden = true;
term.setAttribute("role", "log"); term.setAttribute("aria-label", "Output"); term.tabIndex = 0; ask.hidden = true; askField.type = "text"; askField.autocomplete = "off"; askField.setAttribute("aria-label", "The program waits for a line"); { const b = el("button", "small", ask, "Enter"); b.type = "submit"; }
ask.addEventListener("submit", e => { e.preventDefault(); print(askField.value + "\n"); vm?.type(askField.value); askField.value = ""; ask.hidden = true; });

let printed = "", shown = "";
const print = s => { printed += s; if (printed.length > 24000) printed = printed.slice(-20000).replace(/^.*\n/, ""); };
const key = k => { const p = pressed(k); if (p) vm?.press(p); };

/* A program that reads keys gets them from everywhere on the page, but not from a field, and not the two that press a button. The space bar and the arrows then don't move the page. */
let wants = null;                                                  // the keys that the program looks for, or null
addEventListener("keydown", e => {
    const at = e.target instanceof Element ? e.target : document.body; if (e.defaultPrevented || e.altKey || at.closest("input, select, textarea")) return; if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); return; }
    if (mode === "idle" || e.ctrlKey || e.metaKey || !(mission.ownKeys ? term.contains(at) : wants) || (e.key === "Enter" || e.key === " ") && at.closest("a, button, summary")) return;
    const far = k => k.length > 1 && k !== "Enter" && k !== "Escape"; if (far(e.key) && !wants?.some(w => w.any || far(w.k)) || !pressed(e.key)) return; e.preventDefault(); key(e.key); glow(e.key);      // the arrows go to a program that looks for one of them
});
function strips() {
    wants = mission.ownKeys ? null : keysIn(ed.text); strip.replaceChildren(); if (!wants) return; el("span", "", strip, "Press a key");
    for (const w of wants) { const b = button(strip, w.name, e => { if (!e.detail) key(w.k); }, "small"); b.setAttribute("aria-label", w.say); w.b = b; b.addEventListener("pointerdown", e => { if (e.button) return; e.preventDefault(); key(w.k); glow(w.k); }); }
}
function glow(k) { const b = wants?.find(w => w.k === k || w.any)?.b; if (!b) return; b.classList.add("down"); clearTimeout(b.up); b.up = setTimeout(() => b.classList.remove("down"), 130); }

/* A mistake, in the words of C# and in plain ones. */
function fault(e) {
    faultBox.hidden = !e; faultBox.replaceChildren(); ed.wrong(e?.line ? e : null); faulty = !!e; if (!e) return;
    const p = el("p", "", faultBox); if (e.line) { const b = button(p, `Line ${e.line}`, () => ed.go(e.line, e.col ?? 1), "small"); b.title = "Go there"; } el("b", "", p, e.message.split("\n")[0]); if (e.hint) el("p", "", faultBox, e.hint);
    el("p", "quiet", faultBox, e.code ? (e.code.startsWith("LAB") ? "" : `On a PC this is error ${e.code}.`) : `On a PC the program stops here with ${e.type}.`);
}
let faulty = false, later = 0;
function edited() {
    // The line that is marked belongs to the old text, so a program that goes line by line ends with a change.
    if (mode === "pause" || mode === "slow") { stop(); status("The program changed. Run or Step starts at the top."); }
    ed.running(null); if (faulty) { try { compile(ed.text, { profiles }); fault(null); } catch (e) { if (!(e instanceof CompileError)) throw e; fault(e); } }
    clearTimeout(later); later = setTimeout(store, 500); live.edited?.(ed.text);
}
/* What was typed goes into the address after a short rest, or at once when the person leaves the editor, so that "Copy link" always has all of it. */
async function store() { clearTimeout(later); later = 0; const t = ed.text, own = t !== mission.program(setup); if (own) texts[mission.id] = t; else delete texts[mission.id]; keep({ p: own ? plain(t) : null }); if (own) { const p = await pack(t); if (t === ed.text) keep({ p }); } }
ed.root.addEventListener("focusout", () => { if (later) store(); });

/* ---- the program runs ---- */

let vm = null, mode = "idle", base = 0, last = 0, turn = 0, next = null, seen = blank(), missed = new Set(), joined = new Set(), told = [], quick = 0, busySince = 0, by = "screen";

const BIT = { a: 1, b: 2, x: 4, y: 8, lb: 16, rb: 32, back: 64, start: 128, ls: 256, rs: 512, guide: 1024 };
function toState(s) {
    const st = blank(), k = s.sticks, h = s.hat, B = s.buttons; [st.lx, st.ly, st.rx, st.ry] = [k[0]?.[0] ?? 0, 0 - (k[0]?.[1] ?? 0), k[1]?.[0] ?? 0, 0 - (k[1]?.[1] ?? 0)]; st.lt = s.triggers[0] ?? 0; st.rt = s.triggers[1] ?? 0;
    for (const n in BIT) st.b[n] = B & BIT[n] ? 1 : 0; st.b.lt = Math.max(st.lt, B & 8388608 ? 1 : 0); st.b.rt = Math.max(st.rt, B & 16777216 ? 1 : 0);
    st.b.up = +(h === 1 || h === 2 || h === 8); st.b.right = +(h > 1 && h < 5); st.b.down = +(h > 3 && h < 7); st.b.left = +(h > 5); return st;
}

/* A new state of the controller, from the program or from a real one. */
function feed(s, t, who) {
    const old = seen; seen = s; by = who;
    for (const k in s.b) { const was = old.b[k] > 0.5, is = s.b[k] > 0.5; if (is !== was) (is ? live.press : live.release)?.(k, t, s); }
    live.move?.(s, t);
}
/* A game looks at a controller every few milliseconds. What comes and goes in between, it never sees. */
function sent(s) {
    const at = Math.ceil(vm.now / LOOK) * LOOK, st = toState(s);
    if (next && at > next.at) flush(); else if (next) for (const k in st.b) { const was = seen.b[k] > 0.5, mid = next.st.b[k] > 0.5, is = st.b[k] > 0.5; if (is === was && mid !== was) (was ? joined : missed).add(k); }
    next = { at, st };
}
function flush() { if (!next) return; const n = next; next = null; shownState = n.st; feed(n.st, n.at / UNIT, "code"); }
let shownState = null;

const io = {
    write: s => { print(s); live.wrote?.(s, vm.now / UNIT); }, clear: () => { printed = ""; live.cleared?.(); }, submit: (pad, s) => sent(s), raw: (pad, bytes, s) => { live.raw?.(bytes, vm.now / UNIT); if (s) sent(s); }, hint: (h, line) => { if (told.length < 3 && !told.some(q => q.hint === h)) told.push({ hint: h, line }); },
    created: pad => { live.created?.(pad); }, disposed: () => {}, beep: () => {},
};

function begin(how) {
    fault(null); printed = shown = ""; termText.textContent = ""; ask.hidden = true; told = []; missed.clear(); joined.clear(); next = null; seen = blank(); busySince = 0; vars.hidden = true; quick = 0;
    let p; try { p = compile(ed.text, { profiles, io, seed: +setup.seed || Math.floor(Math.random() * 1e9) }); } catch (e) { if (!(e instanceof CompileError)) throw e; fault(e); say(`Line ${e.line}: ${e.message}`); live.refused?.(e); return false; }
    strips(); vm = p.start(); lab.vm = vm; mode = how; base = performance.now(); last = base; turn = 0; runs++; live.start?.("code"); buttons(); store(); told = p.notes.slice(0, 2).map(w => ({ line: w.line, hint: `${w.message}. ${w.hint} On a PC this is warning ${w.code}.` })); if (told.length) tell(); return true;
}
let runs = 0;
function run() { if (mode === "pause") { mode = slowly.input.checked ? "slow" : "run"; base = performance.now() - vm.now / 1e4; ed.running(null); buttons(); listen(); return; } if (mode !== "idle") stop(); if (begin(slowly.input.checked ? "slow" : "run")) { if (mode === "slow") one(); live.ran?.(); listen(); show(); } }
/* The output is the program's window: it gets the keys, so that the space bar doesn't press Run once more and a letter doesn't end up in the text. */
const listen = () => { if (wants && mode !== "idle") term.focus({ preventScroll: true }); };
/* On a phone the stage may be out of sight when a program starts. */
function show() { const top = document.querySelector(".bar")?.getBoundingClientRect().bottom ?? 0, b = stage.getBoundingClientRect(); if (innerWidth < 780 && (b.top < top || b.bottom > innerHeight)) scrollBy({ top: b.top - top - 10, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
function step() { if (mode === "idle") { if (!begin("pause")) return; } else mode = "pause"; one(); buttons(); live.stepped?.(); }
/* One line. The line that is marked runs with the next step. A person who steps gives the game all the time it needs, so it sees every state. */
function one() { const r = vm.step(); flush(); if (!vm) return; if (r !== "end" && r !== "fail") { ed.running(r === "input" ? vm.main.line : vm.line); view(); } after(r); }

function stop() { if (mode === "idle") return; mode = "idle"; flush(); vm = null; ed.running(null); ask.hidden = true; askField.value = ""; rest(); live.end?.("stop", 0); status("Stopped."); buttons(); }
function finish(how) {
    const t = vm.now / UNIT; flush(); mode = "idle"; ed.running(null); ask.hidden = true; view(); draw(); if (how === "fail") fault(vm.failed); rest(); live.end?.(how, t);
    if (how === "end" && missed.size) told.push({ hint: `${[...missed].map(k => NAME[k] ?? k).join(" and ")} went down and up at once. A game looks about 250 times a second and missed it. Put a Wait between Press and Release.` });
    if (how === "end" && joined.size) told.push({ hint: `${[...joined].map(k => NAME[k] ?? k).join(" and ")} came up and went down again at once. A game looks about 250 times a second and saw one long press. Put a Wait between Release and Press.` });
    status(how === "end" ? `Ended after ${big(t, 2)} s` : `Stopped after ${big(t, 2)} s`); buttons(); tell();
}
function tell() { for (const p of faultBox.querySelectorAll(".note")) p.remove(); for (const q of told) el("p", "note", faultBox, (q.line ? `Line ${q.line}: ` : "") + q.hint); if (told.length) faultBox.hidden = false; }
function after(how) {
    if (how === "end" || how === "fail") return finish(how); const line = vm.tasks.some(t => t.waits === "line"); if (ask.hidden === line) { ask.hidden = !line; if (line) { term.scrollTop = 1e6; if ([runB, term, document.body].includes(document.activeElement)) askField.focus({ preventScroll: true }); early(); } }
}
/* Keys that came before the program asked for a line belong to that line, as on a PC. */
function early() {
    while (vm?.keys.length) { const { ch } = vm.keys.shift(); if (ch === 13) return ask.requestSubmit(); askField.value = ch === 8 ? askField.value.slice(0, -1) : ch >= 32 ? askField.value + String.fromCharCode(ch) : askField.value; }
}
const rest = () => { shownState = null; seen = blank(); played = null; if (controls.source.kind === "code") controls.choose("screen", false); };
/** Puts words into a box. A number and its unit stay on one line. */
function put(box, text) {
    let at = 0; box.replaceChildren();
    for (const m of text.matchAll(/[\d.]+ (?:s|ms|rad)\b/g)) { box.append(text.slice(at, m.index)); el("span", "nb", box, m[0]); at = m.index + m[0].length; }
    if (at < text.length) box.append(text.slice(at));
}
function status(t) { put(state, t); }
function buttons() { const on = mode !== "idle"; runB.textContent = mode === "pause" ? "Go on" : "Run"; stopB.disabled = !on; strip.hidden = !on || !wants; document.body.dataset.mode = mode; if (on) status(mode === "pause" ? "Paused" : "Running"); }
function view() { const l = vm ? vm.view().filter(v => v.text !== v.type && !/^(HM|System|Pad$)/.test(v.text)) : []; vars.hidden = !l.length; vars.replaceChildren(); for (const v of l.slice(0, 12)) { const r = el("div", "", vars); el("span", "", r, v.name); el("b", "", r, v.text); } }
function draw() { if (printed !== shown) { const end = term.scrollHeight - term.scrollTop - term.clientHeight < 30; termText.textContent = shown = printed; if (end) term.scrollTop = 1e6; } }

/** The time on the stage, in seconds since the program began. */
const clock = () => mode === "run" ? (performance.now() - base) / 1000 : vm ? vm.now / UNIT : 0;

function frame(now) {
    requestAnimationFrame(frame);
    if (now - last > 400 && mode === "run") base += now - last - 16;                    // the page was away
    last = now;
    if (mode === "run") {
        const until = Math.round((now - base) * 1e4) + (mission.lead ?? 0) * UNIT; let how; const t0 = performance.now();
        do how = vm.run(until, 20000); while (vm && how === "busy" && performance.now() - t0 < 9);
        if (vm && next && next.at <= vm.now) flush();
        if (!vm) how = "stop"; else if (how === "busy") { base = now - vm.now / 1e4 + (mission.lead ?? 0) * 1000; busySince ||= now; if (now - busySince > 1500) status("Running without a rest. A loop needs a Wait."); } else busySince = 0;
        if (vm) after(how); if (mode === "run" && now - quick > 200) { quick = now; view(); if (!busySince) status(`Running, ${fmt(vm.now / UNIT, 1)} s`); }
    } else if (mode === "slow" && now >= turn) { turn = now + 340; one(); }
    if (shownState) { const { b, ...a } = shownState; controls.set({ ...a, buttons: b }); shownState = null; }
    draw(); live.tick?.(clock(), now);
}

/* ---- a controller of the PC, or the one on the screen, played by hand ---- */

let from = 0, moved = -1e9, played = null;
const busy = s => Math.hypot(s.lx, s.ly) > 0.03 || Math.hypot(s.rx, s.ry) > 0.03 || Object.values(s.b).some(v => v > 0.05);
function heard(s) {
    if (s.source === "code" || mode !== "idle") return; const now = performance.now(), real = s.source.startsWith("real");
    if (s.source !== played || now - moved > (mission.quiet ?? 3) * 1000 && !busy(seen)) {         // a new play begins with a press or a push, not with a controller at rest
        if (!busy(s)) return; from = now; played = s.source; seen = blank(); if (real) runs++; live.start?.(real ? "real" : "screen"); if (real) { document.body.dataset.pc = "1"; status(`${s.name} plays.`); }
    }
    moved = now; feed({ ...s, b: { ...s.b } }, (now - from) / 1000, real ? "real" : "screen");
}
controls.on("state", heard); controls.every(4, () => {});
controls.on("source", s => { if (mode !== "idle" || !played?.startsWith("real") || s.id === played) return; played = null; seen = blank(); live.end?.("end", (performance.now() - from) / 1000); status("The controller is gone."); });

/* ---- the mission: what the stage shows ---- */

let mission = MISSIONS[0], live = {}, pad = null, check = () => {}; const state = el("p", "state", bar); bar.insertBefore(state, lineB);

function go(id) {
    stop(); if (later) { clearTimeout(later); later = 0; texts[mission.id] = ed.text; } live = {}; mission = missionOf(id); pick.value = mission.id; file.textContent = mission.fileOf?.(setup) ?? mission.file; ed.text = texts[mission.id] ?? mission.program(setup);
    for (const r of [stage, hand, notes]) r.replaceChildren(); stage.className = "stage do-" + mission.id; document.body.dataset.do = mission.id;
    const word = el("div", "word", stage); word.setAttribute("aria-live", "polite"); const scene = el("div", "scene", stage), padBox = el("div", "", el("div", "padbox", hand)), stats = el("div", "stats", hand), panel = el("div", "panel", hand), steps = el("div", "", notes), more = el("div", "", notes);
    pad = new Pad(padBox, controls, { look: mission.look ?? "ds4", sticks: mission.sticks ?? [], buttons: mission.buttons ?? [], spring: true, label: "The controller that the program plays" });
    const ctx = {
        setup, keep, stage: scene, stats, panel, more, controls, pad, print, key, clock, get by() { return by; }, get runs() { return runs; }, get vm() { return vm; }, get mode() { return mode; }, get text() { return ed.text; }, get joined() { return joined.size > 0; }, run, stop, mark: line => ed.running(line), insert: text => ed.insert(text),
        tell(text, kind = "", fill) { word.className = "word " + kind; word.replaceChildren(); if (text) put(el("span", "", word), text); fill?.(word); },
        load(text) { stop(); fault(null); ed.text = text; texts[mission.id] = text; store(); },
        /* With the program in a file on the PC there is no Step and no Insert: a step with `desk` is left out there, and so is a `deskHint`. */
        steps(list) { const pc = setup.pc === "1"; steps.replaceChildren(); check = tasks(steps, list.filter(s => !(pc && s.desk)).map(s => s.deskHint && !pc ? { ...s, hint: s.deskHint } : s)); }, check: s => check(s), again,
        /* A play by hand is over, and the next push begins a new one. */
        over() { played = null; seen = blank(); },
        rumble(strong, weak) { if (vm && vm.pads.length) { for (const p of vm.pads) p.rumble(strong, weak); return true; } controls.rumble({ strong, weak, ms: 300 }); return controls.source.kind === "real"; },
    };
    check = () => {}; live = mission.make(ctx); stats.hidden = !stats.childElementCount; panel.hidden = !panel.childElementCount; more.hidden = !more.childElementCount;
    lineBox.replaceChildren(); for (const [name, text] of mission.lines ?? []) { const b = button(lineBox, "", () => { lineBox.hidden = matchMedia("(min-width: 780px)").matches; lineB.setAttribute("aria-expanded", !lineBox.hidden); ed.insert(text); }, "line"); el("span", "", b, name); el("code", "", b, text.split("\n")[0]); }
    lineB.hidden = !(mission.lines ?? []).length; fault(null); printed = ""; draw(); vars.hidden = true; status(""); buttons(); status(""); store();
}
/* The same stage once more, after a choice on it. The keyboard stays where it was. With `same`, the steps that are done stay done. */
function again(same) {
    const all = () => [hand, notes].flatMap(r => [...r.querySelectorAll("input, button, select")]), e = document.activeElement, at = all().indexOf(e), had = same ? [...notes.querySelectorAll("li.ok")].map(l => l.textContent) : []; go(mission.id);
    for (const l of notes.querySelectorAll("li")) if (had.includes(l.textContent)) l.querySelector(".tick")?.click(); const n = all()[at]; if (n && n.type === e.type && n.value === e.value) n.focus({ preventScroll: true });
}

if (setup.pc === "1") document.body.classList.add("pc");
{ const m = missionOf(setup.do), t = setup.p && await unpack(setup.p); if (t) texts[m.id] = t; }
globalThis.lab = { controls, ed, run, step, stop, get mission() { return mission; }, get live() { return live; }, get mode() { return mode; }, vm: null };
go(setup.do); requestAnimationFrame(frame); new ResizeObserver(() => ed.resized()).observe(desk); document.fonts?.ready.then(() => ed.resized());
