// The questions of C08, "Too Little, Too Much". Every loop is worked out twice, once by the rule of the lesson and once by a
// program in the C# of the lab. A loop here is a page or a sensor that tells the error, and a program that corrects it.
import { runAll } from "../code/lab.mjs";
import { graph, round } from "./lib.mjs";

const { abs, max, min } = Math, NEAR = 0.05;
const STD = {
  steps: ["EA B8.1", "ENGR 2304 outcome 4"], value: ["CSP AAP-1.B"], write: ["EA B8.4", "§127.397(d)(13)(B)", "§127.396(d)(5)(C)"], reads: ["CCC Stability and Change (9-12)", "1.5.d"],
  rule: ["F-BF.A.1a", "§127.686(d)(4)(L)", "MA.912.AR.10.2", "Precalculus 2.1.B"], cases: ["CCC Stability and Change (9-12)", "MA.912.LT.1.2"], means: ["F-LE.B.5"], percent: ["F-LE.A.1c"],
  graph: ["F-IF.B.4"], choose: ["STEL-7Y", "EA B6.3", "6640 Task 49", "SEP Engaging in Argument from Evidence (9-12)"], late: ["STEL-2V"],
};

const clean = v => +v.toFixed(9), same = (a, b, d = 1e-9) => abs(a - b) <= d;
/** The numbers that a program prints. It stops the question when the program does not run. */
function runs(source) {
  const q = runAll(source);
  if (!q.ok) throw new Error(`the program stopped: ${JSON.stringify(q.error)}`);
  return q.text.trim().split(/\s+/).map(Number);
}
const loop = (head, times, ...lines) => [head, `for (int i = 0; i < ${times}; i++)`, "{", ...lines.map(l => "    " + l), "}"].join("\n");
/** The error at each message, by the rule: the last one minus gain times the one that the program hears. The first `late` messages bring nothing. */
function errors(gain, start, n, late = 0) {
  const e = [start];
  for (let m = 0; m < n; m++) e.push(clean(e[m] - (m >= late ? gain * e[m - late] : 0)));
  return e;
}
/** The same in C#, with a place that moves and a number that waits. */
const inCsharp = (gain, start, n, late = 0) => [start, ...runs(loop(`double x = 0, target = ${start}, gain = ${gain}, heard = 0, waits = 0;`, n, "double error = target - x;", ...(late > 1 ? ["x += gain * waits;", "waits = heard;", "heard = error;"] : late ? ["x += gain * heard;", "heard = error;"] : ["x += gain * error;"]), "Console.WriteLine(target - x);")).map(clean)];
/** From which place of a list on every error stays within 0.05. */
const settled = e => { let k = e.length; while (k && abs(e[k - 1]) < NEAR) k--; return k; };
/** A line of code with a space on both sides of each of its signs, or on none of them. */
const spacings = line => { const t = line.split(" "); return Array.from({ length: 2 ** (t.length >> 1) }, (_, m) => t.map((s, i) => i % 2 ? (m >> (i >> 1)) & 1 ? s : ` ${s} ` : s).join("")); };

