/* One big switch for a whole controller. The program lights the buttons in turn and prints "-> Cross" for each of them, and a
   press picks the one that is lit. The stage reads these lines, holds the list of ten and the clock, and puts up to four
   versions of the program side by side. */

import { el, stat, choice, button, fmt, readNumber } from "../../lib/ui.js";
import { calm } from "../../lib/look.js";
import { stream } from "../../lib/practice.js";
import { compile } from "../../../code/lab.mjs";
import { glyph, NAME, keyOf } from "../glyphs.js";

const ROW = ["a", "b", "x", "y", "up", "down", "left", "right"], TEN = 10, UNIT = 1e7, REACT = 0.25, art = new URL("../../lib/art/", import.meta.url).href;
const GAME = { a: 5, b: 2, up: 1, left: 1, right: 1 };                      // what a game needs in ten presses

/* Ten buttons to press, the same for the same word. If all are equally likely, each of the eight comes, and two of them twice: a
   pair whose places add up to 9, so that the mean place in the given row is the 4.5 of the formula. The first one is never
   Cross or Circle, because their light comes and goes before anybody is ready. */
function ten(word, game) {
    const r = stream(`switch ${game} ${word}`.toLowerCase()), p = Math.floor(r() * 4), l = game ? Object.entries(GAME).flatMap(([k, n]) => Array(n).fill(k)) : [...ROW, ROW[p], ROW[7 - p]];
    do { for (let i = TEN; i-- > 1;) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } } while (ROW.indexOf(l[0]) < 2 || l.some((k, i) => k === l[i + 1] && (!game || k === l[i + 2])));
    return l;
}

/* What the program prints, as lights: "-> Cross" is one button, "-> Cross Circle" a group. A line can come in pieces. */
function reader() {
    let rest = ""; return s => { const l = (rest + s).split("\n"); rest = l.pop(); return l.map(q => /^\s*->(.*)/.exec(q)?.[1].split(/[\s,]+/).map(keyOf).filter(Boolean)).filter(q => q?.length); };
}

/* What the formula says about a program: how many steps and presses it takes on average until a button is lit alone and picked,
   and how long one step is. The program runs here unseen, once for each button, with a player who presses at once. This clock
   has no ticks, so a step is as long as the program asks for. */
function formula(text, profiles, game) {
    const need = {}, gaps = []; let vm, want, n, hits, was, read;
    const p = compile(text, { profiles, ticks: false, io: { write(s) { for (const keys of read(s)) { const hit = keys.includes(want); if (was !== null) gaps.push(vm.now - was); was = hit ? null : vm.now; n++; if (hit) { hits++; vm.press({ ch: 32, key: 32 }); if (keys.length === 1) { need[want] = [n, hits]; vm.stop = true; } } } } } });
    for (want of ROW) { n = hits = 0; was = null; read = reader(); vm = p.start(); vm.run(60 * UNIT, 2e5); }
    const all = ROW.map(k => [game ? GAME[k] ?? 0 : 1, need[k]]).filter(q => q[0]); if (!gaps.length || all.some(q => !q[1])) return null;
    const [steps, presses] = [0, 1].map(i => all.reduce((s, [often, q]) => s + often * q[i], 0) / all.reduce((s, q) => s + q[0], 0)); gaps.sort((a, b) => a - b); const step = Math.floor(gaps[gaps.length >> 1] / 1e4) / 1000;
    return { steps, presses, step, calc: steps * step };
}

/* What was measured stays when the list changes or another activity was open. A program has the same name in every row. */
const versions = [], names = new Map(); let found = false;
const mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1), times = n => n === 1 ? "1 step" : `${n} steps`, cents = v => Math.round(v * 100) / 100, bare = t => t.replace(/\/\/.*/g, "").replace(/\s+/g, "");

