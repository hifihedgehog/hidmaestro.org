/* What a program prints becomes a chart: each line with a name and a number gets a bar. The programs here ask the list of 344
   devices. Nothing is played, so the place of the controller has the words for what the list knows about a device.
   A page can't hear a program in the terminal of the PC. There its lines are pasted. */

import { el, stat, choice, button, setup, commas } from "../../lib/ui.js";
import { unpack } from "../share.js";

const LIST = `var hm = new HMContext();
hm.LoadDefaultProfiles();
int count = 0;
foreach (var c in hm.AllProfiles)
{
    if (c.ButtonCount >= 20)
    {
        count++;
        Console.WriteLine($"{c.ButtonCount,3}  {c.Name}");
    }
}
Console.WriteLine($"{count} of {hm.AllProfiles.Count}");
`;
const TABLE = `var hm = new HMContext();
hm.LoadDefaultProfiles();

var known = hm.AllProfiles.Where(c => c.IsDeployable);
foreach (var kind in known.GroupBy(c => c.Type))
{
    double mean = kind.Average(c => c.ButtonCount);
    Console.Write($"{kind.Key,-12} {kind.Count(),3}");
    Console.WriteLine($" {mean,6:F1}");
}
`;
/* A program from the dots comes in the address. It stays there as `from`, so that Reset finds it again. */
const FROM = setup.from ?? (setup.kind === "own" ? setup.p : null), OWN = FROM ? await unpack(FROM) : null;
const RECORD = [["Name", "its name"], ["Type", "gamepad, wheel ..."], ["ButtonCount", "how many buttons"], ["StickBits", "how fine a stick is"], ["IsDeployable", "is it described?"], ["Vendor", "who made it"]];

/* ---- which lines are data ---- */

const N = "[-\\u2212]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?%?", GAP = "[\\s:=,;|]+", RULES = {}, most = l => { const n = {}; for (const v of l) n[v] = (n[v] ?? 0) + 1; return +Object.keys(n).sort((a, b) => n[b] - n[a] || a - b)[0]; };
const rule = (first, n) => RULES[first + n] ??= new RegExp(first ? `^\\s*(${N}(?:${GAP}${N})${n})${GAP}(.*\\S)\\s*$` : `^\\s*(.*?\\S)${GAP}(${N}(?:${GAP}${N})${n})\\s*$`);

/* The name and the numbers of a line. first: the numbers stand in front of the name. n: how many of them, as in a rule. */
function part(line, first, n = "*") {
    const m = (first ? /^\s*[-\u2212]?\d/ : /[\d%]\s*$/).test(line) && !/^\s*\d+ of \d/.test(line) && rule(first, n).exec(line); if (!m) return null; const name = m[first ? 2 : 1].replace(/[\s\u2013-]+$/, "").replace(/\s+/g, " "), t = m[first ? 1 : 2].match(new RegExp(N, "g")).map(q => q.replace("-", "\u2212"));
    return !name || first && !/\p{L}/u.test(name) || /^of /.test(name) || /^(\S+ ){5,}\S+[.!?]$/.test(name) ? null : { name, line: line.trim(), t, v: t.map(q => +q.replace(/[,%]/g, "").replace("\u2212", "-")) };
}
const SEEN = new Map(), both = l => { let b = SEEN.get(l); if (!b) { if (SEEN.size > 5000) SEEN.clear(); SEEN.set(l, b = [part(l, 0), part(l, 1)]); } return b; };          // a program that goes on printing is read again and again
/** The rows of a printed text. `wheel  32  19.7` has its numbers behind the name, ` 32  Name` in front. A line that fits both ways, such as
 *  `8BitDo Pro 2`, goes with the others, and so does the count of numbers. What is left alone counts as other. The line over the
 *  rows gives the columns their names, if it has one for each: `kind  n  mean`. */
