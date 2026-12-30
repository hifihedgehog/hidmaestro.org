/* The label lab: the list of bytes in which a device describes itself, and the reports that it sends after that.
   Four things to do. Build: put parts together and see which label they make. Change: write other bytes into it. Read: take the label of
   a real device apart. Pack: put a state into the bits of a report, and back.

   In the address: do, parts=l8,rt8,b12,h (see partsFrom), bytes (a label in hexadecimal), show (one of the three examples), and for Pack bits=10, way=back, code, round. */

import { $, button, choice, el, keep, say, setup, stat, tasks, top } from "../lib/ui.js";
import { Controls } from "../lib/input.js";
import { colored } from "../code/editor.js";
import { pack as zip } from "../code/share.js";
import { BITS, EXAMPLES, build, bytesIn, controls as drawn, hex2, hexes, nextPart, odd, partName, partsFrom, partsTo, playReport, program, read, sizeOf, some, why } from "./model.js";
import { Show } from "./show.js";
import { pack } from "./pack.js";

const controls = new Controls(), stage = $("#stage"), hand = $("#hand"), notes = $("#notes"), DO = [["build", "Build"], ["change", "Change"], ["read", "Read"], ["pack", "Pack"]]; top(controls);
const doing = el("div", "label-do", hand), side = el("div", "label-side", hand), word = el("div", "word", stage), line = el("p", "", word), act = el("div", "label-act", word), view = el("div", "label-view", stage), rows = el("div", "label-rows", view), bits = el("div", "label-strip", view);
const steps = el("section", "label-steps", notes), see = el("section", "panel label-see", notes), real = el("section", "panel label-real", notes); rows.setAttribute("role", "list"); rows.setAttribute("aria-label", "The label, row by row"); bits.setAttribute("role", "list"); bits.setAttribute("aria-label", "One report, bit by bit"); see.setAttribute("aria-label", "What the computer sees"); real.hidden = true;
/* The line over the stage. Bytes stand in the type of the label, and "x = 200" stays on one line. */
const tell = (text, kind = "") => { word.className = "word" + (kind && " " + kind); line.replaceChildren(...String(text).split(/(\b(?:[0-9A-F]{2} )*[0-9A-F]{2}\b(?= (?:says|puts|adds|opens|closes|is a name))|\b[xy] = \d+)/).map((t, i) => i % 2 ? Object.assign(document.createElement(t[2] === "=" ? "span" : "b"), { textContent: t }) : t)); };

let check = () => {}, live = null, seen = {}, parts = partsFrom(setup.parts || "l8,b8"), show = null; if (!parts.length) parts = partsFrom("l8,b8");
const facts = more => { const { r, q, list } = show, n = k => list.filter(c => c.kind === k).length, ok = !r.faults.length; check({ r, ok, why: r.faults[0]?.why, name: ok ? r.devices[0].name : "", size: ok ? sizeOf(q) : 0, buttons: list.filter(c => c.kind === "key" && c.values[0].page === 9).length, sticks: n("stick"), bars: n("bar"), hats: n("hat"), parts, seen, ...more }); };
show = new Show({ rows, bits, see }, { tell, found(ref, on) { const [kind, k] = ref.split(" "); if (kind === "part") seen[partName(parts[+k])] = true; facts({ ref, kind, on, item: kind === "row" ? show.r.items[+k] : null, value: kind === "value" ? show.r.values[+k] : null }); }, edit: (at, v) => live?.edit(at, v) });

