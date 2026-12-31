/* A table of what was measured. It stays in the page: a student copies it into a spreadsheet or saves it as a file.

     const table = new Readings(element, { title: "Saved points", columns: [{ key: "x", name: "x", digits: 2 }, { key: "y", name: "y", digits: 2 }], file: "stick-points", max: 200 });
     table.add({ x: 0.6, y: -0.8 });
     table.rows;                      // all of them
     table.onChange = rows => ...;

   tools: which of "copy", "save" and "clear" stand above it. A table that the lab works out itself leaves out "clear". */

import { fmt, big, isYear, say } from "./say.js";

const el = (n, c, p, t) => { const e = document.createElement(n); if (c) e.className = c; if (t !== undefined) e.textContent = t; if (p) p.append(e); return e; };

export class Readings {
    constructor(root, { title = "Readings", columns, file = "readings", max = 500, empty = "Nothing saved yet.", names = null, removable = true, tools = ["copy", "save", "clear"] } = {}) {
        Object.assign(this, { root, title, columns, file, max, names, removable }); this.rows = []; this.onChange = null;
        root.classList.add("readings");
        const head = el("div", "readings-head", root); this.head = el("h2", "", head, title);
        const bar = this.bar = el("div", "readings-bar", head);
        const b = (t, fn, l) => { const q = el("button", "small", bar, t); q.type = "button"; if (l) q.setAttribute("aria-label", l); q.addEventListener("click", fn); return q; };
        this.copyButton = tools.includes("copy") ? b("Copy", () => this.copy(), "Copy the table") : null;
        if (tools.includes("save")) b("Save as CSV", () => this.save());
        if (tools.includes("clear")) b("Clear", () => this.clear(), "Clear the table");
        this.scroll = el("div", "readings-scroll", root); this.scroll.tabIndex = 0; this.scroll.setAttribute("role", "region"); this.scroll.setAttribute("aria-label", title);
        const t = el("table", "", this.scroll), h = el("tr", "", el("thead", "", t));
        if (names) el("th", "", h, "").scope = "col";
        for (const c of columns) el("th", "", h, c.name).scope = "col";
        if (removable) { const q = el("th", "", h); q.scope = "col"; el("span", "vh", q, "Remove"); }
        this.body = el("tbody", "", t); this.none = el("p", "quiet", root, empty); this.#state();
    }

    label(i) { return typeof this.names === "function" ? this.names(i) : this.names === "letters" ? (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + i % 26)) : i + 1; }
    text(c, v) { return typeof v === "number" ? (isYear(c) ? fmt : big)(v, c.digits ?? 2) : v ?? ""; }

    add(row, quiet = false) {
        if (this.rows.length >= this.max) return false;
        this.rows.push(row); this.#line(row, this.rows.length - 1); this.#state();
        this.scroll.scrollTop = this.scroll.scrollHeight;
        if (!quiet) say(`Saved: ${this.columns.map(c => `${c.name} ${this.text(c, row[c.key])}`).join(", ").replaceAll("\u2212", "minus ")}`, true);
        this.onChange?.(this.rows); return true;
    }

    set(rows) { this.rows = [...rows]; this.#again(); }
    #again() { this.body.textContent = ""; this.rows.forEach((r, i) => this.#line(r, i)); this.#state(); this.onChange?.(this.rows); }

    #line(row, i) {
        const r = el("tr", "", this.body);
        if (this.names) el("th", "", r, this.label(i)).scope = "row";
        for (const c of this.columns) el("td", "", r, this.text(c, row[c.key]));
        if (this.removable) { const q = el("button", "bare", el("td", "", r), "\u00d7"); q.type = "button"; q.setAttribute("aria-label", `Remove ${this.names ? this.label(i) : "row " + (i + 1)}`); q.addEventListener("click", () => { this.rows.splice(i, 1); this.#again(); }); }
    }

    #state() { const none = !this.rows.length; this.none.hidden = !none; this.scroll.hidden = none; this.bar.hidden = none; }
    clear() { this.set([]); say("The table is empty.", true); }

    lines(sep) {
        const q = v => sep === "," && /[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v, cell = (c, v) => typeof v === "number" ? String(+v.toFixed(c.digits ?? 6)) : String(v ?? "");
        return [[...(this.names ? ["name"] : []), ...this.columns.map(c => c.csv || c.name)], ...this.rows.map((r, i) => [...(this.names ? [String(this.label(i))] : []), ...this.columns.map(c => cell(c, r[c.key]))])].map(r => r.map(q).join(sep)).join("\n");
    }

    async copy() {
        const t = this.lines("\t");
        try { await navigator.clipboard.writeText(t); say("Copied. Paste it into a spreadsheet.", true); this.flash("Copied"); }
        catch { const a = el("textarea", "vh", document.body); a.value = t; a.select(); const ok = document.execCommand("copy"); a.remove(); this.flash(ok ? "Copied" : "Copying is switched off here"); }
    }

    save() {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + this.lines(",")], { type: "text/csv" })); a.download = this.file + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }

    flash(t) { const b = this.copyButton, o = "Copy"; if (!b) return; b.textContent = t; clearTimeout(this.t); this.t = setTimeout(() => { b.textContent = o; }, 1600); }
}
