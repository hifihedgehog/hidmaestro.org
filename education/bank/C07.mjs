// The questions of C07, "The Game Talks Back". The programs run in the C# of the lab while a game shakes their controller.
// The other way to each answer is thought out without them.
import { runAll, presses } from "../code/lab.mjs";
import { bytes, round } from "./lib.mjs";

const PAD = "var pad = new Pad();\n", WAIT = "Console.ReadLine();", OWN = `using var hm = new HMContext();\nhm.LoadDefaultProfiles();\nusing var pad = hm.CreateController(hm.GetProfile("dualshock-4-v2")!);\n`;
const print = s => `Console.WriteLine("${s}");`, inside = (s, by = 4) => s.replace(/^/gm, " ".repeat(by));
/** A handler with these lines in its braces: with the helper, and with the library's own calls. */
const helper = body => `pad.Shaken += (strong, weak) =>\n{\n${inside(body)}\n};\n`;
const own = (body, [w, s] = [3, 4]) => `pad.OutputReceived += (sender, message) =>\n{\n    byte weak = message.Data.Span[${w}];\n    byte strong = message.Data.Span[${s}];\n${inside(body)}\n};\n`;

/** Runs a program while a game shakes its controller. Each shake is two messages: [strong, weak], and zeros 0.3 seconds later.
 *  Enter comes last. Gives what the program prints and which buttons it presses, or null when C# refuses it. */
function play(source, shakes = []) {
  const r = runAll(source, { script: vm => {
    shakes.forEach(([s, w], i) => { vm.at((2 + i) * 1e7, () => vm.pads[0]?.rumble(s, w)); vm.at((2.3 + i) * 1e7, () => vm.pads[0]?.rumble(0, 0)); });
    vm.at((3 + shakes.length) * 1e7, () => vm.type(""));
  } });
  if (r.error && r.how !== undefined) throw new Error(`the program stopped: ${r.error.message}`);
  return r.ok ? { said: r.text.trimEnd().split("\n").filter(l => l !== "Your controller is ready."), pressed: presses(r).filter(([t]) => t > 1.9).map(p => p[1]) } : null;
}
const kept = new Map();
/** The same, kept for the next time. */
const played = (source, shakes) => { const k = JSON.stringify([source, shakes]); if (kept.size > 2000) kept.clear(); if (!kept.has(k)) kept.set(k, play(source, shakes)); return kept.get(k); };

const byteOf = s => Math.floor(s * 255 + 0.5 + 1e-9), hex = b => b.toString(16).toUpperCase().padStart(2, "0");
/** What the two bytes of a real message hold: [weak, strong]. */
const sent = (strong, weak) => played(OWN + own('Console.WriteLine($"{weak} {strong}");') + WAIT, [[strong, weak]]).said[0].split(" ").map(Number);

const WORDS = ["HIT", "BUZZ", "BUMP", "SHAKE", "RUMBLE", "THUD"], KEYS = ["Circle", "Square", "Triangle", "Up", "Down"], MOTORS = ["strong", "weak"];
const SHAKE = "Each shake is two messages: one with its strength, and one with zeros when it is over.";

