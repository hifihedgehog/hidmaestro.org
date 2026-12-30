/* The numbers of the timer lab without a page: what the three measures are, which part of the axis is shown, how tries become
   columns of dots, and the two recordings of our PC. Node can import this file. */

import { summary } from "../lib/chart.js";
import { stream } from "../lib/practice.js";

/* The numbers of a set. low and high are the last tries inside the fences, which stand 1.5 interquartile ranges from the quartiles, and far
   is the count of the outliers outside of them.
   The percentile by nearest rank: the smallest try that at least p percent of all tries do not exceed. For 95 of 500 it is the
   475th in order. The median is the one that schools teach, halfway between the two in the middle when the count is even. */
export const rank = (n, p) => Math.max(1, Math.ceil(p * n / 100 - 1e-9)), order = list => [...list].sort((a, b) => a - b), percentile = (sorted, p) => sorted[rank(sorted.length, p) - 1];
export function measures(list) {
    const s = order(list), m = summary(s), fence = 1.5 * (m.q3 - m.q1) + 1e-9, near = s.filter(v => v >= m.q1 - fence && v <= m.q3 + fence);
    return { ...m, p95: percentile(s, 95), p99: percentile(s, 99), low: near[0], high: near.at(-1), far: s.length - near.length };
}

/* Which tries are left out: the five largest, the one that came at the beginning, or 2 percent at each end. The last one is the rule of a
   test lab, Gamepadla, for the buttons of controllers. Of 500 tries it takes the quickest ten and the slowest ten. */
export function left(list, what) {
    const slow = list.map((v, i) => i).sort((a, b) => list[b] - list[a] || b - a), k = Math.round(0.02 * list.length);
    return new Set(what === "first" ? [0] : what === "5" ? slow.slice(0, 5) : what === "ends" && k ? [...slow.slice(0, k), ...slow.slice(-k)] : []);
}

/* The next round number above or below: 1, 2 or 5 with zeros. */
const tidy = v => +v.toPrecision(9), ten = v => 10 ** Math.floor(Math.log10(v) + 1e-9);
export const up = v => { const e = ten(v); return tidy(e * [1, 2, 5, 10].find(q => q >= v / e - 1e-6)); };
export const down = v => { const e = ten(v); return tidy(e * [5, 2, 1].find(q => q <= v / e + 1e-6)); };

/* The part of the axis that is shown, for one or two sets, and how wide a column is. px and high: how many pixels there are for it.
   finest: the narrowest column that says something. width: what the student set, if anything.
     ""     from 0 to the 99th percentile. The rest waits beside the axis
     close  what lies inside the fences. The outliers of a single set stand beside the axis, also when its last column has room for one
     all    from 0 to the slowest
   Freedman and Diaconis propose a width of two boxes divided by the cube root of the count. Here it is made round, and it grows until
   the tallest column has dots that an eye can see. */
export function reach(sets, view, px, high, finest, width = 0) {
    const m = sets.map(measures), most = f => Math.max(...m.map(f)), least = f => Math.min(...m.map(f)), box = q => q.q3 - q.q1, all = sets.flat();
    let a = 0, z = most(q => view === "all" ? q.max : q.p99);
    if (view === "close") { a = Math.max(least(q => q.min), least(q => q.q1 - 1.5 * box(q))); z = Math.min(most(q => q.max), most(q => q.q3 + 1.5 * box(q))); }
    const fences = view === "close" && m.length === 1 ? [m[0].low, m[0].high] : [], span = Math.max(z - a, finest), low = up(Math.max(finest, 3 * span / px)), good = least(q => 2 * box(q) / Math.cbrt(q.n)) || span / 30, at = w => frame(all, Math.floor(a / w + 1e-6) * w, (Math.floor(z / w + 1e-6) + 1) * w, w, low, ...fences);
    if (width >= low - 1e-9 && width <= 20 * low + 1e-9) return at(width);
    let r = at(Math.max(low, up(6 * span / px), view === "close" ? down(good) : up(good)));
    while (r.w < 10 * low && fit(tallest(sets, r), wide(r, px), high).d < SMALL) r = at(up(r.w * 1.01));
    return r;
}
const SMALL = 2, tenth = v => v - 1e-9, frame = (all, a, z, w, low, from = -Infinity, to = Infinity) => { const r = { min: tidy(a), max: tidy(z), w, low, from, to }, k = all.map(v => column(v, r)); return { ...r, under: k.includes("under"), over: k.includes("over") }; };
/* While a browser is measured, nobody knows how far it will reach. The axis begins with 10 and grows when a tenth of the tries lies beyond. */
export const growing = (list, finest) => { const p = list.length ? percentile(order(list), 90) : 0, z = [10, 20, 50, 100, 200, 500, 1000].find(q => p < q) ?? 5000; return frame(list, 0, z, Math.max(finest, z / 50), 0); };

