/* Keys for a program that reads them. The keyboard reaches it from everywhere on the page, and a row of the keys it looks for
   stands over the output, for a tablet and for a mouse. */

/* The name in the browser, the one in C#, the character, the number of the key, what stands on it, how it is read aloud. */
const KEYS = [
    ["Enter", "Enter", 13, 13], ["Escape", "Escape", 27, 27, "Esc", "Escape"], ["Backspace", "Backspace", 8, 8], [" ", "Spacebar", 32, 32, "Space"], ["Delete", "Delete", 0, 46], ["Insert", "Insert", 0, 45],
    ["ArrowLeft", "LeftArrow", 0, 37, "\u2190", "Left arrow"], ["ArrowUp", "UpArrow", 0, 38, "\u2191", "Up arrow"], ["ArrowRight", "RightArrow", 0, 39, "\u2192", "Right arrow"], ["ArrowDown", "DownArrow", 0, 40, "\u2193", "Down arrow"],
    ["Home", "Home", 0, 36], ["End", "End", 0, 35], ["PageUp", "PageUp", 0, 33, "Page up"], ["PageDown", "PageDown", 0, 34, "Page down"],
];
/* Which key a sign stands on, on a keyboard of the United States. */
const SIGNS = { 48: ")", 49: "!", 50: "@", 51: "#", 52: "$", 53: "%", 54: "^", 55: "&", 56: "*", 57: "(", 186: ";:", 187: "=+", 188: ",<", 189: "-_", 190: ".>", 191: "/?", 192: "`~", 219: "[{", 220: "\\|", 221: "]}", 222: "'\"" };

/** A key as the program gets it, or null for one that stays with the browser, such as Tab. */
export function pressed(k) {
    const row = KEYS.find(r => r[0] === k); if (row) return { ch: row[2], key: row[3] }; if (k.length !== 1) return null;
    return { ch: k.charCodeAt(0), key: /[a-z0-9]/i.test(k) ? k.toUpperCase().charCodeAt(0) : +(Object.keys(SIGNS).find(n => SIGNS[n].includes(k)) ?? 0) };
}

/** The keys that a program looks for, in the order of its text. Null if it reads no key at all. */
export function keysIn(text) {
    const t = text.replace(/('(?:\\.|[^'\\])')|\/\*[\s\S]*?\*\/|\/\/.*|"(?:\\.|[^"\\\n])*"/g, (all, c) => c ?? " "), out = [], add = (k, name) => { if (out.length < 14 && !out.some(q => q.k === k)) { const r = KEYS.find(r => r[0] === k); out.push({ k, name: r?.[4] ?? r?.[1] ?? name, say: r?.[5] ?? r?.[4] ?? r?.[1] ?? name }); } };
    if (!/\b(?:Console\.(?:ReadKey|KeyAvailable)|Switch\.Pressed)\b/.test(t)) return null;
    for (const m of t.matchAll(/'(\\.|[^'\\])'|\bConsoleKey\.(\w+)/g)) {
        if (m[2]) { const r = KEYS.find(r => r[1] === m[2]), d = /^(?:D|NumPad)(\d)$/.exec(m[2]); if (r) add(r[0]); else if (d) add(d[1], d[1]); else if (/^[A-Z]$/.test(m[2])) add(m[2].toLowerCase(), m[2]); continue; }
        if (/\b(?:Split|PadLeft|PadRight|Trim\w*|Join|Replace|string|IndexOf|Write\w*)\s*\([^()]*$/.test(t.slice(Math.max(0, m.index - 80), m.index))) continue;      // a character that isn't a key
        const c = m[1].length === 1 ? m[1] : { r: "Enter", b: "Backspace", "'": "'", "\\": "\\" }[m[1][1]]; if (c) add(c, c);
    }
    return out.length ? out : /Switch\.Pressed/.test(t) ? [{ k: " ", name: "Space", say: "Space" }] : [{ k: "Enter", name: "Any key", say: "Any key", any: true }];
}
