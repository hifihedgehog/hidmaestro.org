/* The parts every lab is put together from. Each takes the element it fills. */

import { look, setLook } from "./look.js";
import { fmt, big, commas, isYear, say, readNumber, canRead, readAloud, numbersIn } from "./say.js";
export { fmt, big, commas, say, readNumber };

export const el = (n, c, p, t) => { const e = document.createElement(n); if (c) e.className = c; if (t !== undefined) e.textContent = t; if (p) p.append(e); return e; };
export const $ = (s, r = document) => r.querySelector(s);

/* ---- the setup of a lab lives in its address, so a teacher can send a link to exactly this view ---- */
export const setup = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
export function keep(values) {
    for (const [k, v] of Object.entries(values)) if (v === null || v === undefined || v === "" || v === false) delete setup[k]; else setup[k] = v === true ? "1" : String(v);
    const h = new URLSearchParams(setup).toString(); history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
}
// A link with another setup that is opened in this very page starts the lab anew. A jump to a part of the page does not.
addEventListener("hashchange", () => { if (/=/.test(location.hash)) location.reload(); });

/* A big number with its name. unit: written small behind it. */
export function stat(root, name, { digits = 2, unit = "", tone = "" } = {}) {
    const b = el("div", "stat " + tone + (unit.length > 3 ? " long" : ""), root); el("span", "stat-name", b, name); const v = el("span", "stat-value", b); const n = el("span", "", v, "\u2013"); if (unit) el("small", "", v, unit);
    let old; return { root: b, set(x) { const t = x === null || x === undefined || Number.isNaN(x) ? "\u2013" : typeof x === "number" ? (isYear({ name }) ? fmt : big)(x, digits) : x; if (t !== old) n.textContent = old = t; } };
}

/* One of a few. options: [[value, text]]. */
export function choice(root, name, options, value, fn) {
    const f = el("fieldset", "choice", root); el("legend", "", f, name); const box = el("div", "choice-row", f), id = "c" + Math.random().toString(36).slice(2, 8);
    const inputs = options.map(([v, t]) => { const l = el("label", "", box), i = el("input", "", l); i.type = "radio"; i.name = id; i.value = v; i.checked = String(v) === String(value); el("span", "", l, t); i.addEventListener("change", () => fn(v)); return i; });
    return { root: f, set(v) { for (const i of inputs) i.checked = i.value === String(v); } };
}

/* On or off. */
export function toggle(root, name, value, fn) {
    const l = el("label", "toggle", root), i = el("input", "", l); i.type = "checkbox"; i.setAttribute("role", "switch"); i.checked = !!value; el("span", "toggle-knob", l); el("span", "", l, name); i.addEventListener("change", () => fn(i.checked));
    return { root: l, input: i, set(v) { i.checked = !!v; } };
}

/* Several things, each on or off. options: [[value, text]], on: a Set. fn(value, isOn). */
export function chips(root, name, options, on, fn) {
    const f = el("fieldset", "chips", root); el("legend", "vh", f, name);
    const inputs = new Map(options.map(([v, t]) => { const l = el("label", "", f), i = el("input", "", l); i.type = "checkbox"; i.checked = on.has(v); el("span", "", l, t); i.addEventListener("change", () => fn(v, i.checked)); return [v, i]; }));
    return { root: f, set(v, yes) { inputs.get(v).checked = yes; } };
}

/* A number on a scale, with a field to type it. slim: all in one line, for a panel with several of them. log: equal steps on
   the scale are equal factors, for a range such as 1 to 250. */
