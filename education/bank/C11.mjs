// The questions of C11, "Three Bytes". Every key is worked out twice: on rows of 0 and 1, the way a student does it by
// hand, and by running C# in the lab's interpreter.
import { runAll } from "../code/lab.mjs";
import { text } from "./lib.mjs";

const hex = (v, n = 2) => v.toString(16).toUpperCase().padStart(n, "0");
const word = n => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n];
const listed = l => l.length < 2 ? String(l[0]) : l.slice(0, -1).join(", ") + " and " + l.at(-1);
const range = n => Array.from({ length: n }, (_, i) => i);

// ── By hand: a number as a row of 0 and 1, the highest bit first ─────

const row = (v, n = 8) => v.toString(2).padStart(n, "0");
const groups = s => s.replace(/\B(?=([01]{4})+$)/g, " ");
/** Bit k of a row becomes b. */
const put = (s, k, b) => s.split("").map((c, i) => i === s.length - 1 - k ? b : c).join("");
const worth = s => parseInt(s, 2);
/** The bytes of a row, the low byte first. */
const cut = s => s.padStart(Math.ceil(s.length / 8) * 8, "0").match(/.{8}/g).reverse().map(worth);

// ── In C# ────────────────────────────────────────────────────────────

const kept = new Map();
/** What a program prints, and null when C# refuses it. */
function prints(source) {
  if (kept.has(source)) return kept.get(source);
  const r = runAll(source, { seed: 1 }), out = r.ok ? r.text.trim() : null;
  if (kept.size > 4000) kept.clear();
  kept.set(source, out);
  return out;
}
const STARTS = [0, 255, 90, 165, 60, 195];
/** What a line leaves in a variable, for six numbers that stood in it before. */
const after = (name, line) => prints(`int[] starts = [${STARTS.join(", ")}];\nfor (int i = 0; i < starts.Length; i++)\n{\n    int ${name} = starts[i];\n    ${line}\n    Console.Write($"{${name}} ");\n}`);
/** For each byte from 0 to 255: does the program go into the if? */
const enters = (name, line) => prints(`for (int ${name} = 0; ${name} < 256; ${name}++)\n    ${line} Console.Write("1"); else Console.Write("0");`);
/** The same lines as somebody writes them who leaves out spaces. */
const loose = lines => [...new Set(lines.flatMap(l => [l, l.replace(/ ?(<<|>>) ?/g, "$1"), l.replace(/ ?(<<|>>|&|\||!=|==) ?(?!=)/g, "$1")]))];
/** Every accepted line has to do what the right one does, and every slip something else. */
function prove(good, same, slips, does) {
  const want = does(good), all = [...same.map(l => [l, true]), ...slips.map(s => [s[0], false])];
  if (want === null) throw new Error(`C# refuses ${good}`);
  for (const [l, right] of all) if ((does(l) === want) !== right) throw new Error(`${l} is ${right ? "no" : "a"} right answer`);
  return want;
}

const NAMES = ["buttons", "lamps", "doors", "keys", "valves", "seats"];
const PAIRS = [["x", "y"], ["angle", "speed"], ["level", "time"], ["width", "height"], ["row", "column"]];
const STD = {
  bits: ["§127.675(d)(5)(A)"], base: ["ENGR 2306 outcome 1", "CTE-IT.3031.DIG0075.1.7"], place: ["CTE-IT.3031.DIG0075.1.8", "COSC 2325 outcome 2"], order: ["CTE-IT.3031.DIG0075.1.8", "COMP 142 content"],
  room: ["AR-Representation", "CSP DAT-1.A"], reader: ["AR-Representation", "COSC 2325 outcome 2"], limit: ["CSP DAT-1.B"],
  write: ["3B-AP-14", "SDF-Fundamentals outcome 2", "CTE-IT.3031.CTS0032.12.3", "CTE-IT.3031.CTS0032.12.4"], find: ["SE-Construction outcome 1", "S1-SWD-TR-07"], design: ["AS 1550041100, 07.10", "SE-Construction outcome 1"],
};

