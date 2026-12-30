// The questions of C09, "How Long Is a Millisecond?". A question about measured times takes a stretch of our own recording, 500 calls
// of one line in the order they came, and a question about a program runs it in the C# of the lab. The other numbers are examples.
import { runAll } from "../code/lab.mjs";
import { histogram, boxes, five, round, text } from "./lib.mjs";

/** How long each of 500 calls of `pad.Stick(x, 0);` took on our PC, in microseconds. */
const CALLS = `
615.0 108.7 110.0 154.7 87.0 94.8 90.8 103.9 84.3 113.7 128.0 87.2 124.0 94.2 80.6 84.0 188.0 87.4 106.7 101.7 85.0 64.4 96.1 60.2 75.0 72.3 65.2
120.5 70.8 78.1 68.0 52.9 53.7 63.0 45.3 30.0 46.6 45.6 45.2 42.9 48.9 42.5 49.1 52.3 59.4 43.6 45.9 47.7 48.1 44.1 51.1 41.8 52.1 54.1 44.7 58.1
45.4 65.9 41.3 42.0 42.8 48.0 23.1 35.0 29.9 43.4 28.0 27.7 31.4 30.2 26.5 29.5 30.8 29.6 35.9 36.9 48.2 32.3 29.0 33.3 42.0 31.0 35.8 31.7 37.8
27.5 26.0 51.6 40.1 28.9 31.8 38.1 27.0 34.5 36.6 37.0 31.4 30.6 38.8 29.3 37.1 34.5 31.7 32.2 35.7 35.2 32.5 32.4 29.2 39.5 29.6 30.1 29.8 33.6
38.4 31.4 33.6 28.1 30.0 26.3 44.2 33.0 35.4 44.0 31.5 29.3 29.5 33.4 32.2 36.1 30.3 31.6 41.3 32.3 38.1 37.6 32.6 27.7 33.6 31.6 29.4 34.6 30.3
39.3 29.6 34.6 35.3 32.5 32.0 37.5 29.1 31.5 33.9 26.4 41.4 39.2 27.9 30.2 33.1 35.7 30.8 34.1 32.5 36.0 25.2 47.5 43.5 30.7 28.1 39.2 34.0 30.2
37.1 33.5 41.6 33.3 56.3 36.5 30.9 34.7 26.5 30.0 38.2 35.0 29.3 31.8 27.5 42.1 38.0 33.4 29.2 36.0 30.3 29.6 33.0 34.5 33.3 32.7 51.0 32.7 31.8
30.4 35.9 38.3 30.9 35.4 27.2 33.3 33.8 41.8 32.5 33.8 30.5 30.3 25.3 38.4 29.0 37.4 36.7 33.8 40.9 35.7 33.8 37.1 28.6 33.0 32.6 30.9 29.2 35.9
30.9 39.2 35.7 32.1 29.0 34.1 25.7 29.8 25.2 27.1 28.3 30.5 32.6 43.1 30.0 40.9 33.7 31.8 31.7 32.6 30.5 34.2 30.0 30.8 43.7 31.9 34.0 30.2 30.7
31.2 36.0 34.0 43.4 31.9 37.8 51.7 33.3 29.3 30.3 36.5 30.4 39.6 31.0 31.9 31.2 28.6 45.8 27.9 27.8 28.8 33.6 31.1 33.7 30.4 28.7 32.0 26.7 39.5
38.3 33.8 27.8 27.6 29.2 26.3 28.7 29.5 32.4 26.9 44.5 32.7 31.3 29.0 51.8 25.3 33.2 41.1 38.6 29.5 29.0 42.3 40.0 34.9 31.5 36.5 26.2 31.3 30.3
37.0 30.4 63.8 43.4 27.1 33.5 36.6 32.3 41.6 26.1 33.2 35.6 34.5 46.0 47.6 28.2 31.5 36.5 35.4 31.2 34.7 28.3 35.1 28.9 28.0 27.3 31.2 32.6 33.0
31.5 29.6 107.5 28.3 34.0 36.0 32.4 50.3 31.1 43.2 29.2 37.4 41.4 27.8 35.8 31.8 29.6 30.4 43.3 28.2 35.9 31.6 36.6 29.8 40.6 31.4 41.9 25.9 40.5
45.2 34.8 32.5 35.7 36.8 33.6 28.1 37.7 29.0 25.7 43.3 142.0 46.7 44.2 164.4 29.8 30.0 36.1 28.4 32.5 30.1 31.0 27.0 42.3 31.2 29.3 33.0 31.1 31.9
30.6 35.2 29.9 31.3 27.4 46.0 29.2 33.0 33.8 35.5 30.1 31.6 34.1 30.6 33.0 28.4 43.5 25.5 23.5 29.0 36.8 30.8 40.5 34.1 37.0 30.8 31.6 40.5 26.5
38.5 22.6 24.4 33.7 35.4 36.3 33.6 34.1 32.4 46.0 28.6 33.9 40.2 34.2 34.7 34.2 30.0 38.2 32.9 36.7 45.4 31.3 30.8 31.7 34.0 36.8 34.5 32.3 33.8
31.1 35.4 47.0 37.0 33.2 31.6 34.5 34.4 31.3 35.3 32.5 35.5 33.9 52.7 37.8 40.8 39.8 42.1 38.3 47.8 28.3 32.8 36.7 36.2 33.5 45.6 38.7 34.6 29.0
32.6 39.3 34.2 30.2 36.7 35.3 31.6 43.7 35.6
`.trim().split(/\s+/).map(Number);
const TICK = 15.625, TICKS = [0, 15.6, 31.3, 46.9];
const STD = {
  time: ["SF-Evaluation", "COSC 2325 outcome 4"], place: ["Statistics 1.7.A", "CTE-IT.912.9007720.6.4"], shape: ["Statistics 1.6.A", "MA.912.DP.1.2"], skew: ["Statistics 1.8.B", "CTE-IT.912.9007720.7.6"],
  compare: ["S-ID.A.2", "MA.912.DP.2.1"], choose: ["Statistics 1.7.F", "§111.47(c)(4)(E)"], pull: ["CTE-IT.912.9007720.7.1", "CTE-IT.912.9007720.7.7"], honest: ["S-ID.A.3", "S1-DSC-MI-07"], late: ["OS-Real-time", "AII-S.IC.6a"], tick: ["9-12.CS.2", "9-12.NSD.2"], start: ["OS-Real-time", "9-12.CS.2"],
};

