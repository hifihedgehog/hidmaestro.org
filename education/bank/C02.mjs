// The questions of C02, "Keep the Beat". Every program runs in the C# of the lab, so a key says what the program does.
// In the lab, as on a PC, a wait ends on a tick of the clock, 64 times a second. A question that leaves these ticks out
// has a second way that counts without the lab.
import { runAll, presses } from "../code/lab.mjs";

const STD = { units: ["6.RP.A.3d"], rate: ["6.RP.A.3b", "MA.6.AR.3.2"], line: ["6.RP.A.3d", "7.RP.A.2c"], read: ["MS-PRO-RD-17"], write: ["1.5.d"], drums: ["2-AP-12"], late: ["F-LE.A.1b", "MA.7.AR.4.5"], repair: ["2-AP-17", "MS-PRO-TR-19"] };
const MINUTE = 60000, FULL = "Index was outside the bounds of the array.";
// Tempos that give a whole number of milliseconds for one beat, a list for each question about them. The lists share none,
// and the line that is given in "line-for-a-tempo" has one of the two tempos of KNOWN. So no question prints a tempo with
// its time that another one asks for.
const TO_TIME = [30, 50, 80, 125, 200, 250], TO_TEMPO = [20, 24, 25, 48, 100, 300], TO_LINE = [40, 75, 96, 150, 160, 240], KNOWN = [60, 120];
const FEW = "Few tempos give a whole number of milliseconds, and three questions share them.";
// The two easy questions and "write-the-for" are one family. So each form has one easy question, forms A and B are equally
// hard, and no form prints a for line and asks for one.

const range = n => Array.from({ length: n }, (_, i) => i);
const words = n => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n];
const clock = (ms, first = "i + 1") => `pad.WaitUntil((${first}) * ${ms});`;
/** A line of code as people type it: with and without the spaces around its signs. */
const typings = (...all) => [...new Set(all.flatMap(s => [s, s.replace(/ ([*+%<=]+) /g, "$1"), s.replace(/ \* /, "*"), s.replace(/ \+ /, "+"), s.replace(/^(for|if) /, "$1"), s.replace(/^(for|if) /, "$1").replace(/ ([*+%<=]+) /g, "$1")]))];

function run(source, ok = true) {
  const r = runAll(source, { seconds: 90 });
  if (ok && !r.ok) throw new Error(`the program stopped: ${JSON.stringify(r.error)}`);
  return r;
}
/** The times at which a program presses a button, in milliseconds. */
const times = (r, button = "Cross") => presses(r).filter(p => p[1] === button).map(p => p[0] * 1000);
/** One drum in a loop, as in the lesson: nine lines, and line 8 says when the next beat comes. */
const loop = (line8, { n = 40, wait = 100 } = {}) => ["var pad = new Pad();", "", `for (int i = 0; i < ${n}; i++)`, "{", "    pad.Press(Button.Cross);", `    pad.Wait(${wait});`, "    pad.Release(Button.Cross);", `    ${line8}`, "}"].join("\n");
/** Does this loop keep a beat of so many milliseconds? A beat may come one tick late. */
const keeps = (line8, ms, wait) => { const r = run(loop(line8, { n: 12, wait }), false); return r.ok && times(r).every((t, i) => t - i * ms > -1 && t - i * ms < 20); };

/** A pattern of so many characters, an x here and a period there. */
function pattern(r, n, some = [2, Math.max(2, n - 2)]) { const x = new Set(r.sample(range(n), r.int(...some))); return range(n).map(i => x.has(i) ? "x" : ".").join(""); }