/** What a receiver can do wrong with the bytes b[0] and b[1] of a number, the low byte first. */
const FAULTS = {
  "It takes the first byte as the high one": [(lo, hi) => 256 * lo + hi, "b[0] << 8 | b[1]", (lo) => `The byte ${hex(lo)} came first and belongs at the right. The receiver put it at the left.`],
  "It keeps only the low eight bits": [lo => lo, "(b[0] | b[1] << 8) & 255", (lo, hi) => `Nothing is left of the byte ${hex(hi)}. A mask of eight bits cuts it off.`],
  "It leaves out the shift of the second byte": [(lo, hi) => lo | hi, "b[0] | b[1]", (lo, hi) => `Without the shift ${hex(lo)} and ${hex(hi)} lie on the same eight bits.`],
  "It shifts the second byte by 7": [(lo, hi) => lo | 128 * hi, "b[0] | b[1] << 7", (lo, hi) => `The byte ${hex(hi)} has to move by 8. With 7 it lies one bit too low.`],
  "It shifts the second byte by 9": [(lo, hi) => lo + 512 * hi, "b[0] | b[1] << 9", (lo, hi) => `The byte ${hex(hi)} has to move by 8. With 9 it lies one bit too high.`],
};

/** A pair of functions for x and y of 10 bits and eight buttons, as C#, with a round trip of 40 states. p says how Pack does it,
 *  u how Unpack does it: where x, y and the buttons begin, the mask of x, and whether the high byte goes first. */
const pair = (p, u) => `byte[] Pack(int[] s)
{
    int all = s[0] << ${p.x} | s[1] << ${p.y}${p.n === null ? "" : ` | s[2] << ${p.n}`};
    return [${(p.high ? [3, 2, 1, 0] : [0, 1, 2, 3]).map(k => `(byte)(all >> ${8 * k})`).join(", ")}];
}
int[] Unpack(byte[] b)
{
    int all = ${(u.high ? [3, 2, 1, 0] : [0, 1, 2, 3]).map((k, i) => `b[${i}] << ${8 * k}`).join(" | ")};
    return [all >> ${u.x} & ${u.mask}, all >> ${u.y} & 1023, all >> ${u.n} & 255];
}
var dice = new Random(5);
int wrong = 0;
for (int i = 0; i < 40; i++)
{
    int[] sent = [dice.Next(1024), dice.Next(1024), dice.Next(256)];
    if (!Unpack(Pack(sent)).SequenceEqual(sent)) wrong++;
}
Console.WriteLine(wrong);`;
const RIGHT = { x: 0, y: 10, n: 20, mask: 1023, high: false };
// Mistakes in one of the functions, and mistakes that both share. [what the choice says, Pack, Unpack]
const ALONE = [["Only `Pack` puts the high byte first", { high: true }, {}], ["Only `Unpack` expects the high byte first", {}, { high: true }], ["Only `Pack` shifts y by 11", { y: 11 }, {}], ["Only `Unpack` shifts y by 9", {}, { y: 9 }],
  ["`Unpack` takes x out with a mask of 255", {}, { mask: 255 }], ["`Pack` leaves out the buttons", { n: null }, {}]];
const SHARED = [["Both functions put the high byte first", { high: true }, { high: true }], ["Both functions shift y by 11 and the buttons by 21", { y: 11, n: 21 }, { y: 11, n: 21 }],
  ["Both functions put y into bits 0 to 9 and x behind it", { x: 10, y: 0 }, { x: 10, y: 0 }], ["Both functions put the buttons first, into bits 0 to 7", { n: 0, x: 8, y: 18 }, { n: 0, x: 8, y: 18 }]];

