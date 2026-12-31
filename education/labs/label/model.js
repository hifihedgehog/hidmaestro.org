/* The label lab without its page: a reader for the label of a device (its HID report descriptor), the label that a set of parts
   makes, the C# that makes it, and the bytes of a report. Node can import this file, so a printed key uses the same numbers.

   A label is a list of rows. The low two bits of a row's first byte say how many bytes follow it (0, 1, 2 or 4), the rest says
   what the row is. Some rows hold until another one changes them (page, smallest, largest, size, count, report ID), the names
   hold for one Input, Output or Feature row, and that row puts values into a report. */

import { DescriptorBuilder } from "../../code/hid.mjs";
import { big, commas, fmt } from "../lib/say.js";
import { stream } from "../lib/practice.js";

export const hex2 = v => { const t = v.toString(16).toUpperCase(); return t.length % 2 ? "0" + t : t; }, hexes = b => [...b].map(hex2).join(" ");

/* ---- the words of the standard, as far as controllers use them. "30:X,Y" is 30 X, 31 Y. ---- */

const PAGE = { 1: "Generic Desktop", 2: "Simulation Controls", 3: "VR Controls", 4: "Sport Controls", 5: "Game Controls", 6: "Generic Device Controls", 7: "Keyboard/Keypad", 8: "LED", 9: "Button", 10: "Ordinal", 11: "Telephony Device", 12: "Consumer", 13: "Digitizers", 14: "Haptics", 15: "Physical Input Device", 16: "Unicode", 20: "Auxiliary Display", 32: "Sensors", 64: "Medical Instrument" };
const NAMES = Object.fromEntries(Object.entries({
    1: "1:Pointer,Mouse,,Joystick,Game Pad,Keyboard,Keypad,Multi-axis Controller|C:Wireless Radio Controls|E:System Multi-Axis Controller|30:X,Y,Z,Rx,Ry,Rz,Slider,Dial,Wheel,Hat Switch,Counted Buffer,Byte Count,Motion Wakeup,Start,Select|40:Vx,Vy,Vz,Vbrx,Vbry,Vbrz,Vno,Feature Notification,Resolution Multiplier|80:System Control,System Power Down,System Sleep,System Wake Up,System Context Menu,System Main Menu,System App Menu|90:D-pad Up,D-pad Down,D-pad Right,D-pad Left",
    2: "1:Flight Simulation Device,Automobile Simulation Device|20:Flight Control Stick,Flight Stick|B0:Aileron,Aileron Trim,Anti-Torque Control,Autopilot Enable,Chaff Release,Collective Control,Dive Brake,Electronic Countermeasures,Elevator,Elevator Trim,Rudder,Throttle,Flight Communications,Flare Release,Landing Gear,Toe Brake,Trigger,Weapons Arm,Weapons Select,Wing Flaps,Accelerator,Brake,Clutch,Shifter,Steering,Turret Direction,Barrel Elevation,Dive Plane,Ballast,Bicycle Crank,Handle Bars,Front Brake,Rear Brake",
    5: "1:3D Game Controller,Pinball Device,Gun Device|20:Point of View,Turn Right/Left,Pitch Forward/Backward,Roll Right/Left,Move Right/Left,Move Forward/Backward,Move Up/Down,Lean Right/Left,Lean Forward/Backward|37:Gamepad Fire/Jump|39:Gamepad Trigger",
    6: "1:Background/Nonuser Controls|20:Battery Strength",
    7: "E0:Left Ctrl,Left Shift,Left Alt,Left GUI,Right Ctrl,Right Shift,Right Alt,Right GUI",
    8: "1:Num Lock,Caps Lock,Scroll Lock,Compose,Kana|43:Slow Blink On Time,Slow Blink Off Time,Fast Blink On Time,Fast Blink Off Time|4B:Generic Indicator",
    12: "1:Consumer Control|40:Menu|69:Red Menu Button|B0:Play,Pause,Record,Fast Forward,Rewind,Scan Next Track,Scan Previous Track,Stop,Eject|CD:Play/Pause|E2:Mute|E9:Volume Increment,Volume Decrement|183:AL Consumer Control Configuration|18A:AL Email Reader|192:AL Calculator|194:AL Local Machine Browser|19E:AL Terminal Lock/Screensaver|221:AC Search|223:AC Home,AC Back,AC Forward|22A:AC Bookmarks|238:AC Pan",
    15: "1:Physical Input Device|20:Normal,Set Effect Report,Effect Parameter Block Index,Parameter Block Offset,ROM Flag,Effect Type,ET Constant Force,ET Ramp,ET Custom Force|30:ET Square,ET Sine,ET Triangle,ET Sawtooth Up,ET Sawtooth Down|40:ET Spring,ET Damper,ET Inertia,ET Friction|50:Duration,Sample Period,Gain,Trigger Button,Trigger Repeat Interval,Axes Enable,Direction Enable,Direction,Type Specific Block Offset,Block Type,Set Envelope Report,Attack Level,Attack Time,Fade Level,Fade Time,Set Condition Report,Center-Point Offset,Positive Coefficient,Negative Coefficient,Positive Saturation,Negative Saturation,Dead Band,Download Force Sample,Isoch Custom-Force Enable,Custom-Force Data Report,Custom-Force Data,Custom-Force Vendor Defined Data,Set Custom-Force Report,Custom-Force Data Offset,Sample Count,Set Periodic Report,Offset,Magnitude,Phase,Period,Set Constant-Force Report,Set Ramp-Force Report,Ramp Start,Ramp End,Effect Operation Report,Effect Operation,Op Effect Start,Op Effect Start Solo,Op Effect Stop,Loop Count,Device Gain Report,Device Gain,Parameter Block Pools Report,RAM Pool Size,ROM Pool Size,ROM Effect Block Count,Simultaneous Effects Max,Pool Alignment,Parameter Block Move Report,Move Source,Move Destination,Move Length,Effect Parameter Block Load Report|8B:Effect Parameter Block Load Status,Block Load Success,Block Load Full,Block Load Error,Block Handle,Effect Parameter Block Free Report,Type Specific Block Handle,PID State Report|94:Effect Playing,PID Device Control Report,PID Device Control,DC Enable Actuators,DC Disable Actuators,DC Stop All Effects,DC Reset,DC Pause,DC Continue|9F:Device Paused,Actuators Enabled|A4:Safety Switch,Actuator Override Switch,Actuator Power,Start Delay,Parameter Block Size,Device-Managed Pool,Shared Parameter Blocks,Create New Effect Parameter Block Report,RAM Pool Available",
}).map(([p, t]) => [p, new Map(t.split("|").flatMap(s => { const [at, list] = s.split(":"); return list.split(",").map((n, i) => [parseInt(at, 16) + i, n]).filter(q => q[1]); }))]));

