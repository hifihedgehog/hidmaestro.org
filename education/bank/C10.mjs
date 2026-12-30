// The questions of C10, "One Switch, Every Button". Every program runs in the C# of the lab, with a player who presses the
// switch 0.25 s after a light. The clock has no ticks here, so a step of 600 ms lasts 0.6 s, as in the formula.
import { compile, runAll, presses } from "../code/lab.mjs";
import ds4 from "../code/ds4.mjs";
import { text } from "./lib.mjs";

const BUTTONS = ["Cross", "Circle", "Square", "Triangle", "Up", "Down", "Left", "Right"];
const STD = {
  list: ["CSP AAP-2.N", "3A-AP-14"], trace: ["CSP AAP-2.H", "CSP AAP-2.O"], when: ["CSP AAP-2.H", "SC.912.PE.1.3"], loop: ["CSP AAP-2.O", "CTE-IT.912.9007410.6.2"],
  mean: ["S-MD.A.2", "MA.912.DP.6.2"], formula: ["F-BF.A.1a"], model: ["MP4"], order: ["S-MD.B.5b", "CSP AAP-4.A.6"], groups: ["7-8.CT.6", "CSP AAP-4.A.6"], reason: ["STEL-2S", "HS-ETS1-3"], needs: ["9-12.AP.20"],
};

const listed = l => l.slice(0, -1).join(", ") + " and " + l.at(-1);
const sum = l => l.reduce((a, b) => a + b, 0);
const tidy = v => Math.round(v * 1e6) / 1e6;
/** As many decimals as the number has, two at most: 2.7, 1.74, 3. */
const say = v => { let d = 0; while (d < 2 && Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) > 1e-7) d++; return text(v, d); };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** The lines that make a row of buttons, at most 60 letters wide. */
function rowOf(list, name = "row") {
  const out = [`Button[] ${name} = [`];
  list.forEach((b, i) => {
    const word = `Button.${b}${i < list.length - 1 ? "," : "];"}`, last = out.at(-1);
    if (last.length + word.length + 1 > 60) out.push("    " + word); else out[out.length - 1] = last + (last.endsWith("[") || !last.trim() ? "" : " ") + word;
  });
  return out;
}
const TAP = "if (Switch.Pressed(600)) { pad.Tap(row[i]); i = 0; }", NEXT = "i = (i + 1) % row.Length;";
const scanner = (list, then = [TAP, "else " + NEXT]) => ["var pad = new Pad();", ...rowOf(list), "int i = 0;", "", "while (true)", "{", '    Console.WriteLine($"-> {row[i]}");', ...then.map(l => "    " + l), "}"].join("\n");
const grouped = groups => `var pad = new Pad();
Button[][] groups = [${groups.map(g => `[${g.map(b => "Button." + b).join(", ")}]`).join(", ")}];
while (true)
{
    int g = 0, i = 0;
    while (!Lit(string.Join(" ", groups[g]))) g = 1 - g;
    while (!Lit($"{groups[g][i]}")) i = (i + 1) % groups[g].Length;
    pad.Tap(groups[g][i]);
}
bool Lit(string names)
{
    Console.WriteLine($"-> {names}");
    return Switch.Pressed(600);
}`;

/** Runs a scanner. After each light, press(names, step) says whether the player presses. It ends after `steps` lights or `picks` picks. */
function scan(source, press, { steps = 60, picks = 99 } = {}) {
  let vm, rest = ""; const lit = [], sent = [];
  const p = compile(source, { profiles: [ds4], ticks: false, io: {
    write(s) {
      const l = (rest + s).split("\n"); rest = l.pop();
      for (const q of l) {
        const names = /^-> (.+)/.exec(q)?.[1].split(" "); if (!names) continue;
        lit.push({ at: vm.now / 1e7, name: names.join(" ") });
        if (lit.length >= steps) vm.stop = true; else if (press(names, lit.length)) vm.at(vm.now + 25e5, v => v.press({ ch: 32, key: 32 }));
      }
    },
    submit(pad, seen) { sent.push({ at: vm.now, pad: 0, ...seen }); if (presses({ sent }).length >= picks) vm.stop = true; },
  } });
  vm = p.start(); vm.run(600e7, 2e5);
  if (vm.failed) throw new Error(`the program stopped: ${vm.failed.message}`);
  return { lit, picked: presses({ sent }).map(q => q[1]) };
}
/** How many steps the program needs until it picks the button. */
function stepsTo(source, button) {
  const r = scan(source, names => names.includes(button), { picks: 1 });
  if (r.picked[0] !== button) throw new Error(`it picked ${r.picked[0]}, not ${button}`);
  return r.lit.length;
}
/** What a program prints when it runs to its end, and null when it stops with an error or never ends. */
const prints = source => { const r = runAll(source, { seconds: 5, steps: 4000 }); return r.ok ? r.text.trim().split("\n") : null; };

