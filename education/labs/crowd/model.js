/* The 344 devices and everything the page counts with them: who is left, the mean and the median, the file for a spreadsheet,
   and the C# that does the same. Nothing here touches the page, so a test in Node holds one against the other. */

import { summary } from "../lib/chart.js";
import { fmt } from "../lib/say.js";

/* Every kind: as the data writes it, many of them, one of them. */
export const KINDS = [["gamepad", "Gamepads", "Gamepad"], ["wheel", "Wheels", "Wheel"], ["mouse", "Mice", "Mouse"], ["keyboard", "Keyboards", "Keyboard"], ["joystick", "Joysticks", "Joystick"], ["arcadestick", "Arcade sticks", "Arcade stick"], ["flightstick", "Flight sticks", "Flight stick"], ["pedals", "Pedals", "Pedals"], ["hotas", "HOTAS", "HOTAS"], ["other", "Other", "Another kind"]];
export const kindName = (k, one) => KINDS.find(q => q[0] === k)[one ? 2 : 1];
export const LINKS = { usb: "USB", bluetooth: "Bluetooth", "wireless-adapter": "wireless adapter" };

/* maker is what the device says itself, with every spelling it has. bits is 0 for a device without a stick, and all numbers are 0 for one without a description. */
export const devices = list => list.map((d, i) => ({ i, name: d.name, maker: d.maker, kind: d.type, link: d.connection, buttons: d.buttons, sticks: d.sticks.length, triggers: d.triggers.length, bits: d.stickBits, known: d.ready }));

/* ---- who is left ---- */

/* What a view asks for. No kinds means all of them, bits 0 any number, stick only devices that have one. */
export const OPEN = { kinds: [], maker: "", min: 0, max: Infinity, bits: 0, stick: false, known: false };
export const MOST = 92;

const text = s => `"${s.replace(/[\\"]/g, "\\$&")}"`;

/* Each thing asked, in C# and for a record here, side by side. */
function asked({ kinds, maker, min, max, bits, stick, known }) {
    const list = [], m = maker.toLowerCase(), add = (cs, ok) => list.push({ cs, ok });
    if (kinds.length) add(kinds.length === 1 ? `c.Type == ${text(kinds[0])}` : "c.Type is " + kinds.map(text).reduce((s, k, i) => s + (i % 3 ? " or " : "\n        or ") + k), d => kinds.includes(d.kind));
    if (m) add(`c.ManufacturerString.ToLower()${text(m).length > 10 ? "\n        " : ""}.Contains(${text(m)})`, d => d.maker.toLowerCase().includes(m));
    if (min > 0) add(`c.ButtonCount >= ${min}`, d => d.buttons >= min);
    if (max < MOST) add(`c.ButtonCount <= ${max}`, d => d.buttons <= max);
    if (bits) add(`c.StickBits == ${bits}`, d => d.bits === bits);
    if (stick) add("c.StickBits > 0", d => d.bits > 0);
    if (known) add("c.IsDeployable", d => d.known);
    return list;
}
export const pick = (all, f) => { const q = asked(f); return all.filter(d => q.every(a => a.ok(d))); };

/* The number of buttons of these devices: how many devices, mean, median. */
export const numbers = list => { const s = summary(list.map(d => d.buttons)); return { n: list.length, mean: list.length ? s.mean : null, median: list.length ? s.median : null }; };
export const shown = v => v === null ? "\u2013" : fmt(v, v % 1 ? 1 : 0);                                   // a median: 13, or 13.5
export const tenths = v => v === null ? "\u2013" : fmt(v % 1 === 0.25 ? v - 0.05 : v, 1);                 // a mean as C# writes it, where 28.25 goes to the even digit: 28.2

/* The same devices in groups, in the order in which each group turns up, as GroupBy does it. */
export function groups(list, of) { const m = new Map(); for (const d of list) { const k = of(d); if (!m.has(k)) m.set(k, []); m.get(k).push(d); } return [...m].map(([key, list]) => ({ key, list })); }
export const bySize = g => g.sort((a, b) => b.list.length - a.list.length);

/* ---- the file for a spreadsheet: a 0 stays a 0, and the last column says where it means "not known" ---- */

