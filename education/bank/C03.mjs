// The questions of C03, "Draw With a Stick". The key is worked out with cosine and sine here, and a second time from
// what the program does when it runs in the C# of the lab.
import { runAll } from "../code/lab.mjs";
import { plane, graph } from "./lib.mjs";

const { PI, abs, max, min, round, sign } = Math, F = { Cos: Math.cos, Sin: Math.sin };
const RADII = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const TIMES = ["", "once", "twice", "three times", "four times", "five times", "six times", "seven times"], COUNT = ["", "one", "two", "three", "four", "five", "six", "seven"];

// One direction of the stick is [a, f, k] and means a * f(k * t).
const term = ([a, f, k = 1]) => `${a} * Math.${f}(${k === 1 ? "t" : `${k} * t`})`;
const value = ([a, f, k = 1], t) => a * F[f](k * t);
const pair = (x, y) => `double x = ${term(x)};\ndouble y = ${term(y)};`;
const loop = (x, y, to = "2 * Math.PI") => `for (double t = 0; t < ${to}; t += 0.05)\n{\n${pair(x, y).replace(/^/gm, "    ")}\n    pad.Stick(x, y);\n    pad.Wait(10);\n}`;

/** The eight ways around a circle: which function each direction has, and its sign. */
const CIRCLES = [["Cos", "Sin"], ["Sin", "Cos"]].flatMap(([f, g]) => [1, -1].flatMap(p => [1, -1].map(q => a => [[p * a, f], [q * a, g]])));
const PLACE = { right: "on the right", top: "at the top", left: "on the left", bottom: "at the bottom" };
const placeOf = ([x, y]) => abs(x) > abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "top" : "bottom";
/** Which way the dot goes, from its start (px, py) and its first step (vx, vy). */
const wayOf = ([px, py], [vx, vy]) => px * vy - py * vx > 0 ? "counterclockwise" : "clockwise";
/** The ways that the lesson and its sheet don't show: without the first program, figure 1 of task 5 and task 6. */
const NEW = CIRCLES.filter((_, i) => ![0, 2, 4].includes(i));
const facts = ([x, y]) => { const a = [value(x, 0), value(y, 0)], b = [value(x, 0.01), value(y, 0.01)]; return { at: placeOf(a), way: wayOf(a, [b[0] - a[0], b[1] - a[1]]) }; };
/** What changes first: the direction with the sine starts at 0. */
const first = c => { const [n, s] = c[0][1] === "Sin" ? ["x", c[0][0]] : ["y", c[1][0]], f = facts(c); return `First ${n} ${s > 0 ? "grows" : "gets smaller"}, so the dot goes ${n === "x" ? (s > 0 ? "right" : "left") : s > 0 ? "up" : "down"}. From the ${f.at}, that is ${f.way}.`; };

const kept = new Map();
/** Where a program puts the stick, one point after the other, y upward. It stops the question when the program does not run. */
function run(source) {
  if (kept.has(source)) return kept.get(source);
  const r = runAll("var pad = new Pad();\n" + source);
  if (!r.ok) throw new Error(`the program stopped: ${JSON.stringify(r.error)}`);
  const points = r.sent.slice(1).map(s => [s.sticks[0][0], -s.sticks[0][1]]);
  if (kept.size > 300) kept.clear();
  kept.set(source, points);
  return points;
}
// The same facts, taken from the points.
const ran = p => ({ at: placeOf(p[0]), way: wayOf(p[0], [p[2][0] - p[0][0], p[2][1] - p[0][1]]) });
const tenth = v => round(v * 10) / 10 || 0, reach = (p, i) => tenth(max(...p.map(q => abs(q[i]))));
const turns = p => { let s = 0; p.forEach((b, i) => { if (!i) return; const a = p[i - 1]; s += Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); }); return round(abs(s) / 2 / PI); };
/** How often a closed way reaches its farthest place in one direction. */
const touches = v => { const top = max(...v) - 0.012, far = v.map(x => x > top); return far.filter((b, i) => b && !far.at(i - 1)).length; };