/* The column a try falls into, counted from 0. "under" and "over" are the places beside the axis. */
export const column = (v, r) => v < Math.max(tenth(r.min), r.from ?? -Infinity) ? "under" : v >= tenth(r.max) || v > (r.to ?? Infinity) ? "over" : Math.floor((v - r.min) / r.w + 1e-6);
export function tallest(sets, r) { let most = 1; for (const s of sets) { const c = []; for (const v of s) { const k = column(v, r); if (typeof k === "number") most = Math.max(most, c[k] = (c[k] ?? 0) + 1); } } return most; }
export const wide = (r, px) => 0.96 * px * r.w / (r.max - r.min);

/* How large a dot can be, and how many stand side by side, so that the tallest column still fits. */
export function fit(most, wide, high, largest = 13) {
    let best = { d: 0, m: 1 }; for (let m = 1; m <= 60; m++) { const d = Math.min(largest, wide / m, high / Math.ceil(most / m)); if (d > best.d + 1e-6) best = { d, m }; } return best;
}

/* Labels in a row that don't touch, each as near to its own place as its neighbors allow. items: [{ at, wide }] from left to right. */
export function spread(items, from, to, gap = 12) {
    const groups = []; let sum = 0;
    for (const q of items) { groups.push({ n: 1, at: q.at - q.wide / 2 - sum }); sum += q.wide + gap; while (groups.length > 1 && groups.at(-2).at > groups.at(-1).at) { const b = groups.pop(), a = groups.pop(); groups.push({ n: a.n + b.n, at: (a.at * a.n + b.at * b.n) / (a.n + b.n) }); } }
    const o = groups.flatMap(g => Array(g.n).fill(Math.max(from, Math.min(to - sum + gap, g.at)))); sum = 0;
    return items.map((q, i) => { const x = o[i] + sum + q.wide / 2; sum += q.wide + gap; return x; });
}

/* One second of a game that shows 60 pictures and rests once before each of them. The word decides which 60 tries come. */
export const FRAME = 1000 / 60, second = (list, word) => { const r = stream("second " + word); return Array.from({ length: 60 }, () => list[Math.floor(r() * list.length)]); };