const HEAD = ["name", "maker", "kind", "connection", "buttons", "sticks", "triggers", "stick_bits", "has_description"];
export function csv(all) {
    const cell = v => /[",\n]|^\s|\s$/.test(v) ? `"${String(v).replaceAll('"', '""')}"` : v;
    return "\ufeff" + [HEAD, ...all.map(d => [d.name, d.maker, d.kind, d.link, d.buttons, d.sticks, d.triggers, d.bits, d.known ? "yes" : "no"])].map(r => r.map(cell).join(",")).join("\n") + "\n";
}

/* ---- the C# ---- */

const START = "var hm = new HMContext();\nhm.LoadDefaultProfiles();\n\n";
function where(f) {
    const q = asked(f).map(a => a.cs), one = `var picked = hm.AllProfiles.Where(c => ${q[0]});`;
    return !q.length ? "var picked = hm.AllProfiles;\n" : q.length === 1 && one.length <= 60 ? one + "\n" : `var picked = hm.AllProfiles.Where(c =>\n    ${q.join("\n    && ")});\n`;
}
const loop = (head, body) => `foreach (${head})\n{\n${body.map(l => "    " + l).join("\n")}\n}\n`;
const MEAN = "double mean = list.Average();", MEDIAN = "double median = (list[(n - 1) / 2] + list[n / 2]) / 2.0;";

/* One line for each kind: how many, and the mean and the median of their buttons. sum: a last line for all of them. */
function perKind(f, kinds, { mean, median, sum, empty }) {
    const cells = ["{kind,-11} {n,3}", ...(mean ? ["{mean,6:F1}"] : []), ...(median ? ["{median,7}"] : [])], names = [...kinds, ...(sum ? ["all"] : [])];
    const list = `{ ${names.map(text).join(", ")} };`; return where(f) + `string[] kinds =${list.length > 43 ? "\n    " : " "}${list}\nConsole.WriteLine("kind          n${mean ? "   mean" : ""}${median ? "  median" : ""}");\n` + loop("var kind in kinds", [
        ...(sum ? ["var list = picked", '    .Where(c => kind == "all" || c.Type == kind)'] : ["var list = picked.Where(c => c.Type == kind)"]), `    .Select(c => c.ButtonCount)${median ? ".Order()" : ""}.ToList();`, "int n = list.Count;", ...(empty && (mean || median) ? ["if (n == 0) continue;"] : []),
        ...(mean ? [MEAN] : []), ...(median ? [MEDIAN] : []), ...cells.map((c, i) => `Console.Write${i === cells.length - 1 ? "Line" : ""}($"${i ? " " : ""}${c}");`),
    ]);
}

/* What makes the groups, and the line that each of them prints. */
const ROWS = {
    kind: ["var kind in picked.GroupBy(c => c.Type)\n    .OrderByDescending(g => g.Count())", 'Console.WriteLine($"{kind.Key,-12} {kind.Count(),3}");'],
    maker: ["var maker in picked\n    .GroupBy(c => c.ManufacturerString)\n    .OrderByDescending(g => g.Count())", 'Console.WriteLine($"{maker.Count(),3}  {maker.Key}");'],
    buttons: ["var g in picked.GroupBy(c => c.ButtonCount)\n    .OrderBy(g => g.Key)", 'Console.WriteLine($"{g.Key,3} buttons {g.Count(),3}");'],
    bits: ["var g in picked.GroupBy(c => c.StickBits)\n    .OrderBy(g => g.Key)", 'Console.WriteLine($"{g.Key,3} bits {g.Count(),3}");'],
};

/** The program of a view. bands: the kinds that stand above each other over one axis, each with numbers of its own. */
export function program(all, f, { by = "kind", bands = [], mean, median, sum } = {}) {
    const left = pick(all, f), empty = bands.some(k => !left.some(d => d.kind === k));
    if (!left.length) return START + where(f) + 'int n = picked.Count();\nConsole.WriteLine($"{n} of {hm.AllProfiles.Count}");\n';
    if (bands.length) return START + perKind(f, bands, { mean, median, sum, empty });
    return START + where(f) + loop(ROWS[by][0], [ROWS[by][1]]) + (sum ? `\nvar list = picked.Select(c => c.ButtonCount)\n    .Order().ToList();\nint n = list.Count;\n${MEAN}\n${MEDIAN}\nConsole.Write($"{n} of {hm.AllProfiles.Count}");\nConsole.WriteLine($", mean {mean:F1}, median {median}");\n` : "");
}

/** The program that counts the bits of the sticks. */
export const bitProgram = f => START + where(f) + loop("var g in picked.GroupBy(c => c.StickBits)\n    .OrderBy(g => g.Key)", ["double steps = Math.Pow(2, g.Key);", 'Console.Write($"{g.Key,2} bits, {steps,5} steps");', 'Console.WriteLine($" {g.Count(),3}");']);

/* ---- one maker, several spellings. same: a Map from a spelling to the one that stands for it ---- */

export const makerOf = same => d => same.get(d.maker) ?? d.maker;
const line = (a, b) => { const l = `    ${text(a)} => ${text(b)},`; return l.length > 60 ? l.replace(" => ", " =>\n        ") : l; };
export const makerProgram = same => START + (same.size ? `string Maker(HMProfile c) => c.ManufacturerString switch\n{\n${[...same].map(([a, b]) => line(a, b)).join("\n")}\n    _ => c.ManufacturerString,\n};\n` : "")
    + `var makers = hm.AllProfiles${same.size ? ".GroupBy(c => Maker(c))" : "\n    .GroupBy(c => c.ManufacturerString)"};\n` + loop("var m in makers.OrderByDescending(m => m.Count())", ['Console.WriteLine($"{m.Count(),3}  {m.Key}");']) + 'Console.WriteLine($"Makers: {makers.Count()}");\n';
