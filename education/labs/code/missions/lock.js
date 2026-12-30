/* A lock with six lamps. The right button lights the next lamp, a wrong one turns all of them off. */

import { el, button, choice, say } from "../../lib/ui.js";
import { stream } from "../../lib/practice.js";
import { glyph, NAME, keyOf } from "../glyphs.js";

const EASY = ["up", "down", "left", "right", "a", "b", "x", "y"], FIRST = ["up", "up", "a", "left", "b", "a"], art = new URL("../../lib/art/", import.meta.url).href;
const tap = k => `pad.Tap(Button.${NAME[k]});`, program = lines => `var pad = new Pad();\n\n${lines.join("\n")}\n`;

/* Six buttons from a word, never three alike in a row. */
export function combination(word) {
    const r = stream("lock " + word.toLowerCase()), c = []; while (c.length < 6) { const k = EASY[Math.floor(r() * EASY.length)]; if (!(c.at(-1) === k && c.at(-2) === k)) c.push(k); } return c;
}
const own = text => { const c = String(text).split(",").map(t => keyOf(t) ?? t).filter(k => NAME[k]); return c.length === 6 ? c : null; };
const wanted = s => s.lock && own(s.lock) || (s.code ? combination(s.code) : FIRST);

/* Programs with one mistake, all for the first lock. */
const BROKEN = {
    1: { text: program(["up", "a", "up", "left", "b", "a"].map(tap)), name: "One" },
    2: { text: program(FIRST.map((k, i) => i === 3 ? tap(k).slice(0, -1) : tap(k))), name: "Two" },
    3: { text: program(FIRST.filter((k, i) => i !== 3).map(tap)), name: "Three" },
    4: { text: program(FIRST.map((k, i) => i === 4 ? "pad.Tap(Button.circle);" : tap(k))), name: "Four" },
};

/* What a student made of each program, and the last lock of their own. Another choice doesn't throw it away. */
const kept = {}, name = s => [s.kind || "note", s.kind === "bug" ? s.bug || 1 : "", s.lock || ""].join();

