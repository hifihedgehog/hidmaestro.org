// The questions of C01, "Open the Lock". Every program runs in the C# of the lab, so a key says what the program does.
// The lock of the questions: a right button lights the next lamp, a wrong one turns all lamps off. In the lab a wrong
// button that is the lock's first one lights lamp 1 again, so no question presses that one at the wrong place.
import { runAll, presses } from "../code/lab.mjs";

const BUTTONS = ["Up", "Down", "Left", "Right", "Cross", "Circle", "Square", "Triangle"];
const RULE = "A right button lights the next lamp. A wrong one turns all lamps off.";
const STD = { read: ["MS-ALG-PS-03"], write: ["1.5.d"], repair: ["2-AP-17", "MS-PRO-TR-19"] };

const tap = (b, pad = "pad") => `${pad}.Tap(Button.${b});`;
const program = list => ["var pad = new Pad();", "", ...list.map(b => tap(b))].join("\n");
const listed = l => l.length < 3 ? l.join(" and ") : l.slice(0, -1).join(", ") + " and " + l.at(-1);
const count = (n, one, many = one + "s") => `${["no", "one", "two", "three", "four", "five"][n]} ${n === 1 ? one : many}`;
const swapped = (l, i, j) => { const o = [...l]; [o[i], o[j]] = [o[j], o[i]]; return o; };

/** The buttons that a program presses, by running it. It stops the question when the program does not run. */
function pressed(source) {
  const r = runAll(source);
  if (!r.ok) throw new Error(`the program stopped: ${JSON.stringify(r.error)}`);
  return presses(r).map(p => p[1]);
}
/** The lamps that are lit after each press. */
function lamps(lock, list) {
  let lit = 0;
  return list.map(b => {
    if (lit === lock.length) throw new Error("the lock is open, and the program goes on");
    if (b === lock[lit]) return ++lit;
    if (b === lock[0]) throw new Error("the wrong button is the lock's first one");
    return lit = 0;
  });
}
const opens = (lock, list) => { try { return lamps(lock, list).at(-1) === lock.length; } catch { return false; } };

/** A lock of n different buttons, and a try at it: `right` right buttons, a wrong one, then `after` right ones from the start. */
function attempt(r, n, right, after) {
  const lock = r.sample(BUTTONS, n), wrong = r.pick(BUTTONS.filter(b => b !== lock[right] && b !== lock[0]));
  return { lock, wrong, list: [...lock.slice(0, right), wrong, ...lock.slice(0, after)] };
}

/** A program whose line `at` is written wrong, with what is wrong about it. */
function broken(r) {
  const list = r.sample(BUTTONS, 4), i = r.int(0, 3), good = tap(list[i]);
  const [bad, what] = r.pick([
    [good.slice(0, -1), "The semicolon at the end is missing."],
    [good.replace("Tap", "tap"), "`Tap` has a capital letter. C# tells capital letters from small ones."],
    [good.replace("Button", "button"), "`Button` has a capital letter. C# tells capital letters from small ones."],
    [good.replace(")", ""), "The closing parenthesis is missing."],
  ]);
  const text = program(list).split("\n"), line = i + 3;
  text[line - 1] = bad;
  return { list, line, good, bad, what, code: text.join("\n") };
}