/** What players say, and what fits it. Both programs reach all eight buttons. */
const PLAYERS = [
  ["I want to press as little as I can. I have time.", 0], ["I can press often and fast. I want to wait as little as possible.", 1],
  ["Two presses in a row are hard for me. Waiting is fine.", 0], ["Pressing is easy for me. My game is over when I wait too long.", 1],
  ["Each press takes a lot of strength. A longer wait is no problem.", 0], ["I press well and lose patience quickly.", 1],
  ["I play for hours and want to save my presses. The game waits for me.", 0], ["A second press costs me nothing. Every tenth of a second counts.", 1],
];

export default {
  lesson: "C10",
  title: "One Switch, Every Button",
  grades: [8, 12],
  goals: [
    "Write a program that walks through a list and acts on one switch.",
    "Work out the mean wait for an order, and compare it with a measurement.",
    "Make the scanner faster with a better order or with groups, and show it with data.",
    "Give reasons for a design from what a player needs.",
  ],
  questions: [
    {
      id: "place", goal: 1, std: STD.list, level: 1, points: 1, minutes: 1,
      make(r) {
        const list = r.sample(BUTTONS, 5), n = r.int(1, 3), code = [...rowOf(list), `Console.WriteLine(row[${n}]);`].join("\n");
        return {
          ask: "What does this program print?",
          code,
          text: list[n],
          slips: [[list[n - 1], "The first place has the number 0."], [list[n + 1], `Place 0 holds ${list[0]}. From there it is ${n === 1 ? "one place" : `${["two", "three"][n - 2]} places`} to the right.`]],
          why: `The first place has the number 0 and holds ${list[0]}. Place ${n} holds ${list[n]}.`,
          again: prints(code).join("\n"),
        };
      },
    },
    {
      id: "a-press-in-step", goal: 1, std: STD.trace, level: 2, points: 3, minutes: 3, family: "trace",
      make(r) {
        const list = r.sample(BUTTONS, 4), p = r.pick([2, 5, 6]), code = scanner(list), line = code.split("\n").findIndex(l => l.includes("WriteLine")) + 1;
        const lit = range(1, 7).map(s => list[(s <= p ? s - 1 : s - p - 1) % 4]);
        return {
          ask: `A player presses the switch in step ${p}, and at no other time. Which button does line ${line} print in each step?`,
          code,
          table: [["Step", ...range(1, 7).map(String)], ["Button", lit[0], ...Array(6).fill(null)]],
          blanks: lit.slice(1),
          score: [[1, "Goes in the order of the row until the press."], [1, `Starts over with ${list[0]} after step ${p}.`], [1, `Comes back to ${list[0]} after ${list[3]}.`]],
          why: `The press in step ${p} picks ${lit[p - 1]}, and \`i\` is 0 again. In all other steps the light moves on, and after ${list[3]} it is back at ${list[0]}.`,
          again: scan(code, (_, n) => n === p, { steps: 7 }).lit.slice(1).map(l => l.name),
        };
      },
    },
    {
      id: "fill-the-gap", goal: 1, std: STD.when, level: 1, points: 1, minutes: 1, family: "write",
      make(r) {
        const ms = 100 * r.pick([3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18]), [row, i] = r.pick([["row", "i"], ["buttons", "n"], ["list", "place"]]);
        const code = gap => [`Console.WriteLine($"-> {${row}[${i}]}");`, `if (${gap}) { pad.Tap(${row}[${i}]); ${i} = 0; }`, `else ${i} = (${i} + 1) % ${row}.Length;`];
        const whole = gap => ["var pad = new Pad();", ...rowOf(["Up", "Left"], row), `int ${i} = 0;`, "while (true)", "{", ...code(gap), "}"].join("\n");
        const lit = scan(whole(`Switch.Pressed(${ms})`), () => false, { steps: 2 }).lit;
        return {
          ask: `These lines stand in a loop. Each button is lit for ${say(ms / 1000)} s, and a press in this time picks it. Write exactly what belongs in the gap.`,
          code: code("______________").join("\n"),
          text: `Switch.Pressed(${ms})`, exact: true,
          slips: [
            [`Switch.Pressed(${ms / 1000})`, `The number is a time in milliseconds, so ${say(ms / 1000)} s are \`${ms}\`.`],
            ["Switch.Pressed", "The time in parentheses is missing."],
            [`switch.Pressed(${ms})`, "C# tells capital letters from small ones. It is `Switch`."],
            [`pad.Wait(${ms})`, "This only waits. It says nothing about a press."],
          ],
          why: `\`Switch.Pressed\` waits so many milliseconds and says whether somebody pressed. ${say(ms / 1000)} s are ${say(ms)} ms.`,
          again: `Switch.Pressed(${Math.round((lit[1].at - lit[0].at) * 100) * 10})`,
        };
      },
    },
    {
      id: "once-around", goal: 1, std: STD.loop, level: 2, points: 2, minutes: 2, family: "write",
      make(r) {
        const n = r.int(3, 5), list = r.sample(BUTTONS, n), head = [...rowOf(list), "int i = 0;"], good = "while (i < row.Length)";
        const code = line => [...head, line, "{", "    Console.WriteLine(row[i]);", "    i++;", "}"].join("\n");
        const never = "while (true)", over = "while (i <= row.Length)", short = "while (i < row.Length - 1)";
        return {
          ask: `This program has to print each of its ${["three", "four", "five"][n - 3]} buttons once and then end. Line ${head.length + 1} is missing. Write exactly this line.`,
          code: code(""), mark: [head.length + 1],
          text: good, exact: true,
          same: [`while (i < ${n})`, `while (i <= ${n - 1})`, "while (i != row.Length)", `while (i != ${n})`, "while (row.Length > i)", "while (i <= row.Length - 1)"],
          slips: [
            [never, `This loop never ends by itself. When \`i\` is ${n}, there is no such place in the row, and the program stops with an error.`],
            [over, `The last place has the number ${n - 1}. At ${n} the program stops with an error.`],
            [short, `This leaves out ${list.at(-1)}.`],
          ],
          score: [[1, "Writes `while` and a condition in parentheses."], [1, `The condition is true for the places 0 to ${n - 1} and false for ${n}.`]],
          why: `The places are 0 to ${n - 1}. The loop goes on as long as \`i\` is smaller than the length of the row.`,
          again: [never, over, short, good].filter(l => prints(code(l))?.join() === list.join()).join("\n"),
        };
      },
    },
    {
      id: "without-else", goal: 1, std: STD.when, level: 3, points: 2, minutes: 2, family: "trace",
      make(r) {
        const list = r.sample(BUTTONS, 4), k = r.int(2, 3), code = scanner(list, [TAP, NEXT]), lit = scan(code, (_, n) => n === k + 1, { steps: k + 2 });
        return {
          ask: `The row holds ${listed(list)}. The last line of this loop lost its \`else\`. A player presses while ${list[k]} is lit. Which button is lit next, and why?`,
          code: ["while (true)", ...code.split("\n").slice(-5)].join("\n"),
          words: `${list[1]}. The press picks ${list[k]} and sets \`i\` to 0. Then the last line runs too and makes it 1, and place 1 holds ${list[1]}. With \`else\` it would run only when nobody presses, and the light would start over at ${list[0]}.`,
          score: [[1, `Names ${list[1]}.`], [1, "Says that the last line runs after a press too."]],
          lines: 3,
          why: "`else` keeps the last line for the steps without a press.",
          again: [[lit.lit.at(-1).name, list[1]], [lit.picked.join(), list[k]]],
        };
      },
    },
    {
      id: "equal-chances", goal: 2, std: STD.mean, level: 2, points: 2, minutes: 1.5, family: "mean",
      make(r) {
        const n = r.int(5, 15), t = r.pick([0.4, 0.5, 0.6, 0.8, 1.2].filter(v => !(n === 8 && v === 0.6 || n === 12 && v === 0.5))), wait = tidy((n + 1) / 2 * t);
        return {
          ask: `A light walks over ${n} buttons, and each one is lit for ${say(t)} s. All of them are equally likely. How long does a player wait on average, if every step counts in full?`,
          number: wait, unit: "s",
          slips: [[tidy(n / 2 * t), `This is half of ${n} steps. The steps run from 1 to ${n}, and their middle is ${say((n + 1) / 2)}.`], [tidy(n * t), "This is the wait for the last button."]],
          work: [`(1 + ${n}) ÷ 2 = ${say((n + 1) / 2)} steps`, `${say((n + 1) / 2)} × ${say(t)} s = ${say(wait)} s`],
          why: `The steps run from 1 to ${n}, so their mean is ${say((n + 1) / 2)}.`,
          again: tidy(sum(range(1, n).map(s => s * t)) / n),
        };
      },
    },
    {
      id: "a-formula", goal: 2, std: STD.formula, level: 2, points: 1, minutes: 1, family: "mean",
      make(r) {
        const t = r.pick([0.2, 0.3, 0.4, 0.5, 0.7, 0.8, 0.9, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9]), what = r.pick(["letters", "pictures", "signs"]), s = say(t);
        const all = [[`$${s} \\cdot \\frac{n + 1}{2}$`, n => t * (n + 1) / 2], [`$${s} \\cdot \\frac{n}{2}$`, n => t * n / 2], [`$${s} \\cdot \\frac{n - 1}{2}$`, n => t * (n - 1) / 2], [`$${s} \\cdot n$`, n => t * n]];
        return {
          ask: `A light walks over n ${what}, all equally likely. Each step takes ${s} s. Which formula gives the mean wait in seconds?`,
          choices: all.map(a => a[0]), right: 0,
          slips: [null, "Half of n is too little. With two of them it takes one step or two, and the mean is 1.5.", "The first one takes a step as well.", "This is the wait for the last one."],
          why: "The steps run from 1 to n. Their middle is half of n + 1.",
          again: all.filter(([, f]) => [2, 5, 8, 13].every(n => Math.abs(f(n) - sum(range(1, n).map(k => k * t)) / n) < 1e-9)).map(a => a[0]).join(" or "),
        };
      },
    },
    {
      id: "a-game", goal: 2, std: STD.mean, level: 2, points: 3, minutes: 3,
      make(r) {
        const counts = r.pick([[5, 3, 2], [6, 3, 1], [6, 2, 2], [7, 2, 1], [5, 4, 1]]), wanted = r.sample(BUTTONS, 3), rest = r.sample(BUTTONS.filter(b => !wanted.includes(b)), 2);
        let row; do row = r.shuffle([...wanted, ...rest]); while (row[0] === wanted[0] || row.indexOf(wanted[1]) < 1);
        const steps = wanted.map(b => row.indexOf(b) + 1), mean = tidy(sum(steps.map((s, i) => s * counts[i])) / 10), code = scanner(row);
        const played = wanted.flatMap((b, i) => Array(counts[i]).fill(stepsTo(code, b)));
        return {
          ask: `In ten presses a game wants ${wanted[0]} ${counts[0]} times, ${wanted[1]} ${counts[1]} times and ${wanted[2]} ${counts[2] === 1 ? "one time" : `${counts[2]} times`}. The row is ${listed(row)}. Fill in the shares, the steps and the mean number of steps.`,
          table: [["Button", ...wanted, "Mean"], ["Share", null, null, null, "\u2013"], ["Steps", null, null, null, null]],
          blanks: [...counts.map(c => c / 10), ...steps, mean],
          score: [[1, "Has the three shares."], [1, "Has the steps of the three buttons."], [1, "Adds up each number of steps times its share."]],
          why: `${counts.map((c, i) => `${say(c / 10)} × ${steps[i]}`).join(" + ")} = ${say(mean)}.`,
          again: [...wanted.map((_, i) => played.filter(s => s === steps[i]).length / played.length), ...wanted.map(b => stepsTo(code, b)), tidy(sum(played) / played.length)],
        };
      },
    },
    {
      id: "the-short-step", goal: 2, std: STD.model, level: 3, points: 2, minutes: 2,
      make(r) {
        const n = r.int(5, 12), t = r.pick([0.5, 0.6, 0.8, 1]), late = r.pick([0.2, 0.3, 0.4].filter(v => v !== tidy(t / 2))), formula = tidy((n + 1) / 2 * t), real = tidy(formula - t + late);
        return {
          ask: `By the formula a pick takes ${say(formula)} s on average, with steps of ${say(t)} s. A player presses ${say(late)} s after the right light, and the press ends this step. How long does a pick take on average, without the time for the tap?`,
          number: real, unit: "s",
          slips: [[tidy(formula + late), "The press comes inside the last step. It adds nothing to it."], [tidy(formula - late), `The last step is ${say(late)} s long. It loses ${say(tidy(t - late))} s.`], [tidy(formula - t), `The last step is still there. It lasts ${say(late)} s.`]],
          work: [`${say(t)} s \u2212 ${say(late)} s = ${say(tidy(t - late))} s fall away`, `${say(formula)} s \u2212 ${say(tidy(t - late))} s = ${say(real)} s`],
          why: "The formula counts the last step in full, and the press ends it early.",
          again: tidy(sum(range(1, n).map(k => (k - 1) * t + late)) / n),
        };
      },
    },
    {
      id: "the-best-row", goal: 3, std: STD.order, level: 2, points: 2, minutes: 1.5,
      make(r) {
        const counts = r.pick([[5, 3, 2], [6, 3, 1], [7, 2, 1], [5, 4, 1]]), w = r.sample(BUTTONS, 3), x = r.sample(BUTTONS.filter(b => !w.includes(b)), 2);
        const rows = [[...w, ...x], [w[2], w[1], w[0], ...x], [w[0], x[0], w[1], x[1], w[2]], [w[1], w[0], w[2], ...x]];
        const mean = l => tidy(sum(w.map((b, i) => counts[i] * (l.indexOf(b) + 1))) / 10), all = rows.map(l => l.join(", ")), order = r.shuffle([0, 1, 2]);
        const says = [null, `The rarest button comes first here. The mean is ${say(mean(rows[1]))} steps.`, `${x[0]} is never wanted, and it makes two others wait. The mean is ${say(mean(rows[2]))} steps.`, `${w[0]} is wanted most and comes second. The mean is ${say(mean(rows[3]))} steps.`];
        const least = Math.min(...rows.map(l => sum(w.map((b, i) => counts[i] * stepsTo(scanner(l), b)))));
        return {
          ask: `In ten presses a game wants ${order.map(i => `${w[i]} ${counts[i] === 1 ? "one time" : `${counts[i]} times`}`).join(", ").replace(/, ([^,]*)$/, " and $1")}. Which row has the shortest mean wait?`,
          choices: all, right: 0,
          slips: says,
          why: `The button that is wanted most comes first, and the others follow by use. The mean is ${say(mean(rows[0]))} steps.`,
          again: all.filter((_, k) => sum(w.map((b, i) => counts[i] * stepsTo(scanner(rows[k]), b))) === least).join(" or "),
        };
      },
    },
    {
      id: "two-groups", goal: 3, std: STD.groups, level: 2, points: 2, minutes: 2, family: "groups",
      make(r) {
        const all = r.shuffle(BUTTONS), g = [all.slice(0, 4), all.slice(4)], first = r.int(1, 3), [a, b] = r.sample([0, 1, 2, 3], 2), ask = [g[0][first], g[1][a], g[1][b]];
        const steps = b => { const k = g[0].includes(b) ? 0 : 1; return k + 1 + g[k].indexOf(b) + 1; }, code = grouped(g);
        return {
          ask: `Two groups light up in turn, first ${listed(g[0])}, then ${listed(g[1])}. A press picks the group, and then its buttons light up one by one. How many steps does each button need?`,
          table: [["Button", g[0][0], ...ask], ["Steps", "2", null, null, null]],
          blanks: ask.map(steps),
          score: [[1, `Adds one step for the first group: ${ask[0]}.`], [1, `Adds two steps for the second group: ${ask[1]} and ${ask[2]}.`]],
          why: `The first group needs 1 step and the second one 2. Then come the steps inside the group, such as ${g[1].indexOf(ask[1]) + 1} for ${ask[1]}.`,
          again: ask.map(b => stepsTo(code, b)),
        };
      },
    },
    {
      id: "a-big-board", goal: 3, std: STD.order, level: 3, points: 2, minutes: 2, family: "groups",
      make(r) {
        const k = r.int(3, 12), m = r.int(4, 12), n = k * m, mean = tidy((k + 1) / 2 + (m + 1) / 2);
        if (n === 100) return this.make(r);
        const board = range(1, k).flatMap(g => range(1, m).map(p => g + p));
        return {
          ask: `A page has ${n} signs, all equally likely. In one long row a pick takes ${say((n + 1) / 2)} steps on average. Now the signs stand in ${k} groups of ${m}. One press picks the group, a second one the sign. How many steps does a pick take on average?`,
          number: mean,
          slips: [[tidy(k / 2 + m / 2), "The steps run from 1. The middle of 1 to 9 is 5, for example, and half of 9 is 4.5."], [tidy((m + 1) / 2), "The steps to the group are missing."], [k + m, "This is the longest way, to the last sign of the last group."]],
          work: [`To the group: (1 + ${k}) ÷ 2 = ${say((k + 1) / 2)} steps`, `Inside it: (1 + ${m}) ÷ 2 = ${say((m + 1) / 2)} steps`, `Together ${say(mean)} steps`],
          why: `The way to the group takes ${say((k + 1) / 2)} steps on average, and the way inside it ${say((m + 1) / 2)}.`,
          again: tidy(sum(board) / board.length),
        };
      },
    },
    {
      id: "whose-scanner", goal: 4, std: STD.reason, level: 3, points: 2, minutes: 2,
      make(r) {
        const [says, fits] = r.pick(PLAYERS), wait = [2.57, 1.91], press = [1, 2];
        return {
          ask: `A player says: "${says}" Which of these two programs do you choose, and why? Give a reason from the sentence and one from the table.`,
          given: [["Program", "Mean wait", "Presses for a pick"], ["One row", `${say(wait[0])} s`, String(press[0])], ["Two groups", `${say(wait[1])} s`, String(press[1])]],
          words: fits ? `Two groups. This player presses with ease and wants a short wait, and with groups a pick takes ${say(wait[1])} s and not ${say(wait[0])} s. The second press is no problem here.` : `One row. This player wants few presses, and a pick in the row needs one press and not two. The wait is longer, and the player says that this is fine.`,
          score: [[1, `Chooses ${fits ? "two groups" : "one row"} for what the player says.`], [1, fits ? `Names the shorter wait, ${say(wait[1])} s against ${say(wait[0])} s.` : "Names the one press for a pick, against two."]],
          lines: 3,
          why: fits ? "Groups cut the wait and cost a second press. This player has presses to spare." : "Groups cut the wait and cost a second press. This player would rather wait.",
          again: [[(fits ? wait : press)[fits], Math.min(...(fits ? wait : press))]],
          few: "Each version is another player's sentence.",
        };
      },
    },
    {
      id: "time-to-press", goal: 4, std: STD.needs, level: 2, points: 1, minutes: 1,
      make(r) {
        const late = 100 * r.int(5, 15), all = [late - 100 * r.int(2, 3), late + 100 * r.int(1, 2), 2 * late + 100 * r.int(1, 3), 3 * late + 100 * r.int(1, 4)], s = v => say(v / 1000), call = v => `Switch.Pressed(${v})`;
        const hits = ms => scan(scanner(["Left", "Up", "Cross"], [TAP.replace("600", ms), "else " + NEXT]), () => false, { steps: 2 }).lit[1].at * 1000 > late;
        return {
          ask: `A player needs ${s(late)} s from the light to the press. With which call does this player pick the lit button, and wait as little as possible?`,
          choices: all.map(v => ({ code: call(v) })), right: 1,
          slips: [`After ${s(all[0])} s the light has moved on, and the press picks another button.`, null, `The player picks the lit button. Each step without a press is ${s(all[2] - all[1])} s too long.`, `The player picks the lit button. Each step without a press is ${s(all[3] - all[1])} s too long.`],
          why: `The step has to last longer than ${s(late)} s. \`${call(all[1])}\` is the shortest one that does.`,
          again: call(Math.min(...all.filter(hits))),
        };
      },
    },
  ],
};
