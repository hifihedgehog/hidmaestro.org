// The questions of C04, "Swing". Every program a question shows runs in the C# of the lab. Swings of 20 to 40 seconds are
// stepped here in the same way, and the C# checks the first steps of them.
import { runAll } from "../code/lab.mjs";
import { graph, round } from "./lib.mjs";

const { PI, abs, cos, max, sin, sqrt } = Math, G = 9.81;
const STD = {
  steps: ["F-BF.A.1a", "S1-XCS-XC-02"], line: ["SC.912.PE.3.3", "CSA 1.6.A"], theory: ["§112.45(c)(2)(C)", "Physics 1 7.2.A"], real: ["SC.912.N.1.1", "PHYS 2125 outcome 3"],
  energy: ["§112.45(c)(7)(B)", "Physics 1 7.4.A"], judge: ["HS-DAT-DI-26", "SC.912.P.10.2"], repair: ["§127.403(d)(5)(B)", "CSP CRD-2.I"], limits: ["CTE-IT.912.9005220.5.2", "CCC Systems and System Models (9-12)"], growth: ["F-LE.A.1c"],
};

/** A program in the lab's C#. It stops the question when the program does not run. */
function runs(source) {
  const q = runAll(source);
  if (!q.ok) throw new Error(`the program stopped: ${JSON.stringify(q.error)}`);
  return q.text.trim().split(/\s+/).map(Number);
}
/** A program that repeats the lines of one step. */
const program = (head, times, lines) => [head, `for (int i = 0; i < ${times}; i++)`, "{", ...lines.map(l => "    " + l), "}"].join("\n");
/** Two lines of a program change places. Lines count from 1. */
const swapped = (source, a, b) => { const l = source.split("\n"); [l[a - 1], l[b - 1]] = [l[b - 1], l[a - 1]]; return l.join("\n"); };
/** A line of code with a space on both sides of each of its signs or on none, and with `one` also on one side. The first one has them all. */
const SPACES = [s => ` ${s} `, s => s, s => ` ${s}`, s => `${s} `];
const spacings = (line, one) => { const t = line.split(" "), n = one ? 4 : 2; return Array.from({ length: n ** (t.length >> 1) }, (_, m) => t.map((s, i) => i % 2 ? SPACES[Math.floor(m / n ** (i >> 1)) % n](s) : s).join("")); };
const clean = v => +v.toFixed(9), same = (a, b, d = 1e-9) => abs(a - b) <= d;

/** The angle and the speed after each step of time. old: the angle moves with the speed from before the step. */
function swing({ a, k, dt, n, old, pull = sin }) {
  const out = []; let v = 0;
  for (let i = 0; i < n; i++) { const p = -k * pull(a); if (old) { a += v * dt; v += p * dt; } else { v += p * dt; a += v * dt; } out.push([a, v]); }
  return out;
}
/** What a run of so many seconds shows: the largest swing in percent of the start, and the time of one swing. */
function measure({ a, L, dt, seconds, old }) {
  const n = Math.round(seconds / dt), all = swing({ a, k: G / L, dt, n, old }), up = [];
  all.forEach(([y], i) => { const x = i && all[i - 1][0]; if (i && x < 0 && y >= 0) up.push((i + x / (x - y)) * dt); });
  return { n, size: round(100 * max(...all.map(s => abs(s[0]))) / a), T: (up.at(-1) - up[0]) / (up.length - 1) };
}
/** The first 60 steps of such a run, in C# and here, agree. */
function agrees({ a, L, dt, old }) {
  const lines = ["double pull = -g / length * Math.Sin(angle);", ...(old ? ["angle += speed * dt;", "speed += pull * dt;"] : ["speed += pull * dt;", "angle += speed * dt;"])];
  const [angle, speed] = runs(program(`double g = 9.81, length = ${L}, angle = ${a}, speed = 0, dt = ${dt};`, 60, lines) + "\nConsole.WriteLine(angle + \" \" + speed);"), here = swing({ a, k: G / L, dt, n: 60, old }).at(-1);
  return same(angle, here[0], 1e-7) && same(speed, here[1], 1e-7);
}
const energy = (L, a) => G * L * (1 - cos(a));
/** graph() writes the seconds beside the middle line, where the swing runs through them. Here they stand below the grid. */
function below(g) {
  const { top, bottom } = g.frame, mid = (top + bottom) / 2, row = y => `y="${+(y + 16 * 0.355).toFixed(2)}" text-anchor="middle" font-size="16"`;
  const look = name => [mid + 17, mid - 17].reduce((s, y) => s.replaceAll(row(y), row(bottom + 14)), g.look(name));
  return { alt: g.alt, look, frame: g.frame, get svg() { return look("light"); }, get dark() { return look("dark"); }, get width() { return g.width; }, get height() { return g.height; }, faults: () => g.faults(), toJSON: () => ({ ...g.toJSON(), svg: look("print") }) };
}
const WORD = { 5: "five", 10: "ten", 15: "fifteen", 20: "twenty" }, ONE_LESS = { 5: "four", 10: "nine", 15: "fourteen", 20: "nineteen" };

