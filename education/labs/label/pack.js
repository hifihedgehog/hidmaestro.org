/* A state in the bits of a report, by hand. One way the page asks for a state, and the student sets the bits or types the bytes.
   The other way the bytes are given, and the student says which state they are. Under the bytes stands each number with all its bits
   in one line, cut where one byte ends and the next begins.

     const box = pack({ stage, side, notes, act, tell, check });      act: the place for "Check" beside the line over the stage
                                                                      tell(text, kind): that line, check(state): the steps
     box.want, box.bytes, box.right                                   what was asked for, what is there, and whether they are the same */

import { button, choice, el, keep, say, setup } from "../lib/ui.js";
import { LAYOUTS, downs, hex2, hexes, join, judge, packed, rounds, some, unpacked } from "./model.js";

const TONES = { x: 1, y: 2, buttons: 5, spare: 0 }, ROUNDS = 6, clip = (v, a, b) => Math.max(a, Math.min(b, v)), nr = n => join(downs(n).map(String)) || "none", few = n => downs(n).length > 3 ? some(downs(n).length, "button") : nr(n);
const words = s => `x = ${s.x}, y = ${s.y}, buttons ${nr(s.buttons)} down`, whole = v => /^\s*\d+\s*$/.test(v) ? +v : NaN;

export function pack({ stage, side, notes, act, tell, check }) {
    let day = setup.bits === "10" ? 10 : 8, back = setup.way === "back", round = clip(Math.round(+setup.round) || 1, 1, ROUNDS) - 1, list, want, bytes, mine, typed = false, right = false, seen = {};
    const part = at => LAYOUTS[day].parts.find(p => at >= p.bit && at < p.bit + p.bits), bit = at => bytes[at >> 3] >> (at & 7) & 1, facts = more => check({ day, back, right, typed, bytes: hexes(bytes), state: unpacked(day, bytes), seen, packed: got.size, ...more });

    /* what to do, at the left */
    choice(side, "Numbers with", [[8, "8 bits"], [10, "10 bits"]], day, v => { day = v; seen = {}; keep({ bits: v === 10 ? 10 : null }); start(); });
    choice(side, "Go from", [["to", "State to bytes"], ["back", "Bytes to state"]], back ? "back" : "to", v => { back = v === "back"; keep({ way: back ? "back" : null }); start(); });
    const panel = el("section", "panel pack-round", side), head = el("div", "pack-count", panel), title = el("h2", "", head), dots = el("div", "pack-dots", head), code = el("form", "row tight", panel), l = el("label", "", code), word = (el("span", "", l, "Code word"), el("input", "field", l));
    Object.assign(word, { type: "text", autocomplete: "off", spellcheck: false, maxLength: 24, value: setup.code ?? "", placeholder: "maple" }); el("button", "small", code, "Use it").type = "submit"; code.addEventListener("submit", e => { e.preventDefault(); const w = word.value.trim().toLowerCase(); keep({ code: w || null }); round = 0; start(); say(w ? `States for the word ${w}` : "The states of the lesson"); });
    el("p", "quiet", panel, "The same word gives the same six states to everybody.");
    const done = Array.from({ length: ROUNDS }, (_, n) => { const b = button(dots, String(n + 1), () => { round = n; start(); }, "pack-dot"); b.setAttribute("aria-label", `State ${n + 1}`); return b; }), got = new Set();

    /* the bytes, the numbers, and what was found */
    const box = el("div", "pack", stage), rows = el("div", "pack-bytes", box), lines = el("div", "pack-lines", box), told = el("section", "panel pack-told", notes); let cells, fields, ins = {};
    const go = button(act, "Check", () => right ? next() : judged(), "ember");

    function start() {
        list = rounds(day, setup.code ?? "", ROUNDS); want = list[round]; bytes = back ? packed(day, want) : new Uint8Array(LAYOUTS[day].bytes); mine = { x: "", y: "", buttons: 0 }; right = false; typed = false; keep({ round: round ? round + 1 : null }); go.textContent = "Check"; draw(); told.replaceChildren(); telling([]); ask(); facts();
        title.textContent = `State ${round + 1} of ${ROUNDS}`; done.forEach((b, n) => { b.classList.toggle("now", n === round); b.classList.toggle("ok", got.has(`${day} ${back} ${setup.code ?? ""} ${n}`)); });
    }
    /* What a line of bits comes to. It stays a question until somebody checks. */
    const fill = (name, v) => { const o = ins[name]; o.textContent = v === undefined ? "?" : name === "buttons" ? few(v) : v; o.classList.toggle("names", name === "buttons" && v !== undefined); };
    const ask = () => tell(back ? `Which state is ${hexes(bytes)}?` : `Pack this state: ${words(want)}.`), next = () => { round = (round + 1) % ROUNDS; start(); go.focus(); };

    function draw() {
        cells = new Map(); fields = []; box.classList.toggle("back", back); rows.replaceChildren(); lines.replaceChildren(); const top = el("div", "pack-byte head", rows); el("span", "", top, "Bit"); const t = el("div", "pack-cells", top); for (let b = 7; b >= 0; b--) el("small", "", t, String(b)); el("span", "", top, "Hex");
        for (let k = 0; k < bytes.length; k++) {
            const r = el("div", "pack-byte", rows); el("span", "", r, `Byte ${k}`); const g = el("div", "pack-cells", r); g.setAttribute("role", "group"); g.setAttribute("aria-label", `Byte ${k}`); for (let b = 7; b >= 0; b--) cell(g, k * 8 + b, back ? "span" : "button");
            const f = el("input", "field pack-hex", r); Object.assign(f, { type: "text", maxLength: 2, autocomplete: "off", spellcheck: false, value: hex2(bytes[k]), readOnly: back }); f.setAttribute("aria-label", `Byte ${k} in hexadecimal`); fields.push(f); f.addEventListener("focus", () => f.select()); f.addEventListener("mouseup", e => e.preventDefault());          // or a second click puts the caret between the digits
            f.addEventListener("input", () => { const v = f.value.replace(/[^0-9a-f]/gi, "").toUpperCase(); if (v !== f.value) f.value = v; if (v.length === 2) { bytes[k] = parseInt(v, 16); typed = true; changed(); f.select(); } }); f.addEventListener("change", () => { bytes[k] = parseInt(f.value || "0", 16); typed = true; changed(); f.value = hex2(bytes[k]); });
        }
        for (const p of LAYOUTS[day].parts) {
            if (p.name === "spare") continue; const r = el("div", `pack-line t${TONES[p.name]}`, lines); el("b", "", r, p.name); const g = el("div", "pack-cells", r); g.style.setProperty("--of", p.bits); let last = null, group;
            for (let at = p.bit + p.bits - 1; at >= p.bit; at--) { if (at >> 3 !== last) { last = at >> 3; group = el("div", "pack-group", g); group.style.setProperty("--n", at - Math.max(p.bit, last * 8) + 1); el("small", "", group, `byte ${last}`); } cell(group, at, "span", p.name === "buttons" ? String(at - p.bit) : String(2 ** (at - p.bit))); }
            const o = el("div", "pack-value", r); if (!back) { ins[p.name] = el("output", "", o, "?"); continue; }
            if (p.name === "buttons") { const chips = Array.from({ length: 8 }, (_, n) => { const b = button(o, String(n), () => { mine.buttons ^= 1 << n; b.setAttribute("aria-pressed", !!(mine.buttons >> n & 1)); again(); }, "pack-chip"); b.setAttribute("aria-label", `Button ${n}`); b.setAttribute("aria-pressed", "false"); return b; }); o.classList.add("eight"); for (const q of g.children) { const w = el("div", "pack-chips", o), n = q.childElementCount - 1; w.style.setProperty("--n", n); w.append(...chips.slice(-n).reverse()); chips.length -= n; } }
            else { const i = ins[p.name] = el("input", "field", o); Object.assign(i, { type: "text", inputMode: "numeric", autocomplete: "off", maxLength: 4 }); i.setAttribute("aria-label", p.name); i.addEventListener("input", () => { mine[p.name] = i.value; again(); }); i.addEventListener("keydown", e => { if (e.key === "Enter") go.click(); }); }
        }
        const first = rows.querySelector("button"); if (first) first.tabIndex = 0; paint();
    }

    /* One bit. The same bit stands in its byte and in its number, and pointing at one lights the other. */
    function cell(root, at, kind, under) {
        const p = part(at), c = el(kind, `pack-cell t${TONES[p.name]}${p.name === "spare" ? " empty" : ""}`, root), n = el("b", "", c, "0"); el("i", "", c); if (under) el("small", "", c, under); if (kind === "button") { c.type = "button"; c.tabIndex = -1; }
        cells.set(at, [...(cells.get(at) ?? []), [c, n]]); c.dataset.at = at; const lit = on => { for (const [q] of cells.get(at)) q.classList.toggle("on", on); if (on) { seen[at >> 3] = true; facts(); } };
        c.addEventListener("pointerenter", () => lit(true)); c.addEventListener("pointerleave", () => lit(false)); c.addEventListener("focus", () => lit(true)); c.addEventListener("blur", () => lit(false)); if (kind !== "button") return;
        const set = v => { if (bit(at) !== v) { bytes[at >> 3] ^= 1 << (at & 7); changed(); } }, next = at & 7 ? at - 1 : at + 15, move = n => { const to = rows.querySelector(`button[data-at="${n}"]`); if (to) { c.tabIndex = -1; to.tabIndex = 0; to.focus(); } };          // the way one reads: after bit 0 comes bit 7 of the next byte
        c.addEventListener("click", () => set(1 - bit(at))); c.addEventListener("keydown", e => { const to = { ArrowLeft: (at & 7) < 7 ? at + 1 : at - 15, ArrowRight: next, ArrowUp: at - 8, ArrowDown: at + 8 }[e.key]; if (to !== undefined) move(to); else if (e.key === "0" || e.key === "1") { set(+e.key); move(next); } else return; e.preventDefault(); });
    }

    function paint() {
        for (const [at, l] of cells) for (const [c, n] of l) { const v = bit(at), p = part(at); n.textContent = v; c.classList.toggle("up", !!v); if (c.tagName === "BUTTON") { c.setAttribute("aria-pressed", !!v); c.setAttribute("aria-label", `Bit ${at & 7} of byte ${at >> 3}, ${p.name}, is ${v}`); } }
        fields.forEach((f, k) => { if (document.activeElement !== f) f.value = hex2(bytes[k]); });
    }
    function changed() { paint(); again(); }
    /* Whatever was found holds until something changes. */
    function again() { if (right || told.childElementCount > 1) { right = false; go.textContent = "Check"; telling([]); ask(); if (!back) for (const k of ["x", "y", "buttons"]) fill(k); } facts(); }

    function judged() {
        const s = { x: whole(mine.x), y: whole(mine.y), buttons: mine.buttons }, r = back ? ["x", "y", "buttons"].map(name => { const w = want[name], g = s[name], ok = w === g, d = g - w; return { name, want: w, got: Number.isNaN(g) ? null : g, ok, text: ok ? "" : Number.isNaN(g) ? `${name} is still open.` : name === "buttons" ? `The buttons are ${g ? nr(g) : "all up"} in your answer. Read the bits again.` : `${name} is ${Math.abs(d)} too ${d < 0 ? "small" : "large"}.` }; }) : judge(day, bytes, want);
        const bad = r.filter(q => !q.ok); right = !bad.length; if (!back) for (const q of r) if (ins[q.name]) fill(q.name, q.got); telling(r);
        if (right) { got.add(`${day} ${back} ${setup.code ?? ""} ${round}`); done[round].classList.add("ok"); go.textContent = "Next state"; }
        const text = right ? `Right. ${hexes(bytes)} is ${words(want)}.` : `${bad[0].text}${bad.length > 1 && bad.some(q => q.text !== bad[0].text) ? ` ${some(bad.length - 1, "more part")} ${bad.length === 2 ? "is" : "are"} off.` : ""}`; tell(text, right ? "good" : "bad"); say(text, true); facts({ checked: true });
    }

    /* The table beside the stage: each part, what was asked for and what is there. */
    function telling(r) {
        told.replaceChildren(); el("h2", "", told, back ? "Your answer" : "What your bytes say"); if (!r.length) { el("p", "quiet", told, back ? "Add up the weights of the bits that are 1. Press the buttons that are down. Then press Check." : "Set the bits or type the bytes. Then press Check."); return; }
        const t = el("table", "table", told), h = el("tr", "", el("thead", "", t)); for (const w of ["", ...(back ? ["right", "yours"] : ["asked", "yours"])]) el("th", "", h, w); const b = el("tbody", "", t), show = (q, v) => v === null ? "\u2013" : q.name === "buttons" ? nr(v) : String(v);
        for (const q of r) { if (q.name === "spare" && q.ok) continue; const row = el("tr", (q.ok ? "ok" : "off") + (q.text ? " told" : ""), b); el("th", "", row, q.name); el("td", "", row, back && !q.ok ? "?" : show(q, q.want)); el("td", "", row, show(q, q.got)); if (q.text) { const n = el("tr", "why", b), d = el("td", "", n, q.text); d.colSpan = 3; } }
    }

    start(); return { get bytes() { return bytes; }, get want() { return want; }, get right() { return right; } };
}