const loop = (...lines) => `var pad = new Pad();
Button[] row = [Button.Cross, Button.Circle, Button.Square,
    Button.Triangle, Button.Up, Button.Down,
    Button.Left, Button.Right];
int i = 0;

while (true)
{
    Console.WriteLine($"-> {row[i]}");
    ${lines.join("\n    ")}
}
`;
const PICK = "if (Switch.Pressed(600)) { pad.Tap(row[i]); i = 0; }", NEXT = "i = (i + 1) % row.Length;", PROGRAM = loop(PICK, "else " + NEXT);
/* The programs to start with. In the unfinished one the light walks, and nobody asks the switch. */
const START = { __proto__: null, unfinished: loop("pad.Wait(600);", NEXT), groups: `var pad = new Pad();
Button[][] groups =
[
    [Button.Cross, Button.Circle,
     Button.Square, Button.Triangle],
    [Button.Up, Button.Down, Button.Left, Button.Right]
];

while (true)
{
    int g = 0, i = 0;
    while (!Lit(string.Join(" ", groups[g]))) g = 1 - g;
    while (!Lit($"{groups[g][i]}")) i = (i + 1) % 4;
    pad.Tap(groups[g][i]);
}

bool Lit(string names)
{
    Console.WriteLine($"-> {names}");
    return Switch.Pressed(600);
}
` }, kept = {};                                                                              // what a student made of each