export function read(text) {
    const lines = text.split("\n").filter(l => l.trim()).map(l => l.slice(0, 300)), comma = /^[^,]*[^\d\s,],(\s*-?[\d.]+\s*(,|$))+$/, plain = lines.map(l => comma.test(l) ? l.replaceAll(",", " | ") : l), ways = plain.map(both);
    const alone = i => ways.filter(b => b[i] && !b[1 - i]).length, first = +(alone(1) > alone(0)), fits = ways.map(b => b[first]), by = n => fits.map((f, i) => f && f.t.length !== n ? part(plain[i], first, `{${n - 1}}`) : f), twice = l => new Set(l.filter(Boolean).map(f => f.name)).size < l.filter(Boolean).length;
    let n = most(fits.filter(Boolean).map(f => f.t.length)), found; if (!n) return { rows: [], cols: null, other: lines.length }; found = by(n); if (!first && n > 1 && twice(found)) { const f = by(n - 1); if (!twice(f)) { found = f; n--; } }          // `day 1  5` and `day 2  8` are two days
    const at = found.findIndex(Boolean), head = lines[at - 1] ?? "0", cols = /\d|[.:!?]\s*$/.test(head) ? null : [/\s{2,}|\t|\s*[,;|]\s*/, /\s+/].map(by => head.trim().split(by)).find(w => w.length === n + 1);
    const rows = found.filter(Boolean); return { rows, cols: cols ? first ? cols.slice(0, n) : cols.slice(1) : null, other: lines.length - rows.length - !!cols };
}
/* Names with numbers that rise, such as `0 buttons`, `4 buttons` or `day 1`, `day 2`, keep their order. */
const nr = r => parseFloat(/-?\d[\d.]*/.exec(r.name.replace(/,(?=\d{3})/g, ""))?.[0]), rising = rows => rows.length > 2 && rows.every((r, i) => !i || nr(r) > nr(rows[i - 1]));

const drafts = {}, MOST = 500; let devices = null, touched = false;                  // touched: the cursor stands where the student put it