export function slider(root, name, { min, max, step, value, digits, unit = "", slim = false, log = false }, fn) {
    const b = el("div", slim ? "slider slim" : "slider", root), id = "s" + Math.random().toString(36).slice(2, 8), l = el("label", "", b, name), d = digits ?? Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); l.htmlFor = id;
    const f = el("span", "slider-field", b), t = el("input", "", f), r = el("input", "", b); r.type = "range"; r.id = id;
    const up = v => log ? Math.log(Math.max(min, Math.min(max, v)) / min) / Math.log(max / min) * 1000 : v, down = p => log ? +(Math.round(min * (max / min) ** (p / 1000) / step) * step).toFixed(6) : p; let now = +value;
    Object.assign(r, log ? { min: 0, max: 1000, step: 1, value: up(value) } : { min, max, step, value }); t.type = "text"; t.inputMode = "decimal"; t.autocomplete = "off"; t.setAttribute("aria-label", name + ", typed"); if (unit) el("span", "", f, unit);
    let typing = false;                                             // a number that somebody types is left alone until it is finished
    const show = v => { now = v; if (!typing) t.value = fmt(v, d); r.style.setProperty("--at", log ? up(v) / 1000 : (v - min) / (max - min)); r.setAttribute("aria-valuetext", fmt(v, d).replace("\u2212", "minus ") + (unit ? " " + unit : "")); }; show(+value);
    r.addEventListener("input", () => { const v = down(+r.value); show(v); fn(v); });
    // On a scale of factors an arrow key goes at least one step on, also where a step is wider than the scale's own.
    if (log) r.addEventListener("keydown", e => {
        const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!way) return; e.preventDefault();
        const from = +r.value, v = Math.max(min, Math.min(max, +(now + way * step).toFixed(6))), to = Math.max(0, Math.min(1000, from + way * 5)), w = Math.abs(down(to) - now) > step ? down(to) : v; r.value = up(w); show(w); fn(w);
    });
    t.addEventListener("input", () => { typing = true; }); t.addEventListener("blur", () => { typing = false; t.value = fmt(now, d); });
    t.addEventListener("change", () => { typing = false; const v = readNumber(t.value); if (Number.isFinite(v)) { r.value = up(v); const w = log ? Math.max(min, Math.min(max, Math.round(v / step) * step)) : +r.value; show(w); fn(w); } else show(now); });
    return { root: b, get value() { return now; }, set(v) { r.value = up(v); show(log ? Math.max(min, Math.min(max, v)) : +r.value); } };
}

export function button(root, text, fn, kind = "") { const b = el("button", kind, root, text); b.type = "button"; b.addEventListener("click", fn); return b; }

/* A pair of numbers to type, such as (0.60, -0.80). */
export function pairField(root, names, fn, digits = 2) {
    const f = el("form", "pair", root), t = names.map((n, i) => { const l = el("label", "", f); el("span", "", l, n); const q = el("input", "", l); q.type = "text"; q.inputMode = "decimal"; q.autocomplete = "off"; q.size = 5; return q; });
    const b = el("button", "", f, "Go there"); b.type = "submit";
    f.addEventListener("submit", e => { e.preventDefault(); const v = t.map(q => readNumber(q.value)); t.forEach((q, i) => q.toggleAttribute("aria-invalid", !Number.isFinite(v[i]))); if (v.every(Number.isFinite)) fn(...v); });
    return { root: f, set(...v) { t.forEach((q, i) => { if (document.activeElement !== q) q.value = fmt(v[i], digits); }); } };
}

/* Things to try, in order. A step checks itself off when its test is true, or the student does it.
   steps: [{ text, done: state => true or false, hint }]. Returns check(state), which checks off every step that is true, in order.
   keep: true remembers the checked steps by their words while the page is open, for notes that are built again. */
