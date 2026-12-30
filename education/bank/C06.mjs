// The questions of C06, "Write Your Own Label". HIDMaestro's builder writes the labels, and its reader takes them apart again, so an
// answer that is worked out by hand here meets one that comes out of a real label. What Windows 11 takes is measured: TESTED has the
// labels of our own test on a PC, each with one mistake.
import { runAll } from "../code/lab.mjs";
import { DescriptorBuilder, fieldsOf, itemsOf, bytesOf } from "../code/hid.mjs";

const two = n => n.toString(16).toUpperCase().padStart(2, "0"), code = s => "`" + s + "`", digits = h => [...h].map(d => "0123456789ABCDEF".indexOf(d));
const sum = l => l.reduce((a, b) => a + b, 0), sticks = n => n === 1 ? "one stick" : "two sticks";
/** The step from two digits to a number, for the key. */
const step = v => { const [a, b] = digits(two(v)); return `$${a} \\times 16 + ${b} = ${v}$`; };

/** The label of a pad, as the library writes it. It fills up a last byte with buttons, so its size is a count of whole bytes. */
function padOf(n, b, k, triggers = 0) {
  const d = new DescriptorBuilder().gamepad(); ["Left", "Right"].slice(0, n).forEach(s => d.stick(s, b)); ["Left", "Right"].slice(0, triggers).forEach(s => d.trigger(s, 8)); d.buttons(k); return d;
}
const sizeOf = d => sum(fieldsOf(d.build()).map(f => f.size)) / 8;

const PART = { X: "05010930150026FF00750895018102", Y: "05010931150026FF00750895018102", "8 buttons": "05091901290815002501750195088102" };
/** What the reader of the library finds in three bytes, when the label has its parts in this order. */
function reads(order, report) {
  const all = fieldsOf(bytesOf("05010905A101" + order.map(p => PART[p]).join("") + "C0"));
  return ["X", "Y"].map(name => { const f = all.find(f => f.name === name); return sum(Array.from({ length: f.size }, (_, i) => (report[f.bit + i >> 3] >> (f.bit + i & 7) & 1) * 2 ** i)); });
}

const START = "05 01 09 05 A1 01 A1 00 09 30 09 31 15 00 26 FF 00 95 02 75 08 81 02 C0 05 09 19 01 29 08 15 00 25 01 95 08 75 01 81 02 C0", BUTTONS = " 05 09 19 01 29 08 15 00 25 01 95 08 75 01 81 02";
/** One mistake each: how a question says it, the label, and why Windows 11 refused it. A label without a reason was taken. */
export const TESTED = [
  ["The last row, `C0`, is gone.", START.slice(0, -3), "Windows refuses it. One group never ends."],
  ["Its report has 18 bits.", "05 01 09 05 A1 01 05 09 19 01 29 02 15 00 25 01 75 01 95 02 81 02 05 01 09 30 09 31 15 81 25 7F 75 08 95 02 81 02 C0", "Windows refuses it. A report is whole bytes, so 6 bits are missing."],
  ["The names X and Y are swapped.", START.replace("09 30 09 31", "09 31 09 30"), null],
  ["It says 16 bits a direction, and the pad sends 8.", START.replace("75 08", "75 10"), null],
  ["It says 16 buttons, and the pad sends 8.", START.replace("29 08", "29 10").replace("95 08", "95 10"), null],
  ["It says −128 to 127, and the pad sends 0 to 255.", START.replace("15 00 26 FF 00", "15 80 25 7F"), null],
  ["It calls the pad a joystick.", START.replace("09 05", "09 04"), null],
  ["It leaves the buttons out, and the pad sends them.", START.replace(BUTTONS, ""), null],
];
/** Well formed: every group ends, and a report is whole bytes. */
const formed = label => { const b = bytesOf(label), names = itemsOf(b).map(i => i.name), n = s => names.filter(x => x === s).length; return n("Collection") === n("End Collection") && sum(fieldsOf(b).map(f => f.size)) % 8 === 0; };

