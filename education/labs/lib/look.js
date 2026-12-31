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

/* Paper gets the light look, also when the screen is dark. */
let before = null, printing = false;
globalThis.addEventListener?.("beforeprint", () => {
    printing = true;
    const stage = document.querySelector(".stage")?.getBoundingClientRect();
    if (stage?.height) document.documentElement.style.setProperty("--shape", `${Math.round(stage.width)} / ${Math.round(stage.height)}`);
    before = document.documentElement.dataset.look ?? null;
    document.documentElement.dataset.look = "light"; now = null;
    for (const fn of heard) (fn.now ?? fn)();
});
globalThis.addEventListener?.("afterprint", () => {
    printing = false;
    if (before === null) delete document.documentElement.dataset.look; else document.documentElement.dataset.look = before;
    now = null;
    for (const fn of heard) fn();
});

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* A canvas that is sharp on every screen and draws again when its size or the look changes. */
export function sharpCanvas(root, draw) {
    let c = document.createElement("canvas"), g = c.getContext("2d");
    c.setAttribute("aria-hidden", "true"); root.append(c);
    let w = 0, h = 0, due = 0;
    const paint = fresh => {
        due = 0; if (!w || !h || printing && fresh !== true) return; const k = devicePixelRatio || 1;
        if (fresh === true) { const n = c.cloneNode(); c.replaceWith(n); c = n; g = c.getContext("2d"); }      // on paper a canvas that was cleared, in whatever way, also wipes what lies below it
        g.setTransform(k, 0, 0, k, 0, 0); if (fresh !== true) g.clearRect(0, 0, w, h); draw(g, w, h);
    };
    const ask = () => { due ||= requestAnimationFrame(paint); };
    new ResizeObserver(() => {
        if (printing) return;       // a canvas that changes its size now would be empty on paper
        const b = root.getBoundingClientRect(), k = devicePixelRatio || 1;
        w = b.width; h = b.height; c.width = Math.round(w * k); c.height = Math.round(h * k); paint();
    }).observe(root);
    ask.now = () => paint(true);            // for paper, where no next frame comes
    onLook(ask);
    return ask;
}
