/* The buttons of a controller as small drawings, and their names in the program and in the page. */

const NS = "http://www.w3.org/2000/svg";
const LINES = {
    a: '<path d="M6 6l12 12M18 6L6 18"/>', b: '<circle cx="12" cy="12" r="7"/>', x: '<rect x="5.5" y="5.5" width="13" height="13" rx="1.5"/>', y: '<path d="M12 5l7.5 13h-15z"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>', right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};
const LETTERS = { lb: "L1", rb: "R1", lt: "L2", rt: "R2", ls: "L3", rs: "R3", back: "SH", start: "OP" };

/** The names the program uses, in the order of C#'s enum Button, and the names of the page's own list. */
export const KEYS = [["Cross", "a"], ["Circle", "b"], ["Square", "x"], ["Triangle", "y"], ["Up", "up"], ["Down", "down"], ["Left", "left"], ["Right", "right"], ["L1", "lb"], ["R1", "rb"], ["L2", "lt"], ["R2", "rt"], ["L3", "ls"], ["R3", "rs"], ["Share", "back"], ["Options", "start"]];
export const NAME = Object.fromEntries(KEYS.map(([n, k]) => [k, n]));
export const keyOf = name => KEYS.find(([n]) => n.toLowerCase() === String(name).trim().toLowerCase())?.[1] ?? null;

export function glyph(k, size = 24) {
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size); s.setAttribute("height", size); s.setAttribute("class", "glyph"); s.setAttribute("role", "img"); s.setAttribute("aria-label", NAME[k] ?? k);
    s.innerHTML = LINES[k] ?? `<text x="12" y="12.5" text-anchor="middle" dominant-baseline="central">${LETTERS[k] ?? "?"}</text>`; return s;
}