export default {
  lesson: "C02",
  title: "Keep the Beat",
  grades: [6, 9],
  goals: [
    "Turn a tempo in beats a minute into milliseconds for one beat, and back.",
    "Write a loop in C# that repeats a drum pattern.",
    "Explain from measurements why small delays add up, and repair the loop with a clock.",
  ],
  questions: [
    {
      id: "tempo-to-time", goal: 1, std: STD.units, level: 1, points: 1, minutes: 1, family: "start",
      make(r) {
        const n = r.pick(TO_TIME), ms = MINUTE / n;
        return {
          ask: `A drum plays ${n} beats a minute. How many milliseconds does one beat take? A minute has 60,000 milliseconds.`,
          number: ms, unit: "ms", few: FEW,
          slips: [[ms / 1000, "This is in seconds. A second has 1,000 milliseconds."], [ms / 10, "A zero was lost. A minute has 60,000 milliseconds."], [ms * 10, "This is ten times too long."]],
          why: `60,000 ÷ ${n} = ${r.n(ms)}.`,
          // Counts how often the beat fits into the minute.
          again: range(3000).find(t => t * n === MINUTE),
        };
      },
    },
    {
      id: "time-to-tempo", goal: 1, std: STD.units, level: 2, points: 1, minutes: 1,
      make(r) {
        const n = r.pick(TO_TEMPO), ms = MINUTE / n;
        return {
          ask: "This is the last line of a drum loop. How many beats does the loop play in a minute?",
          code: clock(ms),
          number: n, unit: "beats", few: FEW,
          slips: [[ms, "This is the time of one beat in milliseconds."], [n * 10, "This is ten times too fast."], [n / 10, "A zero was lost. A minute has 60,000 milliseconds."]],
          why: `Each beat gets ${r.n(ms)} milliseconds, and 60,000 ÷ ${r.n(ms)} = ${n}.`,
          again: range(1000).find(k => k * ms === MINUTE),
        };
      },
    },
    {
      id: "tempo-from-a-count", goal: 1, std: STD.rate, level: 2, points: 2, minutes: 2,
      make(r) {
        // 60 divided by these seconds has two decimals at most.
        const all = [12, 15, 20, 24, 25, 40, 48, 50].flatMap(s => range(161).filter(t => t >= 60 && t !== 120 && t * s % 60 === 0).map(t => [s, t])), [s, n] = r.pick(all), beats = n * s / 60;
        return {
          ask: `A drum plays ${beats} beats in ${s} seconds. How many beats is that in a minute?`,
          number: n, unit: "beats",
          slips: [[beats, "This is the count for the shorter time."], [beats * s, "This multiplies the two numbers of the question."], [beats + 60 - s, "This adds the seconds that are missing."]],
          why: `A minute is 60 ÷ ${s} = ${60 / s} times as long, and ${beats} × ${60 / s} = ${n}.`,
          // Counts beat after beat until the minute is over.
          again: range(400).filter(k => (k + 1) * s <= 60 * beats).length,
        };
      },
    },
    {
      id: "line-for-a-tempo", goal: 1, std: STD.line, level: 2, points: 2, minutes: 2,
      make(r) {
        const a = r.pick(KNOWN), b = r.pick(TO_LINE), ms = MINUTE / b, turned = MINUTE / a * b / a;
        return {
          ask: `This line keeps a loop at ${a} beats a minute. Write exactly the line that keeps it at ${b} beats a minute.`,
          code: clock(MINUTE / a),
          text: clock(ms), exact: true, few: FEW, same: typings(clock(ms), `pad.WaitUntil(${ms} * (i + 1));`, clock(ms, "1 + i")),
          slips: [[clock(b), "This is the tempo. The line wants the milliseconds of one beat."], ...(Number.isInteger(turned) ? [[clock(turned), "A slow beat takes more time than a fast one."]] : []), [clock(ms).slice(0, -1), "The semicolon at the end is missing."]],
          score: [[1, `Has \`${ms}\`, because 60,000 ÷ ${b} = ${r.n(ms)}.`], [1, "Leaves the rest of the line as it is."]],
          why: `At ${b} beats a minute, one beat takes 60,000 ÷ ${b} = ${r.n(ms)} milliseconds.`,
          again: clock(range(3000).find(t => t * b === MINUTE)),
        };
      },
    },
    {
      id: "how-often", goal: 2, std: STD.read, level: 1, points: 1, minutes: 1, family: "start",
      make(r) {
        const n = r.int(12, 60), b = r.pick(["Cross", "Circle", "Square", "Triangle"]), code = `for (int i = 0; i < ${n}; i++)\n{\n    pad.Tap(Button.${b});\n}`;
        return {
          ask: `How many times does this loop press ${b}?`,
          code,
          number: n, unit: "times",
          slips: [[n - 1, "This is the last `i`. The count starts at 0."], [n + 1, `The loop ends before \`i\` is ${n}.`]],
          why: `\`i\` goes from 0 to ${n - 1}, and that is ${n} rounds.`,
          again: times(run("var pad = new Pad();\n" + code), b).length,
        };
      },
    },
    {
      id: "write-the-for", goal: 2, std: STD.write, level: 2, points: 2, minutes: 2, family: "start",
      make(r) {
        const [name, button, drum = name] = r.pick([["snare", "Square"], ["hat", "Circle", "hi-hat"]]), [n, k] = r.pick([4, 5, 6, 7, 8, 12, 16].flatMap(n => range(10).slice(3).filter(k => n * k !== 40 && n * k <= 96).map(k => [n, k]))), text = pattern(r, n), good = `for (int i = 0; i < ${n * k}; i++)`;
        const press = `pad.Press(Button.${button});`, lines = ["{", `    if (${name}[i % ${n}] == 'x') ${press}`, "    pad.Wait(100);", `    pad.Release(Button.${button});`, "    pad.Wait(400);", "}"].join("\n");
        // The second way: writes the text so many times, one after the other, and listens whether the loop plays that.
        const all = (line, body) => times(run(`var pad = new Pad();\nstring ${name} = "${text}";\n${line}\n${body}`), button), whole = text.repeat(k), strokes = all(good, lines), steps = all(`for (int i = 0; i < ${whole.length}; i++)`, lines.replace(/if .*? pad/, "pad"));
        const heard = steps.map(t => strokes.some(u => Math.abs(t - u) < 1) ? "x" : ".").join("");
        return {
          ask: `The pattern of the ${drum} has ${n} characters, and these lines play one of them. A loop should play the pattern ${words(k)} times. Write exactly the line that goes above line 1.`,
          code: lines,
          text: good, exact: true, same: typings(good, `for (int i = 0; i <= ${n * k - 1}; i++)`, `for (int i = 0; i < ${n * k}; ++i)`, `for (int i = 0; i < ${n * k}; i += 1)`),
          slips: [
            [`for (int i = 0; i < ${k}; i++)`, `This is ${words(k)} rounds, and each round plays one character.`],
            [`for (int i = 0; i < ${n}; i++)`, "This plays the pattern one time."],
            [`for (int i = 0; i <= ${n * k}; i++)`, "This is one round too many, because the count starts at 0."],
            [`for (int i = 1; i <= ${n * k}; i++)`, "The first character has the number 0, so `i` has to start at 0."],
            [good + ";", "A semicolon after the line ends the loop before its first line."],
            [good.replace("int ", ""), "The word `int` is missing."],
          ],
          score: [[1, `Counts ${n * k} rounds, because ${n} × ${k} = ${n * k}.`], [1, "Is correct C#, with a semicolon between its parts and none at the end."]],
          why: `Every round plays one character, and ${n} × ${k} = ${n * k}.`,
          again: heard === whole ? `for (int i = 0; i < ${whole.length}; i++)` : `the ${name} plays ${heard}`,
        };
      },
    },
    {
      id: "read-the-pattern", goal: 2, std: STD.read, level: 2, points: 2, minutes: 2, family: "pattern",
      make(r) {
        let text, rounds, plays;
        do {
          text = pattern(r, 8, [3, 5]); rounds = [r.int(2, 7), r.int(9, 15), r.int(18, 39)]; plays = rounds.map(i => text[i % 8] === "x" ? "yes" : "no");
        } while (new Set(plays).size < 2 || new Set(rounds.map(i => i % 8)).size < 3);
        const code = ["var pad = new Pad();", `string snare = "${text}";`, "", "for (int i = 0; i < 40; i++)", "{", "    if (snare[i % 8] == 'x') pad.Press(Button.Square);", "    pad.Wait(100);", "    pad.Release(Button.Square);", "    pad.Wait(400);", "}"].join("\n");
        // The second way: takes 8 away as long as it can, and listens to the program.
        const left = i => { while (i > 7) i -= 8; return i; }, heard = times(run(code)).length ? null : times(run(code), "Square"), steps = times(run(code.replace(/if .*? pad/, "pad")), "Square");
        return {
          ask: "Square is the snare. Fill in the table for three rounds of the loop.",
          code, mark: [6],
          table: [["i", ...rounds.map(String)], ["i % 8", null, null, null], ["Does the snare play?", null, null, null]],
          blanks: [...rounds.map(i => i % 8), ...plays],
          score: [[1, "Has the three numbers right."], [1, "Has yes and no right for these numbers."]],
          why: `\`i % 8\` is what is left when you divide by 8. The characters have the numbers 0 to 7, and an x plays.`,
          again: [...rounds.map(left), ...rounds.map(i => heard.some(t => Math.abs(t - steps[i]) < 1) ? "yes" : "no")],
        };
      },
    },
    {
      id: "write-the-if", goal: 2, std: STD.drums, level: 3, points: 2, minutes: 2,
      make(r) {
        const [name, button, drum = name] = r.pick([["bell", "Triangle"], ["hat", "Circle", "hi-hat"], ["bass", "Cross", "bass drum"]]), n = r.pick([3, 4, 5, 6, 7]), snare = pattern(r, 8, [2, 4]), text = pattern(r, n, [1, 2]);
        const line = (t, k, b) => `if (${t}[i % ${k}] == 'x') pad.Press(Button.${b});`, good = line(name, n, button), start = `string snare = "${snare}";\nstring ${name} = "${text}";`;
        // Plays 24 rounds and compares them with the text, written one after the other.
        const wait = "pad.Wait(100);\npad.Release(Button.Square);\npad.Release(Button." + button + ");\npad.Wait(100);", all = s => times(run(`var pad = new Pad();\n${start}\nfor (int i = 0; i < 24; i++)\n{\n${s}\n${wait}\n}`), button), steps = all(`pad.Press(Button.${button});`), strokes = all(line("snare", 8, "Square") + "\n" + good);
        const heard = steps.map(t => strokes.some(u => Math.abs(t - u) < 1) ? "x" : ".").join("");
        return {
          ask: `Line 3 is in a loop and repeats the pattern of the snare on Square. Write exactly the line that repeats the pattern of the ${drum} on ${button}.`,
          code: `${start}\n${line("snare", 8, "Square")}`, mark: [3],
          text: good, exact: true, same: typings(good, good.replace("pad.", "{ pad.").replace(";", "; }")),
          slips: [
            [line(name, 8, button), `This pattern has ${words(n)} characters, so it starts over after ${words(n)} rounds.`],
            [good.replace("'x'", '"x"'), "One character takes single quotes."],
            [good.replace("==", "="), "Two equals signs compare."],
            [line(name, n, "Square"), `Square is the snare. The ${drum} is ${button}.`],
            [good.slice(0, -1), "The semicolon at the end is missing."],
          ],
          score: [[1, `Looks at \`${name}\` and has \`i % ${n}\`, because this pattern has ${words(n)} characters.`], [1, `Presses ${button} for an x, in correct C#.`]],
          why: `The pattern \`${name}\` has ${words(n)} characters. So it starts over after ${words(n)} rounds.`,
          again: heard === text.repeat(24).slice(0, 24) ? good : `the ${name} plays ${heard}`,
        };
      },
    },
    {
      id: "a-short-pattern", goal: 2, std: STD.repair, level: 3, points: 2, minutes: 2, family: "pattern",
      make(r) {
        const n = r.int(4, 7), text = pattern(r, n, [2, 3]);
        const code = ["var pad = new Pad();", `string snare = "${text}";`, "", "for (int i = 0; i < 40; i++)", "{", "    if (snare[i % 8] == 'x') pad.Press(Button.Square);", "    pad.Wait(100);", "    pad.Release(Button.Square);", "    pad.Wait(400);", "}"].join("\n");
        const stopped = run(code, false), told = run(code.replace("{\n", "{\n    Console.WriteLine(i);\n"), false);
        return {
          ask: `This program stops with the message \`${FULL}\` What is \`i\` at that moment, and what is wrong with the program?`,
          code,
          words: `\`i\` is ${n}. The pattern of the snare has ${words(n)} characters, and their numbers go from 0 to ${n - 1}. So there is no character ${n}. \`i % 8\` goes up to 7, so the pattern needs eight characters.`,
          score: [[1, `Says that \`i\` is ${n}.`], [1, "Says that the pattern has no character with this number, or that it is too short for `i % 8`."]],
          lines: 3,
          why: `The loop starts over after eight rounds, but the pattern ends after ${words(n)} characters.`,
          again: [[stopped.ok, false], [stopped.error?.message, FULL], [+told.text.trim().split("\n").at(-1), n]],
        };
      },
    },
    {
      id: "late-by", goal: 3, std: STD.late, level: 2, points: 2, minutes: 2,
      make(r) {
        const d = r.int(6, 24), a = r.pick([8, 10, 15, 20, 25]), b = r.pick([40, 50, 60, 90, 100, 200].filter(x => x > a)), late = d * a;
        return {
          ask: `Every beat of a loop takes the same few milliseconds too long. After ${a} beats the loop is ${r.n(late)} milliseconds late. Fill in the table.`,
          table: [["Beats", "1", String(a), String(b)], ["Late by (ms)", null, r.n(late), null]],
          blanks: [d, d * b],
          score: [[1, `Divides: ${r.n(late)} ÷ ${a} = ${d}.`], [1, `Multiplies: ${b} × ${d} = ${r.n(d * b)}.`]],
          why: `One beat adds ${d} milliseconds, so ${b} beats add ${b} times as much.`,
          // Adds up beat after beat.
          again: (() => { const one = range(100).find(k => range(a).reduce(t => t + k, 0) === late); return [one, range(b).reduce(t => t + one, 0)]; })(),
        };
      },
    },
    {
      id: "which-line-repairs", goal: 3, std: STD.repair, level: 2, points: 1, minutes: 1, family: "line 8",
      make(r) {
        const wait = r.pick([50, 100, 150]), ms = r.pick([400, 450, 550, 600, 650, 700, 750, 800, 850, 900, 950, 1000]), rest = ms - wait;
        // Two choices have the same form, so nobody can find the right one by its look alone.
        const all = [[clock(ms), null], [clock(rest), `A beat takes ${wait} and ${rest} milliseconds. That is ${r.n(ms)}.`], ...r.sample([
          [`pad.WaitUntil(${ms});`, "This is one time for all beats. When beat 2 ends, it is over."],
          [`pad.Wait((i + 1) * ${ms});`, "This waits longer after every beat."],
          [`pad.Wait(${ms});`, `The loop has waited ${wait} milliseconds already, so now each beat is even longer.`],
          [`pad.WaitUntil(i * ${ms});`, "The first round waits for the time 0, so beat 2 comes right after beat 1."],
        ], 2)];
        return {
          ask: "This loop falls behind a little more with every beat. Which new line 8 repairs it?",
          code: loop(`pad.Wait(${rest});`, { wait }), mark: [8],
          choices: all.map(a => ({ code: a[0] })), right: 0, slips: all.map(a => a[1]),
          why: `${wait} and ${rest} make ${r.n(ms)}. The new line gives each beat its own time: ${r.n(ms)}, ${r.n(2 * ms)}, ${r.n(3 * ms)} and so on.`,
          again: all.map(a => a[0]).filter(l => keeps(l, ms, wait)).join(" or "),
        };
      },
    },
    {
      id: "one-late-beat", goal: 3, std: STD.read, level: 3, points: 2, minutes: 2,
      make(r) {
        const ms = r.pick([500, 600, 700, 750, 800, 900, 1000]), d = 10 * r.int(4, 30), a = r.int(4, 15), b = a + r.int(5, 20), rest = ms - 100;
        // Counts the time of beat b without the lab, with and without the hold-up.
        const beat = (held, next) => { let t = 0; for (let i = 0; i < b - 1; i++) { if (held && i === a - 1) t += d; t = next(t + 100, i); } return t; }, later = next => beat(true, next) - beat(false, next);
        return {
          ask: `Something holds up beat ${a} of a loop for ${d} milliseconds, just once. How much later does beat ${b} come because of that? One loop ends with line 1, another one with line 2.`,
          code: `pad.Wait(${rest});\n${clock(ms)}`,
          table: [["The loop ends with", "line 1", "line 2"], [`Beat ${b} is later by (ms)`, null, null]],
          blanks: [d, 0],
          score: [[1, `${d}, because each beat starts when the one before it has ended.`], [1, "0, because each beat has a time of its own."]],
          why: "A loop that waits passes every delay on. A loop with a clock starts each beat at its own time.",
          again: [later(t => t + rest), later((t, i) => Math.max(t, (i + 1) * ms))],
        };
      },
    },
    {
      id: "how-the-beats-come", goal: 3, std: STD.repair, level: 3, points: 2, minutes: 2, family: "line 8",
      make(r) {
        const ms = r.pick([400, 500, 600, 700, 750, 800, 900, 1000, 1200, 1500]);
        const all = [
          [`pad.WaitUntil(i * ${ms});`, "Beat 2 comes right after beat 1", "The first round waits for the time 0, and that is over. So beat 2 comes at once."],
          [clock(ms, "i + 2"), "The first gap is twice as long as the others", `The first round waits until ${r.n(2 * ms)}. After that, each beat comes ${r.n(ms)} milliseconds later.`],
          [`pad.WaitUntil(i + 1 * ${ms});`, "From beat 3 on, each beat comes right after the one before", `C# multiplies first, so the times are ${r.n(ms)}, ${r.n(ms + 1)}, ${r.n(ms + 2)} and so on. When beat 2 ends, they are over.`],
          [`pad.Wait((i + 1) * ${ms});`, "Each gap is longer than the one before", `\`Wait\` counts from now. It waits ${r.n(ms)} milliseconds, then ${r.n(2 * ms)}, then ${r.n(3 * ms)}.`],
        ], k = r.int(0, 3), [line, says, why] = all[k];
        const t = times(run(loop(line, { n: 8 }))), gaps = t.slice(1).map((x, i) => x - t[i]), near = (x, y) => Math.abs(x - y) < 35;
        // What the lab plays: the gaps between the beats say which of the four it is.
        const heard = gaps.every((g, i) => !i || g > gaps[i - 1] + 100) && gaps[2] > 2 * ms ? 3 : near(gaps[0], 2 * ms) && near(gaps[3], ms) ? 1 : near(gaps[0], ms) && gaps[3] < 150 ? 2 : gaps[0] < 150 && near(gaps[3], ms) ? 0 : -1;
        return {
          ask: `This program should play a beat every ${r.n(ms)} milliseconds, but line 8 is wrong. How do the beats come?`,
          code: loop(line), mark: [8],
          choices: all.map(a => a[1]), right: k, slips: all.map((a, i) => i === k ? null : `The line \`${a[0]}\` does that.`),
          why: `${why} The line \`${clock(ms)}\` is right.`,
          again: all[heard]?.[1] ?? `gaps of ${gaps.map(Math.round)}`,
        };
      },
    },
    {
      id: "why-it-grows", goal: 3, std: STD.repair, level: 3, points: 3, minutes: 3, family: "line 8",
      make(r) {
        let wait, ms, late, beats = [10, 20, 30, 40];
        do {
          wait = r.pick([50, 80, 100, 120, 150]); ms = r.pick([300, 375, 400, 480, 600, 625, 750, 800, 960, 1000]);
          const t = times(run(loop(`pad.Wait(${ms - wait});`, { wait }))); late = beats.map(b => (t[b - 1] - (b - 1) * ms) / 1000);
        } while (late[0] < .06 || late[3] > 1.2);
        const steps = late.slice(1).map((v, i) => v - late[i]);
        return {
          ask: `A loop waits ${wait} and ${ms - wait} milliseconds for each beat. The table shows how late four of its beats come. Why do the beats come later and later? What does the line \`${clock(ms)}\` change?`,
          given: [["Beat", ...beats.map(String)], ["Late by (s)", ...late.map(v => r.n(v, 2))]],
          words: "A wait ends on a tick of the computer's clock, a little after its time. So each beat takes a little too long. The next beat starts when this one has ended, and the small delays add up. The new line gives each beat its own time on the clock. A beat may still be a little late, but the next one is not.",
          score: [[1, "Says that each beat takes a little too long, or that a wait ends on a tick, after its time."], [1, "Says that the delays add up, because a beat starts when the one before it has ended."], [1, "Says that the new line gives each beat a time of its own, so a delay is not passed on."]],
          lines: 5,
          why: "Ten more beats always add the same delay. So each beat adds a small one, and none of them goes away.",
          again: [[Math.abs(Math.max(...steps) - Math.min(...steps)) < .017, true], [keeps(clock(ms), ms, wait), true]],
        };
      },
    },
  ],
};