const sum = a => a.reduce((s, v) => s + v, 0), sorted = a => [...a].sort((x, y) => x - y), clean = v => +v.toFixed(6), one = v => text(round(v, 1), 1);
const mean = a => sum(a) / a.length, fits = v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6;
/** n calls from call number `from` on, put in order. */
const calls = (from, n) => sorted(CALLS.slice(from - 1, from - 1 + n));
/** The third quartile plus 1.5 interquartile ranges. */
const fence = ([, q1, , q3]) => clean(q3 + 1.5 * (q3 - q1));
/** The calls that lie inside both fences. */
const near = w => { const f = five(w), r = 1.5 * (f[3] - f[1]); return w.filter(v => v >= f[1] - r && v <= f[3] + r); };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** What a program prints. It stops the question when the program does not run. */
function prints(source) {
  const r = runAll(source);
  if (!r.ok) throw new Error(`the program stopped: ${JSON.stringify(r.error)}`);
  return r.text.trim();
}
/** One wait that starts right after a tick, and prints how long it took. */
const wait = (ms, name = "clock") => `var ${name} = new Stopwatch();\n${name}.Restart();\nThread.Sleep(${ms});\ndouble ms = ${name}.Elapsed.TotalMilliseconds;\nConsole.WriteLine($"{ms:F1}");`;