/* What stands over the label while nobody points at anything: what it says, or why Windows refuses it. more: a second thing to say about one that is taken. */
function verdict(r, { taken, sure, more = "" }) { const q = r.faults[0], o = !sure && odd(r)[0]; if (q) { const [what, rule] = why(r, q); show.rest(`Windows refuses this label. ${what} ${rule}`, "bad"); } else show.rest(o ? `Windows takes this label. ${o.text}${more && " " + more}` : taken); }
const sizes = r => { const q = playReport(r); return !r.faults.length && q ? `${some(r.bytes.length, "byte")} of label describe a report of ${some(sizeOf(q), "byte")}.` : `Windows takes this label of ${some(r.bytes.length, "byte")}.`; };
/* A number of bytes with the right word behind it, and a button that says for a moment what it did. */
const size = (root, name, more) => { const s = stat(root, name, { digits: 0, unit: "bytes", ...more }), unit = s.root.querySelector("small"); return { set(v) { s.set(v); unit.textContent = v === 1 ? "byte" : "bytes"; } }; };
const steady = b => { const t = b.textContent; return s => { b.textContent = s; setTimeout(() => { b.textContent = t; }, 1600); }; };

const WORK = {
    /* ---- parts make a label ---- */
    build() {
        const numbers = el("div", "stats", side), label = size(numbers, "Label"), report = size(numbers, "Report", { tone: "live" }), panel = el("section", "panel label-parts", side), list = el("div", "label-list", panel), add = el("div", "label-add", panel); let before = {}; numbers.classList.add("label-slim");
        const same = el("section", "panel label-same", side), head = el("div", "label-same-head", same), code = el("pre", "", same), foot = el("div", "row tight", same), link = el("a", "label-open", foot, "Open in the code lab"), copy = button(foot, "Copy", async () => { try { await navigator.clipboard.writeText(text); told("Copied"); } catch { told("Not copied"); } }), told = steady(copy);
        let on = setup.pc === "1", text = ""; choice(head, "The same in C#", [["print", "Print it"], ["be", "Be it"]], on ? "be" : "print", v => { on = v === "be"; write(); }); code.tabIndex = 0; code.setAttribute("aria-label", "The program"); show.listen(panel); show.listen(code); el("h2", "vh", panel, "Parts"); link.target = "_blank"; link.rel = "noopener";
        if (setup.pc === "1") button(foot, "Save", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = on ? "C06-real.cs" : "C06-label.cs"; a.click(); URL.revokeObjectURL(a.href); });
        const ADD = [["stick", "Stick"], ["trigger", "Trigger"], ["buttons", "Buttons"], ["hat", "D-pad"]].map(([kind, name]) => { const b = button(add, "+ " + name, () => { const p = nextPart(parts, kind); if (!p) return; parts.push(p); made(`${partName(p)} added`, parts.length - 1); }, "small"); b.setAttribute("aria-label", `Add ${kind === "buttons" ? "buttons" : `a ${name}`}`); return [kind, b]; });

        function made(said, focus) {
            const m = build(parts), r = read(m.bytes), spans = m.spans.map((s, n) => ({ ...s, name: partName(parts[n]) })); keep({ parts: partsTo(parts) === "l8,b8" ? null : partsTo(parts) }); show.set(r, { parts, spans }); label.set(m.bytes.length); report.set(r.faults.length ? null : sizeOf(show.q)); const n = parts.find(p => p.count)?.count, has = r.values.filter(v => v.page === 9).length, now = { n, size: r.faults.length ? 0 : sizeOf(show.q) }; verdict(r, { taken: sizes(r) + (n && has > n ? ` The ${some(n, "button")} became ${has}, because a report is whole bytes.` : "") });
            list.replaceChildren(); parts.forEach((p, n) => {
                const tone = show.tone.get(r.values.find(v => r.items[v.f.i].at >= spans[n].from && r.items[v.f.i].at < spans[n].to)?.i) ?? 0, row = show.mark(el("div", `label-part t${tone}`, list), "part", n); row.dataset.ref = `part ${n}`; row.tabIndex = -1; el("i", "", row); el("span", "", row, partName(p));
                if (p.bits) { const s = el("select", "field", row); s.setAttribute("aria-label", `Bits of the ${partName(p).toLowerCase()}`); for (const b of BITS[p.kind]) { const o = el("option", "", s, `${b} bits`); o.value = b; } s.value = p.bits; s.addEventListener("change", () => { p.bits = +s.value; made(`${partName(p)}, ${p.bits} bits`, n); }); }
                if (p.count) {
                    const box = el("span", "label-count", row), set = v => { const c = Math.max(1, Math.min(32, Math.round(v) || 1)); if (c !== p.count) { p.count = c; made(some(c, "button"), n); } else f.value = c; }; button(box, "\u2212", () => set(p.count - 1), "bare").setAttribute("aria-label", "One button less"); const f = el("input", "field", box);
                    Object.assign(f, { type: "text", inputMode: "numeric", value: p.count, autocomplete: "off" }); f.setAttribute("aria-label", "How many buttons"); f.addEventListener("change", () => set(+f.value)); f.addEventListener("keydown", e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); set(p.count + d); } }); button(box, "+", () => set(p.count + 1), "bare").setAttribute("aria-label", "One button more");
                }
                const x = button(row, "\u00d7", () => { parts.splice(n, 1); made(`${partName(p)} taken out`, Math.min(n, parts.length - 1)); }, "bare"); x.setAttribute("aria-label", `Take the ${partName(p).toLowerCase()} out`);
            });
            for (const [kind, b] of ADD) b.disabled = !nextPart(parts, kind); if (focus !== undefined) show.quietly(() => (list.children[focus]?.querySelector("select, input") ?? list.children[focus]?.querySelector("button") ?? ADD[0][1]).focus({ preventScroll: true })); if (said) say(`${said}. ${show.idle[0]}`);
            write(); facts({ stick: parts.find(p => p.kind === "stick")?.bits, grew: Math.abs(n - before.n) === 1 && now.size !== before.size ? Math.max(n, before.n) : 0 }); before = now;
        }
        async function write() {
            const all = program(parts, on); text = all.join("\n") + "\n"; code.replaceChildren(...all.map((l, i) => { const s = el("span", "label-line"); s.innerHTML = colored(l) + "\n"; if (i > 1 && i < 2 + parts.length) { s.dataset.ref = `part ${i - 2}`; s.classList.add("part"); show.mark(s, "part", i - 2, code); } return s; }));
            const mine = text, p = await zip(text); if (mine === text) link.href = "/education/labs/code/#" + new URLSearchParams({ do: "free", p, ...(setup.look === "light" && { look: "light" }) });
        }
        made(); return { steps: [
            { text: "Point at the left stick in the list. Then point at one of its bits.", done: s => s.seen["Left stick"] && s.kind === "value" && [...s.on.part].some(n => partName(s.parts[n]) === "Left stick") },
            { text: "Give the stick 16 bits. How many bytes has a report now?", done: s => s.stick === 16 },
            { text: "Build a pad with 2 sticks, 2 triggers, 12 buttons and a D-pad.", hint: "Work out the size of its report before you look.", done: s => s.ok && s.sticks === 2 && s.bars === 2 && s.hats === 1 && s.parts.some(p => p.count === 12) },
            { text: "How many more buttons fit before the report grows? Say it, then try.", done: s => s.grew > 12 },
        ] };
    },

    /* ---- other bytes in the label, while the pad goes on sending as it was built ---- */
    change() {
        const first = build(parts).bytes, given = setup.bytes ? bytesIn(setup.bytes).bytes : []; let bytes = given.length ? given : [...first], log = [], picked = 0, sent = [], right = false;
        const numbers = el("div", "stats label-was", side), was = counts(first), S = ["Label bytes", "Report bytes", "Buttons"].map(name => stat(numbers, name, { digits: 0 })), panel = el("section", "panel label-edit", side), what = el("p", "label-pick", panel), box = el("div", "label-tools", panel), pair = el("div", "row tight", box), out = button(pair, "Take this row out", () => { const it = show.r.items[picked]; put(`${hexes(it.bytes)} taken out`, [...bytes.slice(0, it.at), ...bytes.slice(it.at + it.bytes.length)]); }), undo = button(pair, "Undo", () => { const l = log.pop(); if (l) { bytes = l.was; fresh(); say(`Taken back: ${l.text}`); } }), form = el("form", "row tight", box), f = el("input", "field", form);
        Object.assign(f, { type: "text", value: "09 32", autocomplete: "off", spellcheck: false, maxLength: 14 }); f.setAttribute("aria-label", "Bytes of a new row"); el("button", "", form, "Add below it").type = "submit"; form.addEventListener("submit", e => { e.preventDefault(); const n = bytesIn(f.value), it = show.r.items[picked], at = it ? it.at + it.bytes.length : 0; if (n.bytes.length) put(`${hexes(n.bytes)} added`, [...bytes.slice(0, at), ...n.bytes, ...bytes.slice(at)]); else { f.setAttribute("aria-invalid", "true"); say(n.wrong, true); } }); f.addEventListener("input", () => f.removeAttribute("aria-invalid"));
        const held = el("section", "panel label-see label-held", side), pad = new Show({ rows: el("div"), bits: el("div"), see: held }, { title: "The pad in your hand", sends(b) { sent = b; if (live?.pad !== pad) return; show.hear(b); if (far() !== right) state(); if (show.line) say(show.line.textContent); } }); held.setAttribute("aria-label", "The pad in your hand"); pad.set(read(first)); held.hidden = !pad.q;
        const xy = pad.list.find(c => c.kind === "stick")?.values, far = () => !!xy && pad.now(xy[0], "stick") > xy[0].f.min + .9 * (xy[0].f.max - xy[0].f.min), place = z => show.q?.values.find(u => u.bit === z.bit)?.use, code = z => hex2(z.use);
        const past = el("section", "panel label-log", side), head = el("div", "label-log-head", past); el("h2", "", head, "Your changes"); const again = button(head, "Start again", () => { bytes = [...first]; log = []; fresh(); say("The label as it was"); }, "small"), list = el("ol", "", past);
        const pick = i => { picked = i; const it = show.r.items[i]; what.replaceChildren(); if (it) { el("b", "", what, hexes(it.bytes)); what.append(` ${it.name}`); } out.disabled = !it; };

        function counts(b) { const r = read(b), q = playReport(r), ok = !r.faults.length; return [b.length, ok ? sizeOf(q) : null, ok ? drawn(q).filter(c => c.kind === "key" && c.values[0].page === 9).length : null]; }
        function state() { right = far(); facts({ right, bytes: hexes(bytes), turned: !!xy && place(xy[0]) === xy[1].use && place(xy[1]) === xy[0].use, wide: !!xy && xy.every(z => show.q?.values.some(u => u.page === 1 && u.use === z.use && u.size === 16)) }); }
        function put(text, to) { log.push({ text, was: bytes }); bytes = to; fresh(); say(`${text}. ${show.idle[0]}`); }
        function fresh() {
            const r = read(bytes), q = playReport(r), same = hexes(bytes) === hexes(first), need = sizeOf(q), have = sent.length, more = !q || need === have ? "" : need > have ? `It waits for ${some(need, "byte")} and the pad sends ${have}, so nothing arrives.` : `It reads ${need} of the pad’s ${have} bytes. The rest is lost.`;
            keep({ bytes: same ? null : hexes(bytes).replaceAll(" ", "") }); show.set(r, { edit: true, heard: sent }); verdict(r, { more, taken: same ? "Click a byte of the label and type another one. The pad goes on sending as before." : q ? `Windows takes it. ${more || sizes(r)}` : sizes(r) });
            counts(bytes).forEach((v, n) => S[n].set(v === null ? "\u2013" : v === was[n] ? v : `${was[n]} \u2192 ${v}`)); numbers.classList.toggle("off", !!r.faults.length); list.replaceChildren(...log.map(l => el("li", "", null, l.text)).reverse()); if (!log.length) el("li", "quiet", list, "None so far."); undo.disabled = !log.length; again.disabled = same; pick(Math.min(picked, r.items.length - 1)); state();
        }
        fresh(); return { pad, pick, edit(at, v) { const old = bytes[at]; if (old !== v) put(`Byte ${at}: ${hex2(old)} \u2192 ${hex2(v)}`, Object.assign([...bytes], { [at]: v })); }, steps: [
            { text: "Make it a joystick. Change 05 in the second row to 04.", done: s => s.ok && s.name === "Joystick" },
            xy && { text: `Push the pad’s stick to the right. Then swap its names: ${code(xy[0])} becomes ${code(xy[1])}, and ${code(xy[1])} becomes ${code(xy[0])}.`, done: s => s.ok && s.right && s.turned },
            xy?.[0].size === 8 && { text: `Start again. Give ${xy[0].name} and ${xy[1].name} 16 bits each. What arrives now?`, hint: "16 is 10 in hexadecimal.", done: s => s.ok && s.wide },
            { text: "Make a report that isn’t whole bytes.", hint: "How many bits has each value?", done: s => s.why === "bits" },
            { text: "Start again. Take the last row out.", done: s => s.why === "open" },
        ].filter(Boolean) };
    },

    /* ---- the labels of real devices ---- */
    read() {
        let at = Math.max(0, EXAMPLES.findIndex(e => e.id === setup.show)), own = setup.bytes ? bytesIn(setup.bytes).bytes : null; if (!own?.length) own = null;
        const which = choice(side, "Labels of real devices", EXAMPLES.map((e, n) => [n, e.short]), own ? "" : at, n => { at = n; own = null; keep({ show: n ? EXAMPLES[n].id : null, bytes: null }); fresh(); }), numbers = el("div", "stats", side), S = [size(numbers, "Label"), stat(numbers, "Rows", { digits: 0 }), size(numbers, "Report")], box = el("form", "panel label-paste", side), l = el("label", "", box, "Or paste any label"), t = el("textarea", "", box), foot = el("div", "row tight", box), note = el("p", "quiet", box, "Bytes in hexadecimal: 05 01, 0x05, 0x01 or 0501. Comments may stay.");
        t.id = "label-text"; l.htmlFor = t.id; t.rows = 6; t.spellcheck = false; t.placeholder = "05 01 09 05 A1 01 …"; el("button", "ember", foot, "Read it").type = "submit"; if (own) t.value = hexes(own); box.addEventListener("submit", e => { e.preventDefault(); const b = bytesIn(t.value); if (b.wrong) { note.textContent = b.wrong; note.classList.add("off"); return say(b.wrong, true); } note.textContent = `${some(b.bytes.length, "byte")} read.`; note.classList.remove("off"); own = b.bytes; which.set(""); keep({ bytes: hexes(own).replaceAll(" ", ""), show: null }); fresh(); say(show.idle[0]); });
        function fresh() { const b = own ?? bytesIn(EXAMPLES[at].label).bytes, r = read(b); show.set(r); rows.scrollTop = 0; S[0].set(b.length); S[1].set(r.items.length); S[2].set(r.faults.length ? null : sizeOf(show.q)); verdict(r, { taken: own ? sizes(r) : `The label of the ${EXAMPLES[at].name}.`, sure: !own }); facts({ example: own ? -1 : at }); }
        fresh(); const on = n => !own && at === n, key = v => v.page === 9; return { steps: [
            { text: "Take the gamepad. Point at the row that says how many buttons it has.", done: s => on(0) && [0x94, 0x28].includes(s.item?.tag) && s.item.gives.some(key) },
            { text: "Take the mouse. Which row lets X and Y be negative?", done: s => on(1) && s.item?.tag === 0x14 && s.item.value < 0 },
            { text: "It sends 8 bits for buttons. How many of them have a name?", hint: "Point at the bits, or at the row with the last name.", done: s => on(1) && (s.item?.tag === 0x28 || s.value?.nameless || s.value && key(s.value)) },
            { text: "Take the Xbox controller. Why do 6 empty bits follow each trigger?", hint: "Point at them and count the bits of the trigger.", done: s => on(2) && (s.value ?? s.item?.gives[0])?.spare && ((s.value ?? s.item.gives[0]).size === 6) },
        ] };
    },

    /* ---- a state in three bytes ---- */
    pack() {
        view.hidden = see.hidden = true; const told = el("div", "label-told", notes); return { box: pack({ stage, side, notes: told, act, tell, check: s => check(s) }), steps: [
            { text: "Set the bits for the first state. Then press Check.", done: s => s.right && !s.back },
            { text: "Pack the next one, but type its bytes in hexadecimal.", done: s => s.right && !s.back && s.typed && s.packed > 1 },
            { text: "Turn around: from bytes to state.", done: s => s.right && s.back },
            { text: "Take numbers with 10 bits. Which byte holds bits of x and of y? Point at it.", done: s => s.day === 10 && s.seen[1] },
            { text: "y grows from 255 to 256. Which bytes change? Say it, then try.", done: (() => { let low = false; return s => { if (s.day !== 10 || s.back) return false; if (s.state.y === 255) low = true; return low && s.state.y === 256; }; })() },
        ] };
    },
};