export const pageName = p => PAGE[p] ?? (p >= 0xFF00 ? "Vendor-defined" : `Page 0x${hex2(p)}`);
export const usageName = (p, u) => p === 9 ? u ? `Button ${u}` : "No Button" : NAMES[p]?.get(u) ?? `Usage 0x${hex2(u)}`;

/* ---- the reader ---- */

const ROW = { 0x04: "Usage Page", 0x14: "Logical Minimum", 0x24: "Logical Maximum", 0x34: "Physical Minimum", 0x44: "Physical Maximum", 0x54: "Unit Exponent", 0x64: "Unit", 0x74: "Report Size", 0x84: "Report ID", 0x94: "Report Count", 0xA4: "Push", 0xB4: "Pop", 0x08: "Usage", 0x18: "Usage Minimum", 0x28: "Usage Maximum", 0x38: "Designator Index", 0x48: "Designator Minimum", 0x58: "Designator Maximum", 0x78: "String Index", 0x88: "String Minimum", 0x98: "String Maximum", 0xA8: "Delimiter", 0x80: "Input", 0x90: "Output", 0xB0: "Feature", 0xA0: "Collection", 0xC0: "End Collection" };
/* How many bytes may follow the first one, where Windows 11 takes fewer sizes than 1, 2 and 4. With another number it skips a row of the kind that holds, and refuses the label for any other row. */
const FOLLOW = { 0x04: [1, 2], 0x74: [1], 0x84: [1], 0x94: [1, 2], 0xA4: [0], 0xB4: [0], 0x38: [1], 0x48: [1], 0x58: [1], 0x78: [1], 0x88: [1], 0x98: [1], 0xA8: [1], 0x80: [1, 2], 0x90: [1, 2], 0xB0: [1, 2], 0xA0: [1], 0xC0: [0] };
const HOLDS = { 0x04: "page", 0x14: "min", 0x24: "max", 0x34: "pmin", 0x44: "pmax", 0x54: "exp", 0x64: "unit", 0x74: "size", 0x84: "id", 0x94: "count" }, KIND = { 0x80: "input", 0x90: "output", 0xB0: "feature" };