/** Loops for the first question. Each line names one step without its word. */
const LOOPS = [
  ["holds the hook of a crane over its mark", "A camera reads where the hook hangs.", "The program takes the reading away from where the mark is.", "The motor moves the hook by a share of the difference."],
  ["keeps a boat on its course", "A compass reads where the boat points.", "The program takes the reading away from the wanted course.", "The rudder turns by a share of the difference."],
  ["keeps the water in a tank at one height", "A sensor reads how high the water stands.", "The program takes the reading away from the wanted height.", "The valve opens by a share of the difference."],
  ["keeps a room equally bright all day", "A sensor reads how bright the room is.", "The program takes the reading away from the wanted light.", "The lamp changes by a share of the difference."],
  ["keeps an oven at one temperature", "A sensor reads how hot the oven is.", "The program takes the reading away from the wanted value.", "The heater changes by a share of the difference."],
  ["keeps a star in the middle of a telescope", "A camera reads where the star is in the picture.", "The program takes the reading away from the middle.", "The motor turns by a share of the difference."],
  ["holds the arm of a robot at its mark", "A sensor reads where the arm is.", "The program takes the reading away from where the mark is.", "The motor turns the arm by a share of the difference."],
  ["keeps a train at one speed", "A sensor reads how fast the train is.", "The program takes the reading away from the wanted speed.", "The motor pulls harder by a share of the difference."],
  ["keeps the music in a room equally loud", "A microphone reads how loud the music is.", "The program takes the reading away from the wanted loudness.", "The volume changes by a share of the difference."],
];
/** Machines that hear each number one message late: how far off, and what moves. */
const LATE = [
  ["The hook of a crane hangs", "m to the left of its mark", "m", "hook", [2, 9]], ["The arm of a robot stands", "cm below its mark", "cm", "arm", [3, 20]], ["An elevator hangs", "cm below its floor", "cm", "elevator", [3, 20]],
  ["A camera points", "degrees to the left of a ball", "degrees", "camera", [3, 20]], ["A telescope points", "degrees below a star", "degrees", "telescope", [2, 12]],
];
/** Machines and how far one may pass its mark, in percent of its way. */
const LIMITS = [
  ["A crane has to bring its load to a mark without passing it", 0], ["A saw has to stop at its line without passing it", 0], ["A camera follows a ball and may pass it by 10 percent of its way at most", 10],
  ["The arm of a robot may pass its mark by 15 percent of its way at most", 15], ["A telescope may pass its star by 5 percent of its way at most", 5],
];