const n1 = (r, v) => r.n(v, Number.isInteger(v) ? 0 : 1), point = (r, [x, y]) => `(${n1(r, x)}, ${n1(r, y)})`;
const formula = (r, name, [a, f]) => `${name} = ${r.n(a, 1)} ${f.toLowerCase()} t`;
const QUARTERS = [[0, "0"], [PI / 2, "π/2"], [PI, "π"], [3 * PI / 2, "3π/2"]];

/** graph() writes the numbers of the time beside the middle line, where a wave runs through them. Here they stand below the
 *  grid. Where graph() puts them elsewhere one day, the picture stays as graph() draws it. */
function below(g) {
  const { top, bottom } = g.frame, mid = (top + bottom) / 2, row = y => `y="${+(y + 16 * 0.355).toFixed(2)}" text-anchor="middle" font-size="16"`;
  const look = name => [mid + 17, mid - 17].reduce((s, y) => s.replaceAll(row(y), row(bottom + 14)), g.look(name));
  return { alt: g.alt, look, frame: g.frame, get svg() { return look("light"); }, get dark() { return look("dark"); }, get width() { return g.width; }, get height() { return g.height; }, faults: () => g.faults(), toJSON: () => ({ ...g.toJSON(), svg: look("print") }) };
}
/** A wave over time, and what a reader without the picture needs from it. T: seconds for one wave of t. */
function waveOf(r, w, T, end, size) {
  const [a, f, k = 1] = w, x = s => value(w, 2 * PI * s / T), P = T / k, shift = f === "Cos" ? 0 : 0.25, up = a > 0 ? shift : (shift + 0.5) % 1, down = (up + 0.5) % 1;
  const at = from => { const o = []; for (let s = from * P; s < end + 1e-6; s += P) o.push(String(+s.toFixed(2))); return o.length < 2 ? o.join("") : o.slice(0, -1).join(", ") + " and " + o.at(-1); };
  return below(graph({ x: [0, end], y: [-1, 1], xstep: 0.5, ystep: 0.2, xname: "s", yname: "x", size, curves: [{ f: x }],
    alt: `A wave of x over ${end} seconds. It starts at ${n1(r, x(0))}. Its highest places are ${n1(r, abs(a))}, at ${at(up)} seconds. Its lowest places are ${n1(r, -abs(a))}, at ${at(down)} seconds.` }));
}

