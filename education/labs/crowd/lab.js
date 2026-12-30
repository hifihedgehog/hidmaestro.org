/* The crowd: 344 devices, each a dot. A student filters, sorts and counts them, asks whether wheels have more buttons than
   gamepads, and finds that the answer depends on what is counted. Under the dots stands the C# that counts the same. */

import { $, el, setup, keep, stat, choice, toggle, chips, slider, button, tasks, top } from "../lib/ui.js";
import { look, onLook } from "../lib/look.js";
import { Readings } from "../lib/readings.js";
import { colored } from "../code/editor.js";
import { pack } from "../code/share.js";
import { Crowd } from "./dots.js";
import { KINDS, LINKS, MOST, OPEN, bitProgram, bySize, csv, devices, groups, kindName, makerOf, makerProgram, numbers, pick, program, shown, tenths } from "./model.js";

const all = devices(await (await fetch(new URL("../../code/devices.json", import.meta.url))).json());
top(null);

const stage = $("#stage"), hand = $("#hand"), notes = $("#notes"), same = $("#same");
const word = el("div", "word", stage), said = el("span", "", word), slot = el("div", "sort", word); said.setAttribute("aria-live", "polite");
const many = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`, steps = bits => (2 ** bits).toLocaleString("en-US"), plain = c => { c.root.querySelector("legend").className = "vh"; return c; };
const number = (v, other) => v === undefined || !Number.isFinite(+v) ? other : Math.max(0, Math.min(MOST, Math.round(+v))), rest = left => { const has = new Set(left); return all.filter(d => !has.has(d)); };

/* A record counts as read after the dot was pointed at for a moment, not when the pointer flies over it. */
const read = new Set(); let last = null, wait = 0, check = () => {};
const crowd = new Crowd(el("div", "", stage), all, {
    about: d => [d.name, d.maker, `${kindName(d.kind, true)}, ${LINKS[d.link]}`, `${many(d.buttons, "button")}, ${d.known && !d.bits ? "no stick" : many(d.bits, "stick bit")}`, ...(d.known ? [] : ["No description"])],
    onPoint: d => { clearTimeout(wait); if (d) wait = setTimeout(() => { read.add(last = d); check(); }, 400); },
});

/* ---- the C# that counts the same. The lines that just changed are marked ---- */

const code = el("pre", "code", same), text = el("code", "", code), bar = el("div", "same-bar", same); code.tabIndex = 0; code.setAttribute("aria-label", "The program that counts the same");
const link = el("a", "button", bar, "Open in the code lab"); link.target = "_blank"; link.rel = "noopener"; link.title = "Opens in a new tab"; let now = "", fresh = true;
button(bar, "Copy the C#", async e => {
    const b = e.currentTarget; try { await navigator.clipboard.writeText(now); b.textContent = "Copied"; } catch { getSelection().selectAllChildren(text); b.textContent = "Press Ctrl+C"; } setTimeout(() => { b.textContent = "Copy the C#"; }, 1600);
}, "tool");
button(bar, "Save all 344 as CSV", () => { const a = el("a"); a.href = URL.createObjectURL(new Blob([csv(all)], { type: "text/csv" })); a.download = "hidmaestro-devices.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, "tool");

async function show(program) {
    if (program !== now) {
        const bare = l => l.trim().replace(/^&& |\);$/g, ""), old = new Set(now.split("\n").map(bare)); let first = null; now = program; text.replaceChildren();
        for (const l of program.trimEnd().split("\n")) { const s = el("span", !fresh && l && !old.has(bare(l)) ? "new" : "", text); s.innerHTML = colored(l) + "\n"; if (s.className) first ??= s; }
        code.scrollTop = first ? first.offsetTop - code.clientHeight / 2 : fresh ? 0 : code.scrollTop;
    }
    const p = await pack(program); if (program === now) link.href = "/education/labs/code/#" + new URLSearchParams({ do: "data", kind: "own", p, ...(look() === "light" && { look: "light" }) });
}
onLook(() => show(now));

/* ---- what the stage gets ---- */

const buttons = (bands, out) => { const by = crowd.root.clientWidth < 520 ? 20 : 10; crowd.show({ bands, of: d => d.buttons, max: MOST + 3, ticks: Array.from({ length: Math.ceil(MOST / by) }, (_, i) => [i * by, i * by + by > MOST ? `${i * by} buttons` : String(i * by)]), words: 34, out }); };
const bits = (left, out) => crowd.show({ bands: [{ list: left }], of: d => d.bits, max: 16, ticks: [...new Set(left.map(d => d.bits))].map(b => [b, b === 16 ? "16 bits" : String(b), b ? steps(b) + (b === 16 ? " steps" : "") : ""]), words: 2.6, count: true, out });
const marks = (q, mean = true, median = true) => q.n ? [...(mean ? [{ name: "mean", v: q.mean, t: tenths(q.mean) }] : []), ...(median ? [{ name: "median", v: q.median, t: shown(q.median) }] : [])] : [];

/* The makers with the most devices have a row each, and the others share one. own: makers that get a row however few they have. */
function makers(left, out, of = d => d.maker, own = new Set()) {
    const g = bySize(groups(left, of)), room = crowd.rows, row = q => ({ name: q.key.trim(), list: q.list }); if (g.length <= room) return crowd.show({ rows: g.map(row), out });
    const has = new Set(g.filter(q => own.has(q.key)).slice(0, room - 3)); for (const q of g) if (has.size < room - 1) has.add(q); const others = g.filter(q => !has.has(q));
    crowd.show({ rows: g.filter(q => has.has(q)).map(row), rest: { name: `${others.length} more makers`, list: others.flatMap(q => q.list) }, out });
}

/* ---- the activities. Each fills the hand and the notes and gives back what counts anew ---- */

const LIST = [["look", "Look"], ["wheels", "Wheels"], ["sticks", "Sticks"], ["makers", "Makers"]], ACTIVITIES = {
    look(panel, steps) {
        const f = { ...OPEN, kinds: KINDS.map(k => k[0]).filter(k => (setup.kind || "").split(",").includes(k)), maker: setup.maker || "", min: number(setup.min, 0), max: number(setup.max, MOST), bits: number(setup.bits, 0), known: setup.known === "1" }; let by = ["maker", "buttons", "bits"].includes(setup.by) ? setup.by : "kind", left;
        plain(choice(slot, "Sort by", [["kind", "Kind"], ["maker", "Maker"], ["buttons", "Buttons"], ["bits", "Stick bits"]], by, v => { by = v; update(); }));
        const s = el("div", "stats"), n = stat(s, "Devices", { digits: 0, tone: "live" }), mean = stat(s, "Mean buttons", { tone: "cold" }), median = stat(s, "Median", { tone: "cold" }); panel.before(s);
        chips(panel, "Kinds", KINDS, new Set(f.kinds), (k, on) => { f.kinds = KINDS.map(q => q[0]).filter(q => q === k ? on : f.kinds.includes(q)); update(); });
        const ask = (name, tag) => { const l = el("label", "ask", panel); el("span", "", l, name); return el(tag, "field", l); }, m = ask("Maker has", "input"); Object.assign(m, { type: "text", value: f.maker, placeholder: "a word", maxLength: 36, autocomplete: "off", spellcheck: false }); m.addEventListener("input", () => { f.maker = m.value.trim(); update(); });
        const lo = slider(panel, "At least", { min: 0, max: MOST, step: 1, value: f.min, unit: "buttons", slim: true }, v => { f.min = v; if (f.max < v) hi.set(f.max = v); update(); }), hi = slider(panel, "At most", { min: 0, max: MOST, step: 1, value: f.max, unit: "buttons", slim: true }, v => { f.max = v; if (f.min > v) lo.set(f.min = v); update(); });
        const b = ask("Stick bits", "select"); for (const v of [0, ...new Set(all.map(d => d.bits).filter(Boolean).sort((x, y) => x - y))]) el("option", "", b, v ? String(v) : "any").value = v; b.value = f.bits; b.addEventListener("change", () => { f.bits = +b.value; update(); });
        toggle(panel, "Only with a description", f.known, v => { f.known = v; update(); });
        steps([
            { text: "Each dot is a real device. Point at a few and read them.", done: () => read.size > 2 },
            { text: "Sort the dots by buttons. Which device has the most?", hint: "The choice stands over the dots.", done: () => by === "buttons" && last?.buttons === MOST },
            { text: "Point at a hollow dot. What does the list know about it?", done: () => last && !last.known },
            { text: "Ask a question of your own, and set the filters for it.", done: () => f.kinds.length + !!f.maker + (f.min > 0) + (f.max < MOST) + !!f.bits + f.known > 1 },
            { text: "Write one sentence that answers it, and one that says what this list can't tell." },
        ]);
        function update() {
            left = pick(all, f); const q = numbers(left), out = rest(left), two = by === "buttons" && f.kinds.length > 1 && f.kinds.length < 4;
            keep({ kind: f.kinds.join(","), maker: f.maker, min: f.min || null, max: f.max < MOST ? f.max : null, bits: f.bits || null, known: f.known, by: by === "kind" ? null : by });
            n.set(q.n); mean.set(tenths(q.mean)); median.set(shown(q.median)); said.textContent = !left.length ? "No device is left. Take a filter away." : out.length ? `${left.length} of 344 devices ${left.length === 1 ? "is" : "are"} left.` : "344 devices. Each dot is one.";
            if (by === "kind") crowd.show({ rows: bySize(groups(left, d => d.kind)).map(g => ({ name: kindName(g.key), list: g.list })), out }); else if (by === "maker") makers(left, out); else if (by === "bits") bits(left, out);
            else buttons(two ? f.kinds.map(k => { const list = left.filter(d => d.kind === k); return { name: kindName(k), list, marks: marks(numbers(list)) }; }) : [{ list: left, marks: marks(q) }], out);
            show(program(all, f, { by, bands: two ? f.kinds : [], mean: true, median: true, sum: true })); check();
        }
        return update;
    },

    wheels(panel, steps) {
        const PAIR = ["gamepad", "wheel"], f = { ...OPEN, known: setup.known === "1", max: number(setup.max, MOST) }, on = { mean: setup.mean === "1", median: setup.median === "1" }, told = new Set(); let late = 0;
        const t = el("table", "table pair-table"), head = el("tr", "", el("thead", "", t)), body = el("tbody", "", t); panel.before(t); for (const h of ["", "Devices", "Mean", "Median"]) el("th", "", head, h).scope = "col";
        const cells = PAIR.map(k => { const r = el("tr", "", body); el("th", "", r, kindName(k)).scope = "row"; return [0, 1, 2].map(() => el("td", "", r)); }), row = el("div", "row marks", panel);
        toggle(row, "Mean", on.mean, v => { on.mean = v; update(); }); toggle(row, "Median", on.median, v => { on.median = v; update(); }); toggle(panel, "Only with a description", f.known, v => { f.known = v; update(); });
        slider(panel, "At most", { min: 0, max: MOST, step: 1, value: f.max, unit: "buttons", slim: true }, v => { f.max = v; update(); });
        steps([
            { text: "Do wheels have more buttons than gamepads? Say what you think. Then switch on the mean.", done: () => on.mean },
            { text: "Point at a hollow dot. What does the list know about it?", done: () => last && !last.known },
            { text: "Count only the devices with a description. Does your answer hold?", done: () => f.known && on.mean },
            { text: "Switch on the median.", hint: "Half of the devices have fewer buttons, and half have more.", done: () => f.known && on.median },
            { text: "Which of these answers would you give, and what would you write beside it?" },
        ]);
        const table = new Readings(el("div", "answers", notes), { title: "Answers so far", columns: [{ key: "what", name: "Counted" }, { key: "gamepad", name: "Gamepads" }, { key: "wheel", name: "Wheels" }, { key: "more", name: "More" }], file: "wheels-or-gamepads", removable: false, empty: "Each answer you get stands here." });
        function update() {
            const left = pick(all, { ...f, kinds: PAIR }), bands = PAIR.map(k => left.filter(d => d.kind === k)), q = bands.map(numbers); keep({ known: f.known, mean: on.mean, median: on.median, max: f.max < MOST ? f.max : null });
            q.forEach((v, i) => [v.n, on.mean ? tenths(v.mean) : "\u2013", on.median ? shown(v.median) : "\u2013"].forEach((t, k) => { cells[i][k].textContent = t; })); said.textContent = "Do wheels have more buttons than gamepads?";
            buttons(PAIR.map((k, i) => ({ name: kindName(k), list: bands[i], marks: marks(q[i], on.mean, on.median) })), rest(left)); show(program(all, f, { bands: PAIR, ...on })); check();
            clearTimeout(late); late = setTimeout(() => { for (const m of ["mean", "median"]) if (on[m]) {          // an answer that stood for a moment goes into the table, once
                const [g, w] = q.map(v => v[m]), what = `${m === "mean" ? "Mean" : "Median"} of ${f.known ? `${left.length} described` : `all ${left.length}`}${f.max < MOST ? `, up to ${f.max}` : ""}`; if (told.has(what)) continue; told.add(what);
                table.add({ what, gamepad: m === "mean" ? tenths(g) : shown(g), wheel: m === "mean" ? tenths(w) : shown(w), more: g > w ? "gamepads" : w > g ? "wheels" : "the same" });
            } }, 500);
        }
        table.onChange = rows => { if (!rows.length) told.clear(); };
        return update;
    },

    sticks(panel, steps) {
        const KIND = [["all", "All"], ["gamepad", "Gamepads"], ["wheel", "Wheels"], ["mouse", "Mice"]]; let kind = KIND.some(k => k[0] === setup.kind) ? setup.kind : "all";
        const s = el("div", "stats"), n = stat(s, "With a stick", { digits: 0, tone: "live" }), few = stat(s, "256 steps", { digits: 0 }), fine = stat(s, "65,536 steps", { digits: 0 }); panel.before(s);
        choice(panel, "Count", KIND, kind, v => { kind = v; update(); }); const quiet = el("p", "quiet", panel);
        steps([
            { text: "A stick with 8 bits has 256 steps, one with 16 bits has 65,536. Which is more common in the list? Point at a dot of each.", done: () => [8, 16].every(b => [...read].some(d => d.bits === b)) },
            { text: "Count only the gamepads. Is it still so?", done: () => kind === "gamepad" },
            { text: "Which device has the fewest steps, and how many are they?", done: () => last?.bits === 2 },
            { text: "One list, two answers. Which one would you print in a magazine for players, and what would you write beside it?" },
        ]);
        function update() {
            const f = { ...OPEN, stick: true, kinds: kind === "all" ? [] : [kind] }, left = pick(all, f); keep({ kind: kind === "all" ? null : kind }); n.set(left.length); few.set(left.filter(d => d.bits === 8).length); fine.set(left.filter(d => d.bits === 16).length);
            quiet.textContent = { all: "A wheel's steering and a mouse's motion count as sticks here.", wheel: "For a wheel this is the steering.", mouse: "For a mouse this is its motion." }[kind] ?? ""; said.textContent = "How many steps does a stick have?";
            bits(left, rest(left)); show(bitProgram(f)); check();
        }
        return update;
    },

    makers(panel, steps) {
        const same = new Map((setup.same || "").split("|").map(t => t.split(">")).filter(p => p.length === 2 && p.every(t => all.some(d => d.maker === t)))), picked = new Set(), of = makerOf(same); let order = "number", find = "";
        const s = el("div", "stats"), n = stat(s, "Makers", { digits: 0, tone: "cold" }), spelled = stat(s, "Spellings", { digits: 0 }); panel.before(s); panel.classList.add("maker-panel"); spelled.set(groups(all, d => d.maker).length);
        plain(choice(panel, "Order", [["number", "By number"], ["name", "A to Z"]], order, v => { order = v; fill(); })); const l = el("label", "ask", panel); el("span", "", l, "Find"); const q = el("input", "field", l); Object.assign(q, { type: "search", autocomplete: "off", spellcheck: false, placeholder: "a word" }); q.addEventListener("input", () => { find = q.value.trim().toLowerCase(); fill(); });
        const list = el("div", "maker-list", panel), join = button(panel, "", () => { const g = groups(all, of).filter(g => picked.has(g.key)), main = bySize(g)[0].key; for (const d of g.flatMap(g => g.list)) if (d.maker !== main) same.set(d.maker, main); same.delete(main); picked.clear(); fill(); update(); });
        steps([
            { text: "The list says 91 makers. Look for one that is written in two ways, and pick both.", hint: "A to Z puts most of them side by side.", done: () => picked.size > 1 || same.size },
            { text: "Join them, and watch their dots.", done: () => same.size },
            { text: "Find three more.", done: () => new Set(same.values()).size > 3 },
            { text: "How many makers are left? Which rule did you use, and could a program find them with it?" },
        ]);
        const joined = el("div", "panel joined", notes);
        function fill() {
            const g = bySize(groups(all, of)); if (order === "name") g.sort((a, b) => a.key.replace(/^\W+/, "").localeCompare(b.key.replace(/^\W+/, ""), "en", { sensitivity: "base" })); list.replaceChildren();
            for (const { key, list: d } of g) { const names = new Set(d.map(d => d.maker)); if (![...names].some(t => t.toLowerCase().includes(find))) continue; const l = el("label", "", list), i = el("input", "", l); i.type = "checkbox"; i.checked = picked.has(key); el("span", "", l, key); el("b", "", l, String(d.length)); i.addEventListener("change", () => { i.checked ? picked.add(key) : picked.delete(key); update(); }); }
            if (!list.childElementCount) el("p", "quiet", list, "No maker has this word.");
        }
        function update() {
            const g = groups(all, of); keep({ same: [...same].map(p => p.join(">")).join("|") }); n.set(g.length); join.disabled = picked.size < 2; join.className = join.disabled ? "" : "ember"; join.textContent = picked.size < 2 ? "Pick two or more" : `These ${picked.size} are one maker`;
            said.textContent = same.size ? `91 spellings, ${g.length} makers.` : "The list says 91 makers. Is that so?"; makers(all, [], of, picked); show(makerProgram(same)); joined.replaceChildren(); joined.hidden = !same.size; el("h2", "", joined, "Joined by you");
            for (const main of new Set(same.values())) { const r = el("div", "joined-row", joined), t = el("p", "", r); el("b", "", t, main); el("span", "", t, [...same].filter(p => p[1] === main).map(p => p[0]).join(", ")); const b = button(r, "\u00d7", () => { for (const [a, m] of same) if (m === main) same.delete(a); picked.clear(); fill(); update(); }, "bare"); b.setAttribute("aria-label", `Take ${main} apart`); }
            check();
        }
        fill(); return update;
    },
};

let doing = "", update = () => {};
function go(name) {
    if (doing) for (const k of Object.keys(setup)) if (k !== "look") keep({ [k]: null }); doing = ACTIVITIES[name] ? name : "look"; keep({ do: doing === "look" ? null : doing }); fresh = true; read.clear(); last = null;
    for (const r of [hand, notes, slot]) r.replaceChildren(); plain(choice(el("div", "", hand), "What to do", LIST, doing, go)); const list = el("div", "", notes);
    update = ACTIVITIES[doing](el("div", "panel", hand), s => { check = tasks(list, s); }); update(); fresh = false;
}
globalThis.lab = { crowd, all, go, get doing() { return doing; }, get program() { return now; } };
go(setup.do);

/* How many makers have a row, and how many numbers stand under the axis, depends on the size. */
const size = () => `${crowd.root.clientWidth} ${crowd.root.clientHeight}`; let old = size(); new ResizeObserver(() => { if (old !== (old = size())) update(); }).observe(crowd.root);
