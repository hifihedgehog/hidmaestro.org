/* What the labs use and older browsers lack: Safari before 17.4, Chrome before 117, Firefox before 119. An iPad from 2014 stays at
   Safari 15, and many old Chromebooks stay at Chrome 103. Each part goes in only where it is missing, so a new browser runs a few
   checks here and nothing else. look.js imports this file, and so every lab has it before its own code starts. Outside a browser,
   where a check of the lessons loads a lab's model, it only adds what a list lacks. */

const add = (o, name, value) => { if (o && !o[name]) Object.defineProperty(o, name, { value, writable: true, configurable: true }); };

/* ---- lists ---- */

add(Array.prototype, "toSorted", function (by) { return [...this].sort(by); });
add(Array.prototype, "toReversed", function () { return [...this].reverse(); });
add(Array.prototype, "with", function (at, value) { const a = [...this]; a[at < 0 ? a.length + at : at] = value; return a; });
add(Object, "groupBy", (list, key) => { const all = Object.create(null); let n = 0; for (const x of list) (all[key(x, n++)] ??= []).push(x); return all; });

/* ---- a rectangle with round corners, clockwise from the top left. One radius counts for all four corners. ---- */

const fits = (side, both) => both > side ? side / both : 1;
const W = globalThis;
for (const P of [W.CanvasRenderingContext2D, W.OffscreenCanvasRenderingContext2D, W.Path2D]) add(P?.prototype, "roundRect", function (x, y, w, h, radii = 0) {
    let [a, b = a, c = a, d = b] = [radii].flat();
    if (w < 0) { x += w; w = -w; [a, b, c, d] = [b, a, d, c]; } if (h < 0) { y += h; h = -h; [a, b, c, d] = [d, c, b, a]; }
    const k = Math.min(fits(w, a + b), fits(h, b + c), fits(w, c + d), fits(h, d + a));
    this.moveTo(x + a * k, y); this.arcTo(x + w, y, x + w, y + h, b * k); this.arcTo(x + w, y + h, x, y + h, c * k); this.arcTo(x, y + h, x, y, d * k); this.arcTo(x, y, x + w, y, a * k); this.closePath(); this.moveTo(x, y);
});

/* ---- a form that a program sends ---- */

add(W.HTMLFormElement?.prototype, "requestSubmit", function () { const b = document.createElement("button"); b.type = "submit"; b.hidden = true; this.append(b); b.click(); b.remove(); });

/* ---- full screen ----
   Safari before 16.4 has it under other names, on a Mac and on an iPad. An iPhone has none. */

const D = W.document, big = W.Element?.prototype;
if (big && !big.requestFullscreen && big.webkitRequestFullscreen && D.webkitFullscreenEnabled) {
    const names = ["webkitfullscreenchange", "webkitfullscreenerror"];
    const wait = start => new Promise((good, bad) => { const end = e => { for (const n of names) D.removeEventListener(n, end); if (e.type === names[0]) good(); else bad(new TypeError("No full screen")); }; for (const n of names) D.addEventListener(n, end); start(); });
    D.addEventListener(names[0], e => e.target.dispatchEvent(new Event("fullscreenchange", { bubbles: true })));
    add(big, "requestFullscreen", function () { return wait(() => this.webkitRequestFullscreen()); });
    add(Document.prototype, "exitFullscreen", function () { return wait(() => this.webkitExitFullscreen()); });
    for (const [name, was] of [["fullscreenElement", "webkitFullscreenElement"], ["fullscreenEnabled", "webkitFullscreenEnabled"]]) Object.defineProperty(Document.prototype, name, { configurable: true, get() { return this[was]; } });
}

/* ---- style sheets ----
   Seven things are missing in some of these browsers: heights that follow the bars of a tablet (dvh, svh), overflow: clip, contain:
   inline-size, rules and lengths that go by the size of a box (@container, cqw, cqh), rules that ask what an element holds (:has),
   color-mix() and :fullscreen.
   A sheet that uses one of them is read again, changed and put in its own place. The size of each box then stands in --cqw and --cqh,
   and data-asked names the questions that hold for it. Whether a box gives its whole size or only its width can change with the window,
   and "contain" says which it is at the moment. An element that holds what a rule asks for has the number of that rule in data-has. */

const can = (...what) => W.CSS?.supports(...what) ?? true;          // without a page there is nothing to change
const HIGH = can("height", "1dvh"), CLIP = can("overflow", "clip"), SIZE = can("container-type", "size"), HAS = can("selector(:has(a))"), MIX = can("color", "color-mix(in srgb, red, blue)"), FULL = can("selector(:fullscreen)");
const boxes = [], asked = [], known = new WeakMap(), KIND = { size: "contain: size layout", "inline-size": "contain: layout", normal: "contain: none" };          // boxes: { at, name }. asked: { mark, name, ask }

