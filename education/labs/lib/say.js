/* Numbers and words. */

/* A number for the eye: a real minus sign, always the same count of decimals. */
export function fmt(v, digits = 2) {
    let s = Math.abs(+v).toFixed(digits);
    return (+v < 0 && +s !== 0 ? "\u2212" : "") + s;
}

/* The same with a comma after the thousands: 1,054.57. big is for amounts. A year, a port or a row of bits stays as it is, with fmt. */
export const commas = s => String(s).replace(/^(\u2212?)(\d{4,})/, (_, minus, n) => minus + n.replace(/\B(?=(\d{3})+$)/g, ","));
export const big = (v, digits = 2) => commas(fmt(v, digits));
export const isYear = q => q.plain ?? /\byear\b/i.test(q.name || "");       // an axis or a column that holds years

/* A number for the ear: "minus 0.80". */
export const spoken = (v, digits = 2) => fmt(v, digits).replace("\u2212", "minus ");

let box, wait = 0, next = "";
/* Tells a screen reader. Calls that come close together are joined to the last one, so a moving stick does not talk without end. */
export function say(text, soon = false) {
    if (!box) { box = document.createElement("div"); box.className = "vh"; box.setAttribute("role", "status"); document.body.append(box); }
    next = text; clearTimeout(wait);
    wait = setTimeout(() => {
        if (box.textContent !== next) { box.textContent = next; return; }
        box.textContent = ""; wait = setTimeout(() => { box.textContent = next; }, 60);      // the same words again are read again
    }, soon ? 60 : 450);
}

/* What a person typed as a number: 0.6, .6, 0,6, 3/5, a hyphen or a real minus sign. */
export function readNumber(s) {
    const t = String(s).trim().replace(/[\u2212\u2013]/g, "-").replace(",", ".");
    const f = t.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (f) return +f[2] ? f[1] / f[2] : NaN;
    return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN;
}

/* Reads a text aloud with a voice of the device itself. Voices that send the text to another company are left out. */
export const canRead = () => "speechSynthesis" in window && speechSynthesis.getVoices().some(v => v.localService && /^en/i.test(v.lang));
export function readAloud(text) {
    const v = speechSynthesis.getVoices().filter(q => q.localService && /^en/i.test(q.lang)), u = new SpeechSynthesisUtterance(text.replaceAll("\u2212", "minus "));
    u.voice = v.find(q => /^en[-_]US/i.test(q.lang)) || v[0]; if (!u.voice) return; u.rate = 0.92; speechSynthesis.cancel(); speechSynthesis.speak(u);
}

/* Numbers from somewhere else: a terminal, a spreadsheet, a file. Every line with numbers gives a row, words are left out.
   A comma stands between two columns, as in a file that a spreadsheet saves. With { thousands: true } the one in 15,312 belongs to its number.
   No pattern here looks behind itself: Safari before 16.4 rejects a whole file that has one, and no lab would start there. */
const grouped = l => l.replace(/(^|[^\d.,])(\d{1,3}(?:,\d{3})+)(?![\d,])/g, (_, a, n) => a + n.replaceAll(",", ""));
export const numbersIn = (text, { thousands = false } = {}) => String(text).split(/\r?\n/).map(l => [...(thousands ? grouped(l) : l).replace(/[\u2212\u2013]/g, "-").matchAll(/(?:^|[^\w.])(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)(?!\w)/gi)].map(m => Number(m[1]))).filter(r => r.length);
