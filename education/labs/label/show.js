/* A label in three views that light each other up: its rows, the bits of a report, and the controller that the computer now sees.
   Pointing at a part of one view, or going to it with the keys, lights what belongs to it in the others. A click holds the light.

     const show = new Show({ rows, bits, see }, { tell: text => ..., found: (ref, on) => ..., edit: (at, byte) => ... });
     show.set(read(bytes), { parts, spans });      // another label. parts and spans come from build() and may be left out
     show.listen(list);                            // elements with data-ref="part 0" in other places take part, too
     show.play(state, plain);                      // a controller of the PC moves the drawing and the bits
     show.set(read(bytes), { heard }); show.hear(sent);   // the bytes come from a pad that doesn't know this label. The drawing shows what arrives
     new Show(places, { title, sends: bytes => ... });     // such a pad: its drawing can be played, and it tells what it sends

   What can be pointed at has a ref: "row 4", "value 0 11" (value 0, bit 11 of the report), "byte 0", "control 1", "part 0". */

import { el, say } from "../lib/ui.js";
import { calm } from "../lib/look.js";
import { arrives, called, controls, counted, hex2, hexes, playReport, reads, rest, send, sizeOf, some } from "./model.js";

const clip = (v, a, b) => Math.max(a, Math.min(b, v)), low = t => t[0].toLowerCase() + t.slice(1), WHERE = { input: "to the computer", output: "to the device", feature: "a setting" };
const FOLD = 3;                                                             // so many whole bytes of one value stand in one box
const SHARED = CSS.supports("grid-template-columns", "subgrid");            // the rows share their columns by themselves