export const lock = {
    id: "lock", title: "Open the lock", file: "C01-lock.cs", buttons: EASY,
    program: s => s.kind === "bug" ? (BROKEN[s.bug] ?? BROKEN[1]).text : program(wanted(s).slice(0, 2).map(tap)),
    lines: [["Press a button and let go", "pad.Tap(Button.Up);"], ["Wait 100 milliseconds", "pad.Wait(100);"], ["Print a line", "Console.WriteLine(\"open\");"]],

    make(ctx) {
        const { setup, keep, panel } = ctx, kind = setup.kind || "note", hidden = kind === "hide", want = kind === "own" ? own(setup.lock) ?? [] : wanted(setup), st = { open: false, best: 0, runs: 0, steps: 0, by: "", own: want.length === 6 && kind === "own", fixed: 0 };
        let lit = 0, wrong = null, over = false, making = kind === "own" && want.length < 6;

        const box = el("div", "lock", ctx.stage), row = el("div", "lock-row", box), lamps = Array.from({ length: 6 }, (_, i) => {
            const l = el("div", "lamp", row), a = el("img", "", l), b = el("img", "lamp-on", l); a.src = art + "lamp-off.webp"; b.src = art + "lamp-on.webp"; a.alt = b.alt = ""; const s = el("span", "lamp-sign", l); el("small", "", l, String(i + 1)); return { l, s };
        }), bolt = el("div", "bolt", box); el("i", "", bolt);

        function show() {
            lamps.forEach(({ l, s }, i) => { const on = i < lit; l.classList.toggle("on", on); l.classList.toggle("next", i === lit && !over && !making); s.replaceChildren(); const k = want[i]; if (k && (!hidden || on)) s.append(glyph(k, 40)); else if (hidden || k === undefined) s.textContent = "?"; l.setAttribute("aria-label", `Lamp ${i + 1}: ${k && (!hidden || on) ? NAME[k] : "unknown"}, ${on ? "lit" : "off"}`); });
            box.classList.toggle("open", over);
        }
        const names = l => l.map(k => NAME[k]).join(", ");
        const ask = () => ctx.tell(making ? `Pick six buttons. They become your lock. ${want.length} of 6 so far.` : hidden ? "Nobody wrote the code down. Find it, one lamp after the other." : kind === "bug" ? "This program should open the lock. It has one mistake." : "The lock wants these buttons, in this order.");

        choice(panel, "The lock", [["note", "With a note"], ["bug", "Find the bug"], ["hide", "No note"], ["own", "My own"]], kind, v => { leave(); if (kind === "own") kept.lock = setup.lock; keep({ kind: v === "note" ? null : v, bug: v === "bug" ? 1 : null, lock: v === "own" ? kept.lock : null }); again(); });
        if (kind === "bug") choice(panel, "Program", Object.entries(BROKEN).map(([k, b]) => [k, b.name]), setup.bug || 1, v => { leave(); keep({ bug: v }); again(); });
        if (making) { const r = el("div", "keys", panel); r.setAttribute("role", "group"); r.setAttribute("aria-label", "Buttons to pick"); for (const k of EASY) { const b = button(r, "", () => add(k), "sign"); b.setAttribute("aria-label", NAME[k]); b.append(glyph(k, 26)); } }
        if (st.own) { const r = el("div", "row tight", panel); button(r, "Set a new lock", () => { leave(); keep({ lock: null }); again(); }); button(r, "Copy the link", async e => { const b = e.currentTarget; keep({ p: null }); try { await navigator.clipboard.writeText(location.href.replace(/&?p=[^&]*/, "")); b.textContent = "Copied"; } catch { b.textContent = "Copy the address"; } st.linked = true; ctx.check(st); }, "ember"); }
        const leave = () => { ctx.stop(); kept[name(setup)] = ctx.text; }, again = () => { ctx.load(kept[name(setup)] ?? lock.program(setup)); ctx.again(); };

        ctx.steps(kind === "bug" ? [
            { text: "Read the program and the lock. Where is the mistake? Say it before you run it.", done: s => s.runs > 0 },
            { text: "Run it. How far does it get?", deskHint: "Step runs one line at a time.", done: s => s.runs > 0 || s.refused },
            { text: "Repair it, and open the lock.", done: s => s.open },
            { text: "Try the next program.", hint: "Two and Four never start. The message under the program says why.", done: s => (setup.bug || 1) > 1 && s.open },
        ] : hidden ? [
            { text: "Write one line with a button you guess, and run it.", done: s => s.runs > 0 },
            { text: "Keep what worked, and guess the next one.", hint: "Eight buttons are possible: four arrows and Cross, Circle, Square, Triangle.", done: s => s.best > 1 },
            { text: "Open the lock.", done: s => s.open },
            { text: "How many tries can it take, at worst? And how many if the lamps stayed off until the end?" },
        ] : kind === "own" ? [
            { text: "Set a lock of your own.", done: s => s.own },
            { text: "Write the program that opens it.", done: s => s.open && s.own },
            { text: "Copy the link and give it to a neighbor.", done: s => s.linked },
        ] : [
            { text: `Read ${setup.pc === "1" ? "C01-lock.cs" : "the program"}. Which lamps will light? Then run it.`, done: s => s.runs > 0 },
            { text: "Two lamps are lit. Write the lines for the other four.", deskHint: "Insert puts a line in for you.", done: s => s.best > 2 },
            { text: "Open the lock.", done: s => s.open },
            { desk: true, text: "Press Step, again and again. Watch the marked line and the lamps.", done: s => s.steps > 3 },
            { text: "Set a lock of your own and send it to a neighbor.", hint: "Choose “My own” under “The lock”.", done: s => s.own },
        ]);
        function add(k) { want.push(k); show(); if (want.length === 6) { keep({ lock: want.map(q => NAME[q].toLowerCase()).join(",") }); again(); } else ask(); }
        show(); ask(); if (st.own) queueMicrotask(() => ctx.check(st));

        const finish = () => { over = true; st.open = true; st.best = 6; show(); ctx.tell("Open. Six right buttons in the right order.", "good"); say("The lock is open.", true); ctx.check(st); };
        return {
            start(by) { if (making) return; lit = 0; wrong = null; over = false; st.by = by; box.classList.remove("shut"); show(); if (by !== "code" && !hidden) ask(); else ctx.tell(""); if (by === "code" || by === "real" && setup.pc === "1") { st.runs++; ctx.check(st); } },
            press(k) {
                if (making) return add(k);
                if (over) return;
                if (k === want[lit]) { lit++; st.best = Math.max(st.best, lit); if (st.by !== "code") wrong = null; show(); if (lit === 6) finish(); else ctx.check(st); return; }
                wrong ??= { k, at: lit }; lit = k === want[0] ? 1 : 0; box.classList.remove("shut"); void box.offsetWidth; box.classList.add("shut"); show();
                ctx.tell(hidden ? `${wrong.at ? `The first ${wrong.at === 1 ? "one was" : wrong.at + " were"} right. ` : ""}Then ${NAME[wrong.k]} was wrong.` : `Lamp ${wrong.at + 1} wanted ${NAME[want[wrong.at]]} and got ${NAME[wrong.k]}. All lamps went off.`, "bad");
            },
            stepped() { st.steps++; ctx.check(st); }, refused() { st.refused = true; st.runs++; ctx.check(st); },
            end(how) { if (over || making || how === "stop" || wrong) return; if (how === "fail") return; ctx.tell(lit ? `${lit} of 6 lamps ${lit === 1 ? "is" : "are"} lit. ${hidden ? "What comes next?" : `The next one wants ${NAME[want[lit]]}.`}` : "No lamp is lit. The program pressed nothing.", lit ? "" : "bad"); },
        };
    },
};