export const flip = {
    id: "switch", title: "One switch", file: "C10-switch.cs", fileOf: s => s.start === "groups" ? "C10-groups.cs" : "C10-switch.cs", buttons: ROW, quiet: 60, ownKeys: true,
    program: s => START[s.start] ?? PROGRAM,
    lines: [["Say what is lit", "Console.WriteLine($\"-> {row[i]}\");"], ["Wait for the switch", PICK], ["If nobody presses, go on", "else " + NEXT], ["Two groups", "Button[][] groups =\n[\n    [Button.Cross, Button.Circle],\n    [Button.Up, Button.Down]\n];"], ["Say which group is lit", "Console.WriteLine(\"-> \" + string.Join(\" \", groups[g]));"]],

    make(ctx) {
        const { setup, keep, pad } = ctx, pc = setup.pc === "1", still = calm(), first = !pc && START[setup.start] ? setup.start : "", st = { walked: false, picks: 0, ten: false, found, second: false, faster: false };
        let kind = setup.list === "game" ? "game" : "", list = [], tiles = [], phase = "new", by = "", lent = false, helper = false, text = "", profiles = null, last = null;
        let at, wrong, faults, marks, counts, react, taps, start, light, lost, span, lights, seen, pressed, ended, blamed, skew, slow, read;

        /* ---- the stage: the list, what is wanted, the switch, what is lit ---- */

        const box = el("div", "switch-box", ctx.stage), listBox = el("ol", "switch-list", box); listBox.setAttribute("aria-label", "Ten buttons to press");
        const side = (kind, title) => { const b = el("div", "switch-side switch-" + kind, box), t = el("small", "", b, title), face = el("div", "switch-face", b); return { b, t, face, name: el("b", "", b) }; };
        const want = side("want", "Wanted"), sw = el("button", "switch-key", box), lit = side("lit", pc ? "Picked" : "Lit");
        sw.type = "button"; sw.disabled = pc; sw.setAttribute("aria-label", "The big switch"); el("i", "switch-up", sw).style.setProperty("--art", `url("${art}key-a.webp")`); el("i", "switch-in", sw).style.setProperty("--art", `url("${art}key-a-down.webp")`);
        for (const n of ["off", "on"]) { const i = el("img", "switch-" + n, lit.face); i.src = `${art}lamp-${n}.webp`; i.alt = ""; i.draggable = false; } const signs = el("div", "switch-signs", lit.face);
        lit.face.insertAdjacentHTML("beforeend", '<svg class="switch-left" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1"/></svg>'); const left = lit.face.lastChild.firstChild; pad.root.classList.add("switch-pad");

        const clock = stat(ctx.stats, "Time", { digits: 1, unit: "s", tone: "live" }), each = stat(ctx.stats, "Each pick", { unit: "s" }), bad = stat(ctx.stats, "Wrong", { digits: 0 });
        if (!pc) choice(ctx.panel, "The program", [["unfinished", "Unfinished"], ["", "Row"], ["groups", "Groups"]], first, v => { ctx.stop(); kept[first] = ctx.text; keep({ start: v || null }); ctx.load(kept[v] ?? flip.program(setup)); ctx.again(); });
        choice(ctx.panel, "How often each button comes", [["", "Equally"], ["game", "As in a game"]], kind, v => { ctx.stop(); kind = v; keep({ list: v || null }); deal(); });
        if (pc) button(ctx.panel, "Start over", () => deal(), "switch-wide"); else { const b = button(ctx.panel, "Let it press for me", () => { ctx.stop(); lent = true; ctx.run(); }, "switch-wide"); b.title = `A press ${REACT} s after the light, the same for everybody`; ctx.panel.before(b); }

        const three = { text: "Run it and pick three buttons.", hint: "Press the space bar in the program's window when the wanted button is named there.", deskHint: first ? "The first press picks a group, the second one a button." : "Press the switch or the space bar when the wanted one lights up.", done: s => s.picks > 2 };
        const rest = [{ text: "Do all ten and note the time.", done: s => s.ten }, { text: "Compute the mean wait.", hint: "The mean number of steps, times one step. Type it under the table.", done: s => s.found }];
        ctx.steps(first === "unfinished" ? [
            { text: "Run it. The light walks, and the switch does nothing.", done: s => s.walked },
            { text: "Write lines 10 and 11 so that a press picks the lit button.", hint: "Insert has an if and an else for you.", done: s => s.picks > 0 },
            { ...three, text: "Pick three buttons." }, ...rest,
        ] : [three, ...rest,
            { text: first ? "Put other buttons into the groups. What do you expect?" : "Change the order of the row. What do you expect?", deskHint: first ? undefined : "Or choose Groups under \u201cThe program\u201d.", done: s => s.second },
            { text: "Show with the table that it is faster, and say why.", done: s => s.faster },
        ]);

        const checks = () => { for (let i = 0; i < 5; i++) ctx.check(st); };                          // one call checks off one step

        /* ---- the table of versions ---- */

        const more = el("div", "panel switch-more", ctx.more); el("h2", "", more, "Your versions"); const about = el("p", "quiet", more), rows = el("div", "", more), form = el("form", "switch-form", more), note = el("p", "switch-note", more); note.setAttribute("role", "status");
        const typed = (() => { const l = el("label", "", form, "By the formula "), i = el("input", "field", l); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; l.append(" s"); el("button", "small", form).type = "submit"; return i; })(); let tries = 0;
        form.addEventListener("submit", e => {
            e.preventDefault(); const v = readNumber(typed.value), q = last; if (!(v > 0)) { note.textContent = "Type a number of seconds, such as 1.5."; return; }
            if (q.who === "PC") q.calc = v; else if (Math.abs(v - q.calc) > q.calc * 0.02 && ++tries < 3) { note.textContent = Math.abs(v - q.steps) < 0.06 ? `${fmt(q.steps, 1)} steps, yes. Each of them takes ${fmt(q.step)} s.` : `Not ${fmt(v)} s. Take the steps to each button${kind ? ", times how often it comes in ten" : ""}, add them up, divide by ${kind ? "ten" : "eight"}, and take that times ${fmt(q.step)} s.`; return; }
            found = st.found = true; typed.value = ""; table(); checks();
        });
        /* Why the two means differ, in one sentence, after the numbers of the formula. */
        function why(q) {
            if (q.who === "PC") return "Measured, a press ends its step after your reaction time, not after the whole step.";
            return `${Math.abs(q.took - q.steps) > 0.05 ? `These ten took ${fmt(q.took, 1)} steps each, not ${fmt(q.steps, 1)}.` : `${fmt(q.steps, 1)} steps × ${fmt(q.step)} s = ${fmt(q.calc)} s.`} Measured, ${q.presses > 1.5 ? `each of the ${fmt(q.presses, 0)} presses` : "the press"} ends its step after ${q.who === "lab" ? "the lab's" : "your"} reaction time, ${fmt(q.react)} s, and a tap adds ${fmt(q.tap)} s.`;
        }
        const rowsOf = () => versions.filter(v => v.list === kind);
        function table() {
            const mine = rowsOf(); if (last?.list !== kind) last = mine.at(-1) ?? null; rows.replaceChildren(); form.hidden = !last || (last.who === "PC" ? last.calc !== null : found || last.calc === null); form.lastChild.textContent = last?.who === "PC" ? "Add" : "Check"; note.textContent = last && last.calc !== null && form.hidden ? why(last) : "";
            about.textContent = (kind ? "In ten presses: Cross 5, Circle 2, Up, Left and Right 1 each." : "All eight are equally likely.") + (mine.length ? "" : " A program that picks all ten gets a row here."); if (!mine.length) return;
            const t = el("table", "table switch-table", rows), h = el("tr", "", el("thead", "", t)), b = el("tbody", "", t); for (const n of ["Times in s", "Step", "Mean", "Formula", "Wrong"]) el("th", "", h, n).scope = "col";
            for (const v of mine) {
                const r = el("tr", v === last ? "switch-new" : "", b), c = el("th", "", r), w = el("div", "", c), i = el("input", "", w); c.scope = "row"; i.type = "text"; i.value = names.get(v.id); i.maxLength = 24; i.title = "Give it a name"; i.setAttribute("aria-label", "Name of this version"); i.addEventListener("change", () => { names.set(v.id, i.value.trim() || names.get(v.id)); mine.forEach((q, n) => { if (q.id === v.id) b.rows[n].querySelector("input").value = names.get(q.id); }); }); el("small", "", w, v.who);
                for (const [n, d] of [[v.step, 2], [v.mean, 2], [found || v.who === "PC" ? v.calc : "?", 2], [v.wrong, 0]]) el("td", "", r, n === null ? "–" : typeof n === "number" ? fmt(n, d) : n); r.children[3].className = "switch-calc";
            }
        }

        /* ---- one round ---- */

        /* The line over the stage. A number stays with its word when the line breaks, and the arrow with its button. */
        const tell = (text, kind) => ctx.tell("", kind, w => { const s = el("span", "", w); text.split(/(-> \w+|[\d.]+ [a-z]+)/).forEach((q, i) => i % 2 ? el("span", "switch-keep", s, q) : s.append(q)); });
        const goal = () => list[at], blame = t => { blamed = true; tell(t, "bad"); };                 // what is wrong with the program stays after Stop
        function deal() {
            list = ten(setup.code || "switch", kind); listBox.replaceChildren(); tiles = list.map(k => { const li = el("li", "", listBox), s = el("span", "", li); s.append(glyph(k, 24)); return { li, x: el("i", "", li), t: el("small", "", li) }; });
            begin("", "new"); table();
            tell(pc ? "Start your program and press the space bar in its window. This page shows what your controller picks." : "A player has one switch for all buttons. Press it when the wanted one is lit.");
        }
        function begin(who, now = "run") { by = who; phase = now; at = wrong = lights = skew = pressed = 0; faults = []; marks = []; counts = []; react = []; taps = []; start = light = span = lost = null; seen = new Map(); ended = blamed = slow = false; read = reader(); lamp([]); show(); }

        function show() {
            tiles.forEach(({ li, x, t }, i) => { const next = i === at && phase !== "done"; li.className = i < at ? "switch-done" : next ? "switch-next" : ""; if (next) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current"); x.textContent = faults[i] ? `×${faults[i]}` : ""; const s = i < at ? took(i) : null; t.textContent = s === null ? "" : fmt(s, s < 9.95 ? 1 : 0) + " s"; });
            const k = goal(); if (k) want.face.replaceChildren(glyph(k, 60)); else want.face.innerHTML = '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5 9-11"/></svg>'; want.name.textContent = k ? NAME[k] : "Done"; want.b.classList.toggle("switch-good", !k);
            clock.set(marks.length ? marks.at(-1) - start : null); each.set(rate()); bad.set(phase === "new" ? null : wrong);
        }
        /* How long pick number i took. A controller that is played by hand or by a PC starts the clock with its first right pick. */
        const took = i => i ? marks[i] - marks[i - 1] : by === "code" ? marks[0] - start : null;
        const rate = () => { const n = marks.length - (by === "code" ? 0 : 1); return n > 0 ? (marks.at(-1) - start) / n : null; };

        /* The lamp beside the switch and a ring for each lit button on the controller. Rings of a group shrink until none touches another. */
        const rings = [];
        function lamp(keys, title) {
            lit.b.classList.toggle("switch-lights", keys.length > 0); lit.t.textContent = title ?? (pc ? "Picked" : "Lit"); signs.replaceChildren(...keys.map(k => glyph(k, 60))); signs.style.setProperty("--n", Math.ceil(Math.sqrt(keys.length)) || 1); lit.name.textContent = keys.length > 1 ? `${keys.length} buttons` : NAME[keys[0]] ?? ""; left.style.strokeDashoffset = 1;
            for (const r of rings.splice(0)) r.remove(); if (by !== "code") return pad.point(null); for (const k of keys.slice(1)) { pad.point(k); const r = pad.ring.cloneNode(); pad.svg.append(r); rings.push(r); } pad.point(keys[0]);
            const all = [pad.ring, ...rings], at = all.map(r => [r.cx.baseVal.value, r.cy.baseVal.value]); all.forEach((r, i) => r.setAttribute("r", Math.min(46, ...at.map((p, j) => i === j ? 46 : Math.hypot(p[0] - at[i][0], p[1] - at[i][1]) / 2 - 7))));
        }

        function shine(keys, t) {
            const was = light; if (was && !was.hit) span = t - was.t; if (was?.pick) taps.push(t - was.pick); light = { keys, t }; start ??= t; lamp(keys, `Step ${++lights}`); if (phase !== "run") return;
            /* A press in the last moment of a step may count for the next light, so a lost one is named one light later. */
            if (lost && !was.pick) blame(`${helper ? "The lab" : "You"} pressed the switch at ${NAME[lost]}, and the program went on without a pick.`); lost = was?.hit && !was.pick && was.keys.length === 1 ? was.keys[0] : null;
            if (lights > ROW.length) { st.walked = true; ctx.check(st); }
            const k = goal(), id = keys.join(); if (keys.includes(k)) { seen.clear(); if (helper) ctx.vm.at(ctx.vm.now + REACT * UNIT, vm => { hit(vm.now / UNIT); up(); }); return; }
            seen.set(id, (seen.get(id) ?? 0) + 1); if (seen.get(id) === 3) blame(`The light went around twice without ${NAME[k]}, and the list wants it.`);
        }

        /* A press of the switch: the program gets a key, and the stage notes how long after the light it came. */
        let since = 0, raise = 0; const down = () => { clearTimeout(raise); since = performance.now(); sw.classList.add("switch-down"); }, up = () => { clearTimeout(raise); raise = setTimeout(() => sw.classList.remove("switch-down"), Math.max(0, 130 - performance.now() + since)); };
        function hit(t, given) { down(); if (phase === "run" && !light?.hit && light?.keys.includes(goal())) react.push(t - light.t); if (light) light.hit = true; pressed++; slow ||= !helper && ctx.mode !== "run"; if (!given) ctx.key(" "); }
        function push(given) { if (ctx.mode === "idle") { down(); if (phase === "new") tell("Nothing runs yet. Press Run, and the light starts to walk."); } else if (helper) down(); else hit(ctx.clock(), given); }
        sw.addEventListener("pointerdown", e => { if (!e.button) push(); }); for (const n of ["pointerup", "pointercancel", "pointerleave"]) sw.addEventListener(n, up);
        sw.addEventListener("click", e => { if (!e.detail) { push(); up(); } });                      // a device that clicks for a person
        sw.addEventListener("contextmenu", e => e.preventDefault());
        /* The space bar is the switch wherever it has no other work: not in the editor, not on another button. The output passes
           its keys to the program itself. On the switch, Enter does the same. */
        const space = e => {
            if (!sw.isConnected) { removeEventListener("keydown", space); removeEventListener("keyup", space); return; }
            if (pc || e.ctrlKey || e.altKey || e.metaKey || !(e.key === " " || e.key === "Enter" && e.target === sw)) return; const on = e.target.closest?.("a, button, input, select, textarea, summary, [role=button]"); if (on && on !== sw) return;
            const given = e.defaultPrevented; e.preventDefault(); if (e.type === "keyup") up(); else if (!e.repeat) push(given);
        };
        addEventListener("keydown", space); addEventListener("keyup", space);

        /* The tenth pick is in: the program has done its work, and its time goes into the table. */
        function settle() {
            const total = marks.at(-1) - start, m = rate(), code = by === "code"; st.ten ||= by !== "screen"; let other = null, gap = 0, real = 0; if (slow) { tell("Ten picks. A program that runs slowly or in steps has its own clock, so the table leaves this round out."); checks(); return; }
            if (by !== "screen") {
                const who = !code ? "PC" : helper ? "lab" : "you", id = code ? bare(text) : `PC ${names.size}`, f = code ? formula(text, profiles, kind) : null; if (!names.has(id)) names.set(id, `Version ${names.size + 1}`);
                last = { list: kind, who, id, mean: m, wrong, step: null, calc: null, ...f, took: mean(counts), react: mean(react), tap: mean(taps) };
                const same = versions.findIndex(v => v.list === kind && v.who === who && v.id === id); if (same < 0) versions.push(last); else versions[same] = last;
                const old = same < 0 ? rowsOf() : []; if (old.length > 4) versions.splice(versions.indexOf(old[1]), 1); const mine = rowsOf();              // the oldest stays, to compare with
                other = mine.find(v => v.who === who && v.id !== id); st.second = mine.some(v => v.id !== id);
                /* Ten are a sample. In another order the two that come twice may light up earlier, and on average nothing is won. On
                   average a player waits for the steps without a press, and each press takes the time of a reaction. */
                const wait = q => cents((q.steps - q.presses) * q.step + q.presses * last.react); if (other) { gap = cents(other.mean) - cents(m); real = f && other.steps ? wait(other) - wait(last) : gap; } st.faster ||= gap > 0 && real > 0 || id === bare(PROGRAM) && gap < 0 && real < 0; table();
            }
            const but = Math.sign(gap) === Math.sign(real) ? "" : `, but on average ${real ? `this one is ${real > 0 ? "faster" : "slower"}` : "both are equal"}`;
            tell(`${code ? "Ten picks in" : "From the first pick to the tenth:"} ${fmt(total, 1)} s, ${fmt(m)} s for each${wrong ? `, ${wrong} wrong` : ""}.${other ? ` That is ${gap ? `${fmt(Math.abs(gap))} s ${gap > 0 ? "less" : "more"} than` : "the same as"} with ${names.get(other.id)}${but}.` : ""}`, gap > 0 && real > 0 ? "good" : ""); checks();
        }

        deal();
        return {
            start(who) {
                begin(who); helper = who === "code" && lent; lent = false; if (who !== "code") return; text = ctx.text; profiles = ctx.vm.profiles;
                tell(helper ? `The lab presses ${fmt(REACT)} s after the wanted button lights up, every time.` : `Press the switch when ${NAME[goal()]} lights up.`);
            },
            ran() { if (helper) sw.scrollIntoView({ block: "nearest" }); else sw.focus(); }, refused() { lent = false; },
            wrote(s, t) { for (const keys of read(s)) shine(keys, t); },
            press(k, t) {
                if (!NAME[k]) return; if (ctx.by !== "code") { if (phase === "done" && t - marks.at(-1) < 3) return; if (phase !== "run") begin(ctx.by); skew = performance.now() / 1000 - t; lamp([k], "Picked"); down(); up(); }
                if (phase !== "run") return; const g = goal(); if (by === "code" && !pressed--) { pressed = 0; blame(`The program pressed ${NAME[k]} by itself. A pick needs the switch.`); return; } if (light) light.pick = t;
                if (k !== g) {
                    wrong++; faults[at] = (faults[at] ?? 0) + 1; want.b.classList.remove("switch-no"); void want.b.offsetWidth; want.b.classList.add("switch-no"); show();
                    if (helper && wrong > 2) { phase = "new"; ended = true; tell(`Three wrong picks. The lab needs ${fmt(REACT)} s to press, and by then the light has moved on.`, "bad"); } else tell(`That was ${NAME[k]}. The list wants ${NAME[g]}.`, "bad"); return;
                }
                blamed = false; start ??= t; marks.push(t); counts.push(lights); at++; if (at === TEN) { phase = "done"; ended = true; } const s = took(at - 1), n = lights; lights = 0; show(); if (by !== "screen") st.picks = Math.max(st.picks, at);
                if (at < TEN) { tell(`${NAME[k]}${n ? ` after ${times(n)}, ${fmt(s, 1)} s` : s === null ? "" : ` after ${fmt(s, 1)} s`}. Next comes ${NAME[goal()]}.`); ctx.check(st); }
            },
            tick(t) {
                if (ended) { ended = false; ctx.stop(); if (phase === "done") settle(); } if (phase !== "run") return;
                if (start !== null) clock.set((by === "code" ? t : performance.now() / 1000 - skew) - start); if (light && span && !still) left.style.strokeDashoffset = Math.min(1, (t - light.t) / span);
                if (by === "code" && !light && t > 3 && !blamed) blame("The lab sees no light. The program has to print what is lit in a line of its own, such as -> Cross.");
            },
            end(how) {
                light = null; lamp([]); if (phase !== "run") return; phase = "new"; if (how === "stop") { if (!blamed) tell(`Stopped after ${at} of 10 picks.`); } else if (how === "end") tell(by === "code" ? `The program ended after ${at} of 10 picks. A scanner goes on and on: while (true).` : `The controller is gone after ${at} of 10 picks.`);
            },
        };
    },
};