/* The row that "Take this row out" means. */
for (const what of ["focusin", "click"]) rows.addEventListener(what, e => { const r = e.target.closest(".label-row"); if (r) live?.pick?.(+r.dataset.ref.split(" ")[1]); });

/* A controller of this PC moves the drawing and the bits. While a label is changed, it moves the pad in the hand. The browser's own list says what the computer took from the label. */
function plugged() {
    const s = controls.source, p = s.kind === "real" ? navigator.getGamepads()[s.index] : null, id = p && String(p.id).match(/Vendor: ([0-9a-f]{4}) Product: ([0-9a-f]{4})/i); real.hidden = !p && setup.pc !== "1" || !!view.hidden; real.replaceChildren(); el("h2", "", real, "What this PC sees");
    if (p) { el("p", "label-real-name", real, s.name); el("p", "", real, `${some(p.buttons.length, "button")}, ${some(p.axes.length, "direction")}${id ? `, vendor ${id[1].toUpperCase()}, product ${id[2].toUpperCase()}` : ""}`); } else el("p", "quiet", real, "Run C06-real.cs from the starter folder. Your controller shows up here once one of its buttons is down.");
}
controls.on("source", plugged); controls.on("state", s => { const p = controls.source.kind === "real" && !view.hidden && navigator.getGamepads()[controls.source.index]; if (p) (live?.pad ?? show).play(s, p.mapping === "standard" ? null : p); });

/* One of the four. What stands in the address for the others goes away, and changed or pasted bytes don't move along. */
const OWN = { build: ["parts"], change: ["parts", "bytes"], read: ["bytes", "show"], pack: ["bits", "way", "code", "round"] };
function go(name, fresh = true) {
    if (fresh) for (const k of new Set(Object.values(OWN).flat())) if (k === "bytes" || !OWN[name].includes(k)) keep({ [k]: null }); keep({ do: name === "build" ? null : name }); live = null; seen = {}; check = () => {}; document.body.dataset.do = name;
    side.replaceChildren(); act.replaceChildren(); steps.replaceChildren(); stage.querySelector(".pack")?.remove(); notes.querySelector(".label-told")?.remove(); view.hidden = see.hidden = false; live = WORK[name](); check = tasks(steps, live.steps, { keep: true }); plugged(); say(line.textContent);
}
choice(doing, "What to do", DO, WORK[setup.do] ? setup.do : "build", v => go(v)); go(WORK[setup.do] ? setup.do : "build", false);
globalThis.lab = { controls, show, get live() { return live; }, get parts() { return parts; } };