/** Ten calls in a row whose quartiles, median and fence have one decimal. */
const TENS = [[], [], []];
for (const i of range(1, 491)) { const w = calls(i, 10), f = five(w); if ([f[1], f[2], f[3], fence(f)].every(fits)) TENS[w.filter(v => v > fence(f)).length]?.push(i); }
/** Columns of 5 microseconds from 20 on. */
const columns = w => range(0, 15).map(i => w.filter(v => v >= 20 + 5 * i && v < 25 + 5 * i).length);
/** Stretches with one peak near 30 and a tail to the right that never rises again by more than a call or two. */
const TAILS = range(29, 45).flatMap(from => range(6, 20).map(k => [from, 10 * k])).filter(([from, n]) => {
  const w = calls(from, n), c = columns(w), top = c.indexOf(Math.max(...c));
  return w.at(-1) < 100 && top <= 2 && c[top] >= 1.5 * c[top + 1] && c.every((v, i) => i <= top || v - c[i - 1] <= 2) && mean(w) - five(w)[2] >= 1.8 && w.filter(v => v > fence(five(w))).length > 0;
});
/** A stretch of calls with a tail to the right, as a picture. */
function tail(r) {
  const [from, n] = r.pick(TAILS), w = calls(from, n), c = columns(w), full = c.findLastIndex(v => v > 0) + 1;
  return { n, w, peak: 20 + 5 * c.indexOf(Math.max(...c)), figure: histogram({ data: w, edges: [20, 20 + 5 * (full + full % 2), 5], name: "One call (µs)", yname: "Calls", size: [460, 180], alt: `A histogram of ${n} calls in columns of 5 microseconds. ${c.slice(0, full).map((v, i) => `From ${20 + 5 * i} to ${25 + 5 * i}: ${v}.`).join(" ")}` }) };
}
/** Two stretches of 50 calls that differ clearly in median and in interquartile range. */
const PAIRS = { true: { true: [], false: [] }, false: { true: [], false: [] } };
for (let a = 1; a <= 451; a += 10) for (let b = 1; b <= 451; b += 10) {
  const [f, g] = [a, b].map(i => five(calls(i, 50))), m = f[2] - g[2], q = (f[3] - f[1]) / (g[3] - g[1]);
  if (Math.abs(a - b) >= 50 && Math.abs(m) >= 1.5 && Math.abs(m) < 20 && (q > 1.3 || q < 1 / 1.3)) PAIRS[m > 0][q > 1].push([a, b]);
}

