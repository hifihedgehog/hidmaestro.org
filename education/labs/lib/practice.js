/* Practice controllers. Real sticks have a character: a rim that is not round, a center that is a little off, a last
   digit that never stands still. These have one too, always the same, so a class without controllers measures
   something real and the answer key knows what they find.

   The person moves the controller on the screen, and the practice controller reports what a stick like that would. */

/* A steady stream of numbers from a word: the same word, the same stream. */
export function stream(word) {
    let h = 1779033703 ^ word.length;
    for (let i = 0; i < word.length; i++) { h = Math.imul(h ^ word.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* A number from the bell curve with the middle 0 and the standard deviation 1. */
export const bell = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/* How far the rim is from the center in a direction. n 2 is a circle, a larger n a square with round corners. */
export const rimAt = (angle, n = 2) => (Math.abs(Math.cos(angle)) ** n + Math.abs(Math.sin(angle)) ** n) ** (-1 / n);

const clip = v => Math.max(-1, Math.min(1, v));

export class Practice {
    /* rim: 2 is a circle. off: where the stick rests. noise: standard deviation of the reading. bits: steps of the
       measurement. rate: new readings in a second. settle: how far apart the resting places are after one push and
       the next (standard deviation), because a spring never brings a stick back to quite the same spot. */
    constructor(id, name, { rim = 2, off = [0, 0], noise = 0, bits = 16, rate = 250, settle = 0 } = {}) {
        Object.assign(this, { id, name, rim, off: [...off], noise, bits, rate, settle, home: off, out: false });
        this.r = stream("practice " + id); this.last = [0, 0]; this.at = -1e9;
    }

    step(v) { const n = 2 ** this.bits; return clip((Math.round((clip(v) + 1) / 2 * (n - 1)) / (n - 1)) * 2 - 1); }

    one(x, y) {
        const d = Math.hypot(x, y), k = d ? rimAt(Math.atan2(y, x), this.rim) : 1, free = 1 - Math.min(1, d);
        const n = () => this.noise ? bell(this.r) * this.noise : 0;
        return [this.step(x * k + this.off[0] * free + n()), this.step(y * k + this.off[1] * free + n())];
    }

    read(s, now) {
        const far = Math.hypot(s.lx, s.ly) > 0.5;
        if (this.out && !far) this.off = this.home.map(v => v + bell(this.r) * this.settle);
        this.out = far;
        if (now - this.at >= 1000 / this.rate) { this.last = [...this.one(s.lx, s.ly), ...this.one(s.rx, s.ry)]; this.at = now; }
        [s.lx, s.ly, s.rx, s.ry] = this.last;
        return s;
    }
}

/* The four practice controllers that every lab offers, each with the same character everywhere. A is like new, B has a rim
   that bulges, C rests beside the middle, D is worn out. */
export const practiceSet = () => [
    new Practice("A", "Practice controller A", { rim: 2, off: [0.012, -0.008], noise: 0.001, settle: 0.002 }),
    new Practice("B", "Practice controller B", { rim: 5, off: [-0.006, 0.01], noise: 0.002, settle: 0.003 }),
    new Practice("C", "Practice controller C", { rim: 3, off: [0.04, -0.025], noise: 0.006, settle: 0.006 }),
    new Practice("D", "Practice controller D", { rim: 2.4, off: [-0.09, 0.06], noise: 0.018, settle: 0.02 }),
];