/* Our PC on December 29, 2026: what C09-timer.cs printed in milliseconds and C09-call.cs in microseconds, 500 tries each, in the order they came. */
export const PC = {
    wait: [
        1.317, 12.878, 15.739, 17.179, 12.684, 14.798, 15.389, 15.425, 15.939, 15.373, 15.428, 15.971, 15.892, 15.431, 15.47, 16.068, 15.734, 14.871, 15.886,
        15.967, 15.597, 15.726, 15.428, 15.426, 16.637, 15.423, 15.984, 15.081, 15.626, 14.69, 14.84, 15.835, 15.854, 15.042, 14.752, 14.878, 14.879, 15.417,
        15.31, 16.078, 15.75, 16.43, 15.116, 15.98, 15.216, 15.061, 15.427, 15.382, 15.206, 15.319, 15.394, 15.933, 15.948, 15.925, 15.922, 16.018, 15.832,
        15.088, 14.887, 15.468, 15.237, 14.851, 15.788, 15.521, 15.474, 15.433, 15.421, 15.395, 15.943, 16.174, 15.877, 15.845, 15.382, 15.997, 15.912,
        14.895, 15.325, 15.971, 16.006, 16.214, 15.664, 14.967, 15.384, 15.96, 15.963, 14.928, 15.57, 16.848, 14.961, 15.319, 13.536, 15.947, 15.856, 15.093,
        15.375, 15.107, 15.997, 15.107, 15.352, 15.212, 14.885, 15.997, 15.416, 15.949, 15.182, 15.589, 16.17, 14.612, 15.489, 14.992, 15.486, 17.927,
        13.434, 15.963, 15.989, 15.578, 14.955, 16.042, 16.674, 14.724, 15.378, 16.038, 15.986, 15.971, 15.693, 16.096, 17.457, 11.69, 15.099, 15.829,
        15.921, 14.981, 15.962, 15.499, 15.57, 15.441, 15.085, 15.413, 16.172, 14.569, 17.73, 13.53, 14.403, 15.491, 16.419, 15.074, 15.286, 15.532, 16.283,
        15.451, 15.66, 14.904, 16.006, 15.391, 15.093, 15.12, 15.168, 15.466, 15.042, 14.847, 15.538, 15.904, 16.347, 16.074, 14.97, 15.685, 16.193, 17.206,
        13.986, 18.297, 16.763, 16.313, 11.469, 16.772, 14.056, 15.868, 15.065, 15.04, 15.618, 16.179, 15.839, 15.014, 15.719, 16.13, 15.844, 15.39, 15.986,
        14.957, 16.213, 15.03, 15.58, 15.944, 17.145, 14.428, 15.233, 15.949, 16.12, 14.97, 16.065, 15.514, 15.095, 15.846, 15.175, 14.912, 15.218, 15.468,
        15.064, 15.279, 16.01, 16.93, 13.937, 15.484, 16.05, 15.128, 15.805, 16.105, 15.813, 16.46, 15.083, 15.974, 15.439, 15.296, 16.227, 24.183, 6.939,
        15.885, 15.07, 14.323, 15.795, 18.725, 12.047, 16.957, 14.361, 15.558, 15.329, 14.87, 15.911, 15.034, 15.149, 15.481, 15.472, 16.134, 15.88, 16.159,
        15.787, 15.922, 14.924, 15.817, 14.984, 15.924, 15.555, 15.867, 15.098, 15.221, 15.499, 16.052, 15.38, 14.83, 15.028, 14.966, 14.857, 15.101, 15.85,
        15.469, 15.191, 15.916, 15.923, 15.493, 16.209, 14.899, 16.063, 15.518, 15.285, 15.029, 16.035, 15.693, 15.005, 15.245, 15.341, 15.668, 15.374,
        16.407, 18.656, 12.075, 15.072, 15.557, 15.878, 14.964, 15.95, 15.062, 15.239, 15.364, 15.978, 15.512, 15.888, 15.84, 16.328, 15.374, 14.945, 15.934,
        15.302, 15.666, 15.524, 14.823, 15.476, 16.017, 15.16, 16.843, 14.15, 15.479, 14.982, 15.699, 15.76, 14.889, 14.932, 14.996, 15.526, 16.007, 15.562,
        15.282, 15.827, 16.645, 15.205, 14.809, 14.975, 14.915, 14.987, 15.457, 16.211, 14.652, 15.845, 14.824, 15.495, 15.996, 15.696, 15.32, 15.35, 16.141,
        15.809, 15.126, 15.915, 15.091, 16.196, 14.942, 15.293, 15.14, 14.8, 15.278, 15.958, 14.873, 14.801, 15.003, 15.616, 15.67, 15.155, 15.417, 15.873,
        15.687, 15.367, 15.854, 14.946, 16.465, 15.696, 14.742, 15.127, 15.227, 15.577, 15.34, 15.749, 15.347, 15.653, 15.339, 16.281, 14.498, 15.572,
        15.904, 16.145, 14.562, 16.045, 14.913, 16.002, 15.025, 15.452, 16.176, 15.916, 15.481, 14.868, 15.095, 16.224, 15.285, 14.932, 14.984, 15.039,
        15.193, 16.029, 15.379, 15.58, 15.032, 14.96, 16.001, 15.352, 15.572, 14.528, 15.931, 15.827, 15.263, 15.384, 15.786, 15.94, 15.664, 15.814, 14.86,
        15.685, 15.342, 15.049, 16.371, 14.558, 15.438, 14.973, 15.607, 14.918, 15.011, 16.742, 14.588, 15.205, 15.434, 15.58, 15.389, 15.482, 15.997,
        16.614, 14.632, 14.568, 15.655, 15.331, 14.741, 15.512, 15.943, 15.958, 15.317, 16.294, 14.621, 16.111, 15.144, 15.199, 15.548, 15.112, 18.71,
        10.959, 14.818, 14.932, 15.651, 15.494, 14.667, 14.884, 16.224, 16.372, 16.414, 15.171, 13.912, 15.124, 23.119, 9.787, 15.938, 15.07, 12.346, 15.826,
        16.339, 15.712, 14.857, 15.923, 15.022, 15.847, 15.302, 15.793, 15.394, 15.993, 15.365, 15.536, 15.401, 22.897, 10.407, 14.806, 14.117, 14.803,
        16.791, 14.312, 15.028, 15.098, 15.332, 15.652, 15.817, 14.236, 15.939, 15.992, 22.098, 8.815, 15.601, 15.658, 15.282
    ],
    call: [
        615, 108.7, 110, 154.7, 87, 94.8, 90.8, 103.9, 84.3, 113.7, 128, 87.2, 124, 94.2, 80.6, 84, 188, 87.4, 106.7, 101.7, 85, 64.4, 96.1, 60.2, 75, 72.3,
        65.2, 120.5, 70.8, 78.1, 68, 52.9, 53.7, 63, 45.3, 30, 46.6, 45.6, 45.2, 42.9, 48.9, 42.5, 49.1, 52.3, 59.4, 43.6, 45.9, 47.7, 48.1, 44.1, 51.1,
        41.8, 52.1, 54.1, 44.7, 58.1, 45.4, 65.9, 41.3, 42, 42.8, 48, 23.1, 35, 29.9, 43.4, 28, 27.7, 31.4, 30.2, 26.5, 29.5, 30.8, 29.6, 35.9, 36.9, 48.2,
        32.3, 29, 33.3, 42, 31, 35.8, 31.7, 37.8, 27.5, 26, 51.6, 40.1, 28.9, 31.8, 38.1, 27, 34.5, 36.6, 37, 31.4, 30.6, 38.8, 29.3, 37.1, 34.5, 31.7, 32.2,
        35.7, 35.2, 32.5, 32.4, 29.2, 39.5, 29.6, 30.1, 29.8, 33.6, 38.4, 31.4, 33.6, 28.1, 30, 26.3, 44.2, 33, 35.4, 44, 31.5, 29.3, 29.5, 33.4, 32.2, 36.1,
        30.3, 31.6, 41.3, 32.3, 38.1, 37.6, 32.6, 27.7, 33.6, 31.6, 29.4, 34.6, 30.3, 39.3, 29.6, 34.6, 35.3, 32.5, 32, 37.5, 29.1, 31.5, 33.9, 26.4, 41.4,
        39.2, 27.9, 30.2, 33.1, 35.7, 30.8, 34.1, 32.5, 36, 25.2, 47.5, 43.5, 30.7, 28.1, 39.2, 34, 30.2, 37.1, 33.5, 41.6, 33.3, 56.3, 36.5, 30.9, 34.7,
        26.5, 30, 38.2, 35, 29.3, 31.8, 27.5, 42.1, 38, 33.4, 29.2, 36, 30.3, 29.6, 33, 34.5, 33.3, 32.7, 51, 32.7, 31.8, 30.4, 35.9, 38.3, 30.9, 35.4, 27.2,
        33.3, 33.8, 41.8, 32.5, 33.8, 30.5, 30.3, 25.3, 38.4, 29, 37.4, 36.7, 33.8, 40.9, 35.7, 33.8, 37.1, 28.6, 33, 32.6, 30.9, 29.2, 35.9, 30.9, 39.2,
        35.7, 32.1, 29, 34.1, 25.7, 29.8, 25.2, 27.1, 28.3, 30.5, 32.6, 43.1, 30, 40.9, 33.7, 31.8, 31.7, 32.6, 30.5, 34.2, 30, 30.8, 43.7, 31.9, 34, 30.2,
        30.7, 31.2, 36, 34, 43.4, 31.9, 37.8, 51.7, 33.3, 29.3, 30.3, 36.5, 30.4, 39.6, 31, 31.9, 31.2, 28.6, 45.8, 27.9, 27.8, 28.8, 33.6, 31.1, 33.7, 30.4,
        28.7, 32, 26.7, 39.5, 38.3, 33.8, 27.8, 27.6, 29.2, 26.3, 28.7, 29.5, 32.4, 26.9, 44.5, 32.7, 31.3, 29, 51.8, 25.3, 33.2, 41.1, 38.6, 29.5, 29, 42.3,
        40, 34.9, 31.5, 36.5, 26.2, 31.3, 30.3, 37, 30.4, 63.8, 43.4, 27.1, 33.5, 36.6, 32.3, 41.6, 26.1, 33.2, 35.6, 34.5, 46, 47.6, 28.2, 31.5, 36.5, 35.4,
        31.2, 34.7, 28.3, 35.1, 28.9, 28, 27.3, 31.2, 32.6, 33, 31.5, 29.6, 107.5, 28.3, 34, 36, 32.4, 50.3, 31.1, 43.2, 29.2, 37.4, 41.4, 27.8, 35.8, 31.8,
        29.6, 30.4, 43.3, 28.2, 35.9, 31.6, 36.6, 29.8, 40.6, 31.4, 41.9, 25.9, 40.5, 45.2, 34.8, 32.5, 35.7, 36.8, 33.6, 28.1, 37.7, 29, 25.7, 43.3, 142,
        46.7, 44.2, 164.4, 29.8, 30, 36.1, 28.4, 32.5, 30.1, 31, 27, 42.3, 31.2, 29.3, 33, 31.1, 31.9, 30.6, 35.2, 29.9, 31.3, 27.4, 46, 29.2, 33, 33.8,
        35.5, 30.1, 31.6, 34.1, 30.6, 33, 28.4, 43.5, 25.5, 23.5, 29, 36.8, 30.8, 40.5, 34.1, 37, 30.8, 31.6, 40.5, 26.5, 38.5, 22.6, 24.4, 33.7, 35.4, 36.3,
        33.6, 34.1, 32.4, 46, 28.6, 33.9, 40.2, 34.2, 34.7, 34.2, 30, 38.2, 32.9, 36.7, 45.4, 31.3, 30.8, 31.7, 34, 36.8, 34.5, 32.3, 33.8, 31.1, 35.4, 47,
        37, 33.2, 31.6, 34.5, 34.4, 31.3, 35.3, 32.5, 35.5, 33.9, 52.7, 37.8, 40.8, 39.8, 42.1, 38.3, 47.8, 28.3, 32.8, 36.7, 36.2, 33.5, 45.6, 38.7, 34.6,
        29, 32.6, 39.3, 34.2, 30.2, 36.7, 35.3, 31.6, 43.7, 35.6
    ],
};
