/* The game shakes the controller, the program hears it and answers. All of it stands in one list that grows downward, with a column
   for the game, one for the wire and one for the program. So a handler's lines come after lines that stand below them in the program,
   and they come again with each message. The bytes are the ones the program got. A page can't see the wire to a controller of the PC,
   so there they are worked out. */

import { el, slider, choice, button, setup, fmt, big } from "../../lib/ui.js";
import { calm } from "../../lib/look.js";
import { glyph, NAME } from "../glyphs.js";

const { max, round, sin } = Math, UNIT = 1e7, SVG = "http://www.w3.org/2000/svg";
const SHAKE = 300, WAY = 240, BAND = 260, ROWS = 60;                  // in ms: how long a shake lasts, a message is seen on its way, the band stays in the editor. ROWS: what the list keeps.
const DS4 = { weak: 3, strong: 4 }, XINPUT = { strong: 2, weak: 3 };  // where a message has the two motors, counted from 0. HIDMaestro marks the second kind with Source 2.
const BAR = /([^\s\d])\1{2,}/g, PARTS = /([^\s\d])\1{2,}|[A-Za-z]+ +\d[\d.]*/g, hex = b => b.toString(16).toUpperCase().padStart(2, "0"), given = (v, d) => v >= 0 && v <= 1 ? round(v * 20) / 20 : d;

const OWN = `using var hm = new HMContext();
hm.LoadDefaultProfiles();
hm.InstallDriver();
var ds4 = hm.GetProfile("dualshock-4-v2")!;
using var pad = hm.CreateController(ds4);

pad.OutputReceived += (sender, message) =>
{
    byte weak = message.Data.Span[3];
    byte strong = message.Data.Span[4];
    Console.WriteLine($"strong {strong,3}  weak {weak,3}");
};

// A page sees a controller after its first press.
var press = new HMGamepadState { Buttons = HMButton.Cross };
Thread.Sleep(700);
pad.SubmitState(press);
Thread.Sleep(200);
pad.SubmitState(new HMGamepadState());

Console.WriteLine("Shake me. Enter ends the program.");
Console.ReadLine();
`;
const HELPER = `var pad = new Pad();

pad.Shaken += (strong, weak) =>
{
    Console.WriteLine($"strong {strong:F2} weak {weak:F2}");
};

Console.WriteLine("Shake me. Enter ends the program.");
Console.ReadLine();
`;
const LINES = {
    own: [["Print a bar", "Console.WriteLine(new string('#', strong / 8));"], ["When it is strong", "if (strong > 127)\n{\n    \n}"], ["Press a button for 80 ms", "var yes = new HMGamepadState();\nyes.Buttons = HMButton.Cross;\npad.SubmitState(yes);\nThread.Sleep(80);\npad.SubmitState(new HMGamepadState());"]],
    helper: [["Listen to the game", "pad.Shaken += (strong, weak) =>\n{\n    \n};"], ["Print a bar", "Console.WriteLine(new string('#', (int)(strong * 25)));"], ["When it is strong", "if (strong > 0.5)\n{\n    \n}"], ["Press a button and let go", "pad.Tap(Button.Cross);"]],
};

const dull = l => /^\s*([{}();]*|\/\/.*)$/.test(l);                   // a line without a statement
const part = l => dull(l) || !/;\s*(\/\/.*)?$/.test(l) && !/^\s*(if|else|for|foreach|while|do|switch|case|try|catch|lock)\b/.test(l);     // or with a piece of the one above it

/* The line that adds a handler, and the lines with a statement in it. `+= Name;` leads to the function of that name. */
function listener(src) {
    const at = src.findIndex(l => /\.(OutputReceived|Shaken)\s*\+=/.test(l)), name = /\+=\s*(\w+)\s*;/.exec(src[at])?.[1], from = name ? src.findIndex(l => new RegExp(`\\w\\s+${name}\\s*\\(`).test(l)) : at, lines = [];
    for (let i = from, deep = 0; i >= 0 && i < src.length; i++) {
        const l = src[i].replace(/\/\/.*/, ""), whole = /;\s*$/.test(l); deep += l.split("{").length - l.split("}").length;
        if (!dull(l) && (i > from || whole && deep <= 0)) lines.push(i + 1); if (deep <= 0 && (whole || l.includes("}"))) break;
    }
    return lines.length ? { at: at + 1, lines } : null;
}