/** Reads a label. items: its rows. values: what the reports carry, each with the rows that say so. faults: why Windows refuses the label, empty when it takes it. */
export function read(label) {
    const bytes = [...label], items = [], fields = [], values = [], reports = [], devices = [], faults = [], open = [], stack = [];
    let g = { page: 0, min: 0, max: 0, pmin: 0, pmax: 0, exp: 0, unit: 0, size: 0, id: 0, count: 0, by: {} };     // what holds. by: the row that says so
    let names = [], named = 0, set = 0;                                                                            // the names for the next values, the last one on top, how many rows began one since the last value, inside a delimiter
    const fault = (why, it, more) => { faults.push({ why, i: it.i, ...more }); it.bad = true; };
    const rows = keys => keys.map(k => g.by[k]).filter(i => i !== undefined), full = n => ({ ...n, page: n.page ?? g.page, by: n.page === null ? [...rows(["page"]), ...n.by] : n.by }), span = n => n.hi - n.lo + 1, sum = l => l.reduce((s, n) => s + span(n), 0), blank = n => n && !n.lo && !n.hi;

    /* An Input, Output or Feature row puts `count` values of `size` bits into a report and gives them the names that stand before it. Windows has these names in a pile. Of too many it throws the top ones away,
       of too few the top one names all values that are left, and what no value reaches stays for the next row. It counts the names below the top one in a single byte. */
    function put(it, kind) {
        const device = devices.length - 1, fixed = !!(it.value & 1), array = !(it.value & 2), top = names.at(-1), below = () => (1 + sum(names.slice(0, -1)) & 255) - 1, all = () => names.length ? below() + span(names.at(-1)) : 0, offer = sum(names); let list = [];
        if (!named && !fixed) fault("nameless", it);
        if (array) { if (!fixed) [list, names] = [names, []]; }                                                    // a constant list leaves its names to the next row
        else if (fixed && (!top || blank(top) || below() < 0)) names = [];
        else if (top?.lo > (top?.hi & 0xFFFF)) { fault("range", it, { top }); [list, names] = [names, []]; }
        else {
            while (all() > g.count && span(names.at(-1)) < 2) names.pop(); if (all() < 0 || all() > g.count) names.at(-1).hi -= all() - g.count;
            for (let i = 0, more = g.count - all(); names.length && i >= 0 && i < g.count; more = 0) { list.unshift(names.pop()); i += span(list[0]) + more; }
        }
        list = list.map(full);
        if (!g.id && devices.some(d => d.ids.size)) fault("id missing", it);
        let r = reports.find(q => q.kind === kind && q.id === g.id && q.device === device), rest = g.count; if (!r) reports.push(r = { kind, id: g.id, device, bits: 0, values: [] });
        const f = { i: it.i, kind, report: r, box: open.at(-1), count: g.count, size: g.size, min: g.min, max: g.max, fixed, array, rel: !!(it.value & 4), rest: !!(it.value & 64), degrees: g.unit === 0x14, names: list, offer, named, by: g.by, bit: r.bits }, base = rows(["count", "size", "id"]), scale = rows(["min", "max", ...(g.pmax ? ["pmin", "pmax", "unit", "exp"] : [])]); it.f = f; fields.push(f);
        const add = (many, more, by) => { if (many && g.size) { const v = { i: values.length, f, bit: r.bits, size: g.size, many, name: "", ...more, rows: [...new Set([...by, it.i])].sort((a, b) => a - b) }; values.push(v); r.values.push(v); } r.bits += many * g.size; rest -= many; };
        if (list.length && array && !fixed) add(rest, { list: true, page: list[0].page, use: list[0].lo }, [...base, ...scale, ...list.flatMap(n => n.by)]);
        else if (!array) list.forEach((n, k) => { for (let u = n.lo; u <= n.hi && rest > 0; u++) add(k === list.length - 1 && !n.range ? rest : 1, { page: n.page, use: u, name: usageName(n.page, u), fixed }, [...base, ...scale, ...n.by]); });
        if (rest > 0) add(rest, { spare: true, nameless: !!list.length }, base);
    }

    /* Windows counts the names of a device beforehand, first those for Input, then Output, then Feature, and has room for that many. */
    function room(device) {
        const mine = fields.filter(f => f.report.device === device), own = l => l.reduce((s, f) => s + f.named, 0), all = own(mine); let from = 0;
        for (const kind of Object.values(KIND)) { const l = mine.filter(f => f.kind === kind); let at = from; from += own(l); for (const f of l) { const n = f.names.reduce((s, q) => s + q.rows, 0); at += n; if (n && at > all) { fault(f.names.some(q => half(items, q)) ? "range" : "left", items[f.i]); break; } } }
    }

    for (let at = 0; at < bytes.length;) {
        const head = bytes[at], long = head === 0xFE, size = long ? 2 + (bytes[at + 1] ?? 0) : [0, 1, 2, 4][head & 3], tag = head & 0xFC, it = { i: items.length, at, tag, size, bytes: bytes.slice(at, at + 1 + size), depth: open.length, name: ROW[tag] ?? "Unknown", gives: [] }; items.push(it); at += 1 + size;
        if (it.bytes.length < 1 + size && !long) { it.cut = 1 + size - it.bytes.length; fault("cut", it); break; }
        let u = 0; for (let k = size; k > 0; k--) u = u * 256 + it.bytes[k]; const s = size && it.bytes[size] & 0x80 ? u - 2 ** (8 * size) : u; it.value = [0x14, 0x24, 0x34, 0x44].includes(tag) ? s : u;
        if (!ROW[tag] || !(FOLLOW[tag] ?? [1, 2, 4]).includes(size)) { if ((head & 0x0C) === 4) it.skip = true; else { it.name = "Unknown"; fault("unknown", it); } continue; }
        if (set && tag !== 0x08 && tag !== 0xA8) { fault("set", it); set = 0; }
        const name = { page: size > 2 && u >>> 16 || null, by: [it.i], rows: 1 }, use = u & 0xFFFF, last = names.at(-1); if ([0x08, 0x18, 0x28].includes(tag)) it.page = name.page ?? g.page;
        if (HOLDS[tag]) {
            if (tag === 0x84) { const d = devices.at(-1); if (!open.length) fault("id outside", it); else if (!u) fault("id zero", it); else if (devices.some(q => q !== d && q.ids.has(u))) fault("id shared", it); else if (reports.some(r => !r.id)) fault("id late", it); d?.ids.add(u); }
            g = { ...g, [HOLDS[tag]]: it.value, by: { ...g.by, [HOLDS[tag]]: it.i } };
        } else if (tag === 0xA4) stack.push(g);
        else if (tag === 0xB4) { if (stack.length) g = stack.pop(); else fault("pop", it); }
        else if (tag === 0x08) {
            named++; if (set === 2) { last.by.push(it.i); last.rows++; continue; } if (set) set = 2;                // another name for the same value
            if (blank(last)) names.pop(); names.push({ ...name, lo: use, hi: use });                                // a name 0 makes room for the next one
        } else if (tag === 0x18 || tag === 0x28) {
            const end = tag === 0x18 ? "lo" : "hi"; if (end === "lo") named++; if (last?.range && !last[end]) { last[end] = use; last.by.push(it.i); last.page ??= name.page; continue; }      // the other end of the row on top
            if (blank(last)) names.pop(); names.push({ ...name, lo: 0, hi: 0, [end]: use, range: true });
        } else if (tag === 0xA8) { if (u > 1 || !u === !set) fault("set", it); set = u; }
        else if (tag === 0xA0) {
            const c = { i: it.i, type: u, up: open.at(-1), names: names.map(full) }, n = c.names.at(-1); it.box = c;
            if (!open.length) { if (named !== 1) fault(named ? "names" : "no name", it); if (devices.some(d => !d.ids.size)) fault("numbers", it); devices.push({ box: c, page: n?.page ?? 0, use: n?.lo ?? 0, name: n ? usageName(n.page, n.lo) : "", ids: new Set() }); g = { ...g, id: 0, by: { ...g.by, id: undefined } }; }
            open.push(c); names = []; named = 0;
        } else if (tag === 0xC0) {
            const c = open.pop(); it.depth = open.length; named = 0; if (!c) fault("close", it); else { c.end = it.i; it.box = c; }
            if (c && !open.length) { room(devices.length - 1); for (const r of reports) if (r.device === devices.length - 1 && r.bits % 8) fault("bits", it, { report: r }); }
        } else if (KIND[tag]) { if (open.length) put(it, KIND[tag]); else fault("outside", it); named = 0; }
    }
    if (open.length && !items.at(-1).cut) fault("open", items.at(-1), { n: open.length }); if (set && !items.at(-1).cut) fault("set", items.at(-1));
    if (!devices.length && !faults.length) faults.push({ why: "nothing", i: null });
    faults.sort((a, b) => a.i - b.i); const r = { bytes, items, fields, values, reports, devices, faults }; tell(r); return r;
}

/* ---- what a row says ---- */

