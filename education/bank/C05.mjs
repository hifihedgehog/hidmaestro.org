// The questions of C05, "344 Controllers, One Question". Every program runs in the C# of the lab. A question brings its own
// short list of made-up devices for it, so a key says what the program does with the devices of that question.
import { runAll } from "../code/lab.mjs";
import { dots } from "./lib.mjs";

const MANY = { gamepad: "gamepads", wheel: "wheels", mouse: "mice", keyboard: "keyboards", joystick: "joysticks" }, KINDS = Object.keys(MANY);
const total = l => l.reduce((a, b) => a + b, 0), mean = l => total(l) / l.length;
const median = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return (s[(n - 1) >> 1] + s[n >> 1]) / 2; };
const listed = l => l.slice(0, -1).join(", ") + " and " + l.at(-1);
const upper = s => s[0].toUpperCase() + s.slice(1);

/** Devices for a program: [kind, buttons, has a description]. */
const devices = rows => rows.map(([type, buttons, ready = true], i) => ({ id: `d${i}`, name: `device ${i}`, type, buttons, ready }));
function run(source, rows = []) { return runAll(`var hm = new HMContext();\nhm.LoadDefaultProfiles();\n${source}`, { profiles: devices(rows) }); }
/** What a program prints that asks these devices. It stops the question when the program does not run. */
function prints(source, rows) {
  const r = run(source, rows);
  if (!r.ok) throw new Error(`the program stopped: ${r.error?.message}`);
  return r.text.trim();
}
const LOOP = line => `foreach (var c in hm.AllProfiles)\n{\n    ${line}\n    {\n        count++;\n    }\n}`;
/** The numbers of the devices that an `if` line lets through, or null when C# refuses the line. */
function through(line, rows) {
  const r = run(LOOP(line).replace("foreach", "int count = 0;\nforeach").replace("count++;", "Console.WriteLine(c.Name);"), rows);
  return r.ok ? r.text.trim() : null;
}
/** Devices on both sides of a condition: of this kind and of another one, under, at and over n, with a description and without. */
const around = (kind, n) => [kind, kind === "wheel" ? "mouse" : "wheel"].flatMap(k => [n - 1, n, n + 1].flatMap(b => [[k, b], [k, b, false]]));
const TEST = { ">=": (b, n) => b >= n, ">": (b, n) => b > n, "<": (b, n) => b < n, "<=": (b, n) => b <= n }, SAYS = { ">=": n => `${n} buttons or more`, ">": n => `more than ${n} buttons`, "<": n => `fewer than ${n} buttons`, "<=": n => `${n} buttons or fewer` };
const wanted = (rows, test) => rows.map((d, i) => test(d) ? `device ${i}` : "").filter(Boolean).join("\n");

const cache = new Map();
/** The word of the bank that makes the program print the mean of the known devices, for each gap of fill-the-gaps. */
function pieces(program, words, right) {
  const k = program + words.join();
  if (!cache.has(k)) {
    const rows = [["mouse", 4], ["wheel", 0, false], ["wheel", 20], ["gamepad", 15]], sum = String(mean([4, 20, 15]));
    cache.set(k, right.map((_, i) => words.filter(w => { const r = run(program(right.map((q, j) => i === j ? w : q)), rows); return r.ok && r.text.trim() === sum; }).map(w => "`" + w + "`").join(" or ")));
  }
  return cache.get(k);
}