export const data = {
    id: "data", title: "Count the controllers", sticks: [], buttons: [],
    fileOf: s => ({ table: "C05-table.cs", own: "C05-own.cs" })[s.kind] ?? "C05-count.cs",
    program: s => s.kind === "table" ? TABLE : s.kind === "own" && OWN || LIST,
    lines: [["All devices, one after the other", "foreach (var c in hm.AllProfiles)\n{\n    \n}"], ["Skip all but the wheels", 'if (c.Type != "wheel") continue;'], ["Skip those without a description", "if (!c.IsDeployable) continue;"], ["Print a row", 'Console.WriteLine($"{c.ButtonCount,3}  {c.Name}");'], ["A group for each kind", "foreach (var kind in hm.AllProfiles.GroupBy(c => c.Type))\n{\n    \n}"], ["Print a group and how many it has", 'Console.WriteLine($"{kind.Key} {kind.Count()}");'], ["The largest of a group", "int most = kind.Max(c => c.ButtonCount);"]],

    make(ctx) {
        const { keep, panel } = ctx, pc = setup.pc === "1", kind = ["table", "own"].includes(setup.kind) ? setup.kind : "list", st = { runs: 0, rows: [], changed: false }; let printed = "", mine = false, old = true, at = 0, fresh = false, col = null, order = setup.order;
        const nRows = stat(ctx.stats, "Rows", { digits: 0, tone: "live" }), nOther = stat(ctx.stats, "Other lines", { digits: 0 }); nOther.root.title = "Printed lines without a name and a number";

        /* ---- the bars ---- */

        const box = el("div", "data", ctx.stage), bar = el("div", "data-bar", box), list = el("ul", "data-rows", box), empty = el("div", "data-empty", box), hide = c => { c.root.querySelector("legend").className = "vh"; return c; }, many = (n, one) => `${commas(n)} ${one}${n === 1 ? "" : "s"}`; list.tabIndex = 0; list.setAttribute("aria-label", "A bar for each row");
        const sort = hide(choice(bar, "Order", [["long", "Longest first"], ["print", "As printed"]], order, v => { keep({ order: order = v }); draw(); })), slot = el("div", "", bar);
        el("p", "", empty, "Lines like these get a bar."); for (const [t, w] of [["apples   3", 42], ["pears    5", 70]]) { const r = el("div", "", empty); el("code", "", r, t); el("i", "", r).style.width = w + "%"; }

        const now = () => col ?? st.rows[0].t.length - 1;                             // the last number of a line, until the student picks another one
        function draw() {
            const { rows, cols, other } = read(printed), n = rows[0]?.t.length ?? 0, was = st.rows[0]?.t.length; old = false; at = performance.now(); st.rows = rows; nRows.set(st.runs || printed ? rows.length : null); nOther.set(st.runs || printed ? other : null); box.classList.toggle("data-none", !rows.length); if (!rows.length) return;
            if (n !== was) col = null; const names = cols ?? ["1st", "2nd", "3rd", "4th", "5th"].slice(0, n).map((t, i) => i < n - 1 ? t : t + " number"), key = names.join("\n"); if (slot.dataset.key !== key) { slot.dataset.key = key; slot.replaceChildren(); if (n > 1 && names.length === n) hide(choice(slot, "Bars show", names.map((t, i) => [i, t]), now(), v => { col = v; draw(); told(); ctx.check(st); })); }
            const c = now(), how = order ?? (rising(rows) ? "print" : "long"), all = how === "long" ? [...rows].sort((a, b) => b.v[c] - a.v[c]) : rows, v = rows.map(r => r.v[c]), lo = Math.min(0, ...v), peak = Math.max(...v), wide = Math.max(0, peak) - lo || 1; sort.set(how);
            list.replaceChildren(...all.slice(0, MOST).map(r => { const q = r.v[c], l = el("li", q === peak ? "data-top" : ""); l.title = r.line; el("span", "data-name", l, r.name); const t = el("span", "data-track", l); t.style.setProperty("--a", 100 * (Math.min(q, 0) - lo) / wide + "%"); t.style.setProperty("--b", 100 * Math.abs(q) / wide + "%"); el("i", "", t); el("b", "", t, r.t[c]); return l; }));
            list.classList.toggle("data-grow", fresh); fresh = false; fit();
        }
        list.addEventListener("animationend", () => list.classList.remove("data-grow"));                   // a row that scrolls into sight later stands at once
        /* Short names stand beside their bars, long ones on them. All rows are in sight, if they can be read. */
        const pen = document.createElement("canvas").getContext("2d");
        function fit() {
            const w = list.clientWidth, n = st.rows.length; if (!w || !n) return; const f = getComputedStyle(list); pen.font = `${f.fontWeight} ${f.fontSize} ${f.fontFamily}`; const name = Math.ceil(Math.max(...st.rows.map(r => pen.measureText(r.name).width))) + 1, over = name > 0.4 * w; list.classList.toggle("data-over", over);
            list.style.setProperty("--name", name + "px"); list.style.setProperty("--row", Math.max(over ? 23 : 20, Math.min(40, (list.clientHeight - 14) / n)) + "px");
        }
        new ResizeObserver(fit).observe(box);

        let said = []; const tell = (...a) => ctx.tell(...said = a);
        function told() {
            const { rows } = st, n = rows.length; if (!n) return tell(printed.trim() ? `The program printed ${many(printed.trim().split("\n").length, "line")}. None has a name and a number.` : "The program printed nothing.", "bad");
            const c = now(), top = Math.max(...rows.map(r => r.v[c])), best = rows.filter(r => r.v[c] === top), none = rows.filter(r => !r.v[c]).length, t = best[0].t[c] + (top > 0 && none > 1 ? `, and ${none} have 0` : ""); tell(n === 1 ? `1 row: ${rows[0].name}, ${t}.` : best.length === n ? `${n} rows, and all have ${t}.` : best.length > 1 ? `${n} rows. ${best.length} share the longest bar, ${t}.` : `${n} rows. The longest is ${best[0].name} with ${t}.`);
        }

        /* ---- the place of the controller: which program, and what a record has ---- */

        const pick = v => { drafts[kind] = ctx.text; keep({ kind: v === "list" ? null : v }); ctx.load(drafts[v] ?? data.program(setup)); ctx.again(); };
        hide(choice(panel, "Program", [["list", "List"], ["table", "Table"], ...(kind === "own" || OWN ? [["own", "Mine"]] : [])], kind, pick)); if (kind === "own" && OWN) keep({ from: FROM });
        if (pc) { const l = el("label", "data-paste", panel); el("span", "", l, "Paste what the program printed"); const t = el("textarea", "", l); t.rows = 7; t.spellcheck = false; t.placeholder = "wheel         32   19.7"; t.addEventListener("input", () => { printed = t.value; ended(); }); }
        const card = el("div", "data-record", panel), words = el("div", "data-words", card); words.before(el("p", "", null, pc ? "What each record has" : "What each record has. A click puts it at the cursor."));
        for (const [name, what] of RECORD) { const b = pc ? el("div", "", words) : button(words, "", () => put(name)); el("code", "", b, name); el("small", "", b, what); }

        /* At the cursor, as somebody who types would write it: behind a point the name alone, in a printed text with braces, in empty parentheses with an arrow. */
        const field = globalThis.lab.ed.field; touched = false; field.onfocus = () => { if (!touched) ctx.tell(...said); touched = true; };
        function put(name) {
            if (!touched) return ctx.tell("Click into the program first. The word goes where the cursor is.");
            const v = field.value, a = field.selectionStart, marked = v.slice(a, field.selectionEnd).trimEnd().length, line = v.slice(v.lastIndexOf("\n", a - 1) + 1, a), dot = /\.(\w*)$/.exec(line), who = /(\w+)\s*=>[^=]*$/.exec(line)?.[1] ?? [...v.slice(0, a).matchAll(/foreach\s*\(\s*var\s+(\w+)\s+in\s+(?![^\n]*GroupBy)/g)].at(-1)?.[1] ?? "c";
            const word = dot ? name : /\.\w+\($/.test(line) ? `c => c.${name}` : /\$"([^"{}]|\{[^{}]*\})*$/.test(line) ? `{${who}.${name}}` : `${who}.${name}`; field.focus(); field.setSelectionRange(dot ? a - dot[1].length : a, a + marked);
            if (!document.execCommand("insertText", false, word)) { field.setRangeText(word, field.selectionStart, field.selectionEnd, "end"); field.dispatchEvent(new Event("input")); }
        }

        /* ---- the steps check the rows against the list itself ---- */

        const asked = test => { const q = devices?.filter(test).map(d => d.name.replace(/\s+/g, " ")), has = new Set(st.rows.map(r => r.name)); return !!q?.length && q.length === st.rows.length && q.every(t => has.has(t)); }, of = (k, i) => st.rows.find(r => r.name === k)?.v.at(i), wheels = devices => devices.filter(d => d.type === "wheel");
        ctx.steps({ list: [
            { text: "How many devices have 20 buttons or more? Guess, then run it.", done: s => s.runs > 0 },
            { text: "List only those with 30 or more.", hint: "Change the 20 in the program.", done: () => asked(d => d.buttons >= 30) },
            { text: "List every wheel, also the ones with few buttons.", hint: 'if (c.Type == "wheel")', done: () => asked(d => d.type === "wheel") },
            { text: "Many of them have 0 buttons. Leave out those without a description.", hint: "Two conditions stand side by side with && between them.", done: () => asked(d => d.type === "wheel" && d.ready) },
            { text: "The last line gives you a number of wheels. What does it not tell about wheels?" },
        ], table: [
            { text: "Which kind has the most buttons? Say what you think, then run it.", done: s => s.runs > 0 },
            { text: "Count every device, also those without a description. What happens to the wheels?", hint: "Take the Where(...) away.", done: () => !!devices && of("wheel", 0) === wheels(devices).length },
            { text: "Print the largest of each kind behind the mean.", hint: "kind.Max(c => c.ButtonCount)", done: () => !!devices && st.rows[0]?.v.length > 2 && of("wheel", -1) === Math.max(...wheels(devices).map(d => d.buttons)) },
            { text: "Do wheels have more buttons than gamepads? Answer in one sentence, and say what you counted." },
        ], own: [
            { text: "Run it. Are these the numbers that you saw at the dots?", done: s => s.runs > 0 },
            { desk: true, text: "Change one line. Say what will come out, then run it again.", done: s => s.runs > 1 && s.changed },
            { text: "Which question does your program answer, and what can the list not tell?" },
        ] }[kind]);
        tell(pc ? `Start ${data.fileOf(setup)} on this PC, and paste what it prints into the field.` : "Run the program. What it prints becomes a chart."); draw();
        if (!devices) fetch(new URL("../../../code/devices.json", import.meta.url)).then(r => r.json()).then(d => { devices = d; ctx.check(st); });

        function ended() { st.runs++; draw(); told(); ctx.check(st); }
        return {
            start(by) { mine = by === "code"; if (mine) { printed = ""; old = fresh = true; } },                                       // a controller of the PC that moves meanwhile prints nothing
            wrote(s) { printed += s; old = true; if (printed.length > 2e5) printed = printed.slice(-15e4).replace(/^.*\n/, ""); },
            cleared() { printed = ""; old = true; },
            tick(t, now) { if (old && now - at > 160 && ctx.mode !== "idle") draw(); },
            end(how) { if (!mine) return; if (how === "end") ended(); else { draw(); if (st.rows.length) tell(`Stopped after ${many(st.rows.length, "row")}.`); } },
            edited() { st.changed = st.runs > 0; },
        };
    },
};