export default {
  lesson: "C11",
  title: "Three Bytes",
  grades: [13, 13],
  goals: [
    "Set, clear and test single bits with shifts and masks.",
    "Work out by hand which bits of which bytes hold a value, also when it crosses a byte border.",
    "Write a function that packs a state and one that unpacks it, test the pair, and say what the test can't show.",
  ],
  questions: [
    {
      id: "one-bit", goal: 1, std: STD.bits, level: 1, points: 1, minutes: 1, family: "line",
      make(r) {
        const v = r.pick(NAMES), k = r.int(1, 7), on = r.chance(), m = 1 << k, s = `1 << ${k}`, good = on ? `${v} |= ${s};` : `${v} &= ~(${s});`;
        const same = on ? [`${v} |= (${s});`, `${v} = ${v} | ${s};`, `${v} = ${v} | (${s});`, `${v} |= ${m};`, `${v} |= 0x${hex(m)};`, `${v} = ${v} | ${m};`]
          : [`${v} = ${v} & ~(${s});`, `${v} &= ~${m};`, `${v} &= ~0x${hex(m)};`, `${v} &= ${255 - m};`, `${v} &= 0x${hex(255 - m)};`, `${v} = ${v} & ~${m};`];
        const slips = on ? [[`${v} = ${s};`, "This turns off all the other bits."], [`${v} |= ${k};`, `The mask is \`${s}\`, which is ${m}. The number ${k} is ${groups(row(k))} in bits.`], [`${v} &= ${s};`, `This turns off all the other bits and leaves bit ${k} as it was.`], [`${v} += ${s};`, `If bit ${k} is on already, this carries into the bits further left.`]]
          : [[`${v} &= ~${s};`, `\`~\` comes before the shift. This clears bits 0 to ${k}.`], [`${v} |= ~(${s});`, "This turns on all the other bits."], [`${v} &= ${s};`, `This turns off all the other bits and leaves bit ${k} as it was.`], [`${v} -= ${s};`, `If bit ${k} is off already, this borrows from the bits further left.`]];
        const did = prove(good, same, slips, l => after(v, l)), byHand = STARTS.map(n => worth(put(row(n), k, on ? "1" : "0"))).join(" ");
        return {
          ask: `Bits are counted from 0. Write the line of C# that turns ${on ? "on" : "off"} bit ${k} of \`${v}\` and leaves all other bits as they are.`,
          text: good, same: loose([good, ...same]).slice(1), slips,
          why: on ? `The mask \`${s}\` is ${groups(row(m))}. \`|=\` turns its bit on and leaves every other bit alone. \`${v} |= ${m};\` counts too.` : `The mask \`~(${s})\` is ${groups(row(255 - m))}. \`&=\` keeps a bit only where the mask has a 1. \`${v} &= ~${m};\` counts too.`,
          again: did === byHand ? good : "",
        };
      },
    },
    {
      id: "which-down", goal: 1, std: STD.base, level: 1, points: 1, minutes: 1,
      make(r) {
        const down = r.sample(range(8), r.int(2, 4)).sort(), v = worth(down.reduce((s, k) => put(s, k, "1"), row(0))), h = hex(v), other = l => [...l].sort().join(" ");
        return {
          ask: `Eight buttons make the byte ${h}, in hexadecimal. Button 0 is bit 0. Which buttons are down?`,
          text: down.join(" "), same: [down.join(", "), listed(down), [...down].reverse().join(" "), [...down].reverse().join(", ")],
          slips: [[other(down.map(k => k + 1)), "This counts from 1. The bit at the right is bit 0."], [other(down.map(k => 7 - k)), "This counts from the left. Bit 0 stands at the right."],
            ...(/^\d\d$/.test(h) && +h ? [[range(8).filter(k => +h >> k & 1).join(" "), `This takes ${h} as a number in base ten. In hexadecimal each digit is four bits.`]] : [])],
          why: `${h} is ${groups(row(v))} in bits. From the right, the ones stand at bits ${listed(down)}.`,
          again: prints(`int b = 0x${h};\nfor (int k = 0; k < 8; k++)\n    if ((b & 1 << k) != 0) Console.Write($"{k} ");`),
        };
      },
    },
    {
      id: "three-values", goal: 1, std: [...STD.bits, ...STD.base.slice(0, 1)], level: 2, points: 3, minutes: 3,
      make(r) {
        const order = r.shuffle(range(8)), n = r.int(3, 5), ones = order.slice(0, n), zeros = order.slice(n), s = ones.reduce((q, k) => put(q, k, "1"), row(0)), i = r.pick(zeros), j = r.pick(ones), k = r.pick(order.filter(q => q !== i && q !== j)), b = worth(s);
        const all = [[`b | 1 << ${i}`, put(s, i, "1")], [`b & ~(1 << ${j})`, put(s, j, "0")], [`b & 1 << ${k}`, range(8).filter(q => q !== k).reduce((q, m) => put(q, m, "0"), s)]], said = all.map(a => hex(worth(a[1])));
        return {
          ask: `\`b\` is 0x${hex(b)}. Write each value in hexadecimal, with two digits.`,
          table: [all.map(a => "`" + a[0] + "`"), [null, null, null]],
          blanks: said.map(h => ({ answer: h, accept: ["0x" + h, h.replace(/^0/, ""), h.replace(/^0/, "0x")] })),
          score: [[1, `Turns bit ${i} on and leaves the others.`], [1, `Turns bit ${j} off and leaves the others.`], [1, `Keeps bit ${k} alone, which is ${s[7 - k] === "1" ? `worth ${1 << k} and not 1` : "off here"}.`]],
          why: `\`b\` is ${groups(s)} in bits. \`|\` turns a bit on, \`&\` with \`~\` turns it off, and \`&\` alone keeps nothing but the bit of the mask.`,
          work: all.map((a, q) => `\`${a[0]}\` is ${groups(a[1])}, so ${said[q]}`),
          again: prints(`int b = 0x${hex(b)};\nint p = ${all[0][0]}, q = ${all[1][0]}, t = ${all[2][0]};\nConsole.WriteLine($"{p:X2} {q:X2} {t:X2}");`).split(" "),
        };
      },
    },
    {
      id: "refused-line", goal: 1, std: STD.bits, level: 2, points: 2, minutes: 2, family: "line",
      make(r) {
        const v = r.pick(NAMES), k = r.int(1, 7), m = 1 << k, s = `1 << ${k}`, refused = `if (${v} & ${s} != 0)`, good = `if ((${v} & ${s}) != 0)`;
        const same = [`if ((${v} & (${s})) != 0)`, `if ((${v} & ${s}) > 0)`, `if ((${v} & ${s}) == ${s})`, `if ((${v} & (${s})) == (${s}))`, `if ((${v} & ${m}) != 0)`, `if ((${v} & 0x${hex(m)}) != 0)`, `if ((${v} & ${m}) == ${m})`, `if ((${v} >> ${k} & 1) == 1)`, `if ((${v} >> ${k} & 1) != 0)`, `if (((${v} >> ${k}) & 1) == 1)`, `if (((${v} >> ${k}) & 1) != 0)`];
        const slips = [[`if (${v} & (${s}) != 0)`, `C# still compares first. The parentheses belong around \`${v} & ${s}\`.`], [`if ((${v} & ${s}) == 1)`, `The value is ${m} or 0, and never 1.`], [`if ((${v} & ${k}) != 0)`, `The mask is \`${s}\`, which is ${m}. The number ${k} is ${groups(row(k))} in bits.`], [`if (${v} & ${s})`, "C# wants true or false here, and this is a number."]];
        const did = prove(good, same, slips, l => enters(v, l)), byHand = range(256).map(n => row(n)[7 - k]).join("");
        if (prints(`int ${v} = 1;\n${refused} Console.WriteLine("on");`) !== null) throw new Error("C# takes this line");
        return {
          ask: `C# refuses the line \`${refused}\`. Write it again so that it tests bit ${k} of \`${v}\`.`,
          text: good, same: loose([good, ...same]).slice(1), slips,
          score: [[1, `Puts parentheses around \`${v} & ${s}\`, or around another way to pick bit ${k}.`], [1, "Compares the whole value, with a mask that fits."]],
          why: `\`!=\` comes before \`&\`. So C# compares \`${s}\` with 0 first and gets true, and \`&\` can't mix that with a number. \`(${v} >> ${k} & 1) == 1\` counts too.`,
          again: did === byHand ? good : "",
        };
      },
    },
    {
      id: "which-first", goal: 2, std: STD.order, level: 1, points: 1, minutes: 1,
      make(r) {
        const d = r.sample(range(16), 4).map(n => hex(n, 1)), [a, b, c, e] = d[0] === "0" ? [...d.slice(1), "0"] : d, n = a + b + c + e;
        return {
          ask: `The number 0x${n} travels in two bytes, little-endian. In which order?`,
          choices: [`${c}${e} ${a}${b}`, `${a}${b} ${c}${e}`, `${e}${c} ${b}${a}`, `${b}${a} ${e}${c}`], right: 0,
          slips: [null, "This is big-endian, with the high byte first.", "The bytes change places. The two digits inside a byte never do.", "The digits inside each byte changed places, and the high byte still goes first."],
          why: `Little-endian sends the low byte first. The low byte of 0x${n} is ${c}${e}.`,
          again: prints(`int n = 0x${n};\nbyte[] b = [(byte)n, (byte)(n >> 8)];\nConsole.WriteLine($"{b[0]:X2} {b[1]:X2}");`),
        };
      },
    },
    {
      id: "how-many-bytes", goal: 2, std: STD.room, level: 2, points: 1, minutes: 1,
      make(r) {
        for (;;) {
          const c = r.int(2, 4), w = r.int(9, 12), n = r.int(5, 20), bits = c * w + n, own = c * 2 + Math.ceil(n / 8), need = Math.ceil(bits / 8);
          if (own === need || bits % 8 === 0 || need > 8) continue;
          return {
            ask: `A state has ${word(c)} numbers from 0 to ${text(2 ** w - 1)} and ${n} buttons. How many bytes does it need at least?`,
            number: need, unit: "bytes",
            slips: [[own, "This gives every number bytes of its own. Two values can share a byte."], [Math.floor(bits / 8), "The last bits need a byte too."], [bits, "This is the number of bits."]],
            why: `A number from 0 to ${text(2 ** w - 1)} has ${w} bits, and a button has one.`,
            work: [`$${c} \\times ${w} + ${n} = ${bits}$ bits`, `$${bits} \\div 8 = ${bits / 8}$, so ${need} bytes`],
            // One bit after the other goes into the row, and the row is cut into bytes.
            again: cut([...range(c).map(() => row(2 ** w - 1, w)), "1".repeat(n)].join("")).length,
          };
        }
      },
    },
    {
      id: "pack-by-hand", goal: 2, std: STD.place, level: 2, points: 3, minutes: 3, family: "hand",
      make(r) {
        const w = r.int(9, 11), x = r.int(256, 2 ** w - 1), y = r.int(40, 2 ** w - 1), rows = [row(x, w), row(y, w)], b = cut(rows[1] + rows[0]), many = n => `${word(n)} ${n === 1 ? "bit" : "bits"}`, t = groups((rows[1] + rows[0]).padStart(24, "0")).split(" ");
        return {
          ask: `x = ${groups(rows[0])} and y = ${groups(rows[1])} have ${w} bits each. Bits 0 to ${w - 1} hold x, bits ${w} to ${2 * w - 1} hold y, and the rest is 0. Write the three bytes in hexadecimal.`,
          table: [["Byte 0", "Byte 1", "Byte 2"], [null, null, null]],
          blanks: b.map(v => ({ answer: hex(v), accept: ["0x" + hex(v)] })),
          score: [[3, "One point for each byte."]],
          why: `Byte 0 holds the low eight bits of x. Byte 1 holds the top ${many(w - 8)} of x at the right and the low ${many(16 - w)} of y at the left. Byte 2 holds the rest of y.`,
          work: [`In one row, y at the left: ${t[0]} ${t[1]}, ${t[2]} ${t[3]}, ${t[4]} ${t[5]}`, `From the right these are ${b.map(v => hex(v)).join(", ")}.`],
          again: prints(`int all = ${x} | ${y} << ${w};\nbyte[] b = [(byte)all, (byte)(all >> 8), (byte)(all >> 16)];\nConsole.WriteLine($"{b[0]:X2} {b[1]:X2} {b[2]:X2}");`).split(" "),
        };
      },
    },
    {
      id: "unpack-by-hand", goal: 2, std: STD.place, level: 2, points: 2, minutes: 2, family: "hand",
      make(r) {
        const d = r.sample(range(15).map(n => n + 1), 6).map(n => hex(n, 1)), [p, q] = r.pick(PAIRS), x = d.slice(0, 3).join(""), y = d.slice(3).join(""), b = [x.slice(1), y[2] + x[0], y.slice(0, 2)];
        return {
          ask: `The bytes ${b.join(" ")} arrive, byte 0 first. Bits 0 to 11 hold \`${p}\`, and bits 12 to 23 hold \`${q}\`. Write both in hexadecimal.`,
          table: [["`" + p + "`", "`" + q + "`"], [null, null]],
          blanks: [x, y].map(h => ({ answer: h, accept: ["0x" + h] })),
          score: [[1, `Puts the right half of byte 1 in front of byte 0. Whoever got ${b[1][0]}${b[0]} took the left half.`], [1, `Puts byte 2 in front of the left half of byte 1. Whoever got ${b[1][1]}${b[2]} took the right half and put it in front.`]],
          why: `The four low bits of byte 1 are the top of \`${p}\`, and its four high bits are the bottom of \`${q}\`.`,
          again: prints(`byte[] b = [${b.map(h => "0x" + h).join(", ")}];\nint x = b[0] | (b[1] & 15) << 8, y = b[1] >> 4 | b[2] << 4;\nConsole.WriteLine($"{x:X3} {y:X3}");`).split(" "),
        };
      },
    },
    {
      id: "what-the-reader-does", goal: 2, std: STD.reader, level: 3, points: 2, minutes: 2,
      make(r) {
        const names = Object.keys(FAULTS);
        for (;;) {
          const hi = r.int(1, 127), lo = r.int(16, 255), some = r.sample(names, 4), shown = some.map(f => FAULTS[f][0](lo, hi)), n = 256 * hi + lo;
          if (new Set([...shown, n]).size < 5) continue;
          return {
            ask: `The number 0x${hex(n, 4)} goes out in two bytes, the low one first. The receiver gets 0x${hex(shown[0], 4)} out of them. What does it do wrong?`,
            choices: some, right: 0,
            slips: some.map((f, i) => i ? `Then it would get 0x${hex(shown[i], 4)}.` : null),
            why: FAULTS[some[0]][2](lo, hi),
            again: some.filter(f => prints(`byte[] b = [${lo}, ${hi}];\nConsole.WriteLine(${FAULTS[f][1]});`) === String(shown[0])).join(" or "),
          };
        }
      },
    },
    {
      id: "take-it-out", goal: 3, std: STD.bits, level: 2, points: 2, minutes: 2,
      make(r) {
        const w = r.int(9, 12), [p, q] = r.pick(PAIRS), all = r.pick(["all", "packed", "state", "bits"]), last = r.chance(.4), [name, from, n] = last ? ["buttons", 2 * w, 8] : [q, w, w], m = 2 ** n - 1;
        const good = `int ${name} = ${all} >> ${from} & ${m};`;
        const same = [`int ${name} = (${all} >> ${from}) & ${m};`, `int ${name} = ${all} >> ${from} & 0x${hex(m, 1)};`, `int ${name} = (${all} >> ${from}) & 0x${hex(m, 1)};`, `int ${name} = ${all} >> ${from} & (1 << ${n}) - 1;`, `int ${name} = (${all} >> ${from}) & ((1 << ${n}) - 1);`];
        const slips = [[`int ${name} = ${all} & ${m};`, `This takes bits 0 to ${n - 1}. The shift is missing.`], [`int ${name} = ${all} & ${m} >> ${from};`, `C# shifts ${text(m)} first, and nothing is left of the mask.`], [`int ${name} = ${all} >> ${from} & ${n};`, `The mask needs ${n} ones in a row. The number ${n} is ${groups(row(n))} in bits.`], ...(last ? [] : [[`int ${name} = ${all} >> ${from};`, "The buttons are still in it, further left."]])];
        // Five states, once with C# and once as a row of 0 and 1.
        const some = [[5, 300, 129], [2 ** w - 1, 1, 0], [77, 2 ** w - 1, 90], [256, 257, 127], [0, 100, 1]], rows = some.map(s => row(s[2]) + row(s[1], w) + row(s[0], w)).map(s => s.padStart(32, "0"));
        const does = l => prints(`int[] states = [${some.map(s => `${s[0]} | ${s[1]} << ${w} | ${s[2]} << ${2 * w}`).join(", ")}];\nfor (int i = 0; i < states.Length; i++)\n{\n    int ${all} = states[i];\n    ${l}\n    Console.Write($"{${name}} ");\n}`);
        const did = prove(good, same, slips, does), byHand = rows.map(s => worth(s.slice(32 - from - n, 32 - from))).join(" ");
        return {
          ask: `\`${all}\` holds \`${p}\` in bits 0 to ${w - 1}, \`${q}\` in bits ${w} to ${2 * w - 1} and \`buttons\` in bits ${2 * w} to ${2 * w + 7}. Write the line that puts \`${name}\` into an \`int\`.`,
          text: good, same: loose([good, ...same]).slice(1), slips,
          score: [[1, `Shifts by ${from} to the right.`], [1, `Masks with ${n} ones, ${text(m)} or 0x${hex(m, 1)}.`]],
          why: `The shift brings \`${name}\` down to bit 0. The mask is ${n} ones, so all bits further left drop out.`,
          again: did === byHand ? good : "",
        };
      },
    },
    {
      id: "write-a-function", goal: 3, std: STD.write, level: 2, points: 3, minutes: 4,
      make(r) {
        const three = r.chance(), a = three ? r.int(9, 15) : r.int(9, 12), n = three ? 3 : 2, b = 8 * n - a, [p, q] = r.pick(PAIRS), packs = r.chance(), x = r.int(1, 2 ** a - 1), y = r.int(1, 2 ** b - 1);
        const parts = range(n).map(k => k ? `(byte)(all >> ${8 * k})` : "(byte)all").join(", "), read = range(n).map(k => k ? `b[${k}] << ${8 * k}` : "b[0]").join(" | ");
        const pack = `byte[] Pack(int[] s)\n{\n    int all = s[0] | s[1] << ${a};\n    return [${parts}];\n}`, unpack = `int[] Unpack(byte[] b)\n{\n    int all = ${read};\n    return [all & ${2 ** a - 1}, all >> ${a}];\n}`;
        const bytes = cut(row(y, b) + row(x, a)), out = packs ? prints(`${pack}\nConsole.WriteLine(Convert.ToHexString(Pack([${x}, ${y}])));`) : prints(`${unpack}\nint[] s = Unpack([${bytes.join(", ")}]);\nConsole.WriteLine($"{s[0]} {s[1]}");`);
        const where = `\`${p}\` lies in bits 0 to ${a - 1}, \`${q}\` in bits ${a} to ${8 * n - 1}, and the low byte comes first.`;
        return {
          ask: packs ? `Write the whole function \`Pack\`. It takes an array with \`${p}\` and \`${q}\` and gives back an array of ${word(n)} bytes. ${where}` : `Write the whole function \`Unpack\`. It takes an array of ${word(n)} bytes and gives back an array with \`${p}\` and \`${q}\`. ${where}`,
          words: (packs ? pack : unpack).split("\n").map(l => "`" + l + "`").join("\n"),
          score: packs ? [[1, "Takes an array of numbers and gives back an array of bytes."], [1, `Puts both numbers together, \`${q}\` shifted by ${a}.`], [1, `Cuts out ${word(n)} bytes, the low one first, each with a shift and a cast.`]]
            : [[1, "Takes an array of bytes and gives back an array of numbers."], [1, "Puts the bytes together, each shifted to its place."], [1, `Takes out \`${p}\` with a mask of ${a} ones and \`${q}\` with a shift by ${a}.`]],
          lines: 4,
          why: packs ? "The two numbers become one, and the bytes are cut out of it from the right." : "The bytes become one number again, and the two values are cut out of it.",
          again: [[out, packs ? bytes.map(v => hex(v)).join("") : `${x} ${y}`]],
        };
      },
    },
    {
      id: "cut-off", goal: 3, std: STD.limit, level: 2, points: 2, minutes: 2,
      make(r) {
        for (;;) {
          const w = r.int(9, 12), gone = r.int(2, Math.min(4, w - 7)), m = w - gone, n = r.pick([800, 1600, 2400, 3200, 4000, 4800, 5600, 6400, 8000, 9600]), back = n / 2 ** gone, bad = n - back, v = r.pick(["x", "y"]);
          const wrongs = [[back, "This is how many come back right."], [n * gone / w, `${word(gone)[0].toUpperCase() + word(gone).slice(1)} of ${w} bits are lost. That is no share of the values.`], [n, `Some values have only zeros there, and they come back right.`], [n / 2, "Each lost bit cuts the number of right ones in half."], [n - back / 2, "One lost bit too many was counted."], [n - back * 2, "One lost bit too few was counted."]].filter(([q]) => Number.isInteger(q) && q > 0 && q !== bad);
          if (new Set(wrongs.map(q => q[0])).size < 3) continue;
          return {
            ask: `\`${v}\` has ${w} bits, and every value is equally likely. \`Unpack\` takes it out with the mask \`${2 ** m - 1}\`. About how many of ${text(n)} random values come back wrong?`,
            ...r.options(bad, wrongs, { d: 0 }),
            why: `The mask has ${m} ones. \`${v}\` comes back right only if its top ${word(gone)} bits are 0, and that is one value in ${word(2 ** gone) ?? 2 ** gone}.`,
            work: [`$${text(n)} \\times \\frac{${2 ** gone - 1}}{${2 ** gone}} = ${text(bad)}$`],
            // Every value once: which ones does the mask change?
            again: text(range(2 ** w).filter(k => row(k, w).slice(0, gone).includes("1")).length / 2 ** w * n),
          };
        }
      },
    },
    {
      id: "what-it-finds", goal: 3, std: STD.find, level: 3, points: 2, minutes: 2, family: "trip",
      make(r) {
        const some = [...r.sample(ALONE, 2), ...r.sample(SHARED, 2)];
        return {
          ask: "x belongs in bits 0 to 9, y in bits 10 to 19 and the buttons in bits 20 to 27, the low byte first. A round trip compares 1,000 random states with what comes back. Which mistakes does it find? Choose all.",
          choices: some.map(m => m[0]), rights: [0, 1],
          slips: some.map((m, i) => i < 2 ? null : "What one function does wrong, the other one turns back. The state comes back right."),
          why: "The test compares the pair with itself. It finds a mistake that one function makes alone. A mistake that both share cancels out.",
          again: some.filter(m => +prints(pair({ ...RIGHT, ...m[1] }, { ...RIGHT, ...m[2] })) > 0).map(m => m[0]),
        };
      },
    },
    {
      id: "both-agree", goal: 3, std: STD.design, level: 3, points: 3, minutes: 3, family: "trip",
      make(r) {
        const turned = r.chance(), n = turned ? 256 * r.int(1, 127) + r.int(128, 255) : r.int(130, 500), lo = n % 256, hi = Math.floor(n / 256), k = r.pick([500, 1000, 2000, 5000, 10000]);
        // The pair in C#, then the other side with the bytes of the pair.
        const P = turned ? "[(byte)(n >> 8), (byte)n]" : "[(byte)(n << 1), (byte)(n << 1 >> 8)]", U = turned ? "b[0] << 8 | b[1]" : "(b[0] | b[1] << 8) >> 1";
        const [mine, theirs] = prints(`int n = ${n};\nbyte[] b = ${P};\nConsole.WriteLine($"{${U}} {b[0] | b[1] << 8}");`).split(" ").map(Number), got = turned ? 256 * lo + hi : 2 * n, say = v => turned ? `0x${hex(v, 4)}` : text(v);
        return {
          ask: `\`Pack\` and \`Unpack\` send ${text(k)} random numbers out and back, and 0 come back wrong. The other side of the cable keeps to the agreement, and for ${say(n)} it reads ${say(got)}. What is the mistake, why did the test miss it, and which test finds it?`,
          words: `${turned ? "The pair sends the high byte first, and the agreement wants the low one there." : "The pair puts the number one bit too far to the left, and that doubles it."} Both functions do it, so the number comes back right. A test against bytes that somebody worked out from the agreement finds it: ${say(n)} has to give the bytes ${hex(lo)} ${hex(hi)}.`,
          score: [[1, turned ? "Says that the two bytes stand the wrong way around." : "Says that the number lies one bit too far to the left, which doubles it."], [1, "Says that both functions make the same mistake, so it cancels out."], [1, "Compares with bytes from outside the pair, worked out by hand or sent by the other side."]],
          lines: 4,
          why: "A round trip compares the pair with itself. Only something from outside can show a mistake that both functions share.",
          again: [[mine, n], [theirs, got], [cut(row(n, 16)).map(v => hex(v)).join(" "), `${hex(lo)} ${hex(hi)}`]],
        };
      },
    },
  ],
};
