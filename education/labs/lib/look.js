/* The colors of the drawings, read from the page's style sheet, so that a canvas follows the dark and the light look. */

import "./older.js";          // first of all, because every lab loads this file

let now = null;
const heard = new Set();
const VARS = { ground: "--ground", field: "--field", line: "--line-soft", line2: "--line", axis: "--axis", text: "--text-1", text2: "--text-2", text3: "--text-3", ember: "--ember", emberText: "--ember-text", cold: "--cold", coldText: "--cold-text", good: "--good" };

export function colors() {
    if (!now) { const s = getComputedStyle(document.documentElement); now = Object.fromEntries(Object.entries(VARS).map(([k, v]) => [k, s.getPropertyValue(v).trim()])); }
    return now;
}

export const onLook = fn => { heard.add(fn); return () => heard.delete(fn); };
export const look = () => document.documentElement.dataset.look || "dark";

export function setLook(name) {
    document.documentElement.dataset.look = name; now = null;
    for (const fn of heard) fn();
}

/* Paper gets the light look, also when the screen is dark. The frame keeps the size and the rules that it has on the screen, so that a drawing and the marks on it stay together. It gets smaller as a whole. */
let before = null, printing = false, held = [];
function* rulesOf(list) { for (const r of list) { yield r; const inside = r.styleSheet?.cssRules ?? r.cssRules; if (inside) yield* rulesOf(inside); } }
function hold() {
    for (const sheet of document.styleSheets) {
        let list; try { list = sheet.cssRules; } catch { continue; }
        for (const { media } of rulesOf(list)) {
            const t = media?.mediaText ?? ""; if (!/width|height|orientation|aspect/.test(t) || /print|screen/.test(t)) continue;
            held.push([media, t]); media.mediaText = matchMedia(t).matches ? "all" : "not all";
        }
    }
}
globalThis.addEventListener?.("beforeprint", () => {
    if (printing) return; printing = true;
    const { width: w, height: h } = document.querySelector(".stage")?.getBoundingClientRect() ?? {};
    if (h) {
        const s = document.documentElement.style;
        s.setProperty("--vw", `${innerWidth / 100}px`); s.setProperty("--vh", `${innerHeight / 100}px`); s.setProperty("--lvh", `${innerHeight / 100}px`); s.setProperty("--paper-w", `${w}px`); s.setProperty("--paper-h", `${h}px`);
        s.setProperty("--paper-tall", Math.min(1.5, 700 / w, 850 / h)); s.setProperty("--paper-flat", Math.min(1.5, 900 / w, 610 / h));      // what fits on a sheet of Letter or A4, upright and on its side
        hold();
    }
    before = document.documentElement.dataset.look ?? null;
    document.documentElement.dataset.look = "light"; now = null;
    for (const fn of heard) (fn.now ?? fn)();
});
globalThis.addEventListener?.("afterprint", () => {
    printing = false;
    for (const [media, t] of held) media.mediaText = t; held = [];
    for (const v of ["--vw", "--vh", "--lvh"]) document.documentElement.style.removeProperty(v);
    if (before === null) delete document.documentElement.dataset.look; else document.documentElement.dataset.look = before;
    now = null;
    for (const fn of heard) fn();
});

/* matchMedia for a layout that a program builds. A sheet of paper counts as a narrow window, but the lab keeps the layout of its screen on it. */
export function screenIs(query) {
    const q = matchMedia(query), heard = new Set(); let now = q.matches;
    const see = () => { if (printing || q.matches === now) return; now = q.matches; for (const fn of [...heard]) fn(); };
    q.addEventListener("change", see); addEventListener("afterprint", () => setTimeout(see));
    return { get matches() { return now; }, addEventListener(_, fn) { heard.add(fn); }, removeEventListener(_, fn) { heard.delete(fn); } };
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* An iPhone zooms in when someone taps a field with letters under 16 px, and the page then hangs over the edge of the screen. This holds the size while the field opens. Two fingers still zoom. */
if (/iPhone|iPod/.test(globalThis.navigator?.userAgent)) {
    const meta = document.querySelector("meta[name=viewport]"), plain = meta?.content; let end = 0;
    const hold = e => { if (!meta || !e.target.closest?.("input, select, textarea")) return; meta.content = `${plain}, maximum-scale=1`; clearTimeout(end); end = setTimeout(() => { meta.content = plain; }, 1000); };
    for (const kind of ["touchstart", "touchend", "focusin"]) addEventListener(kind, hold, { capture: true, passive: true });
}

/* Paper shows more than a screen, 300 dots to an inch. Edge and Chrome print the lines of a drawing, other browsers its dots. */
function finer(c, w, h) {
    const s = getComputedStyle(document.documentElement), z = c.closest(".stage") ? Math.max(s.getPropertyValue("--paper-tall"), s.getPropertyValue("--paper-flat")) || 1 : 1;
    return Math.max(devicePixelRatio || 1, Math.min(3.2 * z, Math.sqrt(8e6 / (w * h))));
}

/* A canvas that is sharp on every screen and draws again when its size or the look changes. */
export function sharpCanvas(root, draw) {
    let c = document.createElement("canvas"), g = c.getContext("2d");
    c.setAttribute("aria-hidden", "true"); root.append(c);
    let w = 0, h = 0, due = 0;
    const paint = fresh => {
        due = 0; if (!w || !h || printing && fresh !== true) return; const k = fresh === true ? finer(c, w, h) : devicePixelRatio || 1, W = Math.round(w * k), H = Math.round(h * k);
        if (fresh === true) { const n = c.cloneNode(); n.width = W; n.height = H; c.replaceWith(n); c = n; g = c.getContext("2d"); }      // on paper a canvas that was cleared, in whatever way, also wipes what lies below it
        else if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
        g.setTransform(k, 0, 0, k, 0, 0); if (fresh !== true) g.clearRect(0, 0, w, h); draw(g, w, h);
    };
    const ask = () => { due ||= requestAnimationFrame(paint); };
    new ResizeObserver(() => {
        if (printing) return;       // a canvas that changes its size now would be empty on paper
        const b = root.getBoundingClientRect(); w = b.width; h = b.height; paint();
    }).observe(root);
    ask.now = () => paint(true);            // for paper, where no next frame comes
    onLook(ask);
    return ask;
}