export default {
  lesson: "C04",
  title: "Swing",
  grades: [11, 13],
  goals: [
    "Write a pendulum's law of motion as lines of a program that run again and again.",
    "Measure the period of a simulated and of a real pendulum and compare it with 2π√(L/g).",
    "Decide from the swing and its energy which of two programs is true to physics.",
    "Say what a shorter time step changes and what it can't repair.",
  ],
  questions: [
    {
      id: "what-a-line-does", goal: 1, std: STD.steps, level: 1, points: 1, minutes: 1, family: "line",
      make(r) {
        const start = r.nice.step(0.1, 0.5, 0.05), first = r.pick(["speed", "angle"]), order = ["pull", first, first === "speed" ? "angle" : "speed"], at = r.int(0, 2), line = at + 4;
        const LINE = { pull: "double pull = -9.81 * Math.Sin(angle);", speed: "speed += pull * dt;", angle: "angle += speed * dt;" };
        const DOES = { pull: "It works out the pull from the angle", speed: "It changes the speed by the pull", angle: "It changes the angle by the speed" };
        const code = program(`double angle = ${start}, speed = 0, dt = 0.01;`, r.pick([100, 200, 300]), order.map(k => LINE[k])), others = order.filter((_, i) => i !== at);
        // Without the marked line, what it does is missing.
        const q = runAll(code.split("\n").filter((_, i) => i !== line - 1).join("\n") + "\nConsole.WriteLine(speed);");
        return {
          ask: `This program moves a pendulum in small steps of time. What does line ${line} do?`,
          code, mark: [line],
          choices: [DOES[order[at]], ...others.map(k => DOES[k]), "It makes the step of time longer"], right: 0,
          slips: [null, ...others.map(k => `Line ${order.indexOf(k) + 4} does that.`), "`dt` gets its number in line 1 and keeps it."],
          why: { pull: "The sine of the angle says how hard gravity pulls. The minus sign lets the pull point back to the middle.", speed: "`+=` adds to the speed. It adds the pull times the step of time.", angle: "`+=` adds to the angle. It adds the speed times the step of time." }[order[at]],
          again: DOES[!q.ok ? "pull" : +q.text === 0 ? "speed" : "angle"],
        };
      },
    },
    {
      id: "two-passes", goal: 1, std: STD.steps, level: 2, points: 3, minutes: 3, family: "line",
      make(r) {
        const a = r.pick([0.1, 0.2, 0.3, 0.4, 0.5]), [k, dt] = r.pick([[10, 0.1], [20, 0.1], [5, 0.2], [10, 0.2], [15, 0.2]]), old = r.chance();
        const lines = [`double pull = -${k} * angle;`, ...(old ? ["angle += speed * dt;", "speed += pull * dt;"] : ["speed += pull * dt;", "angle += speed * dt;"])];
        const head = `double angle = ${a}, speed = 0, dt = ${dt};`, code = program(head, 2, lines), n = v => r.n(v, max(0, (String(v).split(".")[1] ?? "").length));
        const [[a1, v1], [a2, v2]] = swing({ a, k, dt, n: 2, old, pull: x => x }).map(s => s.map(clean)), pulls = [clean(-k * a), clean(-k * a1)];
        return {
          ask: "This program moves a weight in two steps of time. What are the speed and the angle after each pass through the loop?",
          code,
          table: [["After", "speed", "angle"], ["Pass 1", null, null], ["Pass 2", null, null]],
          blanks: [v1, a1, v2, a2],
          score: [[1, "Has both numbers of pass 1."], [1, "Has the speed after pass 2."], [1, "Has the angle after pass 2."]],
          work: [`Pass 1: the pull is ${n(pulls[0])}, the speed ${n(v1)}, the angle ${n(a1)}.`, `Pass 2: the pull is ${n(pulls[1])}, the speed ${n(v2)}, the angle ${n(a2)}.`],
          why: old ? `Line 5 moves the angle with the speed from before the step. In pass 1 that is 0, so the angle stays at ${a}.` : `Line 5 changes the speed, and line 6 moves the angle with the new speed. So the angle moves in pass 1 already.`,
          again: runs(program(head, 2, [...lines, "Console.WriteLine(speed + \" \" + angle);"])).map(clean),
        };
      },
    },
    {
      id: "write-the-line", goal: 1, std: STD.line, level: 2, points: 2, minutes: 2,
      make(r) {
        const what = r.pick(["angle", "place", "height"]), moves = r.chance(), dt = r.pick([0.01, 0.02, 0.05]), v = r.pick([0.5, 1.5, 2, 2.5, 3]), x = r.nice.step(0.1, 0.9, 0.1), p = -r.nice.step(1, 8, 0.5);
        const [y, s] = moves ? [what, "speed"] : ["speed", "pull"], from = moves ? x : v, by = moves ? v : p;
        const head = `double ${moves ? `${what} = ${x}, speed = ${v}` : `speed = ${v}, pull = ${p}`}, dt = ${dt};`, good = `${y} += ${s} * dt;`;
        const short = [good, `${y} += dt * ${s};`], long = [`${y} = ${y} + ${s} * dt;`, `${y} = ${y} + dt * ${s};`, `${y} = ${s} * dt + ${y};`, `${y} = dt * ${s} + ${y};`];
        const ways = [...short.flatMap(w => spacings(w, true)), ...long.flatMap(w => spacings(w))], indented = [...short, ...long].flatMap(w => spacings(w)).map(w => "    " + w);
        const tries = [good, `${y} = ${s} * dt;`, `${y} += ${s};`, `${y} += dt;`, `${y} -= ${s} * dt;`, `${s} += ${y} * dt;`];
        return {
          ask: `A program moves a weight in small steps of time. Write exactly the line that changes \`${y}\` by the ${s} in one step.`,
          code: head,
          text: good, same: [...ways.slice(1), ...indented], exact: true,
          slips: [[`${y} = ${s} * dt;`, `With \`=\` the old \`${y}\` is gone. \`+=\` adds to it.`], [`${y} += ${s};`, "This adds what a whole second brings. One step is `dt` long."], [good.slice(0, -1), "The semicolon at the end is missing."]],
          score: [[1, `Adds to \`${y}\` and keeps what is there.`], [1, `Adds \`${s}\` times \`dt\`.`]],
          why: `In one step \`${y}\` changes by \`${s} * dt\`. \`${y} = ${y} + ${s} * dt;\` is right too.`,
          again: tries.filter(t => same(runs(`${head}\n${t}\nConsole.WriteLine(${y});`)[0], from + by * dt)).join("\n"),
        };
      },
    },
    {
      id: "no-minus-sign", goal: 1, std: STD.steps, level: 2, points: 1, minutes: 1,
      make(r) {
        const a = r.nice.step(0.05, 0.3, 0.05), n = r.pick([50, 60, 70, 80]), first = r.chance(), lines = ["double pull = 9.81 * Math.Sin(angle);", ...(first ? ["speed += pull * dt;", "angle += speed * dt;"] : ["angle += speed * dt;", "speed += pull * dt;"])];
        const head = `double angle = ${a}, speed = 0, dt = 0.01;`, t = runs(program(head, n, [...lines, "Console.WriteLine(angle);"]));
        const way = t.slice(1).map((x, i) => x - t[i]), goes = t[0] >= a && way.every((d, i) => d > (i ? way[i - 1] : 0)), says = ["It moves away from the middle, faster and faster", "It swings, but it starts toward the other side", "It swings as if the minus sign were there", "It stays at the angle where it starts"];
        return {
          ask: "Somebody left out the minus sign in line 4. What does the weight do when this program runs?",
          code: program(head, n, lines), mark: [4],
          choices: says, right: 0,
          slips: [null, "For a swing the pull has to point back to the middle.", "The sign decides which way the weight is pulled.", `The pull is 9.81 · sin(${a}), and that is more than 0.`],
          why: "The pull points away from the middle now. The farther out the weight is, the harder it is pulled away.",
          again: goes ? says[0] : says[2],
        };
      },
    },
    {
      id: "period", goal: 2, std: STD.theory, level: 1, points: 1, minutes: 1.5, family: "formula",
      make(r) {
        const L = r.nice.step(0.3, 2.5, 0.05), T = 2 * PI * sqrt(L / G);
        // A small swing in short steps takes the same time.
        const seen = measure({ a: 0.02, L, dt: 0.002, seconds: 12, old: false }).T;
        return {
          ask: `A weight hangs on a string of ${r.n(L, 2)} m. How long does one small swing take? The period is $2\\pi\\sqrt{L/g}$, with g = 9.81 m/s². Round to two decimals.`,
          number: T, round: 2, unit: "s",
          slips: [[PI * sqrt(L / G), "This is half a swing. The 2 is missing."], [2 * PI * L / G, "The root is missing."], [2 * PI * sqrt(G / L), "L and g have changed places."]],
          why: `$2\\pi\\sqrt{${r.n(L, 2)}/9.81}$ = ${r.n(T, 2)} s.`,
          again: seen,
        };
      },
    },
    {
      id: "string-from-a-graph", goal: 2, std: ["F-IF.B.4", "Physics 1 7.2.A"], level: 2, points: 2, minutes: 2, family: "formula",
      make(r) {
        const [n, end] = r.pick([[2, 4], [2, 5], [3, 4], [3, 5], [4, 5], [4, 6], [5, 6], [3, 6], [5, 8], [4, 7]]), T = end / n, a = r.pick([0.05, 0.1, 0.15, 0.2]), L = G * (T / (2 * PI)) ** 2, back = { 2: "second", 3: "third", 4: "fourth", 5: "fifth" }[n];
        // The length whose period fits, found by halving.
        let lo = 0.01, hi = 10; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (2 * PI * sqrt(mid / G) < T) lo = mid; else hi = mid; }
        return {
          ask: "The graph shows the angle of a weight on a string over time in seconds. How long is the string? The period is $2\\pi\\sqrt{L/g}$, with g = 9.81 m/s². Round to two decimals.",
          figure: below(graph({ curves: [{ f: t => a * cos(2 * PI * t / T) }], x: [0, end], y: [-a, a], xname: "s", yname: "rad", xstep: 1, ystep: a, size: [460, 230],
            alt: `The angle over ${end} seconds. It swings between ${a} and −${a} rad. It starts at ${a} rad and is back there for the ${back} time after exactly ${end} seconds.` })),
          number: L, round: 2, unit: "m",
          slips: [[G * T / (2 * PI), "The time of one swing has to be squared."], [G * (end / (2 * PI)) ** 2, `This takes ${end} s for one swing. In that time the weight swings ${n} times.`], [G * (T / PI) ** 2, "The 2 of the formula is missing."]],
          work: [`${n} swings take ${end} s, so one takes ${r.n(T, Number.isInteger(T * 10) ? 1 : 2)} s.`, `Solve the formula for L: $L = g \\cdot (\\frac{T}{2\\pi})^2$ = ${r.n(L, 2)} m.`],
          why: `One swing takes ${end}/${n} seconds. The formula, solved for L, gives ${r.n(L, 2)} m.`,
          again: lo,
        };
      },
    },
    {
      id: "start-at-one", goal: 2, std: STD.real, level: 2, points: 2, minutes: 2,
      make(r) {
        const n = r.pick([5, 10, 15, 20]), L = r.nice.step(0.5, 1.6, 0.1), time = round((n - 1) * 2 * PI * sqrt(L / G) * (1 + (r() - 0.5) / 60), 1);
        let count = 0; for (let k = 1; k < n; k++) count++;
        return {
          ask: `Somebody times a weight on a string. They start the stopwatch at "one" and stop it at "${WORD[n]}". It shows ${r.n(time, 1)} s. How long does one swing take? Round to two decimals.`,
          number: time / (n - 1), round: 2, unit: "s",
          slips: [[time / n, `This divides by ${n}. From "one" to "${WORD[n]}" there are only ${ONE_LESS[n]} swings.`], [time / (n + 1), `This divides by ${n + 1}. From "one" to "${WORD[n]}" there are only ${ONE_LESS[n]} swings.`]],
          score: [[1, `Counts ${n - 1} swings.`], [1, `Divides ${r.n(time, 1)} s by ${n - 1}.`]],
          why: `From "one" to "${WORD[n]}" the weight swings ${n - 1} times. A count from "zero" to "${WORD[n]}" has ${n} swings.`,
          again: time / count,
        };
      },
    },
    {
      id: "energy-at-the-top", goal: 3, std: STD.energy, level: 2, points: 2, minutes: 2,
      make(r) {
        const L = r.pick([0.5, 0.8, 1, 1.2, 1.5, 2]), a = r.nice.step(0.3, 1, 0.1), e = energy(L, a);
        return {
          ask: `Each kilogram on a string has the energy g · L · (1 − cos(angle)), counted from its lowest point, with g = 9.81 m/s². How much is that at the top of a swing that reaches ${r.n(a, 1)} rad, on a string of ${r.n(L, 1)} m? Round to two decimals.`,
          number: e, round: 2, unit: "J",
          slips: [[energy(L, a * PI / 180), "The calculator is set to degrees. The angle is in radians."], [G * L * cos(a), "This leaves out the 1 and the minus sign."], [L * (1 - cos(a)), "This is the height in meters. Multiply it by g."]],
          score: [[1, `Has the height, ${r.n(L * (1 - cos(a)), 3)} m.`], [1, "Multiplies it by 9.81."]],
          why: `The weight hangs ${r.n(L, 1)} · (1 − cos(${r.n(a, 1)})) = ${r.n(L * (1 - cos(a)), 3)} m above its lowest point, and 9.81 times that is ${r.n(e, 2)} J.`,
          // The height from the side that the weight hangs away from the middle.
          again: G * (L - sqrt(L * L - (L * sin(a)) ** 2)),
        };
      },
    },
    {
      id: "out-of-nothing", goal: 3, std: STD.judge, level: 2, points: 2, minutes: 2,
      make(r) {
        const kinds = r.shuffle(r.pick([["up", "up", "same", "down", "down"], ["up", "up", "same", "same", "down"], ["up", "up", "up", "same", "down"]])), names = ["P", "Q", "R", "S", "T"];
        const rows = kinds.map(k => { const a = r.nice.step(0.1, 0.5, 0.05), b = k === "same" ? a : k === "up" ? round(a * (1.2 + 1.6 * r()), 2) : round(a * (0.4 + 0.45 * r()), 2); return { k, a, b }; });
        return {
          ask: "Five programs each move a pendulum for 30 s, and nobody pushes it. The table has its largest angle in the first and in the last swing. Which programs make energy out of nothing? Choose all.",
          given: [["Program", "First swing", "Last swing"], ...rows.map((q, i) => [names[i], `${r.n(q.a, 2)} rad`, `${r.n(q.b, 2)} rad`])],
          choices: names.map(n => `Program ${n}`), rights: rows.map((q, i) => q.k === "up" ? i : -1).filter(i => i >= 0), keepOrder: true,
          slips: rows.map(q => q.k === "up" ? null : q.k === "same" ? "Its swing stays the same, and so does its energy." : "Its swing gets smaller, so it loses energy. Air does that to a real weight."),
          why: "In a wider swing the weight climbs higher, so it has more energy. Nobody gave it any.",
          again: rows.map((q, i) => energy(1, q.b) > energy(1, q.a) + 1e-9 ? `Program ${names[i]}` : "").filter(Boolean),
        };
      },
    },
    {
      id: "change-places", goal: 3, std: STD.repair, level: 3, points: 2, minutes: 2,
      make(r) {
        const x = r.pick(["place", "height", "offset"]), k = r.pick([20, 25, 30, 40, 50]), a = r.nice.step(0.1, 0.5, 0.1), dt = 0.02, extra = r.int(1, 3);
        const lines = [`double pull = -${k} * ${x};`, `${x} += speed * dt;`, "speed += pull * dt;"]; lines.splice(extra, 0, "time += dt;");
        const code = program(`double ${x} = ${a}, speed = 0, time = 0, dt = ${dt};`, 200, lines), at = s => lines.indexOf(s) + 4, move = at(`${x} += speed * dt;`), change = at("speed += pull * dt;"), clock = at("time += dt;");
        const steady = p => { const q = runAll(swapped(code, ...p).replace(/\n\}$/, `\n    Console.WriteLine(${x});\n}`)); return q.ok && max(...q.text.trim().split(/\s+/).map(v => abs(+v))) < 1.1 * a; };
        // Other swaps repair the program too, such as the lines of the pull and of the place. None of them is a choice.
        const key = [move, change], all = [key, ...[[4, 5], [4, 6], [4, 7], [5, 6], [5, 7], [6, 7]].filter(p => String(p) !== String(key) && !steady(p))], say = ([p, q]) => `Lines ${p} and ${q}`;
        const slip = ([p, q]) => p === 4 && q !== 5 ? `The pull would be worked out too late. Line ${change} needs it.` : "`time` only counts the seconds. The old speed still moves the weight.";
        return {
          ask: "A weight hangs on a spring. This program runs without a message, but its weight swings wider and wider, and nobody pushes it. Which two lines can change places to repair it?",
          code,
          choices: all.map(say), right: 0, slips: all.map((p, i) => i ? slip(p) : null),
          why: `Line ${move} uses the speed from before the step. With line ${change} first, it uses the new one.`,
          again: all.filter(steady).map(say).join(" or "),
        };
      },
    },
    {
      id: "two-programs", goal: 3, std: [...STD.judge, "SEP Engaging in Argument from Evidence (9-12)"], level: 3, points: 3, minutes: 3,
      make(r) {
        const L = r.pick([0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5]), dt = r.pick([0.008, 0.01, 0.012]), seconds = r.pick([20, 30]), set = { a: 0.1, L, dt, seconds }, bad = measure({ ...set, old: true }), good = measure({ ...set, old: false });
        const names = r.chance() ? ["P", "Q"] : ["Q", "P"], real = round(2 * PI * sqrt(L / G) + (r() - 0.5) * 0.04, 2), left = r.int(70, 90), row = (n, m) => [`Program ${n}`, `${r.n(m.T, 2)} s`, `${r.n(m.size)} %`];
        const rows = [row(names[0], bad), row(names[1], good)].sort((p, q) => p[0] < q[0] ? -1 : 1);
        return {
          ask: `Two programs and a real weight swing on strings of the same length for ${seconds} s. Nobody pushes them. The last column compares the last swing with the first one. Which program is true to physics? Use both columns in your answer.`,
          given: [["", "One swing", "Last swing"].map(s => s || "Pendulum"), ...rows, ["Real weight", `${r.n(real, 2)} s`, `${left} %`]],
          words: `Program ${names[1]}. The times of one swing are so close that they can't decide it. The size of the swing can. Nobody pushes the weight, so its swing may stay or get smaller, as the real one does. In program ${names[0]} it grows to ${r.n(bad.size)} percent, so that program makes energy out of nothing.`,
          score: [[1, `Names program ${names[1]}.`], [1, `Says that program ${names[0]} swings wider without a push, so its energy comes from nowhere.`], [1, "Says that the times are too close to decide it, or that the real swing gets smaller and never wider."]],
          why: "A period that is nearly right proves little. The energy decides.",
          again: [[agrees({ ...set, old: true }) && agrees({ ...set, old: false }), true], [good.size, 100], [bad.size > 120, true], [abs(bad.T - good.T) < 0.03, true]],
        };
      },
    },
    {
      id: "how-many-steps", goal: 4, std: STD.limits.slice(0, 1), level: 1, points: 1, minutes: 1,
      make(r) {
        const seconds = r.pick([5, 10, 15, 20, 30, 40, 60]), dt = r.pick([0.001, 0.002, 0.004, 0.005, 0.01, 0.02, 0.05]), n = clean(seconds / dt);
        let count = 0; for (let ms = 0; ms < seconds * 1000; ms += round(dt * 1000)) count++;
        return {
          ask: `A program follows a pendulum for ${seconds} s. Its time step is ${dt} s. How many steps does it take?`,
          number: n,
          slips: [[clean(seconds * dt), "The time was multiplied by the step. How often does the step fit into it?"], [n / 10, "A zero got lost."], [n * 10, "This has one zero too many."]],
          why: `${seconds} s divided by ${dt} s is ${r.n(n)}.`,
          again: count,
        };
      },
    },
    {
      id: "does-it-repair", goal: 4, std: STD.limits, level: 3, points: 3, minutes: 3,
      make(r) {
        const L = r.pick([0.8, 1, 1.2, 1.5, 2]), a = r.pick([0.05, 0.1]);
        // Only runs whose weight stays far below the top.
        const [seconds, ...steps] = r.pick([[24, 0.016, 0.008, 0.004], [32, 0.016, 0.008, 0.004], [40, 0.016, 0.008, 0.004], [24, 0.012, 0.006, 0.003], [30, 0.012, 0.006, 0.003], [36, 0.012, 0.006, 0.003], [20, 0.01, 0.005, 0.0025], [30, 0.01, 0.005, 0.0025], [40, 0.01, 0.005, 0.0025]].filter(([s, dt]) => G / L * dt * s < 5));
        const m = steps.map(dt => measure({ a, L, dt, seconds, old: true })), n = v => r.n(v), size = q => `${n(q.size)} %`;
        return {
          ask: "In this program the old speed moves the angle, and then the speed changes. The table shows how wide its pendulum swings at the end. Does a shorter time step repair the program? Say what gets better and what stays wrong, with two numbers.",
          given: [["Time step", "Steps", "Largest swing"], ...steps.map((dt, i) => [`${dt} s`, n(m[i].n), size(m[i])])],
          words: `No. With ${steps[2]} s the swing reaches ${n(m[2].size)} percent in place of ${n(m[0].size)} percent, so it grows less. But it still grows, and nobody pushes it. The computer also has four times as many steps to do. Only the order of the lines ends the growth. The speed has to change first.`,
          score: [[1, "Says that the swing grows less, with two numbers of the table."], [1, "Says that it still grows, so the program stays wrong."], [1, "Says that the speed has to change before it moves the angle, or that the computer has more steps to do."]],
          why: "A shorter step makes each mistake smaller. It doesn't take it away.",
          again: [[agrees({ a, L, dt: steps[0], old: true }), true], [m[0].size > m[1].size && m[1].size > m[2].size && m[2].size > 100, true], [m[2].n, 4 * m[0].n], [measure({ a, L, dt: steps[0], seconds, old: false }).size, 100]],
        };
      },
    },
    {
      id: "growth-in-steps", goal: 4, std: STD.growth, level: 2, points: 2, minutes: 2,
      make(r) {
        const p = r.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]), n = r.pick([400, 500, 600, 800, 900, 1000, 1200]), by = 1 + p / 100, e = by ** n;
        let left = 1; for (let i = 0; i < n; i++) left += left * p / 100;
        return {
          ask: `In a program, each step of time adds ${p} percent to the energy of a pendulum. How many times the energy of the start does it have after ${r.n(n)} steps? Round to one decimal.`,
          number: e, round: 1,
          slips: [[1 + n * p / 100, "Each step adds to what has grown already, so the growth gets faster."], [n * p / 100, "This adds up the percents. Each step multiplies the energy."]],
          score: [[1, `Multiplies by ${clean(by)} in each step.`], [1, `Works out ${clean(by)} to the power of ${r.n(n)}.`]],
          why: `Each step multiplies the energy by ${clean(by)}, so ${r.n(n)} steps multiply it by $${clean(by)}^{${n}}$, about ${r.n(e, 1)}.`,
          again: left,
        };
      },
    },
  ],
};