/** The parts of a list of selectors. A comma in brackets belongs to its part. */
function parts(list) { let deep = 0; const out = [""]; for (const c of list) { deep += (c === "(") - (c === ")"); if (c === "," && !deep) out.push(""); else out[out.length - 1] += c; } return out.map(s => s.trim()); }

/** Does a question such as "(min-width: 440px) and (max-aspect-ratio: 6 / 5)" hold for a box of this size? */
function holds(ask, w, h) {
    let t = ask.replace(/\(\s*(min|max)-(width|height|aspect-ratio)\s*:\s*([\d.]+)(?:px)?\s*(?:\/\s*([\d.]+)\s*)?\)/g, (_, way, what, n, by = 1) => { const v = what === "width" ? w : what === "height" ? h : w / h; return +(way === "min" ? v >= n / by : v <= n / by); });
    for (let was; was !== t;) { was = t; t = t.replace(/\bnot\s+([01])/g, (_, a) => 1 - a).replace(/\b([01])\s+and\s+([01])\b/g, (_, a, b) => a & b).replace(/\b([01])\s+or\s+([01])\b/g, (_, a, b) => a | b).replace(/\(\s*([01])\s*\)/g, "$1"); }
    return t.trim() === "1";
}

/* :has(input:checked) becomes a question for the mark. The second half matches nothing and only gives the rule the weight it had. */
const held = [], step = /^[>+~]\s*/;
function holding(css) {
    for (let i; (i = css.indexOf(":has(")) >= 0;) {
        let end = i + 4, deep = 1; while (deep) { end++; deep += (css[end] === "(") - (css[end] === ")"); }
        const ask = css.slice(i + 5, end); let n = held.indexOf(ask); if (n < 0 && !css.slice(0, i).endsWith("selector(")) n = held.push(ask) - 1;
        css = `${css.slice(0, i)}:is(:where([data-has~="h${n}"]), ${parts(ask).map(s => s.replace(step, "") + ":not(*)").join(", ")})${css.slice(end + 1)}`;
    }
    return css;
}
const marked = new Set();
function mark() {
    const now = new Map(), put = (e, n) => { if (e) now.set(e, (now.get(e) ?? new Set()).add("h" + n)); };
    held.forEach((ask, n) => { for (const s of parts(ask)) for (const e of document.querySelectorAll(s.replace(step, ""))) {
        const how = s[0]; if (how === ">") put(e.parentElement, n); else if (how === "+") put(e.previousElementSibling, n); else for (let x = e, on = how === "~" ? "previousElementSibling" : "parentElement"; (x = x[on]);) put(x, n);
    } });
    for (const e of marked) if (!now.has(e)) { e.removeAttribute("data-has"); marked.delete(e); }
    for (const [e, all] of now) { const v = [...all].join(" "); if (e.getAttribute("data-has") !== v) e.setAttribute("data-has", v); marked.add(e); }
}

/* color-mix(in srgb, var(--cold) 34%, var(--field)) becomes a sum. For this each variable with a color gets its parts beside it: --cold-r, --cold-g and --cold-b. */
const RGB = ["r", "g", "b"], COLOR = "var\\(--[\\w-]+\\)|#(?:[\\da-f]{6}|[\\da-f]{3})";
const part = (color, i) => { const hex = color.slice(1); return color[0] === "v" ? color.replace(")", `-${RGB[i]})`) : parseInt(hex.length === 3 ? hex[i] + hex[i] : hex.slice(2 * i, 2 * i + 2), 16); };
const beside = (name, color) => RGB.map((k, i) => [`${name}-${k}`, part(color, i)]);
const mixed = css => css.replace(new RegExp(`(--[\\w-]+)\\s*:\\s*(${COLOR})\\s*(?=[;}])`, "gi"), (all, name, color) => [all, ...beside(name, color).map(p => p.join(": "))].join("; "))
    .replace(new RegExp(`color-mix\\(\\s*in srgb\\s*,\\s*(${COLOR})\\s+([\\d.]+%|calc\\((?:[^()]|\\([^()]*\\))*\\))\\s*,\\s*(${COLOR}|transparent)\\s*\\)`, "gi"), (_, a, share, b) => {
        const n = share.endsWith("%") ? parseFloat(share) / 100 : share.replace("100%", "1"); return b === "transparent" ? `rgba(${RGB.map((_, i) => part(a, i)).join(", ")}, ${n})` : `rgb(${RGB.map((_, i) => `calc(${part(a, i)} * ${n} + ${part(b, i)} * (1 - ${n}))`).join(", ")})`;
    });
if (!MIX) { const set = CSSStyleDeclaration.prototype.setProperty; CSSStyleDeclaration.prototype.setProperty = function (name, value, ...more) { set.call(this, name, value, ...more); if (name.startsWith("--") && new RegExp(`^(${COLOR})$`, "i").test(value)) for (const [n, v] of beside(name, String(value))) set.call(this, n, v, ...more); }; }