export default {
  lesson: "C07",
  title: "The Game Talks Back",
  grades: [9, 13],
  goals: [
    "Say in which order the lines of a program run when some of them wait for an event.",
    "Turn a strength from 0 to 1 into a byte and write it in hexadecimal.",
    "Write a handler that reacts to a message, with a bar and with a button.",
  ],
  questions: [
    {
      id: "runs-and-shakes", goal: 1, std: ["CSP CRD-2.C.5", "SDF-Fundamentals outcome 13"], level: 1, points: 1, minutes: 1, family: "double",
      make(r) {
        const n = r.int(2, 9), word = r.pick(WORDS), code = PAD + helper(print(word)) + WAIT;
        return {
          ask: `A game shakes the controller of this program ${n} times. How many times does the program print ${word}?`,
          code,
          number: played(code, Array(n).fill([0.8, 0.4])).said.length,
          slips: [[n, SHAKE], [1, "The handler runs again with each message."], [2 * n + 1, "On its way down the program only keeps line 4 for later. It prints nothing there."]],
          why: "The handler runs once for each message, and a shake is two messages. The second one has zeros and says that the shake is over.",
          again: 2 * n,
        };
      },
    },
    {
      id: "print-order", goal: 1, std: ["SDF-Fundamentals outcome 13", "CTE-IT.912.8208330.3.6"], level: 2, points: 3, minutes: 2, family: "order",
      make(r) {
        // Letters without vowels, so that no row of them is a word.
        const [a, b, c, d] = r.sample([..."BCDGHKLMNPRTVWXZ"], 4), n = r.int(1, 2), code = `${PAD}${print(a)}\n${helper(print(b))}${print(c)}\n${WAIT}\n${print(d)}`;
        const row = said => said.join(" "), right = played(code, Array(n).fill([0.8, 0.4])).said, many = k => Array(k).fill(b);
        return {
          ask: `A game shakes the controller of this program ${["", "once", "twice"][n]}. Then somebody presses Enter. Write the letters in one row, in the order in which the program prints them.`,
          code,
          text: row(right), same: ["\n", ", ", ""].map(s => right.join(s)),
          slips: [
            [row([a, b, c, d]), "The lines are written in this order, and they run in another one. The handler waits for a message."],
            [row([a, c, ...many(n), d]), SHAKE],
            [row([a, c, d, ...many(2 * n)]), "The program waits for Enter in line 8, and the game shakes before that."],
          ],
          score: [[1, `Has ${a} and ${c} first, in this order.`], [1, `Has ${b} ${n === 1 ? "twice" : "4 times"}.`], [1, `Has ${d} at the end.`]],
          why: `The program prints ${a} and ${c} on its way down and waits in line 8. Each message prints ${b}, and a shake is two messages. After Enter comes ${d}.`,
          again: row([a, c, ...many(2 * n), d]),
        };
      },
    },
    {
      id: "what-line-does", goal: 1, std: ["CSP CRD-2.B", "HS-PRO-RD-17", "ICT C4.5"], level: 1, points: 1, minutes: 1, family: "order",
      make(r) {
        const above = r.sample([print("Hello."), "int hits = 0;", "Thread.Sleep(500);"], r.int(0, 2)), body = r.shuffle([print("HIT"), ...r.sample(["pad.Tap(Button.Cross);", "Console.WriteLine(strong);", "Console.WriteLine(weak);"], r.int(0, 2))]);
        const code = PAD + above.map(l => l + "\n").join("") + helper(body.join("\n")) + print("Ready.") + "\n" + WAIT, k = above.length + 2, a = k + 2, z = a + body.length - 1, those = a === z ? `line ${a}` : z === a + 1 ? `lines ${a} and ${z}` : `lines ${a} to ${z}`;
        const quiet = played(code, []).said, loud = played(code, [[0.8, 0.4]]).said, all = [`It keeps ${those} for later.`, `It runs ${those} once.`, "It waits until a message comes.", "It sends a shake to the controller."];
        // What happens without a shake says which sentence holds: does HIT come, does Ready. come?
        const holds = [!quiet.includes("HIT") && loud.includes("HIT"), quiet.includes("HIT"), !quiet.includes("Ready."), quiet.includes("HIT")];
        return {
          ask: `The program gets to line ${k}. What does this line do?`,
          code, mark: [k],
          choices: all, right: 0,
          slips: [null, "Nothing is printed at this moment. Its lines run when a message comes.", "The program goes on at once. It waits later, at `Console.ReadLine();`.", "The shakes come from the game. This line gets the program ready for them."],
          why: "`+=` hands the lines in the braces over. The library runs them each time a message comes.",
          again: all.filter((_, i) => holds[i]).join(" or "),
        };
      },
    },
    {
      id: "why-first", goal: 1, std: ["CSP CRD-2.C.5", "HS-PRO-RD-17"], level: 3, points: 2, minutes: 2, family: "order",
      make(r) {
        const word = r.pick(WORDS), ready = r.pick(["Ready.", "Go.", "Shake me.", "Play."]), above = r.sample(["int hits = 0;", "double last = 0;", "bool loud = false;"], r.int(0, 2)), code = PAD + above.map(l => l + "\n").join("") + helper(print(word)) + print(ready) + "\n" + WAIT, k = above.length + 2, i = k + 2, j = k + 4;
        return {
          ask: `Line ${i} is above line ${j}, but line ${j} prints first. Why? And when does line ${i} run?`,
          code, mark: [i, j],
          words: `Line ${k} only keeps line ${i} for later, and the program goes on to line ${j}. Line ${i} runs when a message comes, and none has come yet.`,
          score: [[1, `Says that line ${k} only keeps line ${i} for later.`], [1, `Says that line ${i} runs when a message or a shake comes.`]],
          lines: 3,
          why: "The lines of a handler wait for their event. All other lines run from top to bottom.",
          again: [[played(code, [[0.8, 0.4]]).said[0], ready], [played(code, []).said.includes(word), false], [played(code, [[0.8, 0.4]]).said.slice(1).join(), [word, word].join()]],
        };
      },
    },
    {
      id: "count-shakes", goal: 1, std: ["§127.171(d)(21)(C)", "1.5.d"], level: 3, points: 2, minutes: 2, family: "double",
      make(r) {
        const n = r.pick(["hits", "count", "shakes", "total", "bumps", "number"]), m = r.pick(MOTORS), say = r.pick([`Console.WriteLine(${n});`, `Console.WriteLine($"${n} {${n}}");`, `Console.WriteLine("So far: " + ${n});`, `Console.WriteLine(${n} + " so far");`]), code = `int ${n} = 0;\n${helper(`${n}++;\n${say}`)}`.trimEnd();
        const all = [[`if (${m} > 0)`, null], [`if (${m} >= 0)`, "This is true for the zeros at the end of a shake too."], [`if (${m} > 1)`, `\`${m}\` is 1 at most, so nothing is counted.`], [`if (${n} > 0)`, `\`${n}\` starts at 0, so this is never true and nothing is counted.`]];
        // Runs the program with each line in its place. All three shakes use both motors.
        const last = line => +played(PAD + code.replace(`    ${n}++;`, `    ${line}\n    ${n}++;`) + "\n" + WAIT, [[0.8, 0.4], [0.3, 0.6], [1, 1]]).said.at(-1).match(/\d+/)[0];
        return {
          ask: `This handler should count the shakes of a game, but its number gets too high. Every shake uses the ${m} motor, and \`${m}\` goes from 0 to 1. Which line belongs above line 4?`,
          code, mark: [4],
          choices: all.map(a => ({ code: a[0] })), right: 0, slips: all.map(a => a[1]),
          why: `A shake ends with a message of zeros, and the handler counts that one too. Only messages with a strength get past \`if (${m} > 0)\`.`,
          again: all.filter(a => last(a[0]) === 3).map(a => a[0]).join(" or "),
        };
      },
    },
    {
      id: "strength-to-number", goal: 2, std: ["CSP DAT-1.A", "9-12.DA.8"], level: 1, points: 1, minutes: 1,
      make(r) {
        // The strengths of the sheet and those that end in a half are left out.
        let k; do k = r.int(3, 97); while (255 * k % 100 === 50 || k === 40 || k === 80);
        const m = r.pick(MOTORS), s = r.n(k / 100, 2), x = 255 * k / 100;
        return {
          ask: `A game sets the ${m} motor to ${s}. Which number from 0 to 255 is in the message? Round to a whole number.`,
          number: byteOf(k / 100), round: 0,
          slips: [[k, "This is the strength in percent. A byte goes up to 255."], [round(k * 2.56), "This multiplies by 256. A byte has 256 values, and its largest one is 255."], [Math.floor(x), "This drops the digits after the point. Rounding goes up here."]],
          why: `The strength 1 becomes 255, the largest number of a byte. So ${s} is multiplied by 255 and rounded.`,
          work: [`$${s} \\times 255 = ${x}$, rounded ${byteOf(k / 100)}`],
          again: m === "strong" ? sent(k / 100, 0)[1] : sent(0, k / 100)[0],
        };
      },
    },
    {
      id: "number-to-hex", goal: 2, std: ["3A-DA-09", "CTE-IT.912.8208330.1.7", "ICT 5.11"], level: 2, points: 2, minutes: 2,
      make(r) {
        let n; do n = r.int(17, 254); while (n === 204 || (n >> 4 < 10 && n % 16 < 10));
        const a = n >> 4, b = n % 16, [x, y, z] = played(`int n = ${n};\nConsole.WriteLine($"{n / 16} {n % 16} {n:X2}");`).said[0].split(" "), big = [...new Set([a, b])].filter(d => d > 9);
        return {
          ask: `A byte holds the number ${n}. Write it in hexadecimal.`,
          table: [["Sixteens", "Ones", "Byte"], [null, null, null]],
          blanks: [+x, +y, { answer: z, accept: ["0x" + z] }],
          score: [[1, "Has the sixteens and the ones."], [1, "Has both digits, the sixteens first."]],
          why: `${n} is ${a} sixteens and ${b} ones. ${big.map((d, i) => `${d} is ${i ? "" : "written "}${hex(d)[1]}`).join(", and ")}.`,
          again: [a, b, hex(n)],
        };
      },
    },
    {
      id: "hex-to-strength", goal: 2, std: ["3A-DA-09", "CTE-IT.912.9007210.3.9"], level: 2, points: 2, minutes: 2,
      make(r) {
        let k; do k = r.int(7, 97); while ([40, 50, 80].includes(k));
        const m = r.pick(MOTORS), b = byteOf(k / 100), h = b >> 4, l = b % 16, back = l * 16 + h;
        return {
          ask: `In hexadecimal, the byte of the ${m} motor is \`${hex(b)}\`. Which strength from 0 to 1 did the game set? Round to two decimals.`,
          number: round(b / 255, 2), round: 2,
          slips: [[round((h * 10 + l) / 255, 2), "The first digit counts sixteens, and this counts tens."], [round(back / 255, 2), `This reads the byte as ${back}. The sixteens come first.`], [round(b / 100, 2), `This divides ${b} by 100. The largest number of a byte is 255.`]],
          why: `\`${hex(b)}\` is ${h} sixteens and ${l} ones, so ${b}. The strength is its share of 255.`,
          work: [`$${h} \\times 16 + ${l} = ${b}$`, `$\\frac{${b}}{255} = ${(b / 255).toFixed(3)}$, rounded ${r.n(k / 100, 2)}`],
          again: hex(m === "strong" ? sent(k / 100, 0)[1] : sent(0, k / 100)[0]) === hex(b) ? k / 100 : NaN,
        };
      },
    },
    {
      id: "counts-from-1", goal: 2, std: ["HS-PRO-RD-17", "6640 Task 42"], level: 2, points: 3, minutes: 3,
      make(r) {
        let w, s; do { w = byteOf(r.int(10, 95) / 100); s = byteOf(r.int(10, 95) / 100); } while (Math.abs(w - s) < 9 || w === 102 && s === 204);
        const two = ([w, s]) => `byte weak = message.Data.Span[${w}];\nbyte strong = message.Data.Span[${s}];`, says = at => played(OWN + own('Console.WriteLine($"{weak} {strong}");', at) + WAIT, [[s / 255, w / 255]]).said[0].split(" ").map(Number);
        return {
          ask: "Byte 3 of this message is for the weak motor, and byte 4 is for the strong one. A student counted the places from 1 and wrote these two lines. Which numbers do `weak` and `strong` get, and which ones are right? Write them in decimal.",
          code: two([4, 5]),
          figure: bytes({ data: [1, 0, 0, w, s, 0, 0, 0] }),
          table: [["Program", "`weak`", "`strong`"], ["The student's", null, null], ["The repaired one", null, null]],
          blanks: [...says([4, 5]), ...says([3, 4])],
          score: [[1, "Takes bytes 4 and 5 for the student's program."], [1, "Takes bytes 3 and 4 for the repaired one."], [1, `Has \`${hex(w)}\` as ${w} and \`${hex(s)}\` as ${s}.`]],
          why: `C# counts the places from 0. Place 4 has \`${hex(s)}\`, the strong motor, and place 5 has \`00\`. No error warns the student.`,
          again: [s, 0, w, s],
        };
      },
    },
    {
      id: "bar-length", goal: 3, std: ["SC.912.PE.4.6"], level: 1, points: 1, minutes: 1, family: "bar",
      make(r) {
        const k = r.pick([5, 6, 8, 10, 12, 16, 20]), m = r.pick(MOTORS), sign = r.pick(["#", "=", "*", "+"]); let n; do n = r.int(40, 250); while (n % k < k / 2 || n === 204);
        const line = `Console.WriteLine(new string('${sign}', ${m} / ${k}));`, q = n / k;
        return {
          ask: `\`${m}\` is a byte and holds ${n}. How many characters does this line print?`,
          code: line,
          number: played(`byte ${m} = ${n};\n${line}`).said[0].length,
          slips: [[Math.floor(q) + 1, "This rounds up. C# drops what comes after the point."], ...(Number.isInteger(+(q * 100).toFixed(6)) ? [[+q.toFixed(2), "No line prints part of a character. C# drops what comes after the point."]] : []), [n, `The line divides by ${k} first.`]],
          why: `${n} ÷ ${k} lies between ${Math.floor(q)} and ${Math.floor(q) + 1}. Both numbers are whole, so C# drops the rest and gives ${Math.floor(q)}.`,
          again: (n - n % k) / k,
        };
      },
    },
    {
      id: "write-the-bar", goal: 3, std: ["SC.912.PE.4.6", "§127.696(d)(12)(C)"], level: 2, points: 2, minutes: 2, family: "bar",
      make(r) {
        const k = r.pick([4, 5, 10, 15, 16, 20, 25, 32]), m = r.pick(MOTORS), other = m === "strong" ? "weak" : "strong", sign = r.pick(["*", "=", "+", "o", "x"]), line = (what, s = `'${sign}'`) => `Console.WriteLine(new string(${s}, ${what}));`, good = line(`${m} / ${k}`);
        const slips = [[line(`${m} / ${k}`, `"${sign}"`), "C# refuses this line. `new string` takes one character between single quotes."], [line(`${other} / ${k}`), `This is the bar of the ${other} motor.`], [line(m), `This prints one character for every step, and the task wants one for every ${k}.`], [line(`${m} * ${k}`), "This multiplies, and the bar gets far too long."]];
        // The line has to print the right bar for three strengths. The other motor has another one each time.
        const fits = l => [[200, 90], [33, 160], [255, 0]].every(([a, b]) => played(`byte ${m} = ${a};\nbyte ${other} = ${b};\n${l}`)?.said[0] === sign.repeat(Math.floor(a / k)));
        return {
          ask: `This line prints five characters. \`${m}\` is a byte. Write exactly the line that prints one \`${sign}\` for every ${k} steps of \`${m}\`.`,
          code: "Console.WriteLine(new string('#', 5));",
          text: good, exact: true,
          same: [good.replace(" / ", "/"), good.replace("', ", "',"), good.replace(" / ", "/").replace("', ", "',")],
          slips,
          score: [[1, `Has \`new string\` with \`'${sign}'\` in \`Console.WriteLine\`.`], [1, `Has \`${m} / ${k}\` for the length.`]],
          why: `The second number is the length of the bar. \`${m} / ${k}\` gives one character for every ${k} steps.`,
          again: [good, ...slips.map(s => s[0])].filter(fits).join("\n"),
        };
      },
    },
    {
      id: "strong-only", goal: 3, std: ["CSP AAP-2.H", "§127.687(d)(6)(C)"], level: 2, points: 2, minutes: 2, family: "half",
      make(r) {
        const m = r.pick(MOTORS), raw = r.chance(), at = r.pick([2, 3, 4]), t = at / 5, b = at * 51, lo = (at * 2 - r.int(1, 2)) / 10, hi = (at * 2 + r.int(1, 2)) / 10, [l, h] = [byteOf(lo), byteOf(hi)], say = v => r.n(v, 1), test = (sign, v) => ({ code: `if (${m} ${sign} ${v})` });
        const { choices, slips, right } = r.options(test(">", raw ? b : say(t)), raw ? [
          [test(">", say(t)), `The shakes arrive as ${l} and ${h}, and both are above ${say(t)}.`],
          [test("<", b), "This is true for the weaker shake and for the zeros."],
          [test(">", h), `The stronger shake arrives as ${h}, and that is no more than ${h}.`],
          ...(l > t * 100 ? [[test(">", t * 100), `The shakes arrive as ${l} and ${h}, and both are above ${t * 100}.`]] : []),
        ] : [
          [test(">", b), `\`${m}\` is 1 at most, so this is never true.`],
          [test("<", say(t)), "This is true for the weaker shake and for the zeros."],
          [test(">", say(lo - 0.1)), `The weaker shake is above ${say(lo - 0.1)} too.`],
          [test(">", 1), `\`${m}\` is 1 at most, so this is never true.`],
        ]);
        // Which lines answer the stronger shake, stay quiet at the weaker one, and press once in all?
        const shakes = [lo, hi].map(v => m === "strong" ? [v, 0.9] : [0.9, v]), program = l => raw ? OWN + own(`${l}\n    ${print("yes")}`) + WAIT : PAD + helper(`${l}\n    ${print("yes")}`) + WAIT;
        const answers = l => [[shakes[0]], [shakes[1]]].map(s => played(program(l), s).said.filter(x => x === "yes").length).join() === "0,1";
        return {
          ask: `In this program \`${m}\` goes from 0 to ${raw ? 255 : 1}. A shake of the ${m} motor with ${say(hi)} should get an answer, and one with ${say(lo)} should get none. Which line does that?`,
          choices, slips, right,
          why: raw ? `The shakes arrive as ${h} and ${l}. Only ${h} is above ${b}, which is ${say(t)} × 255.` : `Only ${say(hi)} is above ${say(t)}. The zeros at the end of the shake get no answer either.`,
          again: choices.filter(c => answers(c.code)).map(c => c.code).join(" or "),
        };
      },
    },
    {
      id: "write-answer", goal: 3, std: ["3A-AP-16", "FPL-Event-Driven outcome 1", "PL-07", "CTE-IT.912.8208330.4.11"], level: 3, points: 3, minutes: 3,
      make(r) {
        const m = r.pick(MOTORS), t = r.pick([2, 3, 4, 6, 7, 8]) / 10, key = r.pick(KEYS), word = r.pick(WORDS), code = helper(`if (${m} > ${t})\n{\n    pad.Tap(Button.${key});\n    ${print(word)}\n}`).trimEnd();
        const hit = v => { const p = played(PAD + code + "\n" + WAIT, [m === "strong" ? [v, 0.9] : [0.9, v]]); return p.pressed.concat(p.said.filter(Boolean)).join(); };
        return {
          ask: `This handler prints each message. \`pad.Tap(Button.Cross);\` presses Cross and lets go. Write a handler that presses ${key} and prints ${word} when the ${m} motor runs above ${r.n(t, 1)}, and does nothing at other times.`,
          code: helper('Console.WriteLine($"strong {strong:F2} weak {weak:F2}");').trimEnd(),
          words: code.split("\n").map(l => "`" + l + "`").join("\n"),
          score: [[1, "Has the first line with `+=` and `=>`, and the braces of the handler."], [1, `Has the condition \`${m} > ${t}\`.`], [1, "Has both lines in the braces of the `if`."]],
          lines: 8,
          why: "The library calls the handler with every message. The `if` lets only the shakes through that need an answer.",
          again: [[hit(t + 0.1), `${key},${word}`], [hit(t - 0.1), ""]],
        };
      },
    },
    {
      id: "mix-up", goal: 3, std: ["§127.673(d)(4)(R)"], level: 3, points: 2, minutes: 2, family: "half",
      make(r) {
        const m = r.pick(MOTORS), raw = r.chance(), at = r.int(1, 4), t = r.n(at / 5, 1), b = at * 51, key = r.pick(KEYS), line = v => `if (${m} > ${v})`, [bad, good] = raw ? [t, b] : [b, t];
        const tap = v => `${line(v)}\n    ${print("yes")}`, answers = (v, s) => played(raw ? OWN + own(tap(v)) + WAIT : PAD + helper(tap(v)) + WAIT, [m === "strong" ? [s, 0.9] : [0.9, s]]).said.filter(x => x === "yes").length;
        return {
          ask: raw ? `Here \`${m}\` is a byte from 0 to 255. The program should press ${key} when the ${m} motor runs above ${t}. It presses ${key} at 0.05 too. Why? Write the line again so that it works.`
            : `Here \`${m}\` goes from 0 to 1. The program should press ${key} when the ${m} motor runs above ${t}. It never presses ${key}, even at 1. Why? Write the line again so that it works.`,
          code: line(bad),
          words: raw ? `${t} is a strength from 0 to 1, and here \`${m}\` goes up to 255. Even a shake of 0.05 arrives as 13, and 13 is above ${t}. The number for ${t} is $${t} \\times 255 = ${b}$, so the line is:\n\`${line(good)}\``
            : `${b} is the number of a byte, and here \`${m}\` is 1 at most. So it never gets above ${b}. The strength for ${b} is $${b} \\div 255 = ${t}$, so the line is:\n\`${line(good)}\``,
          score: [[1, raw ? `Says that ${t} is meant for numbers from 0 to 1, and that \`${m}\` goes up to 255 here.` : `Says that ${b} is meant for bytes, and that \`${m}\` goes only up to 1 here.`], [1, `Has \`${m} > ${good}\`.`]],
          lines: 4,
          why: "Both lines are correct C#, so no error comes up. The number has to fit what the program gets.",
          again: [[answers(bad, 0.05), raw ? 1 : 0], [answers(bad, 1), raw ? 1 : 0], [answers(good, at / 5 - 0.1), 0], [answers(good, at / 5 + 0.1), 1], [byteOf(0.05), 13]],
        };
      },
    },
  ],
};
