/* The editor of the code lab: a text field with the colors painted under it, line numbers, a band for the line that runs
   and a mark for a mistake. The text field is a real one, so every keyboard, screen reader and tablet knows it.

     const ed = new Editor(element, { label: "Your program", members: (name, text) => [...], onChange, onRun });
     ed.text = "var pad = new Pad();";
     ed.running(3);                       // the band is on line 3, null takes it away
     ed.wrong({ line: 4, col: 9 });       // the mark, null takes it away
     ed.insert("pad.Wait(100);");         // on a line of its own, under the one with the cursor */

import { el } from "../lib/ui.js";

const WORDS = new Set("abstract as base bool break byte case catch char class const continue decimal default do double else enum event false finally float for foreach get if in init int interface internal is lock long namespace new null object out override params private protected public readonly record ref return sbyte sealed set short static string struct switch this throw true try typeof uint ulong ushort using var virtual void when while".split(" "));
const TOKEN = /(\/\/.*|\/\*[\s\S]*?(?:\*\/|$))|(\$?@?"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(\b0[xX][\da-fA-F_]+\b|\b0[bB][01_]+\b|\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?[fFdDmMuUlL]*\b)|([A-Za-z_]\w*)|(\s+|.)/g;
const safe = t => t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

/** The program in colors, as HTML. The lessons use it too. */
export function colored(text) {
    let out = "";
    for (const [all, note, str, num, word] of text.matchAll(TOKEN)) {
        if (note) out += `<i class="c-note">${safe(note)}</i>`;
        else if (str) out += str[0] === "$" ? str.split(/(\{[^{}]*\})/).map(p => p[0] === "{" && p.length > 1 ? safe(p) : p && `<b class="c-text">${safe(p)}</b>`).join("") : `<b class="c-text">${safe(str)}</b>`;
        else if (num) out += `<b class="c-num">${num}</b>`;
        else if (word && WORDS.has(word)) out += `<b class="c-word">${word}</b>`;
        else out += safe(all);
    }
    return out;
}

const PAD = 12;                                                   // the space over the first line, as in code.css

export class Editor {
    #run = null; #wrong = null; #list = []; #at = 0; #from = 0; #wide = 0; #high = 0;
    #ends = []; #old = "";                                        // the places of the closing braces it has set itself, and the text they belong to

    constructor(root, { label = "Program", members = () => [], onChange = () => {}, onRun = () => {} } = {}) {
        Object.assign(this, { root, members, onChange, onRun });
        root.classList.add("ed");
        this.gutter = el("pre", "ed-gutter", root); this.gutter.setAttribute("aria-hidden", "true");
        const view = this.view = el("div", "ed-view", root);
        this.band = el("div", "ed-band", view); this.band.hidden = true;
        this.paint = el("pre", "ed-paint", view); this.paint.setAttribute("aria-hidden", "true");
        this.wave = el("div", "ed-wave", view); this.wave.hidden = true;
        const t = this.field = el("textarea", "", view); t.spellcheck = false; t.wrap = "off";
        for (const [k, v] of Object.entries({ autocapitalize: "off", autocorrect: "off", autocomplete: "off", "aria-label": label + ". Tab makes a step to the right. Press Escape, then Tab, to leave." })) t.setAttribute(k, v);
        this.pop = el("div", "ed-pop", root); this.pop.id = "ed-pop"; this.pop.setAttribute("role", "listbox"); this.pop.setAttribute("aria-label", "What fits here"); this.pop.hidden = true;
        t.setAttribute("aria-controls", "ed-pop");
        t.addEventListener("input", () => { this.#keep(); this.#draw(); this.#offer(); this.onChange(t.value); });
        t.addEventListener("keydown", e => this.#key(e));
        t.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== t) this.#close(); }, 120)); t.addEventListener("click", () => this.#close());
        t.addEventListener("scroll", () => { t.scrollTop = 0; t.scrollLeft = 0; });
        this.#draw();
    }

    get text() { return this.field.value; }
    set text(v) { if (v === this.field.value) return; this.#ends = []; this.field.value = this.#old = v; this.#close(); this.#draw(); this.root.scrollTop = 0; }

    /** Writes like a person who types: the browser can take it back with Ctrl+Z. */
    #write(text, from = this.field.selectionStart, to = this.field.selectionEnd) {
        const t = this.field; t.focus({ preventScroll: true }); t.setSelectionRange(from, to);
        if (!document.execCommand("insertText", false, text) || t.value.slice(from, from + text.length) !== text) { t.setRangeText(text, from, to, "end"); this.#keep(); this.#draw(); this.onChange(t.value); }
    }

    /* The braces it has set stay known while the text changes around them. One that was deleted is forgotten. */
    #keep() {
        const o = this.#old, v = this.#old = this.field.value; if (!this.#ends.length) return; let a = 0, b = 0; while (a < o.length && o[a] === v[a]) a++; while (b < o.length - a && b < v.length - a && o[o.length - 1 - b] === v[v.length - 1 - b]) b++;
        this.#ends = this.#ends.map(p => p < a ? p : p + v.length - o.length).filter((p, i) => this.#ends[i] < a || this.#ends[i] >= o.length - b);
    }
    /* How far the line with the open brace stands in that a closing one belongs to, or null if none is open. */
    #indent(at) {
        const v = this.field.value.slice(0, at).replace(/'(?:\\.|[^'\\\n])'|\/\/.*|"(?:\\.|[^"\\\n])*"/g, m => " ".repeat(m.length)); let n = 0;
        for (let i = at; i--;) if (v[i] === "}") n++; else if (v[i] === "{" && !n--) return /^[ \t]*/.exec(v.slice(v.lastIndexOf("\n", i) + 1))[0]; return null;
    }

    /** Another program in the place of this one. Ctrl+Z brings the old one back. */
    replace(text) { if (text !== this.field.value) { this.#write(text, 0, this.field.value.length); this.field.setSelectionRange(0, 0); this.root.scrollTop = 0; this.#close(); } }

    #lineOf(at) { return this.field.value.slice(0, at).split("\n").length; }
    #startOf(at) { return this.field.value.lastIndexOf("\n", at - 1) + 1; }

    /** A line of its own under the line with the cursor. If it names a button, the list of buttons opens, and one click picks another. */
    insert(text) {
        const v = this.field.value, at = this.field.selectionStart, s = this.#startOf(at), e = (i => i < 0 ? v.length : i)(v.indexOf("\n", at)), line = v.slice(s, e), free = !line.trim();
        const step = (free ? line : line.match(/^\s*/)[0]) + (!free && /\{\s*$/.test(line) ? "    " : ""), lines = text.split("\n").map(l => l && step + l).join("\n");
        this.#write(free ? lines : "\n" + lines, free ? s : e, e); this.#close(); const m = /Button\.\w+/.exec(lines); if (m) { const p = (free ? s : e + 1) + m.index + m[0].length; this.field.setSelectionRange(p, p); this.#offer(true); }
    }

    running(line) { if (this.#run === line) return; this.#run = line; this.#marks(); if (line) this.#show(line); }
    wrong(at) { this.#wrong = at; this.#marks(); if (at) this.#show(at.line); }
    /** Puts the cursor there. */
    go(line, col = 1) { const a = this.field.value.split("\n"); let i = 0; for (let k = 0; k < line - 1 && k < a.length; k++) i += a[k].length + 1; this.field.focus(); this.field.setSelectionRange(i + col - 1, i + col - 1); this.#show(line); }

    #size() {                                                     // one letter wide, one line high
        if (this.#wide) return; const p = el("span", "", this.paint, "0".repeat(100)), b = p.getBoundingClientRect(); this.#wide = b.width / 100; this.#high = parseFloat(getComputedStyle(this.paint).lineHeight); p.remove();
    }
    resized() { this.#wide = 0; this.#marks(); }
    #show(line) { this.#size(); const top = PAD + (line - 1) * this.#high, r = this.root; if (top < r.scrollTop + 4 || top + this.#high > r.scrollTop + r.clientHeight - 8) r.scrollTop = Math.max(0, top - r.clientHeight / 2); }

    #marks() {
        this.#size(); const put = (e, line) => { e.hidden = !line; if (line) { e.style.top = PAD + (line - 1) * this.#high + "px"; e.style.height = this.#high + "px"; } };
        put(this.band, this.#run); const w = this.#wrong; put(this.wave, w?.line);
        if (w) { const l = this.field.value.split("\n")[w.line - 1] ?? "", c = Math.min(w.col ?? 1, l.length + 1), n = l.slice(c - 1).match(/^(\w+|.)/)?.[0].length ?? 1; this.wave.style.left = (c - 1) * this.#wide + "px"; this.wave.style.width = Math.max(1, n) * this.#wide + "px"; }
        for (const [i, s] of [...this.gutter.children].entries()) s.className = i + 1 === w?.line ? "bad" : i + 1 === this.#run ? "run" : "";
    }

    #draw() {
        const v = this.field.value, n = v.split("\n").length; this.paint.innerHTML = colored(v) + "\n";
        if (this.gutter.childElementCount !== n) { this.gutter.replaceChildren(); for (let i = 1; i <= n; i++) el("span", "", this.gutter, String(i)); }
        this.#marks();
    }

    #key(e) {
        const t = this.field;
        if (!this.pop.hidden) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); this.#pick(this.#at + (e.key === "ArrowDown" ? 1 : -1)); return; }
            if ((e.key === "Enter" || e.key === "Tab") && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); this.#take(); return; }
            if (e.key === "Escape") { e.preventDefault(); this.#close(); return; }
        }
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.#close(); this.onRun(); return; }
        if (e.key === "Escape") { this.out = true; return; }
        if (e.key === "Tab" && !this.out && !e.ctrlKey && !e.altKey) {
            e.preventDefault(); const a = t.selectionStart, b = t.selectionEnd, s = this.#startOf(a);
            if (a === b && !e.shiftKey) { this.#write(" ".repeat(4 - (a - s) % 4)); return; }
            const end = (i => i < 0 ? t.value.length : i)(t.value.indexOf("\n", Math.max(a, b - 1))), old = t.value.slice(s, end), now = old.split("\n").map(l => e.shiftKey ? l.replace(/^ {1,4}/, "") : l && "    " + l).join("\n");
            if (now !== old) { this.#write(now, s, end); if (a !== b) t.setSelectionRange(s, s + now.length); else { const q = Math.max(s, a - (old.length - now.length)); t.setSelectionRange(q, q); } } return;
        }
        if (e.key !== "Shift" && e.key !== "Control" && e.key !== "Alt") this.out = false;
        if (e.key === "Enter" && !e.shiftKey && t.selectionStart === t.selectionEnd) {
            e.preventDefault(); const at = t.selectionStart, v = t.value, before = v.slice(this.#startOf(at), at), after = v.slice(at).split("\n")[0], step = before.match(/^\s*/)[0];
            if (/\{\s*$/.test(before)) {
                const open = (v.match(/\{/g) || []).length - (v.match(/\}/g) || []).length, close = after.trim().startsWith("}"), own = !close && open > 0 && !after.trim(), q = at + 1 + step.length + 4;
                this.#write("\n" + step + "    " + (close || own ? "\n" + step + (own ? "}" : "") : "")); t.setSelectionRange(q, q); if (own) this.#ends.push(q + 1 + step.length);
            } else this.#write("\n" + step);
        } else if (e.key === "}" && t.selectionStart === t.selectionEnd) {
            /* Whoever types the brace that the editor has set already goes past it, and the empty line between goes away. Any other one stands under its open brace. */
            const at = t.selectionStart, v = t.value, s = this.#startOf(at), l = v.slice(s, at); if (l.trim()) return;
            const p = this.#ends.find(p => p >= at && v[p] === "}" && !v.slice(at, p).trim()), step = p === undefined ? this.#indent(at) : null;
            if (p !== undefined) { e.preventDefault(); this.#write(v.slice(this.#startOf(p), p + 1), s, p + 1); this.#ends = this.#ends.filter(q => q !== p && v[q] !== undefined); }
            else if (step !== null && step !== l) { e.preventDefault(); this.#write(step + "}", s, at); }
        }
    }

    /* After a point: what the thing in front of it has. whole: all of it, with the word that stands there picked. */
    #offer(whole) {
        const t = this.field, at = t.selectionStart, s = this.#startOf(at), l = t.value.slice(s, at), m = /(?:^|[^\w.])([A-Za-z_]\w*)\.(\w*)$/.exec(l); if (!m || t.selectionEnd !== at || /^\s*\/\//.test(l) || (l.replace(/\{[^{}]*/g, "").match(/"/g) || []).length % 2) return this.#close();
        const all = this.members(m[1], t.value), q = whole ? "" : m[2].toLowerCase(), list = all.filter(x => x.name.toLowerCase().startsWith(q)); if (!list.length || list.length === 1 && list[0].name === m[2]) return this.#close();
        this.#list = list; this.#from = at - m[2].length; this.pop.replaceChildren();
        list.forEach((x, i) => { const o = el("div", "", this.pop); o.id = "ed-o" + i; o.setAttribute("role", "option"); el("b", "", o, x.name); el("span", "", o, x.sign || ""); if (x.note) el("small", "", o, x.note); o.addEventListener("pointerdown", e => { e.preventDefault(); this.#at = i; this.#take(); }); });
        this.#size(); this.pop.hidden = false; const line = this.#lineOf(at), r = this.root, x = this.view.offsetLeft + (this.#from - s) * this.#wide - 10, y = PAD + line * this.#high, under = r.scrollTop + r.clientHeight - y - 8, above = y - this.#high - r.scrollTop - 8, over = under < 150 && above > under; this.pop.style.maxHeight = Math.max(90, Math.min(236, over ? above : under)) + "px"; const h = this.pop.offsetHeight;
        this.pop.style.left = Math.max(r.scrollLeft + 4, Math.min(x, r.scrollLeft + r.clientWidth - this.pop.offsetWidth - 8)) + "px"; this.pop.style.top = (over ? y - this.#high - h - 4 : y + 2) + "px"; this.#pick(whole ? Math.max(0, list.findIndex(x => x.name === m[2])) : 0);
    }
    #pick(i) { const n = this.#list.length; this.#at = (i + n) % n; [...this.pop.children].forEach((o, k) => o.setAttribute("aria-selected", k === this.#at)); const o = this.pop.children[this.#at]; this.field.setAttribute("aria-activedescendant", o.id); if (o.offsetTop < this.pop.scrollTop) this.pop.scrollTop = o.offsetTop - 4; else if (o.offsetTop + o.offsetHeight > this.pop.scrollTop + this.pop.clientHeight) this.pop.scrollTop = o.offsetTop + o.offsetHeight - this.pop.clientHeight + 4; }
    #take() { const x = this.#list[this.#at], from = this.#from, call = x.call && this.field.value[this.field.selectionStart] !== "("; this.#close(); this.#write(x.name + (call ? "()" : ""), from, this.field.selectionStart); if (call && x.sign !== "()") { const p = this.field.selectionStart - 1; this.field.setSelectionRange(p, p); } this.#close(); }
    #close() { if (this.pop.hidden) return; this.pop.hidden = true; this.#list = []; this.field.removeAttribute("aria-activedescendant"); }
}