/* Lines of a program as pairs of the first and the last one. What is no statement of its own does not part them. */
function spans(lines, src) {
    const out = []; for (const n of [...lines].filter(n => !dull(src[n - 1] ?? "")).sort((a, b) => a - b)) { const r = out.at(-1); if (r && src.slice(r[1], n - 1).every(part)) r[1] = n; else out.push([n, n]); } return out;
}
const short = l => l.map(([a, b]) => a === b ? a : `${a}–${b}`).join(", ");
const long = l => (l.length > 1 || l[0][0] < l[0][1] ? "Lines " : "Line ") + l.map(([a, b]) => a === b ? a : `${a} ${b > a + 1 ? "to" : "and"} ${b}`).join(", ");

/* The other program keeps what was written into it, and the steps that are done stay done when the program is changed. */
const drafts = {}; let kept = 0;

export const talk = {
    id: "talk", title: "The game talks back", buttons: ["a", "b", "x", "y", "up", "down", "left", "right", "lb", "rb"], quiet: 1e6,
    fileOf: s => s.with === "helper" ? "C07-helper.cs" : "C07-talk.cs",
    program: s => s.with === "helper" ? HELPER : OWN,
    get lines() { return setup.with === "helper" ? LINES.helper : LINES.own; },

    make(ctx) {
        const { keep, pad } = ctx, way = calm() ? 0 : WAY, pc = setup.pc === "1", helper = setup.with === "helper", st = { waits: false, last: null, all: [] };
        let strong = given(setup.strong, 0.8), weak = given(setup.weak, 0.4), was = {};
        let vm = null, text = "", src = [], ear = null, mine = new Set(), line = 0, loops = false, spoke = 0, wait = null, calls = 0;       // the run: its program, the handler in it, the lines of its main part, spoke: the one that printed last
        let rows = [], fresh = new Set(), away = false, queue = [], call = null, asked = null, push = null, heard = 0, count = 0, stood = 0;           // the list. queue: messages on the wire, call: the one that came last, asked: the last shake, push: who pressed
        let zero = 0, motor = null, turns = false; const timers = {}, later = (name, ms, fn) => { clearTimeout(timers[name]); timers[name] = setTimeout(fn, ms); };

        /* ---- the game ---- */

        const box = el("div", "talk", ctx.stage), game = el("div", "talk-game", box), field = el("div", "talk-field", game); el("small", "", field, "The game");
        const sign = el("div", "talk-sign", field); field.insertAdjacentHTML("beforeend", '<svg class="talk-hit" viewBox="-50 -50 100 100" aria-hidden="true"><path/></svg>'); const hit = field.lastChild.firstChild, knobs = el("div", "talk-knobs", game);
        for (const [name, value, set] of [["Strong", strong, v => { strong = v; }], ["Weak", weak, v => { weak = v; }]]) slider(knobs, name, { min: 0, max: 1, step: 0.05, value, slim: true }, v => { set(v); keep({ strong: strong === 0.8 ? null : strong, weak: weak === 0.4 ? null : weak }); burst(); });
        const go = button(knobs, "Shake", () => send(strong, weak), "ember talk-go"); go.title = "Space";
        /* While the program waits for Enter, Enter goes to the program, also after a click on the button. The button has Space. */
        go.addEventListener("keydown", e => {
            const w = vm?.main.waits; if (e.key !== "Enter" || !e.repeat && w !== "line" && w !== "key") return; e.preventDefault(); if (e.repeat) return;
            if (w === "key") ctx.key("Enter"); else { ctx.print("\n"); vm.type(""); }
        });

        /* As big as the shake: the long spikes are the strong motor, the ones between them the weak one. */
        function burst() { hit.setAttribute("d", "M" + Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 12 : 15 + (i % 4 ? 17 * weak : 31 * strong), a = i * Math.PI / 12; return `${(r * sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; }).join("L") + "Z"); }

        /* ---- the list ---- */

        const lines = el("div", "talk-lines", box), head = el("div", "talk-row talk-head", lines), list = el("ol", "talk-list", lines); lines.tabIndex = 0; lines.setAttribute("role", "region"); lines.setAttribute("aria-label", "What happened, from top to bottom");
        el("b", "talk-time", head, "Game"); const over = el("div", "talk-wire", head); el("b", "talk-code", head, "Program");
        lines.addEventListener("scroll", () => { if (!fresh.size) away = lines.scrollHeight - lines.scrollTop - lines.clientHeight > 30; });     // rows that came since the last picture stand below, and nobody scrolled up

        /* Over the boxes: their numbers as the program writes them, and which two are for the motors. */
        function names(at) {
            names.at = at; lines.classList.toggle("talk-xinput", at === XINPUT); over.replaceChildren(); el("b", "", over, "Wire"); for (const k of ["weak", "strong"]) el("span", "", over, k).style.gridArea = `1 / ${at[k] + 2}`;
            el("span", "", over, "ID"); for (let i = 0; i < 5; i++) el("span", "", over, `[${i}]`);
        }
        function row(kind, when, more) {
            const root = el("li", "talk-row talk-" + kind, list), r = { kind, root, lines: new Set(), out: "", times: 1, ...more }; el("span", "talk-time", root, when); r.wire = el("span", "talk-wire", root); r.code = el("span", "talk-code", root);
            rows.push(r); if (rows.length > ROWS) rows.shift().root.remove(); fresh.add(r); return r;
        }
        /* Step by step, a thread stands before a line that has not run yet. */
        const next = r => r.thread?.ready && !r.thread.done ? r.last : 0, did = r => new Set(r.last && !next(r) ? [...r.lines, r.last] : r.lines);
        /* The program's column: the lines that ran, and what they printed. A bar is set narrow, so that 32 signs fit. A word and its number stay on one line. */
        function paint(r) {
            const ran = did(r); r.root.classList.toggle("talk-ran", r.who === "code" && ran.size > 0); r.code.replaceChildren(); el("b", "", r.code, short(spans(ran, src))); const s = r.out.trimEnd(), t = el("span", s ? "talk-out" : "", r.code); let at = 0;
            for (const m of s.matchAll(PARTS)) { t.append(s.slice(at, m.index)); el(m[1] ? "i" : "span", "", t, m[0]); at = m.index + m[0].length; }
            t.append(s ? s.slice(at) + (r.times > 1 ? `  ×${r.times}` : "") : next(r) ? `line ${r.last} is next` : r.says ?? (ran.size ? "prints nothing" : "no line listens"));
        }

        /* ---- a message: the game sends it, and the program gets it as soon as its handler is free ---- */

        const now = () => vm ? vm.now / UNIT : (performance.now() - zero) / 1000, left = r => max(0, way - performance.now() + r.sent);     // left: how long it is still on its way in the picture
        function send(s, w, end = false) {
            const m = vm, { source } = ctx.controls, who = m ? "code" : source.kind === "real" ? "real" : "screen"; if (m && !m.pads.length) return ctx.tell("The program has no controller yet.");
            if (!rows.length) zero = performance.now(); const t = now(), r = row(s || w ? "shake" : "stop", `${fmt(t)} s`, { who, s, w, end, t, sent: performance.now(), says: s || w ? "waits its turn" : "the stop waits" });
            for (let i = 0; i < 6; i++) el(i ? "i" : "b", "", r.wire).style.setProperty("--i", i);           // empty: the program has no bytes yet
            const n = ++count, stop = () => { if (n === count) send(0, 0, true); }; field.classList.toggle("on", !!(s || w)); later("way", who === "real" ? 0 : way, () => { motor = r; });
            if (s || w) { sign.replaceChildren(); field.classList.remove("lit"); if (m && ctx.mode === "run") m.at(m.now + SHAKE * 1e4, stop); else later("stop", SHAKE, stop); }
            if (m) { queue.push(r); if (ctx.mode === "pause" && !end) ctx.tell("The message waits. Press Step, and the handler starts."); }
            if (m || !end) ctx.rumble(s, w);                                                      // the browser ends the shake of a real controller itself
            if (!m) got(who === "real" && !/054c.*(05c4|09cc)/i.test(source.raw) ? null : { Source: 0, ReportId: 5, Data: [1, 0, 0, round(w * 255), round(s * 255)] }, r);
        }
        function got(m, r) {
            const at = m?.Source === 2 ? XINPUT : DS4; if (at !== names.at) names(at); Object.assign(r, { at, known: !!m, strong: m ? m.Data[at.strong] : round(r.s * 255), weak: m ? m.Data[at.weak] : round(r.w * 255), says: { real: "see your window", screen: "no program runs" }[r.who] });
            if (m) [m.ReportId, ...m.Data.slice(0, 5)].forEach((b, i) => { const c = r.wire.children[i]; c.textContent = hex(b); if ([at.strong, at.weak].includes(i - 1)) c.className = "talk-motor"; }); else r.wire.replaceChildren(el("span", "talk-plain", null, `strong ${fmt(r.s)}, weak ${fmt(r.w)}`));
            r.root.dataset.who = r.who; r.root.style.setProperty("--lag", `${left(r)}ms`); if (call) fresh.add(call); call = r; heard++; if (r.kind === "shake") { asked = r; st.all.push(r); } else if (asked) asked.silent = !asked.answer;
            st.last = r; fresh.add(r); later("band", left(r), () => band(r)); if (!r.end) explain(r);
        }

        /* How a strength becomes a byte: for the motor that was changed, or else for the strong one. */
        function explain(r) {
            const [v, b, at] = !r.s || r.s === was.s && r.w !== was.w ? [r.w, r.weak, r.at.weak] : [r.s, r.strong, r.at.strong], x = +(v * 255).toFixed(2), sum = `${fmt(v)} × 255 = ${x}${x === b ? "" : `, rounded ${b}`}.`; was = r;
            ctx.tell(r.who === "screen" ? `No program heard it. ${pc ? "Start yours on the PC" : "Press Run"}, or answer on the controller yourself.` : !ear && r.who === "code" ? "The message came, and no line of the program listens to it."
                : r.kind === "stop" ? "Both motors got 0. The message came all the same." : !r.known ? `The game sent strong ${fmt(r.s)} and weak ${fmt(r.w)}. What does your window show?` : r.who === "real" ? `${sum} That is ${hex(b)}. Does your window show it?` : `${sum} That is ${b >> 4} × 16 + ${b % 16}, so ${hex(b)} in byte ${at}.`);
        }
        /* The band in the editor goes to the handler's first line for a moment, as long as the text is still the one that runs. In steps it goes from line to line by itself. */
        function band(r) {
            const first = spans(did(r), src)[0]?.[0], on = () => vm && ctx.mode === "run"; if (!on() || !first || ctx.text !== text) return; ctx.mark(first); later("band", BAND, () => { if (on()) ctx.mark(null); });
        }

        /* ---- the program ---- */

        /* Every statement passes here before it runs. A handler's statements run on a thread of their own. */
        function ran(n) {
            const t = vm.current; if (t.name === "OutputReceived") { if (!call) return; if (call.last) call.lines.add(call.last); else calls++; call.thread = t; call.last = n; fresh.add(call); } else if (t === vm.main) {
                if (line === ear?.at) row("main", "", { lines: new Set([line]), says: `keeps ${short(spans(ear.lines, src))} for later` }); if (mine.has(n)) loops = true; mine.add(line = n);
            }
        }
        function rests(what) {
            const l = vm.main.line; row("wait", "", { lines: new Set([l]), says: what === "line" ? "waits for Enter" : "waits for a key" }); st.waits = true;
            if (!heard) ctx.tell(`${spoke ? `Line ${spoke} printed, and line ${l} waits.` : `The program waits at line ${l}.`} ${ear ? `${long(spans(ear.lines, src))} ${ear.lines.length > 1 ? "have" : "has"} not run yet.` : "No line in it listens to the game."}`);
        }

        /* ---- the two motors in the controller on the screen ---- */

        const rings = [142, 858].map(x => { const c = document.createElementNS(SVG, "circle"); c.setAttribute("cx", x); c.setAttribute("cy", 545); c.setAttribute("class", "talk-ring"); pad.svg.append(c); return c; });
        function tremble(frame) {
            const p = motor ? [motor.s, motor.w] : [0, 0]; if (!turns && !p[0] && !p[1]) return; turns = p[0] > 0 || p[1] > 0;
            pad.root.style.transform = way && turns ? `translate(${(1.5 * p[0] * sin(frame * 0.19) + 0.5 * p[1] * sin(frame * 0.41)).toFixed(2)}%, ${(1.1 * p[0] * sin(frame * 0.23 + 1) + 0.5 * p[1] * sin(frame * 0.47)).toFixed(2)}%)` : "";
            rings.forEach((c, i) => { c.style.opacity = +(p[i] > 0); c.setAttribute("stroke-width", 6 + 16 * p[i]); c.setAttribute("r", 44 + 34 * p[i] + (way ? 5 * sin(frame / 22 + i) : 0)); });
        }

        if (!pc) choice(ctx.panel, "The program", [["", "HIDMaestro's own calls"], ["helper", "With the helper"]], setup.with ?? "", v => { drafts[setup.with ?? ""] = ctx.text; keep({ with: v }); ctx.load(drafts[v] ?? talk.program(setup)); ctx.again(); document.querySelector("#hand :checked").focus({ preventScroll: true }); });

        /* Two shakes with bars whose lengths have the ratio of the strengths. */
        const bar = r => max(0, ...[...r.out.matchAll(BAR)].map(m => m[0].length)), fits = (a, b) => ["strong", "weak"].some(k => a[k] > b[k] && b[k] && Math.abs(bar(b) / bar(a) - b[k] / a[k]) < 0.15);
        const steps = [
            { text: "Run the program. Which line does it print, and which lines wait?", hint: "Look at its window, and at the file beside it.", deskHint: "The numbers in the right column are the lines of the program.", done: s => s.waits },
            { text: "Shake it with strong 0.80 and weak 0.40. Which two numbers does the program get?", hint: helper ? "The helper divides each byte by 255: 204 becomes 0.80." : "Byte 3 is the weak one, byte 4 the strong one.", done: s => s.last?.strong === 204 && s.last.weak === 102 },
            { text: "Set strong to 0.50. Say its byte as a number and in hexadecimal, then shake.", hint: "Multiply by 255 and round. Then count the sixteens: 10 is A, 15 is F.", done: s => s.last?.strong === 128 },
            { text: "Print a bar that is as long as the strength. Try two strengths.", hint: "new string('#', 25) is a text of 25 signs.", deskHint: `Click into line ${helper ? 5 : 11}, then open Insert.`, done: s => s.all.some(a => bar(a) && s.all.some(b => bar(b) && fits(a, b))) },
            { text: "Answer a strong shake with a button and a weak one with nothing. Before each shake, say which lines will run.", hint: "The answer goes into the braces of an if.", deskHint: helper ? "The answer goes into the braces of an if." : "“With the helper” makes the answer one line long.", done: s => s.all.some(a => a.answer && s.all.some(b => b.silent && b.strong < a.strong)) },
        ];
        ctx.steps(steps.map((s, i) => ({ ...s, done: q => i < q.had || !q.had && s.done(q) && (kept = max(kept, i + 1)) > 0 }))); for (let had = kept, i = 0; i < had; i++) ctx.check({ had });
        names(DS4); burst(); ctx.tell(`You are the game. ${pc ? "Start your program on the PC" : "Run the program"}, then shake it.`);

        return {
            start(by) {
                if (by === "screen") return; for (const k in timers) clearTimeout(timers[k]); motor = null; sign.replaceChildren(); field.className = "talk-field"; list.replaceChildren(); rows = []; fresh.clear(); queue = []; wait = call = asked = push = st.last = null; was = {}; st.all = []; heard = calls = line = spoke = 0; loops = away = false; st.waits = by === "real";
                if (st.waits) { zero = performance.now(); return; }
                const m = vm = ctx.vm, { due, io } = m, note = s => { const c = m.current; if (s?.buttons || s?.hat) push = { line: m.line, call: c.name === "OutputReceived" ? call : c === m.main ? null : asked }; };
                m.due = (n, frame) => { ran(n); return due.call(m, n, frame); }; m.io = { ...io, submit(p, s, raw) { note(s); io.submit(p, s, raw); }, raw(p, bytes, s) { note(s); io.raw(p, bytes, s); } };
                text = ctx.text; src = text.split("\n"); ear = listener(src); mine = new Set(); ctx.tell("");
            },
            created(p) { if (vm.pads.length === 1) p.handlers.push({ call: (from, m) => got(m, queue.shift()) }); },         // listens beside the program's own handler, and before it
            wrote(s) {
                const last = rows.at(-1), n = vm.line; if (vm.current.name === "OutputReceived") { if (call && call.out.length < 400) { call.out += s; fresh.add(call); } return; }
                spoke = n; if (last?.kind !== "main" || !last.out || !last.lines.has(n)) return void row("main", "", { lines: new Set([n]), out: s }); if (last.out.endsWith("\n")) { last.out = s; last.times++; } else if (last.out.length < 400) last.out += s; fresh.add(last);
            },
            /* An answer is a press by the handler, or by a loop that heard of the shake. One that stands on its own, as the first press of a program, is none.
               Of a program on the PC the page knows only when it presses: soon after a shake is an answer, and once more is one to the stop. */
            press(k, t) {
                const by = ctx.by, code = by === "code", open = asked?.answer ? null : asked, r = code ? push?.call ?? (loops ? open : null) : performance.now() - asked?.sent < 3000 ? open ?? (by === "real" ? call : null) : null; if (!r && by === "screen") return;
                const ms = r && max(1, round(code ? (t - r.t) * 1000 : performance.now() - r.sent)), lag = r ? left(r) : 0;       // it starts back when the message has arrived in the picture
                const a = row("back", r ? `+${big(ms, 0)} ms` : `${fmt(code ? t : now())} s`, { who: r && by, lines: new Set(code && push ? [push.line] : []), says: `${by === "screen" ? "you press" : "presses"} ${NAME[k]}` }); a.wire.append(glyph(k, 20)); a.root.dataset.who = by; a.root.style.setProperty("--lag", `${lag}ms`);
                if (!r) { if (!code) ctx.tell("The page sees your controller. Shake it."); return; } if (r.answer) return; r.answer = ms; r.silent = false;
                later("field", lag + way, () => { sign.replaceChildren(glyph(k, 44)); el("b", "", sign, NAME[k]); el("span", "", sign, `after ${big(ms, 0)} ms`); field.classList.add("lit"); later("dim", 1400, () => field.classList.remove("lit")); });
                ctx.tell(r.kind === "stop" ? "The program answered the stop. It is a message too, with strength 0." : `${by === "screen" ? "You" : "The program"} answered with ${NAME[k]} after ${big(ms, 0)} ms.`);
            },
            tick(t, frame) {
                const w = vm?.main.waits; if (vm && w !== wait) { wait = w; if (w === "line" || w === "key") rests(w); }
                const n = call ? next(call) : 0; if (n !== stood) { stood = n; if (call) fresh.add(call); }
                if (fresh.size) { for (const r of fresh) paint(r); fresh.clear(); if (!away) lines.scrollTop = 1e6; ctx.check(st); }
                tremble(frame);
            },
            end(how) {
                for (const k of ["stop", "way", "band"]) clearTimeout(timers[k]); motor = null; field.classList.remove("on");
                if (!vm) {                                                                              // a controller of the PC is gone
                    asked = null; row("end", `${fmt(now())} s`, { says: "the controller is gone" }); const n = st.all.filter(r => r.answer).length; ctx.tell(`The program is over. It answered ${n} of ${st.all.length} ${st.all.length === 1 ? "shake" : "shakes"}.`); return;
                }
                for (const r of queue) { r.says = "never got there"; fresh.add(r); } queue = []; row("end", "", { lines: new Set([vm.failed?.line ?? line]), says: { end: "ends", fail: "stops with a mistake", stop: "is stopped" }[how] }); zero = performance.now() - vm.now / UNIT * 1000; vm = asked = call = null;
                if (how !== "fail") ctx.tell(`The program ${how === "stop" ? "was stopped" : "is over"}.${ear ? ` Its handler ${calls ? `ran ${["once", "twice"][calls - 1] ?? `${calls} times`}${spoke && !loops ? `, line ${spoke} ran once` : ""}` : "never ran"}.` : ""}`);
            },
        };
    },
};