export default {
  lesson: "C03",
  title: "Draw With a Stick",
  grades: [9, 12],
  goals: [
    "Explain how x = r cos t and y = r sin t lead a dot around a circle.",
    "Predict what a new radius, start, direction or speed does to the figure, and check it.",
    "Read amplitude and period from the graph of x over time.",
  ],
  questions: [
    {
      id: "start", goal: 1, std: ["F-TF.A.2"], level: 1, points: 1, minutes: 1, family: "start",
      make(r) {
        const a = r.pick(RADII), [x, y] = r.pick(NEW)(a), here = [value(x, 0) || 0, value(y, 0) || 0], turned = [here[1], here[0]];
        const all = [here, here.map(v => -v || 0), turned, turned.map(v => -v || 0)], minus = min(...here) < 0;
        return {
          ask: "A dot moves with these two lines, and t starts at 0. Where does the dot start?",
          code: pair(x, y),
          choices: all.map(p => point(r, p)), right: 0,
          slips: [null, minus ? "The minus in front of the cosine got lost." : "The number in front of the cosine has no minus.", "This takes 1 for the sine of 0. It is the cosine of 0 that is 1.", "This takes 1 for the sine of 0. It is the cosine of 0 that is 1."],
          why: `At t = 0 the cosine is 1 and the sine is 0. So x is ${n1(r, here[0])} and y is ${n1(r, here[1])}.`,
          again: point(r, run(loop(x, y))[0].map(tenth)),
        };
      },
    },
    {
      id: "quarter-turns", goal: 1, std: ["Precalculus 4.1.A", "Precalculus 3.3.A"], level: 2, points: 3, minutes: 3, family: "angle",
      make(r) {
        const a = r.pick(RADII), [x, y] = r.pick(NEW)(a), p = run(loop(x, y));
        return {
          ask: `A dot moves with ${formula(r, "x", x)} and ${formula(r, "y", y)}. Fill in x and y after a quarter, a half and three quarters of a turn.`,
          table: [["t", "x", "y"], ...QUARTERS.slice(1).map(([, s]) => [s, null, null])],
          blanks: QUARTERS.slice(1).flatMap(([t]) => [tenth(value(x, t)), tenth(value(y, t))]),
          score: QUARTERS.slice(1).map(([, s]) => [1, `Has x and y right for t = ${s}.`]),
          why: `At π/2 the cosine is 0 and the sine is 1. At π they are ${r.n(-1)} and 0, and at 3π/2 they are 0 and ${r.n(-1)}.`,
          again: QUARTERS.slice(1).flatMap(([t]) => p[round(t / 0.05)].map(tenth)),
        };
      },
    },
    {
      id: "where-it-stops", goal: 1, std: ["F-TF.A.2", "CSP AAP-2.K"], level: 2, points: 1, minutes: 1.5, family: "angle",
      make(r) {
        const a = r.pick(RADII), circle = r.pick(CIRCLES)(a), [x, y] = circle, q = r.int(1, 3), to = ["", "0.5 * Math.PI", "Math.PI", "1.5 * Math.PI"][q], part = ["", "a quarter of a turn", "half a turn", "three quarters of a turn"];
        const at = QUARTERS.map(([t]) => [tenth(value(x, t)), tenth(value(y, t))]), all = [q, ...[0, 1, 2, 3].filter(i => i !== q)], f = facts(circle);
        return {
          ask: `This loop lets t grow from 0 up to \`${to}\`. Near which point does the dot stop?`,
          code: loop(x, y, to), mark: [1],
          choices: all.map(i => point(r, at[i])), right: 0,
          slips: all.map(i => i === q ? null : i ? `The dot is there after ${part[i]}, at t = ${QUARTERS[i][1]}.` : "This is where the dot starts."),
          why: `\`${to}\` is ${part[q]}. The dot starts ${PLACE[f.at]}, goes ${f.way} and stops ${PLACE[placeOf(at[q])]}.`,
          again: point(r, run(loop(x, y, to)).at(-1).map(tenth)),
        };
      },
    },
    {
      id: "same-function-twice", goal: 1, std: ["F-TF.A.2"], level: 3, points: 3, minutes: 3,
      make(r) {
        const a = r.pick(RADII), f = r.pick(["Cos", "Sin"]), other = f === "Cos" ? "Sin" : "Cos", x = [a, f], p = run(loop(x, x)), far = [n1(r, a), n1(r, -a)];
        return {
          ask: "These two lines should draw a circle. What does the dot draw, and why? Write one of the two lines again so that it becomes a circle.",
          code: pair(x, x),
          words: `A line from (${far[0]}, ${far[0]}) to (${far[1]}, ${far[1]}) and back, because x always equals y. For a circle:\n\`double y = ${term([a, other])};\``,
          score: [[1, `Says that it is a straight line between (${far[0]}, ${far[0]}) and (${far[1]}, ${far[1]}).`], [1, "Says that x and y are always equal."], [1, `Has \`Math.${other}\` in one of the two lines.`]],
          lines: 5,
          why: "On a circle, one direction is at 0 when the other one is farthest out.",
          few: "The mistake is always the same: one function in both lines. The radius and the function change.",
          again: [[p.every(q => abs(q[0] - q[1]) < 0.01), true], [reach(p, 0), a], [turns(run(loop(x, [a, other]))), 1], [reach(run(loop(x, [a, other])), 1), a]],
        };
      },
    },
    {
      id: "start-and-way", goal: 1, std: ["Precalculus 4.3.A"], level: 3, points: 3, minutes: 3, family: "start",
      make(r) {
        const a = r.pick(RADII), circle = r.pick(NEW)(a), [x, y] = circle, f = facts(circle), seen = ran(run(loop(x, y)));
        const start = point(r, [value(x, 0) || 0, value(y, 0) || 0]);
        return {
          ask: "Where does this dot start, and which way does it go? How do you know?",
          code: pair(x, y),
          words: `At t = 0 the cosine is 1 and the sine is 0, so the dot starts at ${start}, ${PLACE[f.at]}. ${first(circle)}`,
          score: [[1, `Has the start ${start}.`], [1, `Says ${f.way}.`], [1, "Gives a reason: what the cosine and the sine are at 0, or which direction changes first."]],
          lines: 4,
          why: `The direction with the cosine starts farthest out. The one with the sine starts at 0 and says which way the dot goes.`,
          again: [[f.at, seen.at], [f.way, seen.way]],
        };
      },
    },
    {
      id: "lines-for-a-way", goal: 2, std: ["Precalculus 4.4.A"], level: 2, points: 2, minutes: 2,
      make(r) {
        const a = r.pick(RADII), i = CIRCLES.indexOf(r.pick(NEW)), made = CIRCLES.map(c => c(a)), want = facts(made[i]);
        const twin = made.findIndex((c, k) => k !== i && facts(c).at === want.at), others = made.map((_, k) => k).filter(k => k !== i && k !== twin), same = r.pick(others.filter(k => facts(made[k]).way === want.way)), last = r.pick(others.filter(k => k !== same));
        const all = [i, twin, same, last].map(k => made[k]), say = c => { const f = facts(c); return f.at === want.at ? `This dot starts ${PLACE[f.at]} too, but it goes ${f.way}.` : `This dot starts ${PLACE[f.at]}.`; };
        return {
          ask: `A dot has to start ${PLACE[want.at]} and go ${want.way}. Which two lines do that?`,
          choices: all.map(c => ({ code: pair(...c) })), right: 0,
          slips: [null, ...all.slice(1).map(say)],
          why: `At t = 0 the cosine is 1 and the sine is 0, so the dot starts ${PLACE[want.at]}. ${first(made[i])}`,
          again: all.filter(c => { const f = ran(run(loop(...c))); return f.at === want.at && f.way === want.way; }).map(c => pair(...c)).join(" or "),
        };
      },
    },
    {
      id: "faster", goal: 2, std: ["F-BF.B.3"], level: 1, points: 1, minutes: 1, family: "speed",
      make(r) {
        const a = r.pick(RADII), k = r.int(3, 7), part = ["", "", "", "A third of the circle", "A quarter of the circle", "A fifth of the circle", "A sixth of the circle", "A seventh of the circle"][k];
        const x = [a, "Cos", k], y = [a, "Sin", k], says = n => `The same circle, ${TIMES[n]} around`, p = run(loop(x, y));
        return {
          ask: `Two lines draw a circle with the radius ${r.n(a, 1)}. Then both get \`${k} * t\` in place of \`t\`. What does the dot draw now?`,
          choices: [says(k), `A circle ${TIMES[k]} as large`, `${COUNT[k][0].toUpperCase() + COUNT[k].slice(1)} circles side by side`, part], right: 0,
          slips: [null, "The number in front of the cosine sets the size. This one stands inside.", "The middle of the circle stays where it is.", `The angle grows ${TIMES[k]} as fast, so the dot goes farther in the same time.`],
          why: `The angle grows ${TIMES[k]} as fast, so the dot goes around ${TIMES[k]} in the same time. The radius is the same.`,
          again: reach(p, 0) === a && reach(p, 1) === a ? says(turns(p)) : "another circle",
        };
      },
    },
    {
      id: "past-the-rim", goal: 2, std: ["F-BF.B.3"], level: 2, points: 1, minutes: 1.5,
      make(r) {
        const big = r.pick([1.2, 1.3, 1.4, 1.5]), small = r.pick([0.3, 0.4, 0.5, 0.6, 0.7, 0.8]), wide = r.chance(), [a, b] = wide ? [big, small] : [small, big], p = run(loop([a, "Cos"], [b, "Sin"]));
        const says = ["An ellipse with straight sides on the left and right", "An ellipse with straight sides at the top and bottom"], n = wide ? "x" : "y", o = wide ? "y" : "x", flat = i => p.filter(q => abs(q[i]) === 1).length > 5;
        return {
          ask: "A dot moves with these two lines on a stick that goes from " + r.n(-1) + " to 1. What does it draw?",
          code: pair([a, "Cos"], [b, "Sin"]),
          choices: [says[wide ? 0 : 1], says[wide ? 1 : 0], `A whole ellipse that is ${wide ? "wider than it is high" : "higher than it is wide"}`, "A rectangle, straight on all four sides"], right: 0,
          slips: [null, `${o} goes from ${r.n(-small, 1)} to ${r.n(small, 1)}, so nothing is cut off there.`, `A stick can't go past 1, and ${n} would have to reach ${r.n(big, 1)}.`, `Only ${n} is cut off. The other two sides stay round.`],
          why: `Where ${n} should be more than 1, it stays at 1 while ${o} goes on changing. There the side is straight.`,
          again: flat(0) && flat(1) ? "A rectangle, straight on all four sides" : flat(0) ? says[0] : flat(1) ? says[1] : "a whole ellipse",
        };
      },
    },
    {
      id: "write-an-ellipse", goal: 2, std: ["Precalculus 4.7.B", "CSP AAP-3.A"], level: 2, points: 3, minutes: 3,
      make(r) {
        const [a, b] = r.sample(RADII.filter(v => v !== 0.8), 2), top = r.chance(), f = top ? "Sin" : "Cos", g = top ? "Cos" : "Sin", x = [a, f], y = [b, g], good = pair(x, y);
        const p = run(loop(x, y)), swap = ([v, h], n) => `double ${n} = Math.${h}(t) * ${v};`, seen = ran(p).at === "top" ? ["Sin", "Cos"] : ["Cos", "Sin"];
        return {
          ask: `These two lines draw a circle. Write them again, exactly, for an ellipse that goes from ${r.n(-a, 1)} to ${r.n(a, 1)} in x and from ${r.n(-b, 1)} to ${r.n(b, 1)} in y. The dot starts ${top ? "at the top and goes to the right first" : "on the right and goes up first"}.`,
          code: pair([0.8, "Cos"], [0.8, "Sin"]),
          text: good, same: [good, swap(x, "x") + "\n" + swap(y, "y")].flatMap(s => [s, s.replace(/ \* /g, "*")]).slice(1), exact: true,
          slips: [[pair([a, g], [b, f]), `This dot starts ${top ? "on the right" : "at the top"}.`], [pair([b, f], [a, g]), "The two numbers have traded places."], [good.replace(/;/g, ""), "Each line ends with a semicolon."], [pair([+(2 * a).toFixed(1), f], [+(2 * b).toFixed(1), g]), "The number in front is half the width, from the middle to the side."]],
          score: [[1, `Has ${r.n(a, 1)} for x and ${r.n(b, 1)} for y.`], [1, `Has the ${top ? "sine for x and the cosine for y" : "cosine for x and the sine for y"}.`], [1, "Has the star, the capital letters and the semicolon in both lines."]],
          why: `x goes ${r.n(a, 1)} to each side and y ${r.n(b, 1)} up and down. At t = 0 the cosine is 1, so ${top ? "y" : "x"} needs it.`,
          again: pair([reach(p, 0), seen[0]], [reach(p, 1), seen[1]]),
        };
      },
    },
    {
      id: "two-factors", goal: 2, std: ["F-TF.B.5"], level: 3, points: 2, minutes: 2,
      make(r) {
        // The direction with the cosine needs an odd number. With an even one the dot runs back on its own line. The eight and
        // the knot of the lab come turned on their side only.
        const [m, n, flip] = r.pick([[1, 2, true], [1, 3], [1, 3, true], [1, 4], [1, 4, true], [3, 1], [3, 1, true], [3, 2, true]]), [a, b] = [0, 0].map(() => r.pick([0.5, 0.6, 0.7, 0.8])), x = flip ? [a, "Sin", n] : [a, "Cos", m], y = flip ? [b, "Cos", m] : [b, "Sin", n], [kx, ky] = [x[2], y[2]], p = run(loop(x, y));
        const N = 200, spot = i => { const t = 2 * PI * i / N; return [value(x, t), value(y, t)]; }, segments = Array.from({ length: N }, (_, i) => { const [s, e] = [spot(i), spot(i + 1)]; return { x1: s[0], y1: s[1], x2: e[0], y2: e[1], c: "ember" }; });
        return {
          ask: "These two lines draw the figure below. Find the smallest whole numbers for a and b.",
          code: `double x = ${a} * Math.${x[1]}(a * t);\ndouble y = ${b} * Math.${y[1]}(b * t);`,
          figure: plane({ step: 0.2, labels: 1, size: 280, segments, alt: `A closed curve on a plane. It goes from ${r.n(-a, 1)} to ${r.n(a, 1)} in x and from ${r.n(-b, 1)} to ${r.n(b, 1)} in y. It touches its right side ${TIMES[kx]} and its top ${TIMES[ky]}.` }),
          table: [["a", "b"], [null, null]], blanks: [kx, ky],
          score: [[1, `Has ${kx} for a.`], [1, `Has ${ky} for b.`]],
          why: `The figure touches its right side ${TIMES[kx]} and its top ${TIMES[ky]}. So x goes out and back ${TIMES[kx]} while y goes up and down ${TIMES[ky]}.`,
          again: [touches(p.map(q => q[0])), touches(p.map(q => q[1]))],
        };
      },
    },
    {
      id: "read-a-wave", goal: 3, std: ["F-IF.B.4"], level: 1, points: 2, minutes: 1.5,
      make(r) {
        // The three waves of the lesson are left out.
        const [a, P] = r.pick([0.2, 0.4, 0.6, 0.8, 1].flatMap(a => [1, 1.5, 2, 2.5, 3].map(P => [a, P])).filter(v => !["0.8,2", "0.4,2", "0.8,1"].includes(v.join()))), w = [r.pick([1, -1]) * a, r.pick(["Cos", "Sin"])], x = s => value(w, 2 * PI * s / P);
        const zeros = []; let high = 0; for (let i = 1; i <= 4000; i++) { const s = i / 1000 + 0.0005; high = max(high, x(s)); if (x(s) * x(s + 0.001) < 0) zeros.push(s); }
        return {
          ask: "This graph shows x over time in seconds. Read the amplitude and the period from it.",
          figure: waveOf(r, w, P, 4, [470, 250]),
          table: [["Amplitude", "Period in seconds"], [null, null]], blanks: [a, P],
          score: [[1, `Has the amplitude ${n1(r, a)}.`], [1, `Has the period ${P}.`]],
          why: `The wave goes ${n1(r, a)} away from its middle line. From one highest place to the next it takes ${P} ${P === 1 ? "second" : "seconds"}.`,
          again: [tenth(high), round(20 * (zeros[1] - zeros[0])) / 10],
        };
      },
    },
    {
      id: "line-for-a-wave", goal: 3, std: ["F-TF.B.5", "F-IF.C.7e"], level: 2, points: 2, minutes: 2,
      make(r) {
        // Task 4 of the sheet has 0.6 and 4.
        const [a, k] = r.pick([0.2, 0.4, 0.6].flatMap(a => [2, 3, 4, 5].map(k => [a, k])).filter(v => v.join() !== "0.6,4")), s = r.pick([1, -1]), f = r.pick(["Cos", "Sin"]), w = [s * a, f, k], code = v => ({ code: `double x = ${term(v)};` });
        const { choices, slips } = r.options(code(w), [
          [code([s * k, f, a]), "The two numbers have traded places. The one in front sets the size."],
          [code([s * +(2 * a).toFixed(1), f, k]), `${r.n(2 * a, 1)} is the way from the lowest place to the highest. The amplitude counts from the middle line.`],
          [code([s * a, f === "Cos" ? "Sin" : "Cos", k]), f === "Cos" ? "This wave starts at 0." : `This wave starts at ${r.n(s * a, 1)}.`],
          [code([s * a, f, k + 1]), `This line makes ${COUNT[k + 1]} waves.`],
          [code([-s * a, f, k]), "This one goes the other way first. Look at its sign."],
        ]);
        // What the graph shows: its size, its start, its first step, its waves. A line fits when a run of it shows the same.
        const g = Array.from({ length: 126 }, (_, i) => value(w, i * 0.05)), look = v => [tenth(max(...v)), tenth(v[0]), sign(tenth(v[0])) || sign(v[3]), touches(v)].join();
        return {
          ask: "The angle t grows from 0 to 2π in these 2 seconds. Which line makes this graph of x?",
          figure: waveOf(r, w, 2, 2, [470, 250]),
          choices, slips, right: 0,
          why: `The wave goes ${r.n(a, 1)} away from its middle line and starts over ${TIMES[k]}. It starts at ${f === "Cos" ? r.n(s * a, 1) : `0 and goes ${s > 0 ? "up" : "down"} first`}.`,
          again: choices.filter(c => look(run(loop([1, "Cos"], [1, "Sin"]).replace(/ {4}double x = .+/, "    " + c.code)).map(q => q[0])) === look(g)).map(c => c.code).join(" or "),
        };
      },
    },
    {
      id: "shorter-period", goal: 3, std: ["Precalculus 3.6.A"], level: 2, points: 1, minutes: 1,
      make(r) {
        const f = r.pick(["Cos", "Sin"]), [T, k] = r.pick([2, 3, 4, 5, 6, 8, 10, 12].flatMap(T => [2, 3, 4, 5, 8, 10].map(k => [T, k])).filter(([T, k]) => T !== k && Number.isInteger(+(T / k * 100).toFixed(6)))), x = s => F[f](k * 2 * PI * s / T);
        let waves = 0; for (let i = 0; i < 5000; i++) waves += x((i + 0.5) * T / 5000) < 0 && x((i + 1.5) * T / 5000) >= 0;
        return {
          ask: `With \`Math.${f}(t)\` one wave of x takes ${T} seconds. How many seconds does one wave take with \`Math.${f}(${k} * t)\`?`,
          number: T / k, unit: "seconds",
          slips: [[T * k, "This multiplies. With a larger number inside, a wave starts over sooner."], [T, "The number inside sets the speed, so the period changes."], [T - k, "The time is divided by the number inside."], [k / T, "This divides the wrong way around."]].filter(([v]) => v > 0 && Number.isInteger(+(v * 100).toFixed(6))),
          why: `The angle grows ${k} times as fast, so one wave takes ${T} ÷ ${k} = ${r.n(T / k, Number.isInteger(T / k) ? 0 : Number.isInteger(+(T / k * 10).toFixed(6)) ? 1 : 2)} seconds.`,
          again: T / waves,
        };
      },
    },
    {
      id: "two-graphs", goal: 3, std: ["F-IF.B.4"], level: 3, points: 2, minutes: 2.5, family: "speed",
      make(r) {
        const a = r.pick(RADII), [j, k] = r.pick([[1, 3], [1, 4], [1, 5], [1, 6], [2, 4], [2, 6], [3, 6]]), part = ["", "", "half", "a third", "a quarter", "a fifth", "a sixth"][k / j], p = run(loop([a, "Cos", k], [a, "Sin", k])), q = run(loop([a, "Cos", j], [a, "Sin", j]));
        return {
          ask: `One program has \`${j === 1 ? "t" : `${j} * t`}\` in both lines, another one has \`${k} * t\`. Both draw the same circle with the radius ${r.n(a, 1)}. You see only the two graphs of x over time. Which graph belongs to which program? What is equal in both graphs?`,
          words: `The graph with \`${k} * t\` has ${COUNT[k]} waves in the time in which the other one has ${COUNT[j]}. Its period is ${part} as long. The amplitude is ${r.n(a, 1)} in both, because the circles are equally large.`,
          score: [[1, `Gives \`${k} * t\` the graph with more waves, or with the shorter period.`], [1, "Says that both waves have the same amplitude, or are equally high."]],
          lines: 4,
          why: "The number inside the cosine changes the period. The number in front is the amplitude.",
          again: [[touches(p.map(v => v[0])), k], [touches(q.map(v => v[0])), j], [reach(p, 0), reach(q, 0)]],
        };
      },
    },
  ],
};