export default {
  lesson: "C01",
  title: "Open the Lock",
  grades: [6, 8],
  goals: [
    "Read a program from the top and say what it does before it runs.",
    "Write a list of steps in C# that opens the lock.",
    "Find the mistake in a program and repair it.",
  ],
  questions: [
    {
      id: "line-one", goal: 1, std: STD.read, level: 1, points: 1, minutes: 1, family: "line",
      make(r) {
        const list = r.sample(BUTTONS, 3), first = pressed(program(list).split("\n")[0]);
        return {
          ask: "What does the marked line do?",
          code: program(list), mark: [1],
          choices: ["It makes a controller", `It presses ${list[0]}`, "It opens the lock", "It turns all lamps off"], right: 0,
          slips: [null, `Line 3 presses ${list[0]}.`, "The lock opens when its last lamp is lit.", "A wrong button does that."],
          why: "`new Pad()` makes a controller. Its name is `pad` from then on.",
          again: first.length ? "It presses a button" : "It makes a controller",
        };
      },
    },
    {
      id: "which-press", goal: 1, std: STD.read, level: 1, points: 1, minutes: 1, family: "line",
      make(r) {
        const list = r.sample(BUTTONS, 5), n = r.int(3, 4), other = r.pick([0, 1, 2, 3, 4].filter(i => i !== n - 1 && i !== n - 3 && i !== n - 2));
        return {
          ask: `Which button does this program press ${["third", "fourth"][n - 3]}?`,
          code: program(list),
          choices: [list[n - 1], list[n - 3], list[n - 2], list[other]], right: 0,
          slips: [null, `This is line ${n}. The first button stands in line 3.`, `This button comes just before it.`, `This is button ${other + 1}.`],
          why: `The first button stands in line 3, so button ${n} stands in line ${n + 2}.`,
          again: pressed(program(list))[n - 1],
        };
      },
    },
    {
      id: "lamps-at-the-end", goal: 1, std: STD.read, level: 2, points: 2, minutes: 2, family: "trace",
      make(r) {
        const right = r.int(1, 3), after = r.int(0, 2), { lock, wrong, list } = attempt(r, 4, right, after);
        return {
          ask: `A lock wants ${listed(lock)}. ${RULE} How many lamps are lit when this program ends?`,
          code: program(list),
          number: after,
          slips: [[right + after, "All lamps go off after a wrong button, and the count starts over."], [right, "This is the count before the wrong button."], [list.length, "This is the count of all buttons."]],
          why: `Line ${right + 3} presses ${wrong}, but lamp ${right + 1} wants ${lock[right]}. All lamps go off. ${after ? `After that, ${count(after, "right button")} ${after === 1 ? "follows" : "follow"}.` : "No line comes after that."}`,
          again: lamps(lock, pressed(program(list))).at(-1),
        };
      },
    },
    {
      id: "lamps-after-each-line", goal: 1, std: STD.read, level: 2, points: 3, minutes: 3, family: "trace",
      make(r) {
        const right = r.int(1, 3), { lock, wrong, list } = attempt(r, 4, right, 4 - right), up = n => Array.from({ length: n }, (_, i) => i + 1);
        return {
          ask: `A lock wants ${listed(lock)}. ${RULE} How many lamps are lit after each line?`,
          code: program(list),
          table: [["Line", ...list.map((_, i) => String(i + 3))], ["Lamps lit after it", ...list.map(() => null)]],
          blanks: [...up(right), 0, ...up(4 - right)],
          score: [[1, "Counts up before the wrong button."], [1, `Has 0 after line ${right + 3}.`], [1, "Starts over with 1 after that."]],
          why: `Line ${right + 3} presses ${wrong}, but lamp ${right + 1} wants ${lock[right]}. All lamps go off, and the next button is for lamp 1.`,
          again: lamps(lock, pressed(program(list))),
        };
      },
    },
    {
      id: "same-after-a-swap", goal: 1, std: STD.read, level: 3, points: 2, minutes: 2,
      make(r) {
        const b = r.sample(BUTTONS, 4), i = r.int(0, 3), j = r.int(i + 1, 4), list = Array(5), rest = b.slice(1);
        for (let k = 0; k < 5; k++) list[k] = k === i || k === j ? b[0] : rest.shift();
        const pairs = []; for (let p = 0; p < 5; p++) for (let q = p + 1; q < 5; q++) if (p !== i || q !== j) pairs.push([p, q]);
        const say = ([p, q]) => `Lines ${p + 3} and ${q + 3}`, wrong = r.sample(pairs, 3), all = [[i, j], ...wrong];
        return {
          ask: "This program opens a lock. Two of its lines change places, and it still opens the lock. Which two lines?",
          code: program(list),
          choices: all.map(say), right: 0,
          slips: [null, ...wrong.map(([p, q]) => `Line ${p + 3} presses ${list[p]}, and line ${q + 3} presses ${list[q]}. Their order counts.`)],
          why: `Both lines press ${b[0]}, so the program is the same after the swap.`,
          again: all.filter(([p, q]) => opens(list, pressed(program(swapped(list, p, q))))).map(say).join(" or "),
        };
      },
    },
    {
      id: "same-buttons", goal: 1, std: STD.read, level: 3, points: 2, minutes: 2,
      make(r) {
        const lock = r.sample(BUTTONS, 3), other = swapped(lock, 0, 1);
        return {
          ask: `A lock wants ${listed(lock)}. Two programs press exactly these three buttons, each one time. One opens the lock, and the other leaves it shut. How can that be? Give an example.`,
          words: `The order is different. The computer runs the lines from top to bottom, and each lamp wants its own button. A program that presses ${listed(other)} leaves the lock shut.`,
          score: [[1, "Says that the order of the lines is different."], [1, `Gives an order other than ${listed(lock)}.`]],
          lines: 3,
          why: "A computer runs the lines in the order in which they stand.",
          again: [[pressed(program(lock)).join(), lock.join()], [opens(lock, pressed(program(lock))), true], [opens(lock, pressed(program(other))), false]],
        };
      },
    },
    {
      id: "write-a-line", goal: 2, std: STD.write, level: 1, points: 1, minutes: 1, family: "write",
      make(r) {
        const b = r.pick(BUTTONS), pad = r.pick(["pad", "player", "left", "first", "robot"]), good = tap(b, pad);
        return {
          ask: `Write exactly the line that presses ${b} on this controller.`,
          code: `var ${pad} = new Pad();`,
          text: good, exact: true,
          slips: [
            [good.slice(0, -1), "The semicolon at the end is missing."],
            [good.replace("Tap", "tap"), "C# tells capital letters from small ones. It is `Tap`."],
            [good.replace("Button", "button"), "C# tells capital letters from small ones. It is `Button`."],
            [`${pad}.Tap(${b});`, `The button is written \`Button.${b}\`.`],
            ...(pad === "pad" ? [] : [[tap(b), `This controller is called \`${pad}\`.`]]),
          ],
          why: "The controller stands first, then what it does, then the button. A semicolon ends the line.",
          again: pressed(`var ${pad} = new Pad();\n${good}`).map(k => pad + ".Tap(" + "Button." + k + ");").join("\n"),
        };
      },
    },
    {
      id: "write-three-lines", goal: 2, std: STD.write, level: 2, points: 3, minutes: 3, family: "write",
      make(r) {
        const lock = r.sample(BUTTONS, 3), good = lock.map(b => tap(b)).join("\n"), first = "var pad = new Pad();";
        return {
          ask: `A lock wants ${listed(lock)}. Line 1 stands here. Write exactly the three lines that open the lock.`,
          code: first,
          text: good, exact: true,
          slips: [[good.replace(/;/g, ""), "Each line ends with a semicolon."], [[...lock].reverse().map(b => tap(b)).join("\n"), "The first lamp wants the first button."]],
          score: [[1, "Presses the three buttons in the right order."], [1, "Has `pad.Tap(Button.` with its capital letters in each line."], [1, "Has a semicolon at the end of each line."]],
          why: "The first line is for lamp 1, the second for lamp 2, the third for lamp 3.",
          again: pressed(first + "\n" + good).map(b => `pad.Tap(Button.${b});`).join("\n"),
        };
      },
    },
    {
      id: "next-line", goal: 2, std: STD.write, level: 2, points: 1, minutes: 1,
      make(r) {
        const lock = r.sample(BUTTONS, 4), n = r.int(1, 2), next = lock[n], start = program(lock.slice(0, n));
        const small = r.pick([tap(next.toLowerCase()), tap(next).replace("Tap", "tap")]), all = [tap(next), tap(lock[n + 1]), small, tap(next).slice(0, -1)];
        return {
          ask: `A lock wants ${listed(lock)}. Which line comes next in this program?`,
          code: start,
          choices: all.map(code => ({ code })), right: 0,
          slips: [null, `Lamp ${n + 2} wants this button, and lamp ${n + 1} comes first.`, "C# tells capital letters from small ones.", "The semicolon at the end is missing."],
          why: `Lamp ${n + 1} is next, and it wants ${next}.`,
          again: all.filter(l => { const q = runAll(start + "\n" + l); return q.ok && lamps(lock, presses(q).map(p => p[1])).at(-1) === n + 1; }).join(" or "),
        };
      },
    },
    {
      id: "change-places", goal: 3, std: STD.repair, level: 2, points: 2, minutes: 2,
      make(r) {
        const lock = r.sample(BUTTONS, 5), i = r.int(0, 3), j = Math.min(4, i + r.int(1, 2)), list = swapped(lock, i, j), say = ([p, q]) => `Lines ${p + 3} and ${q + 3}`;
        const pairs = []; for (let p = 0; p < 5; p++) for (let q = p + 1; q < Math.min(5, p + 3); q++) if (p !== i || q !== j) pairs.push([p, q]);
        const wrong = r.sample(pairs, 3), all = [[i, j], ...wrong], tried = ([p, q]) => pressed(program(swapped(list, p, q))).join() === lock.join();
        return {
          ask: `A lock wants ${listed(lock)}. This program leaves it shut. Which two lines have to change places?`,
          code: program(list),
          choices: all.map(say), right: 0,
          slips: [null, ...wrong.map(p => p.some(k => k === i || k === j) ? "Only one of these two lines is in the wrong place." : "Both of these lines are in the right place.")],
          why: `Line ${i + 3} has to press ${lock[i]}, and line ${j + 3} has to press ${lock[j]}.`,
          again: all.filter(tried).map(say).join(" or "),
        };
      },
    },
    {
      id: "missing-line", goal: 3, std: STD.repair, level: 2, points: 2, minutes: 2,
      make(r) {
        const lock = r.sample(BUTTONS, 5), gone = r.int(1, 4), list = lock.filter((_, i) => i !== gone), says = ["Between lines 3 and 4", "Between lines 4 and 5", "Between lines 5 and 6", "After line 6"];
        return {
          ask: `A lock wants ${listed(lock)}. One line is missing from this program. Where does it belong?`,
          code: program(list),
          choices: says, right: gone - 1, keepOrder: true,
          slips: says.map((_, i) => i + 1 === gone ? null : i + 1 < gone ? `There it comes too early. Lamp ${i + 2} wants ${lock[i + 1]}.` : `There it comes too late. Lamp ${gone + 1} wants ${lock[gone]}, and line ${gone + 3} presses ${lock[gone + 1]}.`),
          why: `The line for ${lock[gone]} is missing. It belongs behind the line for ${lock[gone - 1]}.`,
          again: says.filter((_, i) => pressed(program([...list.slice(0, i + 1), lock[gone], ...list.slice(i + 1)])).join() === lock.join()).join(" or "),
        };
      },
    },
    {
      id: "find-the-line", goal: 3, std: STD.repair, level: 1, points: 1, minutes: 1, family: "broken",
      make(r) {
        const b = broken(r), q = runAll(b.code);
        return {
          ask: "This program never starts. In which line is the mistake?",
          code: b.code,
          number: b.line,
          slips: [[b.line - 2, "This counts the buttons. The first button stands in line 3."]],
          why: b.what,
          again: q.ok ? 0 : q.error.line,
        };
      },
    },
    {
      id: "repair-the-line", goal: 3, std: STD.repair, level: 2, points: 2, minutes: 2, family: "broken",
      make(r) {
        const b = broken(r), whole = b.code.split("\n");
        const again = whole.map((l, i) => ({ i, l: `pad.Tap(Button.${b.list[i - 2]});` })).filter(({ i, l }) => i > 1 && l !== whole[i] && runAll(whole.map((x, k) => k === i ? l : x).join("\n")).ok).map(x => x.l).join("\n");
        return {
          ask: "This program never starts. Write the line with the mistake again, exactly as it has to be.",
          code: b.code,
          text: b.good, exact: true,
          slips: [[b.bad, b.what]],
          score: [[1, `Picks line ${b.line}.`], [1, "Writes it without a mistake."]],
          why: b.what,
          again,
        };
      },
    },
    {
      id: "no-message", goal: 3, std: STD.repair, level: 3, points: 3, minutes: 3,
      make(r) {
        const right = r.int(1, 3), lock = r.sample(BUTTONS, 4), wrong = r.pick(BUTTONS.filter(b => !lock.includes(b))), list = lock.map((b, i) => i === right ? wrong : b), line = right + 3;
        return {
          ask: `A lock wants ${listed(lock)}. This program runs to its end and leaves the lock shut, but no message appears. Which line is wrong, and why is there no message?`,
          code: program(list),
          words: `Line ${line} presses ${wrong}, but lamp ${right + 1} wants ${lock[right]}. Every line is correct C#, so the computer does what it says. It doesn't know which lock I want to open.`,
          score: [[1, `Names line ${line}.`], [1, `Says that lamp ${right + 1} wants ${lock[right]}.`], [1, "Says that each line is correct C#, or that the computer can't know what the writer wants."]],
          lines: 4,
          why: "A message appears when a line is no correct C#. A wrong plan gets no message.",
          again: [[line, pressed(program(list)).findIndex((b, i) => b !== lock[i]) + 3], [runAll(program(list)).ok, true]],
        };
      },
    },
  ],
};