export default {
  lesson: "C09",
  title: "How Long Is a Millisecond?",
  grades: [12, 13],
  goals: [
    "Collect 500 measurements with a program, and describe their histogram by shape, center, spread and outliers.",
    "Say which question the median, the mean and the 95th percentile each answer, and choose one for a purpose.",
    "Explain why a wait takes longer than asked.",
  ],
  questions: [
    {
      id: "timed-line", goal: 1, std: STD.time, level: 2, points: 1, minutes: 1,
      make(r) {
        const name = r.pick(["clock", "watch", "timer"]), at = r.pick(["1, 0", "0, 1", "0.5, 0", "0, 0.5", "-1, 0", "0, -1"]), move = r.pick([`pad.Stick(${at});`, `pad.RightStick(${at});`, `pad.Press(Button.${r.pick(["Cross", "Circle", "Square", "Triangle"])});`]), sleep = `Thread.Sleep(${r.int(1, 9)});`;
        const [timed, other] = r.chance(.7) ? [move, sleep] : [sleep, move], place = r.int(0, 2), start = `${name}.Restart();`, look = `double us = ${name}.Elapsed.TotalMicroseconds;`, print = `Console.WriteLine($"{us:F1}");`;
        const program = ["var pad = new Pad();", `var ${name} = new Stopwatch();`, ...[[other, start, timed, look, print], [start, timed, look, other, print], [start, timed, look, print, other]][place]], line = l => program.indexOf(l) + 1;
        // The timed line is the one that changes the printed number when it is gone.
        const without = l => +prints(program.filter(x => x !== l).join("\n")).split("\n").at(-1), all = without(null);
        return {
          ask: "This program times one line and prints how long it took. Which line does it time?",
          code: program.join("\n"),
          number: line(timed),
          slips: [
            [line(other), place ? "The clock has been read before this line runs." : "This line has run before the clock starts."],
            [line(start), "This line sets the clock to zero and starts it."],
            [line(look), "This line reads the clock."],
          ],
          why: `Line ${line(start)} starts the clock at zero, and line ${line(look)} reads it. Only line ${line(timed)} runs between the two.`,
          again: [timed, other].filter(l => Math.abs(without(l) - all) > 15).map(line)[0],
        };
      },
    },
    {
      id: "ten-calls", goal: 1, std: STD.place, level: 2, points: 3, minutes: 3,
      make(r) {
        const w = calls(r.pick(TENS[r.pick([0, 1, 1, 2])]), 10), f = five(w), top = fence(f), q = clean(f[3] - f[1]);
        return {
          ask: `Ten calls took these times in microseconds, in order of size: ${w.map(one).join(", ")}. Fill in the table. The upper fence is Q3 plus 1.5 times the interquartile range.`,
          table: [["Q1", "Median", "Q3", "Upper fence", "Calls over the fence"], [null, null, null, null, null]],
          blanks: [f[1], clean(f[2]), f[3], top, w.filter(v => v > top).length],
          score: [[1, "Has the median and both quartiles."], [1, "Has the upper fence."], [1, "Counts the calls over the fence."]],
          work: [`Q1 is the median of the lower five, ${one(f[1])}. Q3 is the median of the upper five, ${one(f[3])}.`, `The interquartile range is ${one(f[3])} - ${one(f[1])} = ${one(q)}, and the fence is ${one(f[3])} + 1.5 × ${one(q)} = ${one(top)}.`],
          why: `The median lies halfway between the fifth and the sixth call, ${one(w[4])} and ${one(w[5])}.`,
          again: [w[2], clean((w[4] + w[5]) / 2), w[7], clean(2.5 * w[7] - 1.5 * w[2]), w.length - w.filter(v => v <= 2.5 * w[7] - 1.5 * w[2] + 1e-9).length],
        };
      },
    },
    {
      id: "which-is-the-mean", goal: 1, std: STD.skew, level: 2, points: 1, minutes: 1, family: "histogram",
      make(r) {
        const { n, w, figure } = tail(r), m = one(mean(w)), d = one(five(w)[2]), low = clean(w.reduce((s, v) => s + (v - 30), 0) / n + 30);
        const say = [v => `${v} µs, because the long tail pulls it to the right`, v => `${v} µs, because it splits the calls into two halves`, v => `${v} µs, because most calls lie near it`];
        return {
          ask: `The picture shows ${n} calls. ${d} µs and ${m} µs are their median and their mean. Which one is the mean?`,
          figure,
          choices: [say[0](m), say[1](m), say[1](d), say[2](d)], right: 0,
          slips: [null, "The number is right, but it is the median that splits the calls into halves.", "This is the median. It splits the calls into halves.", "Most calls lie near the median."],
          why: "The mean adds up sizes. A few long calls make it larger than most of the calls.",
          again: say[0](one(low)),
        };
      },
    },
    {
      id: "describe-the-picture", goal: 1, std: STD.shape, level: 3, points: 3, minutes: 3, family: "histogram",
      make(r) {
        const { n, w, peak, figure } = tail(r), f = five(w), top = fence(f), out = w.filter(v => v > top), half = n / 2;
        return {
          ask: `The picture shows ${n} calls. Their quartiles are ${one(f[1])} and ${one(f[3])} µs, and their median is ${one(f[2])} µs. Describe the calls by shape, center, spread and outliers.`,
          figure,
          words: `The calls have one peak at ${peak} to ${peak + 5} µs and a long tail to the right. The center is the median, ${one(f[2])} µs. The middle half of the calls took ${one(f[1])} to ${one(f[3])} µs. ${out.length === 1 ? "One call is an outlier" : `${out.length} calls are outliers`} beyond ${one(top)} µs, and the slowest took about ${round(w.at(-1))} µs.`,
          score: [[1, "Names one peak and the tail to the right."], [1, "Gives the center and the spread in microseconds."], [1, "Says that a few calls lie far out on the right, and about where."]],
          lines: 4,
          why: `The upper fence is ${one(f[3])} + 1.5 × ${one(f[3] - f[1])}, about ${one(top)} µs.`,
          again: [[clean(f[2]), clean((w[half - 1] + w[half]) / 2)], [clean(f[1]), clean((w[Math.floor((half - 1) / 2)] + w[Math.ceil((half - 1) / 2)]) / 2)], [out.length > 0, w.at(-1) - f[3] > 1.5 * (f[3] - f[1])]],
        };
      },
    },
    {
      id: "two-box-plots", goal: 1, std: STD.compare, level: 2, points: 2, minutes: 2,
      make(r) {
        const m = r.chance(), q = r.chance(), pair = r.pick(PAIRS[m][q]).map(i => calls(i, 50)), plot = w => { const f = five(w), n = near(w); return [n[0], f[1], f[2], f[3], n.at(-1)].map(clean); };
        const say = (a, b) => a === b ? `${a} has the larger median and the larger interquartile range` : `${a} has the larger median, ${b} the larger interquartile range`, name = first => first ? "A" : "B", all = [[true, true], [true, false], [false, true], [false, false]];
        const at = (w, k) => w[k - 1], mid = pair.map(w => (at(w, 25) + at(w, 26)) / 2), wide = pair.map(w => at(w, 38) - at(w, 13));
        return {
          ask: "Each box plot shows 50 calls without their outliers. Which sentence is true?",
          figure: boxes({ groups: [["A", plot(pair[0])], ["B", plot(pair[1])]], name: "One call (µs)" }),
          choices: all.map(([a, b]) => say(name(a), name(b))), right: all.findIndex(([a, b]) => a === m && b === q), keepOrder: true,
          slips: all.map(([a, b]) => a === m && b === q ? null : a !== m && b !== q ? "Both are the other way around." : a !== m ? "The line inside the box is the median." : "The length of the box is the interquartile range."),
          why: `The line inside the box is the median, and the length of the box is the interquartile range. ${name(m)} has its line farther right, and ${name(q)} has the longer box.`,
          again: say(mid[0] > mid[1] ? "A" : "B", wide[0] > wide[1] ? "A" : "B"),
        };
      },
    },
    {
      id: "which-number", goal: 2, std: STD.choose, level: 1, points: 1, minutes: 1, family: "purpose",
      make(r) {
        const n = r.int(5, 23) * 40, NAMES = ["Median", "Mean", "95th percentile"];
        const [k, question] = r.pick([[0, `Half of the ${n} waits took longer than this number.`], [0, `The ${n} waits stand in a row, in order of size, and this number is the middle of the row.`], [1, `This number times ${n} gives the time of all ${n} waits together.`], [1, `If all ${n} waits took equally long and the whole time stayed the same, each would take this long.`], [2, `Only ${n / 20} of the ${n} waits took longer than this number.`], [2, `A game can count on this number in ${n * .95} of the ${n} waits.`]]);
        // The same three numbers of the recording, tried against what the sentence says.
        const w = sorted(CALLS), trial = [five(w)[2], mean(w), w[474]], test = [v => w.filter(x => x > v).length <= 250 && w.filter(x => x < v).length <= 250, v => Math.abs(v * 500 - sum(CALLS)) < 1e-6, v => w.filter(x => x > v).length === 25];
        return {
          ask: `Somebody measures ${n} waits. ${question} Which number is it?`,
          choices: NAMES, right: k, keepOrder: true,
          slips: NAMES.map((_, i) => i === k ? null : ["The median has half of the waits on each side.", "The mean shares the whole time equally among the waits.", "95 of 100 waits took no longer than the 95th percentile."][i]),
          why: ["The median is the middle of the row, so half of the waits lie on each side.", "The mean is the whole time, shared equally.", "The 95th percentile leaves 5 of 100 waits above it."][k],
          again: NAMES.filter((_, i) => test[k](trial[i])).join(" or "),
        };
      },
    },
    {
      id: "number-for-a-buyer", goal: 2, std: STD.choose, level: 3, points: 2, minutes: 2, family: "purpose",
      make(r) {
        const from = r.int(1, 401), w = calls(from, 100), v = [five(w)[2], mean(w), w[94], w[99]], NAMES = ["median", "mean", "95th percentile", "slowest call"], total = r.int(2, 9) * 1000;
        const [k, who, reason, hides] = r.pick([
          [0, "A buyer wants to know how long one call takes as a rule.", "half of the calls took less and half took more", "how long the slow calls are"],
          [1, `A buyer makes ${r.n(total)} calls in a row and wants to know how long they take together.`, `${r.n(total)} times the mean gives the whole time`, "how much one call can differ from the next"],
          [2, "In a buyer's game, 95 of 100 calls must take no longer than the number.", "95 of the 100 calls took no longer", `how long the other five took. The slowest took ${one(v[3])} µs`],
        ]);
        return {
          ask: `The table has four numbers about 100 calls, in microseconds. ${who} Which number do you give them? Say why, and say what this number hides.`,
          given: [["Median", "Mean", "95th percentile", "Slowest"], v.map(one)],
          words: `I give them the ${NAMES[k]}, ${one(v[k])} µs, because ${reason}. It hides ${hides}.`,
          score: [[1, `Gives the ${NAMES[k]} with a reason that fits this buyer.`], [1, `Says what it hides, for example ${hides.split(". ")[0]}.`]],
          lines: 3,
          why: "Each number answers one question. The question of the buyer decides.",
          again: [[w.filter(x => x <= v[2]).length >= 95 && w.filter(x => x < v[2]).length < 95, true], [clean(v[1] * 100), clean(sum(CALLS.slice(from - 1, from + 99)))], [clean(v[0]), clean((w[49] + w[50]) / 2)]],
        };
      },
    },
    {
      id: "place-in-the-row", goal: 2, std: STD.place, level: 1, points: 1, minutes: 1,
      make(r) {
        const n = 20 * r.int(3, 50), first = range(1, n).find(k => 100 * k >= 95 * n);
        return {
          ask: `${r.n(n)} waits stand in a row in order of size, the quickest in front. 95 of 100 took no longer than the 95th percentile. At which place in the row does it stand?`,
          number: n - n / 20,
          slips: [[95, "This is the place in a row of 100."], [n / 20, "So many waits take longer."], [n / 2, "This is the place of the median."], [n - 95, "95 is a share of 100, so it grows with the row."]],
          why: `95 of 100 is the same share as ${r.n(n - n / 20)} of ${r.n(n)}.`,
          again: first,
        };
      },
    },
    {
      id: "late-pictures", goal: 2, std: STD.late, level: 2, points: 2, minutes: 2,
      make(r) {
        const [rate, limit] = r.pick([[30, "33.33"], [60, "16.67"], [120, "8.33"]]), n = r.pick([200, 250, 400, 500]), k = r.int(6, n / 10), s = r.pick([5, 10, 15, 20, 30]), exact = rate * s * k / n;
        return {
          ask: `A game shows ${rate} pictures a second and rests before each one. ${k} of ${n} rests take longer than ${limit} ms, so their pictures are late. How many late pictures do you expect in ${s} seconds? Round to a whole number.`,
          number: round(exact), round: 0,
          slips: [[round(rate * k / n), "This is the number for one second."], [k, `This is the number for ${n} rests.`], [round(rate * s * k / 100), `${k} is a count out of ${n}, not a percentage.`], [k * s, `${n} rests don't fit into one second.`]],
          work: [`${s} seconds have ${rate} × ${s} = ${r.n(rate * s)} pictures.`, `${r.n(rate * s)} × ${k} / ${n} = ${r.n(clean(exact), Number.isInteger(clean(exact)) ? 0 : 1)}`],
          why: `The share of late rests is ${k} of ${n}. The same share of the pictures comes late.`,
          again: round(k * (rate * s / n)),
        };
      },
    },
    {
      id: "without-the-largest", goal: 2, std: STD.pull, level: 2, points: 3, minutes: 3,
      make(r) {
        let a, m;
        do { a = sorted(r.sample(range(26, 44), 5)); m = sum(a) / 5; } while (!Number.isInteger(m) || a[3] - a[2] > 4 || m === a[2]);
        const k = r.int(6, 15), big = m + 6 * k, all = r.shuffle([...a, big]), half = (a[2] + a[3]) / 2;
        return {
          ask: `Six calls took ${all.slice(0, 5).join(", ")} and ${all[5]} µs. Work out median and mean, for all six and without the largest one.`,
          table: [["In µs", "Median", "Mean"], ["All six calls", null, null], ["Without the largest", null, null]],
          blanks: [half, m + k, a[2], m],
          score: [[1, "Has both medians."], [1, "Has the mean of all six."], [1, "Has the mean without the largest."]],
          work: [`In order: ${[...a, big].join(", ")}`, `All six: ${r.n(sum(all))} / 6 = ${m + k}. Without the largest: ${sum(a)} / 5 = ${m}.`],
          why: `One large call moves the mean by ${k} µs and the median by ${one(half - a[2]).replace(/\.0$/, "")}. The median counts places, and the mean adds up sizes.`,
          again: [five(all)[2], sum(all) / 6, sorted(all)[2], (sum(all) - Math.max(...all)) / 5],
        };
      },
    },
    {
      id: "left-out", goal: 2, std: STD.honest, level: 3, points: 2, minutes: 2,
      make(r) {
        const n = r.int(4, 18) * 50, k = r.int(3, 9), reason = r.pick(["because it looks better without them", "because they make the mean too large", "because they lie far from the others"]);
        return {
          ask: `A student measures ${n} waits, looks at the histogram, and leaves out the ${k} slowest, ${reason}. The report says nothing about it. Which two things have to change to make this honest?`,
          words: `The waits need a reason that has nothing to do with their size, by a rule that was there before the first look. The report has to say that ${k} of ${n} waits were left out, and why.`,
          score: [[1, "Asks for a reason besides the size, or for a rule made before the look."], [1, "Says that the report has to tell what was left out, and why."]],
          lines: 3,
          why: "A slow wait is a result like the others. Somebody who reads the report has to know what is missing.",
          again: [[n - k, range(1, n).slice(k).length]],
        };
      },
    },
    {
      id: "what-it-prints", goal: 3, std: STD.tick, level: 2, points: 2, minutes: 2, family: "tick",
      make(r) {
        const ms = r.int(2, 60), out = prints(wait(ms)), k = range(1, 5).find(i => i * TICK >= ms);
        return {
          ask: "The clock ticks every 15.625 ms, and this wait starts right after a tick. Which number does the program print? It rounds to one decimal.",
          code: wait(ms, r.pick(["clock", "watch", "timer"])),
          number: +out, round: 1,
          slips: [[ms, "This is the time that was asked for. The wait goes on until the next tick."], [round((k - 1) * TICK, 1), `At this tick the ${ms} ms aren't over.`], [round(ms + TICK, 1), "The wait ends at the first tick after its time. It doesn't get a whole tick on top."], [round((k + 1) * TICK, 1), "The wait ends one tick earlier."]],
          work: [`${k} × 15.625 = ${k * TICK} is the first tick after ${ms} ms.`],
          why: `The ticks come at 15.6, 31.3, 46.9 and 62.5 ms. The first one after ${ms} ms is at ${one(k * TICK)}.`,
          again: round(k * TICK, 1),
        };
      },
    },
    {
      id: "a-late-start", goal: 3, std: STD.start, level: 2, points: 2, minutes: 2, family: "tick",
      make(r) {
        const k = r.int(1, 3), ms = r.int(Math.floor((k - 1) * TICK) + 1, Math.floor(k * TICK) - 3), from = r.nice.step(1, Math.floor(k * TICK) - ms - .5, .1), end = TICKS[k];
        const over = clean(from + ms), exact = Math.ceil(over / TICK) * TICK;
        return {
          ask: `A clock ticks at 0, 15.6, 31.3 and 46.9 ms. At ${r.n(from, 1)} ms a program asks for a wait of ${ms} ms. How long does the wait really take?`,
          number: clean(end - from), unit: "ms", within: .06,
          slips: [[end, "The wait ends at this moment. It counts from its start."], [ms, "This is the time that was asked for. The wait goes on until the next tick."], [clean(end - over), "This is the rest after the time that was asked for."], [over, "At this moment the time is over, and the next tick comes later."]],
          work: [`The time is over at ${r.n(from, 1)} + ${ms} = ${r.n(over, 1)} ms. The next tick comes at ${end} ms.`, `${end} - ${r.n(from, 1)} = ${r.n(clean(end - from), 1)}`],
          why: "A wait ends at the first tick after its time is over.",
          again: clean(round(exact, 1) - from),
        };
      },
    },
    {
      id: "equally-long", goal: 3, std: STD.tick, level: 3, points: 2, minutes: 2,
      make(r) {
        const k = r.int(1, 3), low = Math.floor((k - 1) * TICK) + 1, a = r.int(low, low + 6), b = r.int(a + 4, Math.floor(k * TICK)), end = one(k * TICK), [x, y] = r.shuffle([a, b]);
        return {
          ask: `Two waits of ${x} and ${y} ms start right after a tick. The clock ticks every 15.625 ms. Explain why both take equally long, and say how long. Round to one decimal.`,
          words: `A wait ends at the first tick after its time is over. ${k === 1 ? `${a} ms and ${b} ms are over before the next tick` : `${a} ms and ${b} ms are over between the ticks at ${one((k - 1) * TICK)} and ${end} ms`}, so both waits end at ${end} ms.`,
          score: [[1, "Says that a wait ends at the first tick after its time is over."], [1, `Gives ${end} ms for both.`]],
          lines: 3,
          why: "Between two ticks nothing ends. That lets the processor rest and saves power.",
          again: [[prints(wait(a)), prints(wait(b))], [+prints(wait(b)), round(k * TICK, 1)]],
        };
      },
    },
  ],
};