export class Show {
    constructor({ rows, bits, see }, { tell, found, edit, title = "What the computer sees", sends }) {
        Object.assign(this, { rows, bits, see, tell, found, edit, title, sends, at: new Map(), marks: [], held: null, lit: null, idle: ["", ""] });
        if (!SHARED) addEventListener("resize", () => this.#room()); for (const q of sends ? [] : [rows, bits, see]) this.listen(q); rows.addEventListener("keydown", e => this.#rowKeys(e)); bits.addEventListener("keydown", e => this.#bitKeys(e));
        if (edit) { rows.addEventListener("input", e => this.#typed(e.target, false)); rows.addEventListener("focusout", e => this.#typed(e.target, true)); rows.addEventListener("mouseup", e => { if (e.target.matches(".label-byte")) e.preventDefault(); }); rows.addEventListener("click", e => { if (e.target.matches(".label-byte")) this.go(+e.target.dataset.at); }); }
    }

    /* Only a pointer that really moved counts. The browser also reports one when new rows appear under a resting pointer. */
    listen(root) {
        const ref = e => e.target.closest?.("[data-ref]")?.dataset.ref, still = () => root.contains(document.activeElement) && document.activeElement.matches(":focus-visible") && ref({ target: document.activeElement });
        root.addEventListener("pointermove", e => { const q = ref(e), place = `${e.screenX} ${e.screenY}`; if (e.pointerType !== "touch" && q && place !== this.place) this.light(q); this.place = place; });
        root.addEventListener("pointerleave", e => { if (e.pointerType !== "touch") this.light(this.held ?? (!this.writing && still() || null)); });              // a byte in hand doesn't keep the line: it goes back to what the label does now
        root.addEventListener("focusin", e => { const q = ref(e); if (q && e.target.matches(":focus-visible")) { this.light(q); if (!this.quiet) say(this.words(q)); } });
        root.addEventListener("focusout", e => { if (!root.contains(e.relatedTarget)) this.light(this.held); });
        root.addEventListener("keydown", e => { if (e.key === "Escape") { this.held = null; this.light(null); } });
        root.addEventListener("click", e => { const q = ref(e); if (!q || root === this.see || e.target.closest("button, select, input")) return; this.held = this.held === q ? null : q; this.light(this.held); });
        root.addEventListener("pointerdown", e => { const q = ref(e); if (e.pointerType === "touch" && root === this.see && q) this.light(q); });
    }

    /* Moves the focus after a change. The line over the stage goes on telling what the change did. */
    quietly(fn) { this.quiet = true; fn(); this.quiet = false; }

    /* Another label, or the same one after a change. */
    set(r, { parts = [], spans = [], report = null, edit = false, heard = null } = {}) {
        const q = r.reports[report] ?? r.faults[0]?.report ?? playReport(r) ?? r.reports[0]; const seen = q?.kind === "input" ? q : playReport(r);          // the drawing stays what the computer sees, also beside a report that goes the other way
        if (!r.faults.length !== !this.r?.faults.length || this.seen?.bits !== seen?.bits) this.at.clear(); const list = seen ? controls(seen) : [];
        Object.assign(this, { r, q, seen, parts, spans, writing: edit, marks: [], list, own: q === seen ? list : controls(q), held: null, lit: null, sent: heard }); this.tone = new Map(r.reports.flatMap(z => controls(z).flatMap(c => c.values.map(v => [v.i, c.tone]))));
        this.#rows(); this.#bits(); this.#see(); if (heard) this.hear(heard); else this.live(); if (!this.sends) this.light(null, true);
    }

    /* The bytes of a pad that sends as it always did, whatever the label says now. */
    hear(sent) { this.sent = sent; this.got = this.r.faults.length ? null : arrives(this.seen, sent); this.at = this.got ?? new Map(); this.live(); }

    /* ---- the light ---- */

    /* list: the window in which the node comes into view when it is lit. */
    mark(node, kind, id, list) { this.marks.push({ node, kind, id, list }); return node; }

    /* What belongs together, for a ref. */
    #linked(ref) {
        const on = { row: new Set(), value: new Set(), control: new Set(), part: new Set() }, [kind, a] = ref.split(" "), k = +a, { r, list, spans } = this, item = i => r.items[i], span = s => r.items.filter(it => it.at >= s.from && it.at < s.to);
        if (kind === "row") { on.row.add(k); item(k).gives.forEach(v => on.value.add(v.i)); }
        else if (kind === "part") { const rows = new Set(span(spans[k]).map(it => it.i)); rows.forEach(i => on.row.add(i)); r.values.forEach(v => rows.has(v.f.i) && on.value.add(v.i)); }
        else if (kind !== "byte") {
            const vs = kind === "value" ? [r.values[k]] : list[k].values, box = vs[0]?.f.box; for (const v of vs) { on.value.add(v.i); v.rows.forEach(i => on.row.add(i)); }
            if (kind === "control" && box?.up && r.items.find(it => it.box === box).gives.every(v => vs.includes(v))) r.items.forEach(it => it.box === box && on.row.add(it.i));                  // a group of its own belongs to the stick
        }
        list.forEach((c, n) => c.values.some(v => on.value.has(v.i)) && on.control.add(n)); spans.forEach((s, n) => r.values.some(v => on.value.has(v.i) && item(v.f.i).at >= s.from && item(v.f.i).at < s.to) && on.part.add(n)); return on;
    }

    light(ref, fresh = false) {
        if (ref === this.lit && !fresh) return; this.lit = ref; const on = ref ? this.#linked(ref) : null, all = { row: [], value: [], control: [], part: [] }; document.body.classList.toggle("label-lit", !!on);
        for (const m of this.marks) { const yes = !!on?.[m.kind].has(m.id); m.node.classList.toggle("on", yes); if (yes) { all[m.kind].push(m.node); if (m.list && !m.list.contains(document.activeElement)) reveal(m.list, [m.node]); } }
        this.one?.classList.remove("one"); this.one = ref?.startsWith("value") ? this.digits.get(+ref.split(" ")[2]) : null; this.one?.classList.add("one");
        if (on) { if (!ref.startsWith("row")) reveal(this.rows, all.row); if (!/^(value|byte)/.test(ref)) reveal(this.bits, all.value); if (!this.quiet) { this.tell(this.words(ref), ""); this.found?.(ref, on); } } else this.tell(...this.idle);
    }

    /* The line over the stage while nothing is lit. */
    rest(text, kind = "") { this.idle = [text, kind]; if (!this.lit) this.tell(text, kind); }

    /* What the light says, in one or two sentences. */
    words(ref) {
        const [kind, a, b] = ref.split(" "), k = +a, { r, q, list } = this, say = n => `${some(n, "row")} of the label ${n === 1 ? "says" : "say"} so.`;
        if (kind === "byte") return `Byte 0 is the report ID. This label gives its reports numbers, and this one has the ${q.id}.`;
        if (kind === "part") { const s = this.spans[k]; return `${s.name}: ${s.to - s.from} bytes of the label make ${s.bits} bits of every report.`; }
        if (kind === "control") { const c = list[k], v = c.values[0], n = this.#linked(ref).row.size; return c.kind === "key" ? this.words(`value ${v.i} ${v.bit}`) : c.kind === "stick" ? `${c.name} make a stick. ${say(n)}` : c.kind === "move" ? `${c.name} say how far it moved, not where it is. ${say(n)}` : c.kind === "bar" ? `${c.name} is one direction with ${some(v.size, "bit")}. ${say(n)}` : c.kind === "hat" ? `One number for all directions of the D-pad. ${say(n)}` : c.kind === "list" ? `${c.name}: each number stands for a name. ${say(n)}` : `${c.name} whose meaning only the maker knows.`; }
        if (kind === "value") {
            const v = r.values[k], from = q.id ? 8 : 0, bit = b === undefined ? null : +b, place = n => `bit ${n + from & 7} of byte ${n + from >> 3}`, its = v.name || "the list", up = t => t[0].toUpperCase() + t.slice(1);
            if (bit === null || v.many > 1) return v.spare ? `${some(v.many * v.size, "bit")} ${v.nameless ? "without a name in this label" : "with nothing in them. They fill up the bytes"}.` : `${its} has ${some(v.many * v.size, "bit")}. ${say(v.rows.length)}`;
            return v.spare ? `${up(place(bit))} ${v.nameless ? "has no name in this label" : "is empty. It fills up the byte"}.` : `${up(place(bit))} is ${v.size > 1 ? `bit ${bit - v.bit} of ${its}` : its}. ${say(v.rows.length)}`;
        }
        const it = r.items[k], hex = hexes(it.bytes), g = it.gives, box = it.box, names = g.length ? called(g) : "";
        if (it.bad || it.skip || it.name === "Unknown") return `${hex}: ${low(it.says)}.`;
        if (it.f) { const bits = it.f.count * it.f.size; return it.f.fixed && g.every(v => v.spare) ? `${hex} adds ${some(bits, "empty bit")} to the report.` : `${hex} puts ${names || "nothing"} into the report ${WHERE[it.f.kind] === "a setting" ? "with settings" : WHERE[it.f.kind]}. That takes ${some(bits, "bit")}.`; }
        if (box) return it.tag === 0xC0 ? box.up ? `${hex} closes the group that ${hexes(r.items[box.i].bytes)} opened.` : `${hex} closes the device. Nothing more belongs to it.` : box.up ? `${hex} opens a group${names ? `. ${names} ${g.length === 1 ? "is" : "are"} in it` : ""}.` : `${hex} opens the device. All that follows belongs to it, up to the last C0.`;
        if (/^The (device calls|group is)/.test(it.says)) return `${hex} is a name. ${it.says}.`;
        return `${hex} says: ${/^[A-Z][a-z]/.test(it.says) ? low(it.says) : it.says}. ${names ? `It counts for ${names}.` : "Nothing in the reports uses it."}`;
    }

    /* ---- the rows ---- */

    #rowTone(it) { const own = this.r.devices.some(d => d.box === it.box || d.box.names.some(n => n.by.includes(it.i))), t = new Set(it.gives.map(v => this.tone.get(v.i) ?? 0)); return own || t.size !== 1 ? "" : ` t${[...t][0]}`; }

    /* The row at which Windows stops. A group that never closes is marked where it opens, and missing bits are marked in the report. */
    #wrong(it) { const q = this.r.faults[0]; return !!q && (q.why === "open" ? it.tag === 0xA0 && it.box?.end === undefined : q.why !== "bits" && q.i === it.i); }

    #rows() {
        const { r, rows } = this, keep = rows.scrollTop; rows.replaceChildren();
        this.lines = r.items.map(it => {
            const li = el("div", `label-row${this.#rowTone(it)}${this.#wrong(it) ? " bad" : ""}`, rows); li.setAttribute("role", "listitem"); li.dataset.ref = `row ${it.i}`; li.style.setProperty("--deep", it.depth); el("i", "", li); const h = el("span", "label-hex", li);
            if (this.writing) it.bytes.forEach((v, k) => { const f = el("input", "label-byte", h); Object.assign(f, { type: "text", value: hex2(v), maxLength: 2, autocomplete: "off", spellcheck: false, tabIndex: it.at + k === (this.focus ?? 0) ? 0 : -1 }); f.dataset.at = it.at + k; f.setAttribute("aria-label", `Byte ${it.at + k}, in the row ${it.name}`); });
            else { el("b", "", h, hex2(it.bytes[0])); h.append(it.bytes.length > 1 ? " " + hexes(it.bytes.slice(1)) : ""); li.tabIndex = it.i ? -1 : 0; }
            const name = el("span", "label-name", li, it.name); if (it.what) el("i", "", name, ` (${it.what})`); el("span", "label-says", li, it.says); return this.mark(li, "row", it.i);
        });
        if (!SHARED) this.#room(); rows.scrollTop = keep; reveal(rows, [...rows.querySelectorAll(".bad")].slice(0, 1));
        if (this.writing && this.focus !== undefined && this.typing) { const f = this.byte(this.focus); if (f) { this.quietly(() => f.focus({ preventScroll: true })); f.select(); reveal(rows, [f.closest(".label-row")]); } }
    }

    /* The room for the bytes in every row: that of the widest ones. */
    #room() { const { style } = this.rows, all = [...this.rows.querySelectorAll(".label-hex")]; style.removeProperty("--hex"); style.setProperty("--hex", `${Math.ceil(Math.max(0, ...all.map(h => h.getBoundingClientRect().width)))}px`); }

    byte(at) { return this.rows.querySelector(`[data-at="${at}"]`); }

    /* Two digits make a byte. With one digit it counts when the field is left. */
    #typed(f, leave) {
        if (f.dataset?.at === undefined) return; const t = f.value.replace(/[^0-9a-f]/gi, "").toUpperCase(), at = +f.dataset.at, old = hex2(this.r.bytes[at]);
        if (t.length === 2 || leave && t.length === 1) { if (t.padStart(2, "0") !== old) { this.focus = at; this.typing = !leave; this.edit(at, parseInt(t, 16)); this.typing = false; } else if (!leave) f.select(); else f.value = old; } else if (leave) f.value = old; else f.value = t;
    }

    go(at) { const f = this.byte(at); if (!f) return; this.rows.querySelector(".label-byte[tabindex='0']")?.setAttribute("tabindex", -1); this.focus = at; f.tabIndex = 0; f.focus(); f.select(); }

    #rowKeys(e) {
        const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: 0, ArrowRight: 0, Home: -Infinity, End: Infinity, PageUp: -10, PageDown: 10 }[e.key]; if (step === undefined) { if ((e.key === "Enter" || e.key === " ") && !this.writing) { e.preventDefault(); e.target.click(); } return; }
        const li = e.target.closest(".label-row"); if (!li) return; const n = this.lines.indexOf(li), last = this.r.bytes.length - 1;
        if (this.writing) {
            const at = +e.target.dataset.at, it = this.r.items[n]; e.preventDefault(); if (!step) return this.go(clip(at + (e.key === "ArrowRight" ? 1 : -1), 0, last)); if (e.key === "Home" || e.key === "End") return this.go(step < 0 ? 0 : last);
            const to = this.r.items[clip(n + step, 0, this.lines.length - 1)]; return this.go(to.at + Math.min(at - it.at, to.bytes.length - 1));
        }
        if (!step) return; e.preventDefault(); const to = this.lines[clip(n + step, 0, this.lines.length - 1)]; li.tabIndex = -1; to.tabIndex = 0; to.focus({ preventScroll: true }); reveal(this.rows, [to]);
    }

    /* ---- the bits of a report ---- */

    #bits() {
        const { r, q, bits } = this; bits.replaceChildren(); this.digits = new Map(); this.heads = []; this.runs = []; if (!q) return; const from = q.id ? 8 : 0, size = sizeOf(q), of = new Array(Math.max(0, size * 8 - from)).fill(null);
        if (r.reports.length > 1) { const l = el("label", "label-which", bits), s = el("select", "", (el("span", "vh", l, "Which report"), l)); r.reports.forEach((z, n) => { const o = el("option", "", s, `${z.id ? `Report ${z.id}` : `Report ${n + 1}`}, ${WHERE[z.kind]}, ${some(sizeOf(z), "byte")}`); o.value = n; o.selected = z === q; }); s.addEventListener("change", () => { this.set(r, { report: +s.value }); this.bits.querySelector("select").focus(); }); }
        for (const v of q.values) of.fill(v, v.bit, v.bit + v.many * v.size); const box = el("div", "label-bytes", bits), one = k => { const v = of[k * 8 - from]; return v && (v.many > 1 || v.size > 32 || v.spare) && of.slice(k * 8 - from, k * 8 - from + 8).every(z => z === v) ? v : null; };
        for (let k = 0; k < size; k++) {
            if (from && !k) { const c = el("div", "label-byte-box", box); this.#head(c, 0); const s = el("div", "label-run", c); s.dataset.ref = "byte 0"; s.tabIndex = 0; el("i", "", s); el("span", "", s, "Report ID"); this.runs.push(s); continue; }
            const v = one(k); let n = k; if (v) while (one(n + 1) === v) n++; if (n - k + 1 >= FOLD) { const c = el("div", "label-byte-box long", box); el("p", "", c, `Bytes ${k} to ${n}`); this.#run(c, v, `${n - k + 1} ${v.spare ? "empty bytes" : "bytes"}`); k = n; continue; }
            const c = el("div", "label-byte-box", box); this.#head(c, k); const line = el("div", "label-bits", c);
            for (let b = 7; b >= 0;) { const at = k * 8 + b - from, w = of[at]; let e = b; while (e > 0 && of[k * 8 + e - 1 - from] === w) e--; this.#seg(line, w, at, b - e + 1); b = e - 1; }
        }
        if (this.runs[0]) { for (const s of this.runs) s.tabIndex = -1; this.runs[0].tabIndex = 0; }
    }

    #head(c, k) { const p = el("p", "", c, `Byte ${k}`); this.heads[k] = el("b", "", p, "00"); }

    #name(v, wide) { const t = v.spare ? "" : v.list ? "list" : v.page === 9 ? String(v.use) : v.name === "Hat Switch" ? "Hat" : v.name; if (t.length <= 2.2 * wide + 1) return t; const short = t.split(/[\s/-]+/).map(w => w[0]).join("").toUpperCase(); return short.length <= 2 * wide ? short : ""; }

    /* The bits of one value in one byte, the highest at the left. */
    #seg(line, v, top, wide) {
        const s = el("div", "label-seg" + (v ? v.spare ? " empty" : ` t${this.tone.get(v.i) ?? 0}` : " empty gone"), line); s.style.setProperty("--n", wide); const d = el("div", "", s);
        for (let k = 0; k < wide; k++) { const b = el("span", "", d, v ? "0" : ""); if (v) { b.dataset.ref = `value ${v.i} ${top - k}`; this.digits.set(top - k, b); } } el("i", "", s); const name = v ? this.#name(v, wide) : wide > 2 ? "missing" : ""; el("small", wide === 1 && name.length > 1 ? "two" : "", s, name);
        if (!v) return; s.dataset.ref = `value ${v.i}`; s.setAttribute("role", "listitem"); s.setAttribute("aria-label", v.spare ? some(wide, "empty bit") : `${v.name || "List"}, ${some(wide, "bit")}`); this.runs.push(this.mark(s, "value", v.i));
    }
    #run(c, v, text) { const s = el("div", `label-run t${this.tone.get(v.i) ?? 0}${v.spare ? " empty" : ""}`, c); s.dataset.ref = `value ${v.i}`; s.setAttribute("role", "listitem"); el("i", "", s); el("span", "", s, text); this.runs.push(this.mark(s, "value", v.i)); }

    /* The arrows go the way the eye does: right is the next lower bit. */
    #bitKeys(e) {
        const n = this.runs.indexOf(e.target), step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1, Home: -Infinity, End: Infinity }[e.key]; if (n < 0) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); return e.target.click(); } if (!step) return;
        e.preventDefault(); const to = this.runs[clip(n + step, 0, this.runs.length - 1)]; e.target.tabIndex = -1; to.tabIndex = 0; to.focus({ preventScroll: true }); reveal(this.bits, [to]);
    }

    /* ---- the controller in the label ---- */

    #see() {
        const { r, seen, list, see } = this, own = !!this.sends, ok = own || !r.faults.length, d = r.devices.find(z => z.box === top(seen?.values[0]?.f.box)) ?? r.devices[0]; see.replaceChildren(); this.paints = []; this.line = null;
        const h = el("div", "label-head", see); el("h2", "", h, this.title); if (own) this.line = el("b", "", h); else el("p", "", h).append(...(ok ? `“${d.name}” with ${counted(list)}` : "No controller. A device with this label doesn’t start.").split(/(\d+ [\w-]+)/).map((t, i) => i % 2 ? el("span", "", null, t) : t)); const body = el("div", `label-pad${ok && list.length ? "" : " none"}`, see); if (!ok || !list.length) { body.setAttribute("aria-hidden", "true"); return; } if (this.sent) this.line = el("p", "label-reads", see);
        const box = { bar: [], stick: [], key: [], list: [] }, home = { move: "stick", hat: "stick", data: "list" }; list.forEach((c, n) => { const g = c.kind === "key" && c.values[0].page !== 9 ? "list" : home[c.kind] ?? c.kind; box[g].push([c, n]); }); const n = box.key.length, full = n > 12 || box.stick.length > 2 || box.bar.length > 2 || box.bar.length && box.stick.length > 1, crowd = n > 16 || n === 9 || n === 10;
        body.classList.toggle("full", full); body.classList.toggle("many", box.stick.length > 4); body.classList.toggle("crowd", crowd); body.style.setProperty("--row", crowd ? n > 32 || n < 11 ? 10 : 8 : full ? 8 : 4);          // 8 keys in a row are one byte
        for (const [g, all] of Object.entries(box)) if (all.length) { const p = el("div", `label-${g}s`, body); all.forEach(([c, n], k) => this.mark(this[`_${c.kind}`](p, c, k), "control", n).dataset.ref = `control ${n}`); }
    }

    /* A part of the drawing that can be played. moved(x, y): where the pointer is in it, from -1 to 1, or null when it lets go. keys: what a key does. */
    #hand(node, name, moved, keys) {
        node.type = "button"; node.setAttribute("aria-label", this.sent ? name.split(/[.,]/)[0] : name); if (this.sent) { node.tabIndex = -1; node.classList.add("still"); node.setAttribute("aria-disabled", "true"); return; } let id = null;                       // what a pad elsewhere moves can't be played here
        const at = e => { const b = node.getBoundingClientRect(); moved(clip((e.clientX - b.left) / b.width * 2 - 1, -1, 1), clip((e.clientY - b.top) / b.height * 2 - 1, -1, 1), e); };
        node.addEventListener("pointerdown", e => { e.preventDefault(); node.focus({ preventScroll: true }); id = e.pointerId; node.setPointerCapture(id); node.classList.add("held"); at(e); });
        node.addEventListener("pointermove", e => { if (e.pointerId === id) at(e); }); const up = e => { if (e.pointerId === id) { id = null; node.classList.remove("held"); moved(null); } }; node.addEventListener("pointerup", up); node.addEventListener("pointercancel", up);
        node.addEventListener("keydown", e => { if (keys(e.key, true, e)) e.preventDefault(); }); node.addEventListener("keyup", e => keys(e.key, false, e)); node.addEventListener("blur", () => keys(null, false));
    }
    put(v, n) { if (n === null) this.at.delete(v.i); else this.at.set(v.i, n); this.live(); }
    now(v, kind) { return this.at.get(v.i) ?? rest(v, kind); }
    /* A direction from -1 to 1 as the number the label asks for, and back. */
    #number(v, x) { return clip(Math.round(v.f.min + (x + 1) / 2 * (v.f.max - v.f.min) + 1e-9), v.f.min, v.f.max); }
    #share(v, kind) { const n = this.now(v, kind), mid = rest(v, kind); return kind === "stick" ? clip(n >= mid ? (n - mid) / (v.f.max - mid || 1) : (n - mid) / (mid - v.f.min || 1), -1, 1) : clip((n - v.f.min) / (v.f.max - v.f.min || 1), 0, 1); }

    _stick(p, c) {
        const [v, w] = c.values, box = el("div", `label-stick t${c.tone}`, p), b = el("button", "", box), cap = el("i", "", b); el("span", "", box, `${v.name} ${w.name}`); let x = 0, y = 0, sent = [];                                                            // the place asked for stays exact, also when the label has few steps
        const go = (a, d) => { const l = Math.max(1, Math.hypot(a, d)); [x, y] = [a / l, d / l]; if (Math.hypot(x, y) < 0.02) x = y = 0; sent = [this.#number(v, x), this.#number(w, y)]; this.at.set(v.i, sent[0]); this.put(w, sent[1]); };
        this.#hand(b, `Stick with ${c.name}. Arrow keys move it, Home lets go.`, (a, d) => a === null || go(a * 1.35, d * 1.35), (k, down, e) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], Home: [-x * 10, -y * 10] }[k], s = e?.shiftKey ? 0.01 : 0.1; if (down && m) go(Math.round((x + m[0] * s) * 100) / 100, Math.round((y + m[1] * s) * 100) / 100); return !!m; });
        this.paints.push(() => { if (this.now(v, "stick") !== sent[0] || this.now(w, "stick") !== sent[1]) { x = this.#share(v, "stick"); y = this.#share(w, "stick"); } const l = Math.max(1, Math.hypot(x, y)); cap.style.transform = `translate(${x / l * 42}%, ${y / l * 42}%)`; box.classList.toggle("live", this.at.has(v.i) && (x || y)); }); return box;
    }
    /* A mouse sends how far it moved since the last report. The dot springs back. */
    _move(p, c) {
        const [v, w] = c.values, box = el("div", `label-move t${c.tone}`, p), b = el("button", "", box), cap = el("i", "", b); el("span", "", box, `${v.name} ${w.name}`); const go = (a, d) => { this.at.set(v.i, a === null ? 0 : Math.round(a * v.f.max)); this.put(w, a === null ? 0 : Math.round(d * w.f.max)); };
        this.#hand(b, `Movement in ${c.name}. The arrow keys push it.`, (a, d) => go(a, d), (k, down) => { const m = { ArrowLeft: [-.4, 0], ArrowRight: [.4, 0], ArrowUp: [0, -.4], ArrowDown: [0, .4] }[k]; if (m || k === null) go(...(down && m ? m : [null])); return !!m; });
        this.paints.push(() => { const x = this.now(v, "move") / v.f.max, y = this.now(w, "move") / w.f.max; cap.style.transform = `translate(${x * 110}%, ${y * 110}%)`; box.classList.toggle("live", !!(x || y)); }); return box;
    }
    _bar(p, c) {
        const [v] = c.values, box = el("div", `label-bar t${c.tone}`, p), b = el("button", "", box); el("span", "", b, v.name); el("i", "", b); const span = v.f.max - v.f.min, go = x => this.put(v, clip(Math.round(v.f.min + x * span), v.f.min, v.f.max));
        this.#hand(b, `${v.name}, one direction. The arrow keys move it, Home lets go.`, a => a === null ? v.f.rel && this.put(v, null) : go((a + 1) / 2), (k, down) => { const m = { ArrowLeft: -.1, ArrowDown: -.1, ArrowRight: .1, ArrowUp: .1 }[k]; if (down && m) go(this.#share(v, "bar") + m); if (down && k === "Home") this.put(v, null); return !!m || k === "Home"; });
        const zero = clip((rest(v, "bar") - v.f.min) / (span || 1), 0, 1); box.classList.toggle("mid", zero > 0); this.paints.push(() => { const x = this.#share(v, "bar"); b.style.setProperty("--from", Math.min(x, zero)); b.style.setProperty("--long", Math.abs(x - zero)); box.classList.toggle("live", this.at.has(v.i)); }); return box;
    }
    _hat(p, c) {
        const [v] = c.values, n = v.f.max - v.f.min + 1, box = el("div", `label-hat t${c.tone}`, p), b = el("button", "", box); el("i", "", b); const dot = el("b", "", b); el("span", "", box, "D-pad"); const keys = new Set(), go = (x, y) => this.put(v, Math.hypot(x, y) < .25 ? null : v.f.min + Math.round((Math.atan2(x, -y) / Math.PI * 4 + 8) % 8 / 8 * n) % n);
        this.#hand(b, "D-pad. The arrow keys press it.", (x, y) => go(x ?? 0, y ?? 0), (k, down) => { if (k === null) keys.clear(); else if (!/^Arrow/.test(k)) return false; else if (down) keys.add(k); else keys.delete(k); const on = q => keys.has("Arrow" + q); go(on("Right") - on("Left"), on("Down") - on("Up")); return true; });
        this.paints.push(() => { const d = this.now(v, "hat") - v.f.min, on = d >= 0 && d < n, a = d / n * 2 * Math.PI; box.classList.toggle("live", on); dot.style.transform = on ? `translate(${Math.sin(a) * 150}%, ${-Math.cos(a) * 150}%)` : ""; }); return box;
    }
    _key(p, c, n) {
        const [v] = c.values, desk = v.page === 9, b = el("button", desk ? `label-key t${c.tone}` : "label-lamp", p, c.name), on = v.f.max || 1; b.tabIndex = n && desk ? -1 : 0;
        this.#hand(b, desk ? `Button ${c.name}` : c.name, x => this.put(v, x === null ? null : on), (k, down, e) => { if (k === null) { if (this.at.has(v.i)) this.put(v, null); return false; } const m = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[k], all = [...p.querySelectorAll(".label-key")]; if (m && desk) { if (down) { const to = all[clip(n + m, 0, all.length - 1)]; b.tabIndex = -1; to.tabIndex = 0; to.focus(); } return true; } if (k !== " " && k !== "Enter") return false; if (!e.repeat) this.put(v, down ? on : null); return true; });
        this.paints.push(() => { const yes = !!this.now(v, "key"); b.classList.toggle("live", yes); b.setAttribute("aria-pressed", yes); }); return b;
    }
    _list(p, c) { const b = el("div", "label-lamp still", p, c.name); return b; }
    _data(p, c) { const b = el("div", "label-lamp still", p, `${c.name} of its own`); return b; }

    /* The bits and the drawing, after something moved. */
    live() {
        if (!this.q) return; const none = this.sent && !this.got, b = this.bytes = this.sent && this.q === this.seen ? this.sent : send(this.q, this.own, this.at), from = this.q.id ? 8 : 0; this.heads.forEach((h, k) => { const t = none ? "\u2013" : hex2(b[k]); if (h.textContent !== t) h.textContent = t; });
        for (const [at, d] of this.digits) { const n = none ? "" : String(b[at + from >> 3] >> (at + from & 7) & 1); if (d.textContent !== n) d.textContent = n; d.classList.toggle("up", n === "1"); } this.paints.forEach(f => f());
        const said = this.sends ? hexes(b) : none ? "Nothing arrives." : `It reads ${reads(this.list, this.at)}.`; if (this.line && this.line.textContent !== said) this.line.textContent = said; this.sends?.(b);
    }

    /* A controller of the PC. plain: the browser gives its buttons and directions in the order of its label, as { axes, buttons }. Else they come as the lab's own state. */
    play(s, plain) {
        const { list } = this, dirs = list.flatMap(c => ["stick", "bar"].includes(c.kind) ? c.values.map(v => [v, c.kind]) : []), keys = list.filter(c => c.kind === "key" && c.values[0].page === 9).map(c => c.values[0]), set = (v, n) => v && this.at.set(v.i, n);
        if (plain) { [...dirs].sort((a, b) => a[0].page - b[0].page || a[0].use - b[0].use).forEach(([v], n) => plain.axes[n] !== undefined && set(v, this.#number(v, plain.axes[n]))); keys.forEach(v => set(v, plain.buttons[v.use - 1]?.pressed ? 1 : 0)); }
        else {
            const sticks = list.filter(c => c.kind === "stick"), bars = list.filter(c => c.kind === "bar"), hat = list.find(c => c.kind === "hat")?.values[0], x = s.b.right - s.b.left, y = s.b.down - s.b.up;
            sticks.slice(0, 2).forEach((c, n) => { set(c.values[0], this.#number(c.values[0], s[n ? "rx" : "lx"])); set(c.values[1], this.#number(c.values[1], -s[n ? "ry" : "ly"])); }); bars.slice(0, 2).forEach((c, n) => { const v = c.values[0]; set(v, Math.round(v.f.min + (n ? s.rt : s.lt) * (v.f.max - v.f.min))); });
            ["a", "b", "x", "y", "lb", "rb", "back", "start", "ls", "rs", "guide"].forEach((k, n) => set(keys[n], s.b[k] > .5 ? 1 : 0)); if (hat) { const n = hat.f.max - hat.f.min + 1; if (x || y) set(hat, hat.f.min + Math.round((Math.atan2(x, -y) / Math.PI * 4 + 8) % 8 / 8 * n) % n); else this.at.delete(hat.i); }
        }
        this.live();
    }
}

const top = box => { while (box?.up) box = box.up; return box; };
/* Brings what is lit in a list into its window without moving the page: the last of it, and as much before that as there is room for. */
function reveal(root, nodes) {
    if (!nodes.length) return; const a = root.getBoundingClientRect(), all = nodes.map(n => n.getBoundingClientRect()), low = all.at(-1).bottom, high = (all.find(b => low - b.top <= a.height - 8) ?? all.at(-1)).top;
    if (high < a.top || low > a.bottom) root.scrollBy({ top: (high + low - a.top - a.bottom) / 2, behavior: calm() ? "auto" : "smooth" });
}