const checked = new Set();
export function tasks(root, steps, { title = "Try this", onDone, keep = false } = {}) {
    root.classList.add("tasks"); el("h2", "", root, title); const list = el("ol", "", root);
    const items = steps.map((s, i) => {
        const li = el("li", "", list), b = el("button", "tick", li); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", `Step ${i + 1} is done`); const t = el("div", "", li); el("p", "", t, s.text); if (s.hint) el("p", "quiet", t, s.hint);
        const it = { s, li, b, ok: keep && checked.has(s.text) }; if (it.ok) { li.classList.add("ok"); b.setAttribute("aria-pressed", "true"); } b.addEventListener("click", () => mark(it, !it.ok)); return it;
    });
    const mark = (it, on, told) => { it.ok = on; if (keep) checked[on ? "add" : "delete"](it.s.text); it.li.classList.toggle("ok", on); it.b.setAttribute("aria-pressed", on); if (on && told) say("Done: " + it.s.text); now(); if (on && items.every(q => q.ok)) onDone?.(); };
    const now = () => { const n = items.find(q => !q.ok); for (const q of items) q.li.classList.toggle("now", q === n); };
    now();
    return state => { for (let n; (n = items.find(q => !q.ok)) && n.s.done && n.s.done(state);) mark(n, true, true); };
}

/* The top of a lab: which controller is in charge, the light look for a projector, full screen, a link to this view. */
export function top(controls) {
    const box = $("#source"), tools = $("#tools");
    if (controls && box) {
        const l = el("label", "source", box); el("span", "source-dot", l); el("span", "vh", l, "Controller"); const s = el("select", "", l);
        const fill = () => { s.textContent = ""; for (const q of controls.sources) { const o = el("option", "", s, q.label || q.name); o.value = q.id; } s.value = controls.source.id; l.classList.toggle("real", controls.source.kind === "real"); };
        fill(); s.addEventListener("change", () => controls.choose(s.value));
        let last = controls.source.id; controls.on("source", () => { fill(); if (controls.source.id !== last) { last = controls.source.id; say(`${controls.source.label || controls.source.name} is in charge.`); } });
        if (setup.from) controls.choose("practice:" + setup.from);
    }
    if (tools) {
        const lb = button(tools, "", () => { const n = look() === "light" ? "dark" : "light"; setLook(n); keep({ look: n === "light" ? "light" : null }); word(); }, "tool"), word = () => { lb.textContent = look() === "light" ? "Dark" : "Light"; lb.title = look() === "light" ? "Dark look" : "Light look, for a projector"; };
        word();
        button(tools, "Copy link", async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(location.href); b.textContent = "Copied"; } catch { b.textContent = "Copy the address"; } setTimeout(() => { b.textContent = "Copy link"; }, 1600); }, "tool").title = "A link to exactly this view";
        if (document.documentElement.requestFullscreen) button(tools, "Full screen", () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(), "tool wide-only");
    }
}

if (setup.look === "light") setLook("light");

/* A box for numbers from a terminal or a spreadsheet. fn gets rows of numbers. */
export function paste(root, { title = "Paste your numbers", hint = "One reading on a line. Words are skipped.", rows = 5, max = 5000, thousands = false } = {}, fn) {
    const f = el("form", "paste", root), id = "p" + Math.random().toString(36).slice(2, 8), l = el("label", "", f, title), t = el("textarea", "", f), b = el("div", "row tight", f); l.htmlFor = t.id = id; t.rows = rows; t.spellcheck = false; t.placeholder = "0.41\n0.43\n0.39"; el("p", "quiet", f, hint);
    f.insertBefore(f.lastChild, t); const go = el("button", "ember", b, "Use them"); go.type = "submit"; const n = el("span", "quiet", b);
    f.addEventListener("submit", e => { e.preventDefault(); const r = numbersIn(t.value, { thousands }).slice(0, max); n.textContent = r.length ? `${r.length} readings` : "No numbers found."; if (r.length) { fn(r); say(n.textContent, true); } });
    return { root: f, set(text) { t.value = text; } };
}

/* A button that reads the text beside it aloud. It shows only where the device has a voice of its own. */
export function reader(root, text) { const b = button(root, "Read aloud", () => readAloud(text()), "small"); b.hidden = !canRead(); if (b.hidden && "speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", () => { b.hidden = !canRead(); }); return b; }