/** The program of the lesson with other parts, and what it prints. */
const program = (n, b, k) => `var label = new HidDescriptorBuilder()\n    .Gamepad()\n${["Left", "Right"].slice(0, n).map(s => `    .AddStick("${s}", ${b})\n`).join("")}    .AddButtons(${k});\nConsole.WriteLine(label.InputReportByteSize);`;
const printed = new Map();
function prints(source) {
  if (!printed.has(source)) { const r = runAll(source); if (!r.ok) throw new Error(`the program stopped: ${r.error?.message}`); printed.set(source, r.text.trim()); }
  return printed.get(source);
}

/** Pads without an empty bit: sticks, bits a direction, buttons. */
const FULL = [1, 2].flatMap(n => [8, 10, 12, 16].flatMap(b => [4, 8, 12, 16, 20, 24, 32].map(k => [n, b, k]))).filter(([n, b, k]) => (2 * n * b + k) % 8 === 0);
const whole = slips => slips.filter(([v]) => Number.isInteger(v));

const FINE = [["a crane that has to move slowly", "The crane needs small steps"], ["a drawing app with thin lines", "A thin line needs small steps"], ["a telescope that follows a star", "The telescope needs small steps"], ["a game where you aim at small targets", "Aiming needs small steps"]];
const COARSE = [["a game where the stick always goes all the way", "The stick always goes all the way, so nobody sees small steps"], ["a menu where the stick picks up, down, left or right", "Four directions need no small steps"]];