export default {
  lesson: "C05",
  title: "344 Controllers, One Question",
  grades: [8, 12],
  goals: [
    "Filter and count records with a loop and a condition.",
    "Find missing values and outliers in data, and show how they change an answer.",
    "Answer a question with a number, a chart and one sentence that says what the data can't tell.",
  ],
  questions: [
    {
      id: "read-a-line", goal: 1, std: ["§127.171(d)(21)(C)", "CTE-IT.912.9007210.10.4"], level: 1, points: 1, minutes: 1, family: "line",
      make(r) {
        const kind = r.pick(KINDS), n = r.int(5, 30), sign = r.pick(Object.keys(SAYS)), near = { ">=": ">", ">": ">=", "<": "<=", "<=": "<" }[sign], far = { ">=": "<=", ">": "<", "<": ">", "<=": ">=" }[sign], line = `if (c.Type == "${kind}" && c.ButtonCount ${sign} ${n})`;
        const all = [[`${upper(MANY[kind])} with ${SAYS[sign](n)}`, d => d[0] === kind && TEST[sign](d[1], n)], [`${upper(MANY[kind])} with ${SAYS[near](n)}`, d => d[0] === kind && TEST[near](d[1], n)], [`${upper(MANY[kind])} with ${SAYS[far](n)}`, d => d[0] === kind && TEST[far](d[1], n)], [`All ${MANY[kind]}, and all devices with ${SAYS[sign](n)}`, d => d[0] === kind || TEST[sign](d[1], n)]];
        const rows = around(kind, n), got = through(line, rows);
        return {
          ask: "For which devices is the condition in this line true?",
          code: line,
          choices: all.map(a => a[0]), right: 0,
          slips: [null, sign.length > 1 ? `\`${sign}\` takes the ${MANY[kind]} with exactly ${n} buttons too.` : `\`${sign}\` leaves out the ${MANY[kind]} with exactly ${n} buttons.`, `This is \`${far}\`. The sign opens toward the larger number.`, "`&&` means and. One device has to meet both conditions."],
          why: `\`${sign}\` means ${{ ">=": "at least", ">": "more than", "<": "fewer than", "<=": "at most" }[sign]}, and \`&&\` means and.`,
          again: all.filter(a => wanted(rows, a[1]) === got).map(a => a[0]).join(" or "),
        };
      },
    },
    {
      id: "count-after-each", goal: 1, std: ["§127.673(d)(4)(S)", "CTE-IT.912.9007410.6.4", "CTE-IT.912.9007210.10.5"], level: 2, points: 3, minutes: 3,
      make(r) {
        const kind = r.pick(KINDS), n = r.int(8, 20), other = r.pick(KINDS.filter(k => k !== kind));
        const rows = r.shuffle([[kind, n + r.int(0, 2)], [kind, n + r.int(3, 9)], [kind, n - r.int(1, 5)], [other, n + r.int(1, 9)]]), line = `if (c.Type == "${kind}" && c.ButtonCount >= ${n})`;
        let count = 0;
        return {
          ask: "The list has these four devices, in this order. What is `count` after each of them?",
          code: `int count = 0;\n${LOOP(line)}`,
          table: [["`Type`", ...rows.map(d => d[0])], ["`ButtonCount`", ...rows.map(d => String(d[1]))], ["`count` after it", ...rows.map(() => null)]],
          blanks: prints(`int count = 0;\n${LOOP(line).replace(/\}$/, "    Console.WriteLine(count);\n}")}`, rows).split("\n").map(Number),
          score: [[1, `Goes up by 1 at each ${kind} with ${n} buttons or more.`], [1, `Stays the same at the ${kind} with fewer buttons.`], [1, `Stays the same at the ${other}, which is of another kind.`]],
          why: `\`count++\` runs only for a ${kind} with ${n} buttons or more. After all others, \`count\` is what it was before.`,
          again: rows.map(([k, b]) => count += +(k === kind && b >= n)),
        };
      },
    },
    {
      id: "change-the-line", goal: 1, std: ["SC.912.PE.1.3", "§127.687(d)(6)(C)"], level: 2, points: 2, minutes: 2, family: "line",
      make(r) {
        const [old, kind] = r.sample(KINDS, 2), m = r.int(8, 30); let n; do n = r.int(5, 30); while (Math.abs(n - m) < 2);
        const sign = r.pick([">", "<", "<="]), line = (k, s, b) => `if (c.Type == ${k} && c.ButtonCount ${s} ${b})`, good = line(`"${kind}"`, sign, n), twin = { ">": [">=", n + 1], "<": ["<=", n - 1], "<=": ["<", n + 1] }[sign], near = { ">": ">=", "<": "<=", "<=": "<" }[sign];
        const ways = [[sign, n], twin].flatMap(([s, b]) => [line(`"${kind}"`, s, b), `if (c.ButtonCount ${s} ${b} && c.Type == "${kind}")`]);
        const slips = [
          [line(`"${kind}"`, near, n), sign === "<=" ? `This leaves out the ${MANY[kind]} with exactly ${n} buttons.` : `This takes the ${MANY[kind]} with exactly ${n} buttons too.`],
          ...(near === ">=" ? [] : [[line(`"${kind}"`, ">=", n), "The sign has to change too. This one still means at least."]]),
          [line(kind, sign, n), "A text stands between quotes."],
          [line(`"${upper(kind)}"`, sign, n), "The list writes its kinds with small letters."],
          [line(`"${MANY[kind]}"`, sign, n), `\`Type\` is the kind of one device, so it is \`${kind}\`.`],
        ];
        const rows = around(kind, n), goal = wanted(rows, ([k, b]) => k === kind && TEST[sign](b, n));
        return {
          ask: `The condition in this line is true for the ${MANY[old]} with ${m} buttons or more. Write exactly the line for the ${MANY[kind]} with ${SAYS[sign](n)}.`,
          code: line(`"${old}"`, ">=", m),
          text: good, exact: true,
          same: [...ways.slice(1), ...ways.map(s => s.replace(/ (==|>=|<=|>|<) /g, "$1")), ...ways.map(s => s.replace("if (", "if("))],
          slips,
          score: [[1, `Has \`"${kind}"\` in quotes.`], [1, "Has the right sign and number."]],
          why: `The kind, the sign and the number change. \`${sign}\` means ${{ ">": "more than", "<": "fewer than", "<=": "at most" }[sign]}.`,
          again: [good, ...slips.map(s => s[0])].filter(l => through(l, rows) === goal).join("\n"),
        };
      },
    },
    {
      id: "no-message", goal: 1, std: ["SC.912.PE.1.3"], level: 3, points: 2, minutes: 2,
      make(r) {
        const kind = r.pick(KINDS), three = r.shuffle([kind, ...r.sample(KINDS.filter(k => k !== kind), 2)]), [bad, how] = r.pick([[upper(kind), " with a capital letter"], [kind.toUpperCase(), " in capital letters"], [MANY[kind], ""]]);
        const rows = [...three, kind].map(k => [k, 9]), line = `if (c.Type == "${bad}")`;
        return {
          ask: `The list writes its kinds as ${three.slice(0, 2).map(k => "`" + k + "`").join(", ")} and \`${three[2]}\`. The condition in this line should be true for the ${MANY[kind]}. The program runs to its end and counts 0. What went wrong, and why is there no message?`,
          code: line,
          words: `The line asks for \`${bad}\`${how}, and the list writes \`${kind}\`. To C# these are two different texts, so the condition is never true. The line is correct C#, so there is no message.`,
          score: [[1, `Says that \`${bad}\` and \`${kind}\` are two different texts, so the condition is never true.`], [1, "Says that the line is correct C#."]],
          lines: 3,
          why: "C# compares two texts letter by letter. It can't know which word was meant.",
          again: [[through(line, rows), ""], [through(`if (c.Type == "${kind}")`, rows).split("\n").length, 2]],
        };
      },
    },
    {
      id: "fill-the-gaps", goal: 1, std: ["S1-DSC-CC-03", "CTE-IT.912.9007210.10.5"], level: 2, points: 3, minutes: 3, family: "mean",
      make(r) {
        const sum = r.pick(["sum", "all", "total"]), n = r.pick(["known", "count", "devices"]), right = ["c.IsDeployable", "c.ButtonCount", n], words = r.shuffle([...right, "c.Type", sum]);
        const program = ([a, b, c]) => `double ${sum} = 0;\nint ${n} = 0;\nforeach (var c in hm.AllProfiles)\n{\n    if (${a})\n    {\n        ${sum} += ${b};\n        ${n}++;\n    }\n}\nConsole.WriteLine(${sum} / ${c});`;
        return {
          ask: `\`c.IsDeployable\` is true for a device with a description. This program prints the mean number of buttons of these devices. What belongs in the gaps? Choose from ${words.slice(0, 4).map(w => "`" + w + "`").join(", ")} and \`${words[4]}\`.`,
          code: program(["___A___", "___B___", "___C___"]),
          table: [["Gap", "A", "B", "C"], ["Code", null, null, null]],
          blanks: right.map(w => ({ answer: "`" + w + "`", accept: [w] })),
          score: [[1, "A keeps the devices without a description out."], [1, "B adds the buttons of one device."], [1, `C divides by the number of devices that were counted.`]],
          why: `The \`if\` lets only known devices through. \`${sum}\` adds up their buttons, and \`${n}\` counts them.`,
          again: pieces(program, words, right),
        };
      },
    },
    {
      id: "how-many-gaps", goal: 2, std: ["S1-DSC-AM-05", "CSP DAT-2.C"], level: 1, points: 1, minutes: 1,
      make(r) {
        const gaps = r.int(2, 3), rows = r.shuffle([...Array(gaps).fill(["", 0, false]), ["", 0], ...Array.from({ length: 6 - gaps }, () => ["", r.int(2, 26)])]);
        return {
          ask: "`IsDeployable` is False when the list has no description of a device. How many of these seven devices have an unknown number of buttons?",
          given: [["`ButtonCount`", ...rows.map(d => String(d[1]))], ["`IsDeployable`", ...rows.map(d => d[2] === false ? "False" : "True")]],
          number: gaps,
          slips: [[gaps + 1, "One of these zeros belongs to a device with a description. This device has no buttons, and its 0 is a count."], [7 - gaps, "This counts the devices whose buttons are known."]],
          why: "Without a description nobody knows the buttons, and the 0 only stands in for them.",
          again: +prints("int gaps = 0;\nforeach (var c in hm.AllProfiles)\n{\n    if (c.IsDeployable == false)\n    {\n        gaps++;\n    }\n}\nConsole.WriteLine(gaps);", rows),
        };
      },
    },
    {
      id: "known-mean", goal: 2, std: ["CTE-IT.912.9007420.14.11"], level: 2, points: 2, minutes: 2, family: "mean",
      make(r) {
        const n = r.int(3, 4); let known; do known = Array.from({ length: n }, () => r.int(3, 28)); while (total(known) % n || new Set(known).size < n);
        const rows = r.shuffle([...known.map(b => ["", b]), ...Array(5 - n).fill(["", 0, false])]), code = "var known = hm.AllProfiles.Where(c => c.IsDeployable);\nConsole.WriteLine(known.Average(c => c.ButtonCount));", inOrder = rows.filter(d => d[2] !== false).map(d => d[1]);
        return {
          ask: "What does this program print for the devices in the table?",
          code,
          given: [["`ButtonCount`", ...rows.map(d => String(d[1]))], ["`IsDeployable`", ...rows.map(d => d[2] === false ? "False" : "True")]],
          number: +prints(code, rows),
          slips: [[total(known) / 5, "This counts each gap as 0. `Where` leaves the gaps out."], [total(known), "This is the sum. It has to be divided by the number of devices."], [n, "This is how many devices are known."]],
          why: "`Where` keeps the devices with a description. `Average` takes the mean of what is left.",
          work: [`$\\frac{${inOrder.join(" + ")}}{${n}} = ${mean(known)}$`],
          again: mean(inOrder),
        };
      },
    },
    {
      id: "two-means", goal: 2, std: ["MS-DAT-DC-24", "CTE-IT.912.9007720.2.5", "S1-DSC-AM-05"], level: 3, points: 2, minutes: 2, family: "mean",
      make(r) {
        const a = r.pick(KINDS), sum = 15 * r.int(2, 5), low = sum / 5, high = sum / 3;
        let known; do { const x = r.int(4, high + 6), y = r.int(4, high + 6); known = [x, y, sum - x - y]; } while (known[2] < 4 || known[2] > high + 9 || new Set(known).size < 3);
        const rows = r.shuffle([...known.map(v => [a, v]), [a, 0, false], [a, 0, false]]);
        return {
          ask: `Five ${MANY[a]} have ${listed(rows.map(d => d[1]))} buttons. Each 0 is a gap. One student gets a mean of ${low}, and another one gets ${high}. How did each of them count? Which mean would you use, and why?`,
          words: `The first one counted the gaps as 0: ${sum} ÷ 5 = ${low}. The second one left them out: ${sum} ÷ 3 = ${high}. I would use ${high}, because nobody counted the buttons of the other two.`,
          score: [[1, "Shows how both means came out, by 5 and by 3."], [1, "Chooses the mean without the gaps, because a gap is no count."]],
          lines: 3,
          why: "A 0 that nobody counted can make a mean too small.",
          again: [[low, +prints("Console.WriteLine(hm.AllProfiles.Average(c => c.ButtonCount));", rows)], [high, +prints("Console.WriteLine(hm.AllProfiles.Where(c => c.IsDeployable).Average(c => c.ButtonCount));", rows)]],
        };
      },
    },
    {
      id: "outlier-leaves", goal: 2, std: ["CTE-IT.912.9007720.7.7", "S-ID.A.3"], level: 2, points: 2, minutes: 2, family: "outlier",
      make(r) {
        let four, far; do { four = Array.from({ length: 4 }, () => r.int(6, 20)); far = r.int(70, 99); } while (total(four) % 4 || (total(four) + far) % 5 || new Set(four).size < 4);
        const all = r.shuffle([...four, far]), kind = r.pick(KINDS), one = l => prints(`int[] list = { ${l.join(", ")} };\nConsole.WriteLine(list.Average());`), middle = l => prints(`int[] list = { ${l.join(", ")} };\nvar s = list.OrderBy(b => b).ToArray();\nConsole.WriteLine((s[(s.Length - 1) / 2] + s[s.Length / 2]) / 2.0);`);
        return {
          ask: `Five ${MANY[kind]} have ${listed(all)} buttons. Then the outlier leaves. Fill in the mean and the median.`,
          table: [["Number", "All five", "Without the outlier"], ["Mean", null, null], ["Median", null, null]],
          blanks: [mean(all), mean(four), median(all), median(four)],
          score: [[1, "Has both means."], [1, "Has both medians, from numbers in order."]],
          why: `The outlier is ${far}. When it leaves, the mean falls by ${mean(all) - mean(four)} and the median by ${median(all) - median(four)}.`,
          again: [one(all), one(four), middle(all), middle(four)].map(Number),
        };
      },
    },
    {
      id: "mean-or-median", goal: 2, std: ["§111.47(c)(4)(E)", "Statistics 1.7.F", "CTE-IT.912.9007720.7.1"], level: 3, points: 2, minutes: 2, family: "outlier",
      make(r) {
        const kind = r.pick(KINDS), lo = r.int(6, 14), hi = lo + r.int(4, 6), far = r.int(75, 99), nine = [lo, hi, ...Array.from({ length: 7 }, () => r.int(lo, hi))], all = r.shuffle([...nine, far]), m = mean(all), mid = median(all);
        return {
          ask: `Nine ${MANY[kind]} have ${lo} to ${hi} buttons, and a tenth one has ${far}. The mean of all ten is ${r.n(m, 1)}, and the median is ${mid}. Which of these two numbers tells you more about a usual ${kind} of this list? Give your reason.`,
          words: `The median, ${mid}. The one ${kind} with ${far} buttons pulls the mean up to ${r.n(m, 1)}, and none of the other nine has that many.`,
          score: [[1, "Chooses the median."], [1, "Says that the outlier pulls the mean up."]],
          lines: 2,
          why: "The mean adds up all buttons. The median only asks who stands in the middle.",
          again: [[+prints(`int[] list = { ${all.join(", ")} };\nConsole.WriteLine(list.Average());`), +m.toFixed(6)], [nine.filter(b => b < mid).length <= 5 && nine.filter(b => b > mid).length <= 4, true], [m > hi && mid <= hi, true]],
        };
      },
    },
    {
      id: "read-the-dots", goal: 3, std: ["HS-DAT-DI-25", "SC.8.PE.2.5"], level: 1, points: 1, minutes: 1,
      make(r) {
        const kind = r.pick(KINDS), lo = r.int(4, 16), n = lo + r.int(4, 6); let data; do data = Array.from({ length: r.int(9, 12) }, () => lo + r.int(0, 10)); while (!data.includes(n) || Math.max(...data.map(v => data.filter(w => w === v).length)) > 3);
        const right = data.filter(b => b >= n).length;
        return {
          ask: `Each dot is one ${kind}. How many of these ${MANY[kind]} have ${n} buttons or more?`,
          figure: dots({ data, step: 1, name: "Buttons", x: [lo, lo + 10], xstep: 1 }),
          number: right,
          slips: [[data.filter(b => b > n).length, `This leaves out the ${MANY[kind]} with exactly ${n} buttons.`], [data.length - right, `This counts the ${MANY[kind]} with fewer than ${n} buttons.`], [data.filter(b => b === n).length, `This counts only the ${MANY[kind]} with exactly ${n} buttons.`]],
          why: `The dots over ${n} count, and so do all dots to the right of them.`,
          again: data.length - data.filter(b => b < n).length,
        };
      },
    },
    {
      id: "what-the-list-knows", goal: 3, std: ["CSP DAT-2.A", "Statistics 1.10.E"], level: 2, points: 2, minutes: 2,
      make(r) {
        const count = r.int(120, 400), k = r.sample(KINDS, 4), of = (a, what) => `Console.WriteLine(hm.AllProfiles.Where(c => c.Type == "${a}").${what});`;
        // A question that the list can answer has a program that asks the list. The others have none.
        const can = [[a => `How many ${MANY[a]} does it have?`, a => of(a, "Count()")], [a => `Which of its ${MANY[a]} has the most buttons?`, a => of(a, "OrderByDescending(c => c.ButtonCount).First().Name")], [a => `What is the mean number of buttons of its ${MANY[a]}?`, a => of(a, "Average(c => c.ButtonCount)")], [a => `How many of its ${MANY[a]} have 20 buttons or more?`, a => of(a, "Count(c => c.ButtonCount >= 20)")]];
        const cannot = [[a => `How many people own a ${a}?`, "The list has devices in it, and no people."], [a => `Which ${a} costs the least?`, "The list has no prices."], [a => `Which ${a} do players like best?`, "The list doesn't say what anybody likes."], [a => `How many ${MANY[a]} were sold last year?`, "The list has each device, and no sales."]];
        const yes = r.int(2, 3), all = [...r.sample(can, yes), ...r.sample(cannot, 4 - yes)], says = all.map(([ask], i) => ask(k[i]));
        const rows = KINDS.map(q => [q, 12]);
        return {
          ask: `A list has the name, the kind and the number of buttons of ${count} devices, and nothing else. Which questions can it answer? Choose all.`,
          choices: says, rights: all.flatMap((_, i) => i < yes ? [i] : []),
          slips: all.map((q, i) => i < yes ? null : q[1]),
          why: "The list can answer questions about names, kinds and buttons. It has nothing on prices, sales or people.",
          again: says.filter((_, i) => typeof all[i][1] === "function" && prints(all[i][1](k[i]), rows)),
        };
      },
    },
    {
      id: "one-more-device", goal: 3, std: ["CTE-IT.912.9007720.7.1"], level: 2, points: 2, minutes: 2,
      make(r) {
        const kind = r.pick(KINDS), m = r.int(16, 30); let x; do x = r.int(2, m - 8); while ((3 * m + x) % 4);
        const now = (3 * m + x) / 4, third = (3 * m + x) / 3, a = r.int(1, 5), b = r.int(1, 5);
        return {
          ask: `A table says that 3 ${MANY[kind]} have a mean of ${m} buttons. A fourth ${kind} with ${x} buttons joins them. What is the mean of all four?`,
          number: now,
          slips: [[(m + x) / 2, `Three devices stand behind the ${m}, so it counts three times.`], [m, "The mean changes when a device joins."], ...(Number.isInteger(third) ? [[third, "There are four devices now, so the sum is divided by 4."]] : [])],
          why: `One device moves the mean of this small group by ${m - now}. A mean of few devices needs their number beside it.`,
          work: [`$3 \\times ${m} + ${x} = ${3 * m + x}$`, `$\\frac{${3 * m + x}}{4} = ${now}$`],
          again: mean([m - a, m - b, m + a + b, x]),
        };
      },
    },
    {
      id: "one-sentence", goal: 3, std: ["SC.8.PE.2.5", "S1-DSC-MI-07", "MS-DAT-DI-27"], level: 3, points: 3, minutes: 3,
      make(r) {
        const [a, b] = r.sample(KINDS, 2), n = [r.int(21, 60), r.int(21, 60)], tenths = r.sample(Array.from({ length: 170 }, (_, i) => i + 41).filter(t => t % 10), 2), m = tenths.map(t => r.n(t / 10, 1)), more = +m[0] > +m[1], list = n[0] + n[1] + r.int(30, 90);
        return {
          ask: `This table comes from a list of ${list} devices. Do ${MANY[a]} have more buttons than ${MANY[b]}? Answer with two numbers, say which devices were counted, and name one thing that the list leaves open.`,
          given: [["Kind", "With a description", "Mean of the buttons"], [a, String(n[0]), m[0]], [b, String(n[1]), m[1]]],
          words: `${more ? "Yes" : "No"}. The ${n[0]} ${MANY[a]} with a description have a mean of ${m[0]} buttons, and the ${n[1]} ${MANY[b]} have ${m[1]}. The list leaves open which of them people own.`,
          score: [[1, `Says ${more ? "yes" : "no"} with both means.`], [1, "Says that devices with a description were counted."], [1, "Names a thing that the list leaves open, such as what people own or how many were sold."]],
          lines: 3,
          why: "A number says little until a sentence tells what was counted.",
          again: [[more, tenths[0] - tenths[1] > 0], [list > n[0] + n[1], true]],
        };
      },
    },
  ],
};