const BOX = ["Physical", "Application", "Logical", "Report", "Named Array", "Usage Switch", "Usage Modifier"], UNIT = { 0: "None", 0x12: "Radians", 0x14: "Degrees", 0x1001: "Seconds" };
const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"], WAY = { input: "Sent to the computer", output: "Sent to the device", feature: "A setting of the device" };
export const some = (n, one, many = one + "s") => `${commas(n)} ${n === 1 ? one : many}`, join = t => t.length < 2 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t.at(-1)}`;

/** The names of some values in a few words: "X and Y", "Buttons 1 to 8", "4 empty bits". */
export function called(values) {
    const out = []; let run = null;
    for (const v of values) {
        if (v.page === 9 && !v.list && !v.spare && v.many === 1) { if (run && v.use === run.to + 1) run.to++; else out.push(run = { from: v.use, to: v.use }); continue; }
        run = null; out.push(v.spare ? some(v.many * v.size, v.nameless ? "bit without a name" : "empty bit", v.nameless ? "bits without a name" : undefined) : v.list ? `${some(v.many, "name")} from a list` : v.many > 1 ? `${v.many} times ${v.name}` : v.name);
    }
    const t = out.map(o => typeof o === "string" ? o : o.from === o.to ? `Button ${o.from}` : `Buttons ${o.from} ${o.to - o.from > 1 ? "to" : "and"} ${o.to}`); return t.length > 4 ? `${t.slice(0, 2).join(", ")} and ${t.length - 2} more` : join(t);
}

/* Gives every row what stands behind its name (what), its meaning in plain words (says), and the values it counts for (gives). */
function tell({ items, fields, values }) {
    const takes = new Map(), inside = (f, box) => { for (let b = f.box; b; b = b.up) if (b === box) return true; return false; };      // the row of a name → the name, and who takes it
    for (const it of items) if (it.tag === 0xA0 && it.box) for (const n of it.box.names) for (const i of n.by) takes.set(i, { n, box: it.box });
    for (const f of fields) for (const n of f.names) for (const i of n.by) takes.set(i, { n, f });
    for (const it of items) {
        const u = it.value, q = [0x08, 0x18, 0x28].includes(it.tag) ? takes.get(it.i) : null, box = it.box ?? q?.box, mine = it.f ? values.filter(v => v.f === it.f) : [], real = fmt(u, 0), amount = commas(real);
        it.gives = box ? values.filter(v => inside(v.f, box)) : values.filter(v => v.rows.includes(it.i)); it.what = ""; it.says = "";
        if (it.cut) { it.says = `Cut off: ${some(it.cut, "byte")} missing`; continue; } if (it.skip) { it.says = "Windows skips this row"; continue; } if (it.name === "Unknown") { it.says = "Windows knows no such row"; continue; }
        const name = it.page === undefined ? "" : usageName(q?.n.page ?? it.page, u % 65536), short = name.replace(/^Usage /, "");
        switch (it.tag) {
            case 0x04: it.what = pageName(u); it.says = u < 0xFF00 ? `Names come from “${it.what}”` : "Names of the maker’s own"; break;
            case 0x14: it.what = real; it.says = `The smallest number is ${amount}`; break;
            case 0x24: it.what = real; it.says = `The largest number is ${amount}`; break;
            case 0x34: it.what = real; it.says = `In real units the smallest is ${amount}`; break;
            case 0x44: it.what = real; it.says = u ? `In real units the largest is ${amount}` : "No real units from here on"; break;
            case 0x54: { const e = u % 16, p = e > 7 ? e - 16 : e; it.what = fmt(p, 0); it.says = `Real units times 10 to the ${fmt(p, 0)}`; break; }
            case 0x64: it.what = UNIT[u] ?? "0x" + hex2(u); it.says = !u ? "No unit from here on" : UNIT[u] ? `The unit is ${UNIT[u].toLowerCase()}` : "The unit, as a code"; break;
            case 0x74: it.what = String(u); it.says = `Each one has ${some(u, "bit")}`; break;
            case 0x84: it.what = String(u); it.says = `The next values go into report ${u}`; break;
            case 0x94: it.what = String(u); it.says = u === 1 ? "There is 1 of them" : u ? `There are ${amount} of them` : "There are none of them"; break;
            case 0xA4: it.says = "Remember these settings"; break;
            case 0xB4: it.says = "Back to the settings remembered"; break;
            case 0x08: {
                it.what = short; if (!q) { it.says = "A name left over, nothing takes it"; break; }
                if (q.box) { it.says = q.box.up ? `The group is called “${name}”` : `The device calls itself “${name}”`; break; } if (q.f.array) { it.says = `A name in the list: ${name}`; break; }
                const all = values.filter(v => v.f === q.f), k = all.findIndex(v => !v.spare && v.rows.includes(it.i)), many = all[k]?.many; it.says = k < 0 ? "A name left over, nothing takes it" : many > 1 ? k ? `The other ${many} values are ${name}` : `All ${many} values are ${name}` : NTH[k] ? `The ${NTH[k]} value is ${name}` : `Value ${k + 1} is ${name}`; break;
            }
            case 0x18: case 0x28: it.what = short; it.says = q ? `The names ${it.tag === 0x18 ? "start" : "end"} at ${name}` : "A name left over, nothing takes it"; break;
            case 0x38: case 0x48: case 0x58: it.what = String(u); it.says = "The part of the body that uses it"; break;
            case 0x78: case 0x88: case 0x98: it.what = String(u); it.says = "The number of a text in the device"; break;
            case 0xA8: it.what = u ? "Open" : "Close"; it.says = u ? "Now come several names for one value" : "The names for one value end here"; break;
            case 0xA0: it.what = BOX[u] ?? "Vendor-defined"; it.says = box.up ? "Open: these belong together" : "Open: the device starts here"; break;
            case 0xC0: it.says = !box ? "Close: but nothing is open" : box.up ? "Close: the group ends here" : "Close: the device ends here"; break;
            default: {
                it.what = [u & 1 ? "Const" : "Data", u & 2 ? "Var" : "Array", u & 4 ? "Rel" : "Abs", ...(u & 64 ? ["Null"] : [])].join(", "); if (!it.f) { it.says = "These values belong to no device"; break; }
                const bits = it.f.count * it.f.size, empty = mine.every(v => v.spare && !v.nameless); it.says = !mine.length ? "No bits at all" : it.f.fixed && empty ? `${some(bits, "empty bit")}${bits < 8 ? bits === 1 ? " fills up the byte" : " fill up the byte" : ""}` : it.f.fixed ? `Never changes: ${called(mine)}` : `${WAY[it.f.kind]}: ${called(mine)}`;
            }
        }
    }
}

const half = (items, n) => n.range && ![0x18, 0x28].every(t => n.by.some(i => items[i].tag === t));                      // a row of names with one end

/** Why Windows refuses a label: what is wrong, and the rule behind it. The rules are those of the reader inside Windows 11, hidparse.sys. */
export function why(r, q = r.faults[0]) {
    const it = r.items[q.i], u = it?.value, head = it && hex2(it.bytes[0]), have = it?.cut ? it.size - it.cut : 0;
    switch (q.why) {
        case "cut": return ["The last row is cut off.", `${head} says that ${it.size === 1 ? "1 byte follows" : `${it.size} bytes follow`}. ${have ? `The label ends after ${have} of them.` : "The label ends right there."}`];
        case "unknown": return [`Windows knows no row that starts with ${head}.`, "One wrong byte can change how all the bytes after it are read."];
        case "set": return ["The names for one value are not closed.", "Between A9 01 and A9 00 stand names and nothing else."];
        case "id outside": return ["This report ID stands outside of the device.", "85 has its place between A1 01 and the last C0."];
        case "id zero": return ["No report can have the number 0.", "Report IDs go from 1 to 255."];
        case "id shared": return [`Two devices use report ${u}.`, "A report ID belongs to one device."];
        case "id late": return [`Report ID ${u} comes too late.`, "Some values before it have no report ID. Once a label uses them, every value needs one."];
        case "id missing": return ["These values have no report ID.", "Another device in this label uses them. Then every value needs one."];
        case "numbers": return ["The label has two devices and no report IDs.", "With two devices, each report needs an ID that says whose it is."];
        case "pop": return ["B4 goes back to settings that nobody stored.", "Each B4 needs its own A4 before it."];
        case "no name": return ["The device has no name.", "A name stands before A1 01, such as 09 05 for a game pad."];
        case "names": return ["The device has more than one name.", "Exactly one name stands before A1 01."];
        case "close": return ["This C0 closes nothing.", "Each C0 needs its own A1 before it."];
        case "bits": { const b = q.report.bits; return [`The report has ${commas(b)} bits.`, `A report is whole bytes, so ${b % 8 === 7 ? "1 bit is" : `${8 - b % 8} bits are`} missing.`]; }
        case "outside": return ["These values belong to no device.", `${head} has its place between A1 01 and the last C0.`];
        case "nameless": return ["These values have no name.", "A name stands before the values, such as 09 30 for X."];
        case "range": return q.top && !half(r.items, q.top) ? [`The names go from ${q.top.lo} down to ${q.top.hi}.`, "29 can’t be below 19."] : ["A row of names has only one end.", "19 says where it starts and 29 where it ends. They come together."];
        case "left": return [r.items.slice(Math.min(...it.f.names.map(n => n.by.at(-1))), q.i).some(x => x.tag === 0xC0) ? "A group closed before its names were used." : "Names from an earlier row are still waiting here.", "Names stand right before the values they belong to."];
        case "open": return [q.n === 1 ? "One group is still open when the label ends." : `${q.n} groups are still open when the label ends.`, "Each A1 needs its own C0."];
        default: return ["This label describes no device.", "The smallest one is a name, A1 01 and C0."];
    }
}

/** What Windows takes, and what still looks like a slip: rows that say more or less than the values need. */
export function odd(r) {
    const out = [];
    for (const it of r.items) if (it.skip) out.push({ i: it.i, text: `Windows skips the row ${hexes(it.bytes)}.` });
    for (const f of r.fields) {
        const top = f.min < 0 ? 2 ** (f.size - 1) - 1 : 2 ** f.size - 1, bare = r.values.find(v => v.f === f && v.nameless), over = f.offer - f.count, say = text => out.push({ i: f.i, text });
        if (!f.count || !f.size) { say("This row makes no bits."); continue; } if (f.fixed) continue;
        const row = r.items[f.by.max], wide = row && row.size < 4 && row.value === f.max ? f.max + 256 ** row.size : 0;                    // FF alone is −1, a slip that real labels have too
        if (f.max < f.min) say(f.min >= 0 && f.max < 0 && wide ? `The largest number reads as ${big(f.max, 0)}. For ${commas(wide)} the row is ${row.size === 1 ? "26" : "27"} ${hexes([...row.bytes.slice(1), ...row.size === 1 ? [0] : [0, 0]])}.` : `The largest number, ${big(f.max, 0)}, is below the smallest, ${big(f.min, 0)}.`);
        else if (f.max > top) say(`The largest number is ${commas(f.max)}, but ${some(f.size, "bit")} ${f.size === 1 ? "ends" : "end"} at ${commas(top)}.`);
        if (bare && !f.array) say(bare.many === f.count ? `${some(f.count, "value")} without a name.` : `${some(f.count, "value")}, ${some(f.count - bare.many, "name")}: ${bare.many === 1 ? "one has" : `${bare.many} have`} no name.`); else if (over > 0 && !f.array) say(`${some(f.offer, "name")} for ${some(f.count, "value")}: ${over === 1 ? "one is" : `${over} are`} left over.`);
    }
    return out.sort((a, b) => a.i - b.i);
}

/* ---- the controller that a label describes ---- */

/** The report that carries the play: the first one to the computer with a button or a direction in it. */
export const playReport = r => { const all = r.reports.filter(q => q.kind === "input"); return all.find(q => q.values.some(v => !v.fixed && !v.spare && [1, 2, 9].includes(v.page))) ?? all[0]; };
/** How many bytes a report has, its ID counted. */
export const sizeOf = q => q ? Math.ceil(q.bits / 8) + (q.id ? 1 : 0) : 0;

const PAIRS = [[0x30, 0x31], [0x32, 0x35], [0x33, 0x34], [0x36, 0x37]], TONE = { 0x30: 1, 0x31: 1, 0x32: 2, 0x33: 3, 0x34: 4, 0x39: 6, 0x36: 7, 0x35: 8, 0x37: 8 };
/** What a report describes, in its order: { kind: "stick" | "move" | "bar" | "key" | "hat" | "list" | "data", name, values, tone }. A mouse has a move: X and Y that say how far, not where.
    A label has no word for a stick or a trigger, so this goes by a rule. X and Y are a stick, and so are two directions that share a row. With two sticks there,
    a third pair needs a group of its own, because many controllers put both triggers into one row. Any other direction is a bar. */
export function controls(q) {
    if (!q) return []; const alike = (v, w) => w && v.page === w.page && v.use === w.use, vs = q.values.filter((v, i) => !v.spare && !v.fixed && !(v.page === 1 && (v.use === 0x30 || v.use === 0x31) && alike(v, q.values[i + 1])));      // an X that the next value names again holds still
    const at = u => vs.find(v => v.page === 1 && v.use === u && !v.list && v.many === 1), sticks = new Map(), out = [];
    for (const [a, b] of PAIRS) { const v = at(a), w = at(b); if (v && w && (a === 0x30 || v.f === w.f && (sticks.size < 2 || v.f.box.up && vs.filter(z => z.f.box === v.f.box).length === 2))) sticks.set(v, w); }
    for (const v of vs) {
        const w = sticks.get(v), desk = v.page === 1, tone = v.page === 9 ? 5 : desk && !v.list ? TONE[v.use] ?? 0 : 0; if ([...sticks.values()].includes(v)) continue;
        if (w) out.push({ kind: v.f.rel ? "move" : "stick", name: `${v.name} and ${w.name}`, values: [v, w], tone });
        else if (v.list) out.push({ kind: "list", name: called([v]), values: [v], tone });
        else if (desk && v.use === 0x39) out.push({ kind: "hat", name: "Hat", values: [v], tone });
        else if (v.page >= 0xFF00 || v.many > 1) { const c = out.at(-1); if (c?.kind === "data") c.values.push(v); else out.push({ kind: "data", name: "", values: [v], tone: 0 }); }
        else out.push({ kind: v.size === 1 || v.page === 9 ? "key" : "bar", name: v.page === 9 ? String(v.use) : v.name, values: [v], tone });
    }
    for (const c of out) if (c.kind === "data") { const b = c.values.reduce((s, v) => s + v.many * v.size, 0); c.name = b % 8 ? some(b, "bit") : some(b / 8, "byte"); }
    return out;
}
/** "1 stick and 8 buttons", as far as the drawing shows it. */
export function counted(list) { const n = k => list.filter(c => c.kind === k).length; return join([n("move") ? "movement" : "", ...[[n("stick"), "stick"], [n("bar"), "bar"], [list.filter(c => c.kind === "key" && c.values[0].page === 9).length, "button"], [n("hat"), "D-pad"]].map(q => q[0] ? some(...q) : "")].filter(Boolean)) || "nothing to play with"; }

/** What a value is while nobody touches it. Sticks rest in the middle, a D-pad on a number that is none of its directions. */
export function rest(v, kind) { return kind === "hat" ? v.f.min === 0 ? v.f.max + 1 : 0 : kind === "stick" ? v.f.min + Math.ceil((v.f.max - v.f.min) / 2) : kind === "bar" && !v.f.rel ? Math.max(0, v.f.min) : 0; }
function write(out, bit, size, n) { for (let i = 0, u = n < 0 ? n + 2 ** size : n; i < size; i++, u = Math.floor(u / 2)) if (u % 2) out[bit + i >> 3] |= 1 << (bit + i & 7); }
/** The number in some bits of a report, the lowest one first. */
function take(b, bit, size, signed) { let n = 0; for (let i = size - 1; i >= 0; i--) n = n * 2 + (b[bit + i >> 3] >> (bit + i & 7) & 1); return signed && n >= 2 ** (size - 1) ? n - 2 ** size : n; }
/** What a program gets out of a report that a pad sent without looking at this label: the number of each value by its index, or null when nothing arrives.
    Windows 11 waits for as many bytes as the label promises. A longer report loses its end. */
export function arrives(q, sent) {
    if (!q || sent.length < sizeOf(q) || q.id && sent[0] !== q.id) return null; const at = new Map();
    for (const v of q.values) if (v.many === 1 && !v.spare && !v.list) at.set(v.i, take(sent, (q.id ? 8 : 0) + v.bit, v.size, v.f.min < 0)); return at;
}
/** The numbers of a report in words: "X 200, Y 50, buttons 3 and 6". */
export function reads(list, at) {
    const out = [], down = [];
    for (const c of list) for (const v of c.values) { const n = at.get(v.i) ?? rest(v, c.kind); if (v.page === 9 && c.kind === "key") { if (n) down.push(String(v.use)); } else if (c.kind !== "list" && c.kind !== "data") out.push(`${c.kind === "hat" ? "D-pad" : v.name} ${big(n, 0)}`); }
    return [...out, ...down.length ? [`${down.length > 1 ? "buttons" : "button"} ${join(down)}`] : out.length ? [] : ["no button"]].join(", ");
}
/** The bytes of a report. at: the number of a value by its index. What has none rests. */
export function send(q, list = controls(q), at = new Map()) {
    const out = new Uint8Array(sizeOf(q)), from = q.id ? 8 : 0; if (q.id) out[0] = q.id;
    for (const c of list) for (const v of c.values) write(out, from + v.bit, v.size, at.get(v.i) ?? rest(v, c.kind)); return out;
}

/* ---- parts, the label they make, and its C# ---- */

const SIDES = ["Left", "Right", "Third", "Fourth"], SPOT = { l: "Left", r: "Right", t: "Third", f: "Fourth" };
export const BITS = { stick: [8, 10, 12, 16], trigger: [8, 16] };
/** A set of parts in the address: l8 is a left stick with 8 bits, rt8 a right trigger, b8 are 8 buttons, h is a D-pad. */
export const partsTo = parts => parts.map(p => p.kind === "hat" ? "h" : p.kind === "buttons" ? "b" + p.count : p.side[0].toLowerCase() + (p.kind === "trigger" ? "t" : "") + p.bits).join(",");
export function partsFrom(text) {
    const out = [];
    for (const s of String(text).toLowerCase().split(",")) {
        const m = s.match(/^([lrtf])(t?)(\d+)$/), b = s.match(/^b(\d+)$/), p = s === "h" ? { kind: "hat" } : b ? { kind: "buttons", count: Math.min(32, Math.max(1, +b[1])) } : m ? { kind: m[2] ? "trigger" : "stick", side: SPOT[m[1]], bits: +m[3] } : null;
        if (p && (!p.bits || BITS[p.kind].includes(p.bits)) && !out.some(q => q.kind === p.kind && q.side === p.side) && fits([...out, p])) out.push(p);
    }
    return out;
}
export const partName = p => p.kind === "hat" ? "D-pad" : p.kind === "buttons" ? "Buttons" : `${p.side} ${p.kind}`;
const add = (b, p) => p.kind === "stick" ? b.stick(p.side, p.bits) : p.kind === "trigger" ? b.trigger(p.side, p.bits) : p.kind === "buttons" ? b.buttons(p.count) : b.hat();
const fits = parts => { try { build(parts); return true; } catch { return false; } };
/** The part that "+ Stick" would add, or null when HidDescriptorBuilder has no names left for it. */
export function nextPart(parts, kind) {
    if (kind === "hat" || kind === "buttons") return parts.some(p => p.kind === kind) ? null : kind === "hat" ? { kind } : { kind, count: 8 };
    return SIDES.map(side => ({ kind, side, bits: 8 })).find(p => !parts.some(q => q.kind === kind && q.side === p.side) && fits([...parts, p])) ?? null;
}
/** The label of some parts, as HidDescriptorBuilder makes it. spans: which bytes of the label and which bits of the report each part has. */
export function build(parts) {
    const b = new DescriptorBuilder().gamepad(), spans = parts.map(p => { const from = b.b.length, bit = b.bits; add(b, p); return { from, to: b.b.length, bit, bits: b.bits - bit }; });
    return { bytes: b.build(), spans };
}
const call = p => p.kind === "hat" ? ".AddHat()" : p.kind === "buttons" ? `.AddButtons(${p.count})` : `.Add${p.kind === "stick" ? "Stick" : "Trigger"}("${p.side}", ${p.bits})`;
/** The C# that makes the label of some parts, as lines. real: it also plugs the controller in and moves it. Line 2 + n belongs to part n. */
export function program(parts, real) {
    const text = ["var label = new HidDescriptorBuilder()", "    .Gamepad()", ...parts.map(p => "    " + call(p))]; text[text.length - 1] += ";";
    if (!real) return [...text, "", "byte[] bytes = label.Build();", "int size = label.InputReportByteSize;", "Console.WriteLine(Convert.ToHexString(bytes));", 'Console.WriteLine($"label:  {bytes.Length} bytes");', 'Console.WriteLine($"report: {size} bytes");'];
    const q = playReport(read(build(parts).bytes)), list = controls(q), still = q ? [...send(q, list)] : [], out = still.map(String), move = [], key = list.find(c => c.kind === "key"), x = list.find(c => c.kind === "stick" && c.values[0].size % 8 === 0 && c.values[0].bit % 8 === 0)?.values[0];
    if (x) { out[(x.bit + x.size >> 3) - 1] = "x"; move.push("    byte x = (byte)(128 + i % 100);"); }                    // the byte with the high bits of the first direction
    if (key) { const at = key.values[0].bit >> 3, on = (still[at] | 1 << (key.values[0].bit & 7)).toString(2).padStart(8, "0"); out[at] = "buttons"; move.push(`    byte buttons = 0b${on.slice(0, 4)}_${on.slice(4)};`); }
    const one = `    pad.SubmitRawReport([${out.join(", ")}]);`, rows = []; for (const t of out) { const l = rows.at(-1); if (l && l.length + t.length < 50) rows[rows.length - 1] = `${l} ${t},`; else rows.push(`        ${t},`); }
    return [...text, "", "var mine = new HMProfileBuilder()", '    .Id("my-first-pad").Name("My First Pad")', "    .Vid(0x1234).Pid(0x5678)", '    .ProductString("My First Pad")', "    .FromDescriptorBuilder(label)", "    .Build();", "", "using var hm = new HMContext();", "hm.InstallDriver();", "using var pad = hm.CreateController(mine);", "",
        "for (int i = 0; i < 1000; i++)", "{", ...move, ...(one.length <= 60 ? [one] : ["    pad.SubmitRawReport([", ...rows.slice(0, -1), rows.at(-1).slice(0, -1) + "]);"]), "    Thread.Sleep(16);", "}"];
}

/* ---- labels from somewhere else ---- */

/** The bytes in a text: pairs of digits, 0x05 in a program with its comments, one long run of digits, or a line that starts with "R: 41". */
export function bytesIn(text) {
    const t = String(text).replace(/\/\*[^]*?\*\//g, " ").replace(/(\/\/|#).*$/gm, " ").replace(/\\x/gi, " 0x"), out = [], short = w => w.length > 12 ? w.slice(0, 12) + "…" : w;
    for (const line of t.split(/\r?\n/)) for (const w of line.replace(/^\s*R:\s*\d+\s/, "").replace(/^.*?(?=\b0x)/i, "").split(/[\s,;{}()[\]=]+/).filter(Boolean)) {
        const x = w.replace(/^0x(?=[0-9a-f]{1,2}$)/i, ""); if (x !== w) { out.push(parseInt(x, 16)); continue; } if (/^0x|^(?=.*\d)\w\w$/i.test(w) && /[^0-9a-f]/i.test(w)) return { bytes: [], wrong: `“${short(w)}” is not a byte. A byte is two digits from 0 to F.` };
        if (/[^0-9a-f]/i.test(w) || w.length % 2 && !/\d/.test(w)) break; if (w.length % 2) return { bytes: [], wrong: `“${short(w)}” has an odd number of digits. A byte has two.` };          // after the first word the line explains itself
        for (let i = 0; i < w.length; i += 2) out.push(parseInt(w.slice(i, i + 2), 16));
    }
    return out.length ? { bytes: out } : { bytes: [], wrong: "No bytes found. A byte is two digits from 0 to F." };
}

/** Three labels that were read out of real devices. The pad's comes from a listing with lsusb (gist.github.com/jwiki95/86dcf36103ce799b3e262ed7b4245da6), the mouse's from the test data of hidapi,
    the Xbox controller's from the notes of xpadneo, without the 00 behind it that is no row. */
export const EXAMPLES = [
    { id: "hori-horipad-switch", name: "HORIPAD for Nintendo Switch", short: "Gamepad", label: "05010905a10115002501350045017501950e05091901290e81029502810105012507463b017504950165140939814265009501810126ff0046ff000930093109320935750895048102750895018101c0" },
    { id: "logitech-usb-optical-mouse", name: "Logitech USB Optical Mouse", short: "Mouse", label: "05010902a1010901a1000509190129031500250195087501810205010930093109381581257f750895038106c0c0" },
    { id: "xbox-one-s-bt", name: "Xbox One S Controller on Bluetooth", short: "Xbox One S", label: "05010905a10185010901a10009300931150027ffff0000950275108102c00901a10009330934150027ffff0000950275108102c005010932150026ff039501750a81021500250075069501810305010935150026ff039501750a81021500250075069501810305010939150125083500463b016614007504950181427504950115002500350045006500810305091901290a150025017501950a810215002500750695018103050109808502a10009851500250195017501810215002500750795018103c0050f09218503a102099715002501750495019102150025007504950191030970150025647508950491020950660110550e150026ff0075089501910209a7150026ff0075089501910265005500097c150026ff00750895019102c0850405060920150026ff00750895018102c0" },
];

/* ---- a state in the bits of a report ---- */

/** The two reports of the lesson Three Bytes: where each part starts, and how many bits it has. */
export const LAYOUTS = { 8: { bytes: 3, parts: [{ name: "x", bit: 0, bits: 8 }, { name: "y", bit: 8, bits: 8 }, { name: "buttons", bit: 16, bits: 8 }] }, 10: { bytes: 4, parts: [{ name: "x", bit: 0, bits: 10 }, { name: "y", bit: 10, bits: 10 }, { name: "buttons", bit: 20, bits: 8 }, { name: "spare", bit: 28, bits: 4 }] } };
export function packed(day, s) { const l = LAYOUTS[day], out = new Uint8Array(l.bytes); for (const p of l.parts) write(out, p.bit, p.bits, s[p.name] ?? 0); return out; }
export function unpacked(day, b) { return Object.fromEntries(LAYOUTS[day].parts.map(p => [p.name, take(b, p.bit, p.bits)])); }
export const downs = n => Array.from({ length: 8 }, (_, i) => i).filter(i => n >> i & 1);

/** The states to pack for a code word, always the same for the same word, in capitals or not. Without a word the lesson's own state comes first. */
export function rounds(day, code, n = 6) {
    const word = String(code ?? "").trim().toLowerCase(), r = stream(`three bytes ${day} ${word || "lesson"}`), top = 2 ** day, out = word ? [] : [day === 8 ? { x: 200, y: 50, buttons: 0x24 } : { x: 700, y: 300, buttons: 0x81 }], any = m => Math.floor(r() * m);
    while (out.length < n) { const x = any(top), y = any(top); let buttons = 0; for (let k = 2 + any(2); k; k--) buttons |= 1 << any(8); if ([x, y].every(v => v > 9 && v % 32 && v % 256 > 3) && (day === 8 || x > 255 && y > 63) && downs(buttons).length > 1) out.push({ x, y, buttons }); }      // no number that a slip would leave as it is
    return out;
}
const turned = (n, bits) => { let o = 0; for (let i = 0; i < bits; i++) o = o * 2 + (Math.floor(n / 2 ** i) & 1); return o; };
/** Compares what somebody packed with what was asked for, part by part. text is empty where it is right. */
export function judge(day, bytes, want) {
    const got = unpacked(day, bytes), turnedBytes = unpacked(day, [...bytes].reverse()), whole = { ...want, spare: 0 }, swapped = day === 10 && LAYOUTS[10].parts.every(p => turnedBytes[p.name] === whole[p.name]);
    return LAYOUTS[day].parts.map(({ name, bits }) => {
        const w = whole[name], g = got[name], ok = w === g; let text = "";
        if (!ok && name === "spare") text = "The spare bits stay 0.";
        else if (!ok && name === "buttons") { const a = downs(w), b = downs(g), miss = a.filter(k => !b.includes(k)), more = b.filter(k => !a.includes(k)); text = g === w >> 1 && !(w & 1) ? "Each button is one bit too low. They are counted from 0." : g === turned(w, 8) ? "The buttons run the wrong way. Button 0 is bit 0, at the right." : [[miss, "missing"], [more, "down by mistake"]].filter(q => q[0].length).map(([l, how]) => `${l.length === 1 ? "button" : "buttons"} ${join(l.map(String))} ${l.length === 1 ? "is" : "are"} ${how}`).join(", ").replace(/^b/, "B") + "."; }
        else if (!ok) { const d = g - w; text = g === turned(w, bits) ? `${name} runs the wrong way. Its bit 0 stands at the right.` : g === w % 256 && bits > 8 ? `${name} has lost its top bits. It is ${w - g} too small.` : `${name} is ${g}, and that is ${Math.abs(d)} too ${d < 0 ? "small" : "large"}.`; }
        return { name, want: w, got: g, ok, text: swapped && !ok ? "The bytes stand the wrong way around. The low bits come first." : text };
    });
}