function changed(css) {
    if (!FULL) css = css.replace(/:fullscreen\b/g, ":-webkit-full-screen");
    if (!MIX) css = mixed(css);
    if (!HAS) css = holding(css);
    if (!HIGH) css = css.replace(/([\d.]+)[sdl]v(h|w|min|max)\b/g, "$1v$2");
    if (!CLIP) css = (/\boverflow-x\s*:\s*clip\b/.test(css) ? "body { overflow-x: hidden; }\n" : "") + css.replace(/\boverflow-x\s*:\s*clip\b\s*;?/g, "").replace(/(\boverflow\s*:[^;}]*)\bclip\b/g, "$1hidden");          // hidden on one side alone would make a box that scrolls, and nothing in it would stick to the window
    if (!SIZE) css = css.replace(/\bcontain\s*:([^;}]*)\binline-size\b([^;}]*)/g, (_, a, b) => "contain:" + ((a + b).trim() ? a + b : " none"));
    if (SIZE || !/\bcontainer\b|\bcontainer-type\b|\d+cq/.test(css)) return css;
    return ":root { --cqw: 1vw; --cqh: 1vh; }\n" + css.replace(/([^{};]+)\{([^{}]*)\}/g, (all, at, body) => {
        const q = body.match(/\bcontainer(?:-type)?\s*:\s*(?:([\w-]+)\s*\/\s*)?((?:inline-)?size|normal)\b/); if (!q) return all;
        boxes.push({ at: at.trim(), name: q[1] ?? body.match(/\bcontainer-name\s*:\s*([\w-]+)/)?.[1] }); return `${at}{${body.replace(/\bcontainer(?:-type)?\s*:[^;]*/, KIND[q[2]] + (q[2] !== "inline-size" || /\bmin-width\s*:/.test(body) ? "" : "; min-width: 0"))}}`;
    }).replace(/@container([^{]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, ask, rules) => {
        const mark = "q" + asked.length, name = ask.match(/^\s*(?!not\b)([\w-]+)/)?.[1]; asked.push({ mark, name, ask: name ? ask.replace(name, "") : ask });
        return rules.replace(/([^{}]+)\{/g, (_, at) => parts(at).map(s => s.replace(/(::[\w-]+)?$/, `:where([data-asked~="${mark}"] *)$1`)).join(", ") + " {");
    }).replace(/(-?[\d.]+)cq([wh])\b/g, "calc($1 * var(--cq$2))");
}

/* What a box gives at the moment, for a width and a height of its contents. */
function fit(b, w, h) {
    const { name } = known.get(b), is = getComputedStyle(b).contain, wide = /layout/.test(is), high = /size/.test(is), set = (n, on, v) => on ? b.style.setProperty(n, v / 100 + "px") : b.style.removeProperty(n);
    set("--cqw", wide, w); set("--cqh", high, h); b.dataset.asked = wide ? asked.filter(q => (!q.name || q.name === name) && holds(q.ask, w, high ? h : NaN)).map(q => q.mark).join(" ") : "";
}
const eye = SIZE ? null : new ResizeObserver(seen => { for (const { target, contentRect: r } of seen) fit(target, r.width, r.height); });
function find() {
    for (const q of boxes) for (const b of document.querySelectorAll(q.at)) if (!known.has(b)) {
        known.set(b, q); eye.observe(b); const s = getComputedStyle(b), px = (...n) => n.reduce((sum, k) => sum + parseFloat(s[k]), 0);          // a lab may measure before the observer has its turn
        fit(b, b.clientWidth - px("paddingLeft", "paddingRight"), b.clientHeight - px("paddingTop", "paddingBottom"));
    }
}

/* This waits for each sheet, so that a lab finds the page finished when its own code starts. The sheets come from the browser's store. */
function again(link) {
    const ask = new XMLHttpRequest(); ask.open("GET", link.href, false); try { ask.send(); } catch { return; } if (ask.status !== 200) return;
    const was = ask.responseText.replace(/\/\*[\s\S]*?\*\//g, ""), now = changed(was); if (now === was) return;
    const style = document.createElement("style"); style.media = link.media; style.textContent = now.replace(/url\((["']?)(?![a-z]+:|[/#])([^"')]+)\1\)/g, (_, q, at) => `url("${new URL(at, link.href)}")`); link.after(style); link.disabled = true;
}
if (!(HIGH && CLIP && SIZE && HAS && MIX && FULL)) {
    for (const link of document.querySelectorAll('link[rel="stylesheet"]')) again(link);
    const look = () => { if (boxes.length) find(); if (held.length) mark(); }, names = held.join().match(/\[[\w-]+/g) ?? [];
    if (boxes.length || held.length) { look(); new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "open", ...names.map(n => n.slice(1))] }); }
    if (held.length) for (const e of ["change", "input", "click", "keyup", "focusin", "focusout", "pointerover", "pointerout"]) addEventListener(e, mark, true);
}