export default {
  lesson: "C06",
  title: "Write Your Own Label",
  grades: [10, 13],
  goals: [
    "Match the bytes of a label with what they say.",
    "Work out the size of a report from its parts.",
    "Change a label and predict what the computer will see.",
  ],
  questions: [
    {
      id: "what-a-row-says", goal: 1, std: ["9-12.DA.8", "3A-DA-09"], level: 1, points: 1, minutes: 1, family: "row",
      make(r) {
        const size = r.chance(.4), v = r.pick(size ? [16, 18, 20, 24, 32] : [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 32]), h = two(v), first = size ? "75" : "95", few = r.pick([2, 4, 6]);
        const say = (s, n) => s ? `Each value has ${n} bits.` : `There are ${n} values.`, it = itemsOf([parseInt(first, 16), v])[0];
        return {
          ask: `The table explains two rows of a label. What does the row \`${first} ${h}\` say in another label?`,
          given: [["Row", "What it says"], ...r.shuffle([["`75 08`", say(true, 8)], [code(`95 ${two(few)}`), say(false, few)]])],
          choices: [say(size, v), say(size, +h), say(!size, v), say(!size, +h)], right: 0,
          slips: [null, `The number is in hexadecimal. \`${h}\` is ${v >> 4} × 16 + ${v & 15}.`, `A row that starts with \`${first}\` says ${size ? "how many bits each value has" : "how many values there are"}.`, `\`${first}\` says ${size ? "how many bits each value has" : "how many values there are"}, and the number is in hexadecimal.`],
          why: `The first byte says what the row is about. The number behind it is in hexadecimal, and \`${h}\` is ${v}.`,
          again: say(it.name === "Report Size", it.value),
        };
      },
    },
    {
      id: "hex-to-decimal", goal: 1, std: ["CM.DRS.1", "§127.674(d)(5)(N)", "CTE-IT.3031.DIG0075.1.7"], level: 1, points: 1, minutes: 1,
      make(r) {
        let h; do h = two(r.int(17, 254)); while (!/[A-F]/.test(h));
        const [a, b] = digits(h), letters = [...new Set(h.match(/[A-F]/g))].map(l => `\`${l}\` is ${digits(l)[0]}`).join(" and ");
        return {
          ask: `A row of a label ends with the byte \`${h}\`. The numbers there are in hexadecimal. Which number is this in decimal?`,
          number: parseInt(h, 16),
          slips: [[a + b, "The left digit counts sixteens. Here it counted ones."], [10 * a + b, "The left digit counts sixteens. Here it counted tens."], [16 * b + a, "The two digits changed places. The left one counts sixteens."]],
          why: `The left digit counts sixteens and the right one counts ones. ${letters[0] + letters.slice(1)}.`,
          work: [`$${a} \\times 16 + ${b} = ${a * 16 + b}$`],
          again: a * 16 + b,
        };
      },
    },
    {
      id: "write-a-row", goal: 1, std: ["CTE-IT.912.9007210.3.9", "CTE-IT.912.8208330.1.7", "3A-DA-09"], level: 2, points: 2, minutes: 2, family: "row",
      make(r) {
        const size = r.chance(.25), v = size ? r.pick([10, 12, 14, 16]) : r.int(10, 32), [first, other] = size ? ["75", "95"] : ["95", "75"], old = r.pick(size ? [2, 4] : [4, 6, 8]), h = two(v), meant = size ? "how many bits each direction has" : "how many buttons there are";
        return {
          ask: `The table explains two rows of a label. A new pad has ${size ? `${v} bits for each direction` : `${v} buttons`}. Write the two bytes of the row that says so.`,
          given: [["Row", "What it says"], ...(size ? [[code(`95 ${two(old)}`), `There are ${old} directions.`], ["`75 08`", "Each direction has 8 bits."]] : [[code(`95 ${two(old)}`), `There are ${old} buttons.`], ["`75 01`", "Each button has 1 bit."]])],
          text: `${first} ${h}`, same: [first + h, `0x${first} 0x${h}`, `${first}, ${h}`],
          slips: [[`${first} ${v}`, `This is ${v} in decimal. In a label, \`${v}\` is ${parseInt(v, 16)}.`], [`${other} ${h}`, `The number is right. A row that says ${meant} starts with \`${first}\`.`], [`${other} ${v}`, `A row that says ${meant} starts with \`${first}\`, and its number is in hexadecimal.`]],
          score: [[1, `Starts with \`${first}\`.`], [1, `Has ${v} in hexadecimal, \`${h}\`.`]],
          why: `\`${first}\` says ${meant}. The number ${v} is ${v >> 4} × 16 + ${v & 15}, so it is \`${h}\` in hexadecimal.`,
          again: `${first} ${Array.from({ length: 256 }, (_, b) => two(b)).find(s => digits(s)[0] * 16 + digits(s)[1] === v)}`,
        };
      },
    },
    {
      id: "read-a-report", goal: 1, std: ["CSP DAT-1.A", "CTE-IT.912.8208330.1.8", "COSC 2325 outcome 2"], level: 2, points: 2, minutes: 2, family: "read",
      make(r) {
        const order = r.shuffle(Object.keys(PART)), [x, y] = r.sample(Array.from({ length: 238 }, (_, i) => i + 17), 2), report = order.map(p => ({ X: x, Y: y })[p] ?? 0);
        return {
          ask: `The first table is what a label says about the three bytes of a report. The pad sends \`${report.map(two).join(" ")}\`. Which numbers does the computer read?`,
          given: [["First byte", "Second byte", "Third byte"], order],
          table: [["X", "Y"], [null, null]],
          blanks: [x, y],
          score: [[1, "Has X from the byte where the label puts it."], [1, "Has Y from the byte where the label puts it."]],
          why: "The label says which byte is X and which one is Y. The numbers in the bytes are in hexadecimal.",
          work: [`X: ${step(x)}`, `Y: ${step(y)}`],
          again: reads(order, report),
        };
      },
    },
    {
      id: "bytes-of-a-pad", goal: 2, std: ["6640 Task 42", "COSC 2325 outcome 2"], level: 1, points: 1, minutes: 1, family: "size",
      make(r) {
        const [n, b, k] = r.pick(FULL), all = 2 * n * b + k;
        return {
          ask: `A pad has ${sticks(n)} with ${b} bits a direction, and ${k} buttons. A stick has two directions. How many bytes does the pad send in each report?`,
          number: all / 8, unit: "bytes",
          slips: [[all, "This is the number of bits. Eight bits are one byte."], ...whole([[(n * b + k) / 8, "Each stick has two directions, X and Y, and both need bits."], ...(n === 2 ? [[(2 * b + k) / 8, "There are two sticks."]] : []), [2 * n * b / 8, "The buttons need bits, too, one for each."]])],
          why: `Each button has 1 bit. All parts together have ${all} bits, and 8 bits are one byte.`,
          work: [`$${2 * n} \\times ${b} + ${k} = ${all}$`, `$\\frac{${all}}{8} = ${all / 8}$`],
          again: sizeOf(padOf(n, b, k)),
          few: `There are ${FULL.length} pads with one or two sticks and usual parts that need no empty bits.`,
        };
      },
    },
    {
      id: "fill-up", goal: 2, std: ["1.5.c", "CTE-IT.912.8208330.3.4", "§127.687(d)(6)(D)"], level: 2, points: 3, minutes: 2.5,
      make(r) {
        let n, b, k; do { n = r.int(1, 2); b = r.pick([8, 10, 12, 16]); k = r.int(1, 14); } while ((2 * n * b + k) % 8 === 0);
        const all = 2 * n * b + k, empty = 8 - all % 8; let count = 0, more = 0;
        for (let i = 0; i < n; i++) for (const _ of "XY") count += b; for (let i = 0; i < k; i++) count++; while ((count + more) % 8) more++;
        return {
          ask: `A pad has ${sticks(n)} with ${b} bits a direction, and ${k} button${k > 1 ? "s" : ""}. A stick has two directions, and a report is whole bytes. Fill in the table.`,
          table: [["Bits of all parts", "Empty bits", "Bytes in a report"], [null, null, null]],
          blanks: [all, empty, (all + empty) / 8],
          score: [[1, `Adds up all bits, with two directions for ${n > 1 ? "each stick" : "the stick"}.`], [1, "Fills up the last byte."], [1, "Divides the bits by 8, with the empty ones."]],
          why: `Add up all bits first and fill up once, at the end. ${all} is more than ${8 * Math.floor(all / 8)}, so the report grows to ${all + empty} bits.`,
          work: [`$${2 * n} \\times ${b} + ${k} = ${all}$`, `$${all} + ${empty} = ${all + empty}$`, `$\\frac{${all + empty}}{8} = ${(all + empty) / 8}$`],
          again: [count, more, sizeOf(padOf(n, b, k))],
        };
      },
    },
    {
      id: "rows-to-bytes", goal: 2, std: ["COMP 142 content", "6640 Task 42"], level: 2, points: 2, minutes: 2,
      make(r) {
        const [n, b, k] = r.pick(FULL), t = r.int(0, 2), parts = [[n > 1 ? "Sticks" : "Stick", 2 * n, b], ...(t ? [[t > 1 ? "Triggers" : "Trigger", t, 8]] : []), ["Buttons", k, 1]], all = sum(parts.map(p => p[1] * p[2])), tens = parts.map(p => +two(p[1]) * +two(p[2]));
        return {
          ask: "In a label, `95` stands before the number of values and `75` before the bits of each one. How many bytes does a report with these three parts have?".replace("three", parts.length === 3 ? "three" : "two"),
          given: [["Part", "Two of its rows"], ...parts.map(([name, c, s]) => [name, `\`95 ${two(c)}\` and \`75 ${two(s)}\``])],
          number: all / 8, unit: "bytes",
          slips: [[all, "This is the number of bits. Eight bits are one byte."], ...whole([[sum(tens) / 8, "The numbers in a label are in hexadecimal."], [(all - k) / 8, "The buttons need bits, too."], [sum(parts.map(p => p[2])) / 8, "Each part has several values, and each value has its own bits."]].filter(([v]) => Number.isFinite(v)))],
          why: "The number of values times the bits of each one gives the bits of a part. Eight bits are one byte.",
          work: [`$${parts.map(p => `${p[1]} \\times ${p[2]}`).join(" + ")} = ${all}$`, `$\\frac{${all}}{8} = ${all / 8}$`],
          again: sizeOf(padOf(n, b, k, t)),
        };
      },
    },
    {
      id: "what-it-prints", goal: 2, std: ["3B-AP-16", "CTE-IT.912.9007220.3.9"], level: 2, points: 2, minutes: 2, family: "size",
      make(r) {
        const n = r.int(1, 2), b = r.pick([8, 10, 12, 16]), k = r.pick([4, 6, 8, 10, 12, 16, 20, 24]), all = 2 * n * b + k, source = program(n, b, k), up = l => Math.ceil(l / 8);
        return {
          ask: "This program writes the label of a pad. The number in `AddStick` is the bits for each of the two directions. The last line prints how many bytes a report has. What does it print?",
          code: source,
          number: +prints(source),
          slips: [[all, "This is the number of bits. Eight bits are one byte."], [up(n * b + k), "Each stick has two directions, and both need bits."], ...(n === 2 ? [[up(2 * b + k), "The program adds two sticks."]] : []), ...(all % 8 ? [[Math.floor(all / 8), "A report is whole bytes, so the last one counts even when it is only partly used."]] : [])],
          why: all % 8 ? `The parts have ${all} bits. That is more than ${Math.floor(all / 8)} bytes, and a report is whole bytes.` : `The parts have ${all} bits, and 8 bits are one byte.`,
          work: [`$${2 * n} \\times ${b} + ${k} = ${all}$`, ...(all % 8 ? [`$${all} + ${8 - all % 8} = ${8 * up(all)}$`] : []), `$\\frac{${8 * up(all)}}{8} = ${up(all)}$`],
          again: up(all),
        };
      },
    },
    {
      id: "eight-or-sixteen", goal: 2, std: ["3A-DA-10", "9-12.DA.9", "CSP DAT-1.B", "AR-03", "§127.673(d)(6)(L)"], level: 3, points: 2, minutes: 2.5,
      make(r) {
        const fine = r.chance(.6), [what, reason] = r.pick(fine ? FINE : COARSE), k = r.pick([8, 16, 24, 32]), [small, large] = [8, 16].map(b => (2 * b + k) / 8), b = fine ? 16 : 8;
        return {
          ask: `With 8 bits a direction has 256 values, with 16 bits 65,536. You plan a pad with one stick and ${k} buttons for ${what}. Which of the two do you choose? Give a reason, and say how many bytes a report has then.`,
          words: fine ? `16 bits. ${reason}, and 65,536 values are much finer than 256. A report has 16 + 16 + ${k} = ${32 + k} bits, which are ${large} bytes.` : `8 bits. ${reason}. A report has 8 + 8 + ${k} = ${16 + k} bits, which are ${small} bytes. With 16 bits it would be 2 bytes longer.`,
          score: [[1, `Has a reason that fits: ${fine ? "small steps for this purpose" : "small steps are of no use here, or a shorter report"}.`], [1, `Has the size for the choice: ${small} bytes with 8 bits, ${large} bytes with 16 bits.`]],
          lines: 4,
          why: `More bits give smaller steps, and they make every report longer. ${b} bits fit this purpose better, and a good reason for the other choice counts, too.`,
          again: [[small, sizeOf(padOf(1, 8, k))], [large, sizeOf(padOf(1, 16, k))], [2 ** 16, 65536], [2 ** 8, 256]],
          few: "There are 24 pads for six purposes.",
        };
      },
    },
    {
      id: "what-windows-takes", goal: 3, std: ["9-12.NSD.2", "AR-IO"], level: 2, points: 2, minutes: 1.5,
      make(r) {
        const yes = r.int(2, 3), all = [...r.sample(TESTED.filter(t => !t[2]), yes), ...r.sample(TESTED.filter(t => t[2]), 4 - yes)];
        return {
          ask: "Each of these labels has one mistake. Which of them does Windows 11 take anyway? Choose all.",
          choices: all.map(t => t[0]), rights: all.flatMap((t, i) => t[2] ? [] : [i]), slips: all.map(t => t[2]),
          why: "Windows checks that a label is well formed: every group ends with `C0`, and a report is whole bytes. Nobody checks that a label is true.",
          again: all.filter(t => formed(t[1])).map(t => t[0]),
        };
      },
    },
    {
      id: "swapped-names", goal: 3, std: ["9-12.CS.2", "§127.171(d)(21)(J)"], level: 2, points: 2, minutes: 2, family: "read",
      make(r) {
        const [first, second] = r.sample(Array.from({ length: 238 }, (_, i) => i + 17), 2), report = [first, second, 0];
        return {
          ask: `A pad sends X in the first byte, Y in the second one and its 8 buttons in the third one. In its label, the names X and Y are swapped. The pad sends \`${report.map(two).join(" ")}\`. What does the computer read?`,
          table: [["X", "Y"], [null, null]],
          blanks: [second, first],
          score: [[1, "Has X from the second byte."], [1, "Has Y from the first byte."]],
          why: "The computer believes the label. The label says that the first byte is Y, so this number becomes Y.",
          work: [`X: ${step(second)}`, `Y: ${step(first)}`],
          again: reads(["Y", "X", "8 buttons"], report),
        };
      },
    },
    {
      id: "one-byte-two-labels", goal: 3, std: ["AR-Representation", "§127.674(d)(5)(O)"], level: 2, points: 2, minutes: 1.5,
      make(r) {
        const v = r.chance(.2) ? r.int(17, 127) : r.int(130, 254), h = two(v), low = v > 127 ? v - 256 : v, [a, b] = digits(h);
        return {
          ask: `A pad sends \`${h}\` for X. With a label that says −128 to 127, the computer takes 256 away from every number above 127. What does it read for X with each of these labels?`,
          table: [["The label says", "0 to 255", "−128 to 127"], ["The computer reads", null, null]],
          blanks: [v, low],
          score: [[1, `Has \`${h}\` in decimal, ${v}.`], [1, v > 127 ? "Takes 256 away." : "Leaves the number as it is, because it is below 128."]],
          why: `The pad sends the same byte both times. The label decides which number it is.${v > 127 ? "" : ` ${v} is below 128, so both labels give the same.`}`,
          work: [step(v), ...(v > 127 ? [`$${v} - 256 = ${low}$`] : [])],
          again: [a * 16 + b, v << 24 >> 24],
        };
      },
    },
    {
      id: "nothing-arrives", goal: 3, std: ["9-12.NSD.2", "ICT C9.4"], level: 3, points: 3, minutes: 3,
      make(r) {
        const n = r.int(1, 2), b = 8, wide = r.chance(), k = r.pick([8, 16, 24]), says = wide ? [n, r.pick([12, 16]), k] : [n, b, k + 8 * r.int(1, 2)], size = p => (2 * p[0] * p[1] + p[2]) / 8, sent = size([n, b, k]), want = size(says), adds = [...Array(2 * n).fill(says[1]), says[2]].join(" + ");
        return {
          ask: `A pad has ${sticks(n)} with 8 bits a direction and ${k} buttons, so it sends ${sent} bytes. By mistake its label says ${wide ? `${says[1]} bits a direction` : `${says[2]} buttons`}. The label is well formed. What happens on Windows 11 when the player pushes ${n > 1 ? "a" : "the"} stick, and why?`,
          words: `Windows takes the label, because it is well formed. The label says ${adds} = ${want * 8} bits, so Windows waits for ${want} bytes. The pad sends only ${sent}. No report arrives, and nothing moves.`,
          score: [[1, "Says that Windows takes the label."], [1, `Works out ${want} bytes from the label.`], [1, "Says that nothing arrives, because the pad sends fewer bytes."]],
          lines: 4,
          why: "Windows learns the size of a report from the label. A report that is shorter never reaches the program.",
          again: [[sent, sizeOf(padOf(n, b, k))], [want, sizeOf(padOf(...says))], [want > sent, true]],
          few: "There are 24 pads with one such mistake.",
        };
      },
    },
    {
      id: "another-order", goal: 3, std: ["1.5.c", "9-12.CS.2"], level: 3, points: 2, minutes: 2.5,
      make(r) {
        const pad = r.shuffle(Object.keys(PART)); let label; do label = r.shuffle(Object.keys(PART)); while (label.indexOf("X") === pad.indexOf("X"));
        const at = label.indexOf("X"); let x, y, report; do { [x, y] = r.pick([[255, 128], [0, 128], [128, 255], [128, 0]]); report = pad.map(p => ({ X: x, Y: y })[p] ?? 0); } while (report[at] === x);
        const v = report[at], place = ["first", "second", "third"], names = l => `${l[0]}, then ${l[1]}, then ${l[2]}`;
        return {
          ask: `A pad sends ${names(pad)}. Its label says ${names(label)}. The pad sends \`${report.map(two).join(" ")}\`. Does Windows 11 take this label? Which number does the computer read for X? Give a reason for each answer.`,
          words: `Yes, Windows takes it. The label is well formed, and nobody checks that it is true. The computer reads X ${v}, because the label says that the ${place[at]} byte is X.`,
          score: [[1, "Says yes, because Windows checks only the form."], [1, `Has X ${v}, from the ${place[at]} byte.`]],
          lines: 4,
          why: `The computer takes the ${place[at]} byte for X, as the label says. \`${two(v)}\` is ${v}.`,
          again: [[v, reads(label, report)[0]], [formed("05010905A101" + label.map(p => PART[p]).join("") + "C0"), true]],
        };
      },
    },
  ],
};