export default {
  lesson: "C08",
  title: "Too Little, Too Much",
  grades: [11, 13],
  goals: [
    "Write the correction of a feedback loop and name its three steps.",
    "Predict the error after n corrections from the gain and check it against data.",
    "Choose a gain by settling time and overshoot and defend it with a graph.",
    "Explain why late answers need less gain.",
  ],
  questions: [
    {
      id: "three-steps", goal: 1, std: STD.steps, level: 1, points: 2, minutes: 1.5,
      make(r) {
        const [what, ...lines] = r.pick(LOOPS), order = r.pick([[0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]), NAME = ["measure", "compare", "correct"];
        return {
          ask: `A feedback loop ${what}. Which step is each line: measure, compare or correct?`,
          table: [["What happens", "Step"], ...order.map(i => [lines[i], null])],
          blanks: order.map(i => NAME[i]),
          score: [[1, "Names the line that measures."], [1, "Tells the line that compares from the line that corrects."]],
          why: "A loop measures what is there, compares it with what should be there, and corrects.",
          again: order.map(i => /reads/.test(lines[i]) ? "measure" : /takes .* away/.test(lines[i]) ? "compare" : "correct"),
        };
      },
    },
    {
      id: "one-correction", goal: 1, std: STD.value, level: 1, points: 1, minutes: 1, family: "line",
      make(r) {
        const x = r.nice.step(0.1, 0.6, 0.05), g = r.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.5]), e = r.pick([-1, 1]) * r.nice.step(0.2, 0.6, 0.1), y = clean(x + g * e), code = "x = x + gain * error;";
        return {
          ask: `\`x\` is ${r.n(x, 2)}, \`gain\` is ${g}, and \`error\` is ${r.n(e, 1)}. What is \`x\` after this line?`,
          code,
          number: y,
          slips: [[clean(x - g * e), e < 0 ? "The error has a minus, so `x` gets smaller." : "The error has no minus, so `x` gets larger."], [clean(g * e), "This is only the move. It adds to the old place."], [clean(x + e), "The gain is missing. The move is gain times error."]],
          why: `The move is ${r.n(g, 1)} · ${e < 0 ? `(${r.n(e, 1)})` : r.n(e, 1)} = ${r.n(clean(g * e), 2)}, and it adds to ${r.n(x, 2)}.`,
          again: runs(`double x = ${x}, gain = ${g}, error = ${e};\n${code}\nConsole.WriteLine(x);`)[0],
        };
      },
    },
    {
      id: "write-the-correction", goal: 1, std: STD.write, level: 2, points: 2, minutes: 2, family: "line",
      make(r) {
        const [y, who] = r.pick([["place", "a robot"], ["height", "an elevator"], ["angle", "a camera"], ["speed", "a train"], ["level", "a pump"], ["course", "a boat"], ["heat", "an oven"], ["depth", "a submarine"], ["turn", "a telescope"]]), g = r.pick(["gain", "share"]), e = r.pick(["error", "missing", "off"]);
        const y0 = r.nice.step(0.2, 0.9, 0.1), g0 = r.pick([0.2, 0.3, 0.4, 0.6, 0.7]), e0 = r.nice.step(0.2, 0.9, 0.1), head = `double ${y} = ${y0}, ${g} = ${g0}, ${e} = ${e0};`, good = `${y} = ${y} + ${g} * ${e};`;
        const ways = [good, `${y} += ${g} * ${e};`, `${y} = ${y} + ${e} * ${g};`, `${y} += ${e} * ${g};`, `${y} = ${g} * ${e} + ${y};`, `${y} = ${e} * ${g} + ${y};`], all = ways.flatMap(spacings);
        const tries = [good, `${y} = ${g} * ${e};`, `${y} = ${y} - ${g} * ${e};`, `${y} = ${y} + ${e};`, `${y} = ${y} + ${g};`, `${e} = ${y} + ${g} * ${e};`];
        return {
          ask: `A program in C# controls ${who}. \`${e}\` is the target minus \`${y}\`. Write exactly the line that moves \`${y}\` by \`${g}\` times \`${e}\`.`,
          text: good, same: [...all.slice(1), ...all.map(w => "    " + w)], exact: true,
          slips: [[tries[1], `The old \`${y}\` is gone. The move has to add to it.`], [tries[2], "With a minus it moves away from its target."], [tries[3], `\`${g}\` is missing, so it moves by all of the error.`], [good.slice(0, -1), "The semicolon at the end is missing."]],
          score: [[1, `Adds to \`${y}\` and keeps what is there.`], [1, `Adds \`${g}\` times \`${e}\`.`]],
          why: `\`${y} += ${g} * ${e};\` is right too. Both add a share of the error to what is there.`,
          again: tries.filter(t => same(runs(`${head}\n${t}\nConsole.WriteLine(${y});`)[0], y0 + g0 * e0)).join("\n"),
        };
      },
    },
    {
      id: "what-the-stick-does", goal: 1, std: STD.reads, level: 3, points: 2, minutes: 2, family: "line",
      make(r) {
        const SAYS = { there: "It gets there", swings: "It swings on", away: "It runs away", short: "It stops short" };
        const kind = r.pick(["there", "swings", "away", "short"]), turned = kind !== "short" && r.chance(), t = r.nice.step(0.2, 0.45, 0.05), g = kind === "swings" ? 2 : r.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
        const sign = (kind === "away") === turned ? "+" : "-", lines = [`double error = ${turned ? "x - target" : "target - x"};`, `x = ${kind === "short" ? "" : `x ${sign} `}gain * error;`];
        const seen = runs(loop(`double x = 0, target = ${t}, gain = ${g};`, 60, ...lines, "Console.WriteLine(x);")), [a, b] = seen.slice(-2), all = Object.keys(SAYS);
        const SLIP = {
          there: { away: "The correction points the wrong way.", short: "Line 2 leaves out the old place.", swings: "Each correction goes twice as far as it should." }[kind],
          swings: "That takes a gain of 2.", away: "That takes a correction with the wrong sign.", short: "That happens when line 2 leaves out the old place.",
        };
        return {
          ask: `These lines run at each message. The stick, \`x\`, starts at 0, its target is ${r.n(t, 2)}, and the gain is ${g}. What does the stick do?`,
          code: lines.join("\n"),
          choices: all.map(k => SAYS[k]), right: all.indexOf(kind), slips: all.map(k => k === kind ? null : SLIP[k]),
          why: {
            there: `${turned ? "Two minus signs cancel, so" : "The error is above 0, and"} \`x\` moves toward its target. Each correction leaves ${clean(1 - g)} of the error.`,
            swings: `Each correction is twice the error. The stick jumps to ${r.n(2 * t, 2)}, back to 0, and so on.`,
            away: `The error at the start is ${turned ? "below" : "above"} 0, and line 2 ${turned ? "adds" : "takes away"} a share of it. So \`x\` moves away, and the error grows.`,
            short: `Line 2 forgets where the stick is. It stops where ${g} times the error is just the place itself, at ${r.n(g * t / (1 + g), 2)}.`,
          }[kind],
          again: SAYS[abs(b) > 1 ? "away" : same(b, t, 1e-4) ? "there" : same(a, b, 1e-6) ? "short" : "swings"],
        };
      },
    },
    {
      id: "after-n-corrections", goal: 2, std: STD.rule, level: 2, points: 2, minutes: 2, family: "rule",
      make(r) {
        const start = r.nice.step(0.2, 0.8, 0.1), g = r.pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 1.4, 1.5, 1.6, 1.7]), left = clean(1 - g), n = r.pick([3, 4, 5].filter(k => k === 3 || start * abs(left) ** k > 0.012)), v = start * left ** n, d = String(left).split(".")[1].length;
        const slips = [
          [start * g ** n, "This multiplies by the gain. A correction leaves 1 minus the gain."], [start * (1 - n * g), "Each correction takes its share of what is left, and that gets smaller."],
          [start * left ** (n - 1), "This is one correction too few."], [start * left ** (n + 1), "This is one correction too many."], [-v, v < 0 ? "The minus is missing. The stick is on the other side of its target." : "The stick never passes its target with this gain, so the error has no minus."],
        ];
        return {
          ask: `The error of a loop is ${r.n(start, 2)} at the start. The gain is ${g}, and the answers come at once. What is the error after ${n} corrections, to three decimals?`,
          ...r.options(v, slips, { d: 3 }),
          score: [[1, `Finds that ${r.n(left, d)} of the error is left each time.`], [1, `Works out ${r.n(start, 2)} times its power of ${n}.`]],
          why: `Each correction leaves 1 − ${g} = ${r.n(left, d)} of the error. $${r.n(start, 2)} \\cdot ${left < 0 ? `(${left})` : left}^{${n}}$ is about ${r.n(v, 3)}.`,
          again: r.n(inCsharp(g, start, n)[n], 3),
        };
      },
    },
    {
      id: "five-gains", goal: 2, std: STD.cases, level: 2, points: 2, minutes: 1.5,
      make(r) {
        const gains = r.shuffle([r.nice.step(0.1, 0.8, 0.1), 1, r.nice.step(1.2, 1.8, 0.1), 2, r.nice.step(2.2, 3, 0.1)]), letter = left => left > 0 ? "A" : left === 0 ? "B" : left > -1 ? "C" : left === -1 ? "D" : "E";
        const seen = g => { const e = inCsharp(g, 0.4, 12), far = e.map(abs); return same(far[1], 0) ? "B" : e[1] > 0 ? "A" : far[12] > far[1] + 1e-6 ? "E" : same(far[12], far[1], 1e-6) ? "D" : "C"; };
        return {
          ask: "The answers of a loop come at once. What does its stick do with each gain? A: It creeps up to its target. B: It is there after one correction. C: It swings and settles. D: It swings for good. E: It swings wider and wider.",
          table: [["Gain", ...gains.map(String)], ["Letter", ...gains.map(() => null)]],
          blanks: gains.map(g => letter(clean(1 - g))),
          score: [[1, "Has the three gains that settle."], [1, "Has the two gains that never settle."]],
          why: "A correction leaves 1 minus the gain. Above 0 the stick stays on one side, and below 0 it changes sides. Below −1 the error grows.",
          again: gains.map(seen),
        };
      },
    },
    {
      id: "two-numbers", goal: 2, std: STD.means, level: 2, points: 2, minutes: 2, family: "rule",
      make(r) {
        const left = r.nice.step(0.1, 0.9, 0.1), start = r.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].filter(s => s !== left)), g = clean(1 - left), e = inCsharp(g, start, 3);
        return {
          ask: `The error of a loop after n corrections is $${r.n(start, 2)} \\cdot ${left}^n$. What do ${r.n(start, 2)} and ${left} stand for, and what is the gain?`,
          words: `${r.n(start, 2)} is the error at the start. ${left} is what each correction leaves, so the gain is ${g}.`,
          score: [[1, `Says that ${r.n(start, 2)} is the error at the start.`], [1, `Says that each correction leaves ${left} of the error, so the gain is ${g}.`]],
          lines: 3,
          why: "With n = 0 only the first number is left. Every correction multiplies by the second one.",
          again: [[e[0], start], [clean(e[1] / e[0]), left], [clean(e[3]), clean(start * left ** 3)]],
        };
      },
    },
    {
      id: "same-percent", goal: 2, std: STD.percent, level: 2, points: 2, minutes: 2,
      make(r) {
        const fits = v => v.every(x => same(x, round(x, 3)) && x > 0.02 && x < 1.5), three = [1, 2, 3];
        const share = qs => { for (;;) { const s = r.nice.step(0.1, 0.9, 0.05), q = r.pick(qs), v = [s, ...three.map(k => clean(s * q ** k))]; if (fits(v)) return { v, q }; } };
        const steps = sign => { for (;;) { const s = r.nice.step(0.1, 0.9, 0.05), d = sign * r.nice.step(0.05, 0.25, 0.05), v = [s, ...three.map(k => clean(s + k * d))]; if (fits(v)) return { v, d: abs(d) }; } };
        const kinds = [share([0.4, 0.5, 0.6, 0.7, 0.8, 0.9]), share([1.1, 1.2, 1.4, 1.5, 2]), steps(-1), r.chance(0.6) ? steps(1) : share([0.3, 0.5, 0.6, 0.8])], say = k => k.v.map(x => r.n(x, 3)).join(", ");
        if (new Set(kinds.map(say)).size < 4) return this.make(r);
        return {
          ask: "Each line has the size of an error at the start and after 1, 2 and 3 corrections. In which lines does it change by the same percent each time? Choose all.",
          choices: kinds.map(say), rights: kinds.map((k, i) => k.q ? i : -1).filter(i => i >= 0),
          slips: kinds.map(k => k.q ? null : `It changes by the same amount, ${r.n(k.d, 2)}, each time. That is another percent of each new error.`),
          why: `In these lines each correction multiplies the error by the same number: ${kinds.filter(k => k.q).map(k => k.q).sort().join(", ")}.`,
          again: kinds.filter(({ v }) => { const p = three.map(k => 100 * (v[k] - v[k - 1]) / v[k - 1]); return max(...p) - min(...p) < 1e-6; }).map(say),
        };
      },
    },
    {
      id: "overshoot-from-a-graph", goal: 3, std: STD.graph, level: 2, points: 2, minutes: 2,
      make(r) {
        const all = []; for (const s of [0, 0.1, 0.2, 0.3]) for (let t = s + 0.2; t < 0.85; t += 0.1) for (let p = t + 0.1; p < 1.05; p += 0.1) { const over = 100 * (p - t) / (t - s); if (over < 95 && same(over, Math.round(over), 1e-6)) all.push([s, t, p]); }
        // Half of the sticks go down.
        const down = r.chance(), [s, t, p] = r.pick(all).map(v => clean(down ? 1 - v : v)), way = clean(abs(t - s)), past = clean(abs(p - t)), sign = down ? -1 : 1, g = clean((way + past) / way), e = errors(g, way, 10), at = k => clean(t - sign * e[k]), over = 100 * past / way, n = v => r.n(v, 1);
        return {
          ask: "The dashed line is the target. What is the overshoot of this stick, in percent?",
          figure: graph({ curves: [{ f: x => at(min(9, Math.floor(x / 0.1 + 1e-6))) }], x: [0, 1], y: [0, 1], xname: "s", yname: "place", xstep: 0.2, ystep: 0.1, size: [460, 280], segments: [{ x1: 0, y1: t, x2: 1, y2: t, dash: true }],
            alt: `The place of a stick over one second. It starts at ${n(s)}, jumps to ${n(p)} and swings around ${n(t)} in smaller and smaller steps. A dashed line marks the target at ${n(t)}.` }),
          number: over, unit: "%",
          slips: [[100 * past, "This is in percent of the whole axis. An overshoot is in percent of the way."], [100 * past / t, `The way starts at ${n(s)} and not at 0.`]].filter(([w]) => abs(w - over) > 0.6).map(([w, m]) => [round(w, 1), m]),
          score: [[1, `Reads the start ${n(s)}, the target ${n(t)} and the farthest place ${n(p)}.`], [1, `Divides ${n(past)} by ${n(way)}.`]],
          why: `It goes ${n(past)} too far on a way of ${n(way)}.`,
          again: 100 * max(...inCsharp(g, way, 10).map(v => -v)) / way,
        };
      },
    },
    {
      id: "when-is-it-settled", goal: 3, std: STD.graph, level: 2, points: 1, minutes: 1.5,
      make(r) {
        const all = [];
        for (let i = 40; i <= 75; i++) for (let k = 3; k <= 8; k++) { const g = i / 100, e = errors(g, k / 10, 60, 1).slice(1), n = settled(e), first = e.findIndex(v => abs(v) < NEAR); if (n >= 4 && n <= 8 && first < n - 1 && e.slice(0, 10).every(v => abs(abs(v) - NEAR) > 0.006 && abs(abs(round(v, 2)) - NEAR) > 0.006)) all.push([g, k / 10, n, first]); }
        const [g, start, n, first] = r.pick(all), e = errors(g, start, 60, 1).slice(1), seen = inCsharp(g, start, 60, 1).slice(1);
        let k = 0; seen.forEach((v, i) => { if (abs(v) >= NEAR) k = i + 1; });
        return {
          ask: "The table has the error of a loop after each correction. Settled means that the error stays within 0.05. After how many corrections has this loop settled?",
          given: [["Corrections", ...Array.from({ length: 10 }, (_, i) => String(i))], ["Error", ...e.slice(0, 10).map(v => r.n(v, 2))]],
          number: n,
          slips: [[first, `The error is within 0.05 there, but it leaves again. Settled means that it stays.`], [n - 1, "This is the last error that is too large. The next one is the first of those that stay."]].filter(([w], i, a) => i === 0 || w !== a[0][0]),
          why: `After ${n - 1} corrections the error is still ${r.n(e[n - 1], 2)}. From ${n} on it stays within 0.05.`,
          again: k,
        };
      },
    },
    {
      id: "choose-and-defend", goal: 3, std: STD.choose, level: 3, points: 3, minutes: 3,
      make(r) {
        const [what, limit] = r.pick(LIMITS), late = r.pick([1, 2]), dt = r.pick([0.05, 0.06, 0.08, 0.1, 0.2]);
        // A way of 0.40, as in the lab. Like the lab, it counts an overshoot from 0.012 on.
        const test = make => g => { const e = make(g, 0.4, 90, late).slice(late), n = settled(e), past = max(...e.map(v => -v)); return { g, n, time: clean((n + late) * dt), over: past > 0.012 ? round(100 * past / 0.4) : 0 }; };
        const pool = (late === 1 ? [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6] : [0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4]).map(test(errors)), good = pool.filter(p => p.over <= limit), quick = min(...good.map(p => p.n));
        const top = r.pick(good.filter(p => p.n === quick)), slow = r.pick(good.filter(p => p.n > quick + 1)), far = r.sample(pool.filter(p => p.over > limit + 2), 2).sort((a, b) => a.g - b.g), rows = [slow, top, ...far].sort((a, b) => a.g - b.g), s = v => `${r.n(v, 2)} s`;
        const again = rows.map(p => test(inCsharp)(p.g)), ok = again.filter(p => p.over <= limit).sort((a, b) => a.time - b.time);
        return {
          ask: `${what}. It should also be quick. Which gain do you build in? Defend it with its time and its overshoot, and say what speaks against another one.`,
          given: [["Gain", ...rows.map(p => String(p.g))], ["Settled in", ...rows.map(p => s(p.time))], ["Overshoot", ...rows.map(p => `${p.over} %`)]],
          words: `I build in ${top.g}. It settles in ${s(top.time)} and ${top.over ? `goes ${top.over} percent too far, which is allowed` : "doesn't go too far"}. With ${far[0].g} it goes ${far[0].over} percent too far. With ${slow.g} it needs ${s(slow.time)}.`,
          score: [[1, `Names the gain ${top.g}.`], [1, `Gives ${s(top.time)} and ${top.over} percent as reasons.`], [1, "Says that another gain is slower or goes too far, with a number."]],
          lines: 4,
          why: "First take out every gain that goes too far. The quickest of the others is the best.",
          again: [[ok[0].g, top.g], [ok[1].g, slow.g], [ok.length, 2], [ok[0].time, top.time], [ok[0].over, top.over], [again.find(p => p.g === far[0].g).over, far[0].over]],
        };
      },
    },
    {
      id: "one-message-late", goal: 4, std: [...STD.late, "§127.686(d)(4)(L)"], level: 2, points: 3, minutes: 3,
      make(r) {
        const s = r.pick([0, 0.1, 0.2]), way = r.nice.step(0.2, 0.6, 0.1), t = clean(s + way), g = r.pick([0.3, 0.4, 0.5, 0.6, 0.7]), e = errors(g, way, 4, 1), at = k => clean(t - e[k]), d = v => String(v).split(".")[1]?.length ?? 0, n = v => r.n(v, max(2, d(v))), from = s ? r.n(s, 1) : "0";
        // At message k the page measures e[k - 1], the program hears the one before, and the stick goes to at(k).
        const seen = runs(loop(`double x = ${s}, target = ${t}, gain = ${g}, heard = 0;`, 4, "double error = target - x;", "double old = heard;", "x = x + gain * old;", "heard = error;", "Console.WriteLine(error + \" \" + old + \" \" + x);")).map(clean);
        return {
          ask: `A program hears each error one message late. The gain is ${g}. The stick starts at ${from}, and its target is ${r.n(t, 2)}. Fill in the empty cells.`,
          table: [["Message", "1", "2", "3", "4"], ["Error now", n(e[0]), n(e[1]), null, null], ["Error it hears", "none", null, null, null], ["New place", from, null, null, null]],
          blanks: [e[2], e[3], e[0], e[1], e[2], at(2), at(3), at(4)],
          score: [[1, "Lets the program hear the error of the message before."], [1, "Has the new places at messages 2 and 3."], [1, "Has all of message 4."]],
          why: `The stick has not moved yet when message 2 is measured. So the program hears ${n(e[0])} twice and moves by ${n(clean(g * e[0]))} twice.`,
          again: [seen[6], seen[9], seen[4], seen[7], seen[10], seen[5], seen[8], seen[11]],
        };
      },
    },
    {
      id: "corrected-twice", goal: 4, std: STD.late, level: 3, points: 3, minutes: 3, family: "less",
      make(r) {
        const [who, where, unit, it, [lo, hi]] = r.pick(LATE), d = r.int(lo, hi), far = max(...inCsharp(1, d, 12, 1).map(v => d - v)), u = v => `${v} ${unit}`;
        return {
          ask: `${who} ${d} ${where}. Its program hears each error one message late, and the gain is 1. How far does the ${it} go before it turns back, and why? How does the gain have to change?`,
          words: `It goes ${u(2 * d)}, twice as far as it should. When the second error is measured, the ${it} has not moved yet. So the program hears ${u(d)} twice and corrects the same error twice. The gain has to be smaller.`,
          score: [[1, `Says that it goes ${u(2 * d)}, or ${u(d)} too far.`], [1, "Says that the program hears the old error again and corrects it twice."], [1, "Says that the gain has to be smaller."]],
          lines: 4,
          why: "A late number still shows the error from before the last correction.",
          again: [[far, 2 * d], [max(...inCsharp(0.25, d, 40, 1).map(v => d - v)) <= d + 1e-6, true]],
        };
      },
    },
    {
      id: "who-needs-less", goal: 4, std: STD.late, level: 1, points: 1, minutes: 1, family: "less",
      make(r) {
        const names = ["P", "Q", "R", "S"], step = r.pick([0.02, 0.05, 0.1, 0.2]), waits = r.shuffle([0, 1, 2, 3]), least = r.chance(), right = waits.indexOf(least ? 3 : 0), t = k => k ? `${r.n(clean(k * step), 2)} s late` : "at once";
        // The largest gain that never passes the target, tried in steps of 0.01.
        const best = late => { let g = 1; while (min(...errors(clean(g), 1, 120, late)) < -1e-9) g -= 0.01; return g; }, by = waits.map(best), want = least ? min(...by) : max(...by);
        return {
          ask: `Four machines run the same loop and have to stop at their target without passing it. Which one ${least ? "needs the smallest gain" : "can have the largest gain"}?`,
          given: [["Machine", ...names], ["Answers come", ...waits.map(t)]],
          choices: names.map(n => `Machine ${n}`), right, keepOrder: true,
          slips: waits.map((w, i) => i === right ? null : `Its answers come ${t(w)}. Those of machine ${names[right]} come ${least ? "later" : "sooner"}.`),
          why: "Late answers let a program correct an old error again, so it needs smaller corrections.",
          again: names.filter((_, i) => same(by[i], want)).map(n => `Machine ${n}`).join(" or "),
        };
      },
    },
  ],
};
