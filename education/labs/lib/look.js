/* The colors of the drawings, read from the page's style sheet, so that a canvas follows the dark and the light look. */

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

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* A canvas that is sharp on every screen and draws again when its size or the look changes. */
export function sharpCanvas(root, draw) {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.setAttribute("aria-hidden", "true"); root.append(c);
    let w = 0, h = 0, due = 0;
    const paint = () => { due = 0; if (w && h) { const k = devicePixelRatio || 1; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h); } };
    const ask = () => { due ||= requestAnimationFrame(paint); };
    new ResizeObserver(() => {
        const b = root.getBoundingClientRect(), k = devicePixelRatio || 1;
        w = b.width; h = b.height; c.width = Math.round(w * k); c.height = Math.round(h * k); paint();
    }).observe(root);
    onLook(ask);
    return ask;
}
