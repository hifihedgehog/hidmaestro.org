// HID descriptions: the label a controller shows to Windows. This file writes them the way HIDMaestro's
// HidDescriptorBuilder does, byte for byte, reads them, and says what each part means.

export const AXES = {
  X: 0x130, Y: 0x131, Z: 0x132, Rx: 0x133, Ry: 0x134, Rz: 0x135, Slider: 0x136, Dial: 0x137, Wheel: 0x138, Hat: 0x139, Vx: 0x140, Vy: 0x141, Vz: 0x142, Vbrx: 0x143, Vbry: 0x144, Vbrz: 0x145, Vno: 0x146,
  Aileron: 0x2B0, AileronTrim: 0x2B1, AntiTorque: 0x2B2, CollectiveControl: 0x2B5, DiveBrake: 0x2B6, Elevator: 0x2B8, ElevatorTrim: 0x2B9, Rudder: 0x2BA, Throttle: 0x2BB, LandingGear: 0x2BE, ToeBrake: 0x2BF, WingFlaps: 0x2C3, Accelerator: 0x2C4, Brake: 0x2C5, Clutch: 0x2C6, Shifter: 0x2C7, Steering: 0x2C8, TurretDirection: 0x2C9, BarrelElevation: 0x2CA, DivePlane: 0x2CB, Ballast: 0x2CC, BicycleCrank: 0x2CD, HandleBars: 0x2CE, FrontBrake: 0x2CF, RearBrake: 0x2D0,
  MoveRightLeft: 0x524, MoveUpDown: 0x526,
};
const AXIS_NAME = new Map(Object.entries(AXES).map(([n, v]) => [v, n]));
export const axisName = v => AXIS_NAME.get(v) ?? '0x' + v.toString(16).toUpperCase();
export const hex = b => { let s = ''; for (const x of b) s += (x & 255).toString(16).toUpperCase().padStart(2, '0'); return s; };
export const bytesOf = s => { const t = s.replace(/0x|[^0-9a-f]/gi, ''), o = []; for (let i = 0; i + 1 < t.length; i += 2) o.push(parseInt(t.substr(i, 2), 16)); return o; };

const stop = (message, net = 'InvalidOperationException', hint = '') => { throw Object.assign(new Error(message), { net, hint }); };

/** HIDMaestro's builder in JavaScript. */
export class DescriptorBuilder {
  constructor() { this.b = []; this.open = false; this.bits = 0; this.page = -1; this.used = new Set(); }
  put(...x) { this.b.push(...x.map(v => v & 255)); return this; }
  gamepad() { return this.start(5); }
  joystick() { return this.start(4); }
  start(use) { this.put(5, 1, 9, use, 0xA1, 1); this.open = true; this.page = 1; return this; }
  free(...u) { return u.every(x => !this.used.has(x)); }
  take(...u) { u.forEach(x => this.used.add(x)); return u; }
  top(bits) { const m = 2 ** bits - 1; return bits <= 8 ? [0x26, m & 255, m >> 8 & 255] : [0x27, m & 255, m >>> 8 & 255, m >>> 16 & 255, m >>> 24 & 255]; }
  stick(name, bits = 16) {
    const left = /^(left|l)$/i.test(name), pairs = [[0x30, 0x31], [0x32, 0x35], [0x33, 0x34], [0x36, 0x37]], first = left ? pairs[0] : pairs[1], pair = this.free(...first) ? first : pairs.find(p => this.free(...p));
    if (!pair) stop('HidDescriptorBuilder.AddStick: all four paired-stick Usage slots (X+Y, Z+Rz, Rx+Ry, Slider+Dial) are already claimed. Microsoft\'s DIJOYSTATE2 has exactly 8 position-aspect axes; no additional paired-stick allocation is possible. Use AddAxis(HMAxis.*) for extra single-axis controls (rudders, throttles, brake/clutch pedals).', undefined, 'Four sticks are the most that Windows can tell apart.');
    this.take(...pair); if (this.page !== 1) { this.put(5, 1); this.page = 1; }
    this.put(0xA1, 0, 9, pair[0], 9, pair[1], 0x15, 0, ...this.top(bits), 0x95, 2, 0x75, bits, 0x81, 2, 0xC0); this.bits += bits * 2; return this;
  }
  trigger(name, bits = 8) {
    if (bits % 8) stop(`AddTrigger bits must be a multiple of 8 (got ${bits}). Non-aligned sizes introduce phantom axes in Chromium's Gamepad API. (Parameter 'bits')`, 'ArgumentException', '8 or 16 bits work.');
    const left = /^(left|l)$/i.test(name), slot = [left ? 0x33 : 0x34, 0x33, 0x34, 0x36, 0x37].find(u => this.free(u)); if (slot === undefined) stop('HidDescriptorBuilder.AddTrigger: trigger pool [Rx, Ry, Slider, Dial] is exhausted by prior AddStick/AddTrigger calls. Reduce stick count or combine triggers into a single signed axis.');
    this.take(slot); this.page = 1; this.put(5, 1, 9, slot, 0x15, 0, ...this.top(bits), 0x95, 1, 0x75, bits, 0x81, 2); this.bits += bits; return this;
  }
  axis(axis, bits = 8) {
    if (!axis) stop("HMAxis.None is not a valid axis. (Parameter 'axis')", 'ArgumentException'); if (bits % 8) stop(`AddAxis bits must be a multiple of 8 (got ${bits}). Non-aligned sizes introduce phantom axes in Chromium's Gamepad API. (Parameter 'bits')`, 'ArgumentException', '8 or 16 bits work.');
    const max = 2 ** bits - 1; this.page = axis >> 8; this.put(5, axis >> 8, 9, axis & 255, 0x15, 0, ...(max <= 127 ? [0x25, max] : max <= 65535 ? [0x26, max & 255, max >> 8] : [0x27, max & 255, max >>> 8 & 255, max >>> 16 & 255, max >>> 24 & 255]), 0x95, 1, 0x75, bits, 0x81, 2); this.bits += bits; return this;
  }
  buttons(count) { const n = count + (8 - (this.bits + count) % 8) % 8; this.page = 9; this.put(5, 9, 0x19, 1, 0x29, n, 0x15, 0, 0x25, 1, 0x95, n, 0x75, 1, 0x81, 2); this.bits += n; return this; }
  hat(positions = 8) {
    if (positions < 4) stop("Hat must declare at least 4 positions. (Parameter 'positions')", 'ArgumentOutOfRangeException'); const size = positions > 256 ? 16 : 8, max = positions - 1, deg = Math.floor((positions - 1) * 360 / positions);
    this.page = 1; this.put(5, 1, 9, 0x39, 0x15, 0, ...(max <= 127 ? [0x25, max] : [0x26, max & 255, max >> 8]), 0x35, 0, 0x46, deg & 255, deg >> 8, 0x66, 0x14, 0, 0x75, size, 0x95, 1, 0x81, 0x42, 0x45, 0, 0x65, 0); this.bits += size; return this;
  }
  raw(x) { this.put(...x); return this; }
  build() { return this.open ? [...this.b, 0xC0] : [...this.b]; }
}

// Reading

const PAGES = { 1: 'Generic Desktop', 2: 'Simulation Controls', 3: 'VR Controls', 5: 'Game Controls', 6: 'Generic Device Controls', 7: 'Keyboard', 8: 'LED', 9: 'Button', 0xC: 'Consumer', 0xD: 'Digitizer', 0xF: 'Physical Interface', 0x20: 'Sensor', 0x40: 'Medical Instrument' };
const USES = { 1: 'Pointer', 2: 'Mouse', 4: 'Joystick', 5: 'Game Pad', 6: 'Keyboard', 7: 'Keypad', 8: 'Multi-axis Controller', 0x30: 'X', 0x31: 'Y', 0x32: 'Z', 0x33: 'Rx', 0x34: 'Ry', 0x35: 'Rz', 0x36: 'Slider', 0x37: 'Dial', 0x38: 'Wheel', 0x39: 'Hat switch', 0x3D: 'Start', 0x3E: 'Select', 0x40: 'Vx', 0x41: 'Vy', 0x42: 'Vz', 0x80: 'System Control', 0x85: 'System Main Menu' };
export const pageName = p => PAGES[p] ?? (p >= 0xFF00 ? 'Vendor' : 'Page 0x' + p.toString(16).toUpperCase());
export const usageName = (p, u) => p === 1 ? USES[u] ?? `Usage 0x${u.toString(16).toUpperCase()}` : p === 9 ? u ? `Button ${u}` : 'No button' : p === 2 || p === 5 ? AXIS_NAME.get(p << 8 | u) ?? `Usage 0x${u.toString(16).toUpperCase()}` : `Usage 0x${u.toString(16).toUpperCase()}`;
const COLLECTION = ['Physical', 'Application', 'Logical', 'Report', 'Named Array', 'Usage Switch', 'Usage Modifier'];

/** Cuts a description into its items. Each one says where it starts, what it is called and what it means. */
export function itemsOf(bytes) {
  const out = []; let depth = 0, page = 0;
  for (let i = 0; i < bytes.length;) {
    const at = i, head = bytes[i++]; if (head === 0xFE) { const n = bytes[i] ?? 0; i += 2 + n; out.push({ at, bytes: bytes.slice(at, i), name: 'Long item', value: 0, depth, means: 'A long item. Controllers do not use them.' }); continue; }
    const size = (head & 3) === 3 ? 4 : head & 3; if (i + size > bytes.length) { out.push({ at, bytes: bytes.slice(at), name: 'Cut off', value: 0, depth, means: `This part needs ${size} more bytes, and the description ends here.`, bad: true }); break; }
    let u = 0; for (let k = 0; k < size; k++) u += bytes[i + k] * 2 ** (8 * k); const s = size && bytes[i + size - 1] & 0x80 ? u - 2 ** (8 * size) : u; i += size; const tag = head & 0xFC, it = { at, bytes: bytes.slice(at, i), tag, value: u, signed: s, depth };
    const set = (name, means, value) => { it.name = name; it.means = means; if (value !== undefined) it.text = value; };
    const flags = v => [v & 1 ? 'Constant' : 'Data', v & 2 ? 'Variable' : 'Array', v & 4 ? 'Relative' : 'Absolute', ...(v & 0x40 ? ['Null state'] : [])].join(', ');
    switch (tag) {
      case 0x04: page = u; set('Usage Page', `The next words come from the list "${pageName(u)}".`, pageName(u)); break;
      case 0x08: set('Usage', page === 1 && u < 0x30 ? `This is a ${usageName(page, u).toLowerCase()}.` : `The next value is called ${usageName(size > 2 ? Math.floor(u / 65536) : page, u & 0xFFFF)}.`, usageName(size > 2 ? Math.floor(u / 65536) : page, u & 0xFFFF)); it.page = size > 2 ? Math.floor(u / 65536) : page; it.use = u & 0xFFFF; break;
      case 0x18: set('Usage Minimum', `The names start with ${usageName(page, u)}.`, usageName(page, u)); break;
      case 0x28: set('Usage Maximum', `The names end with ${usageName(page, u)}.`, usageName(page, u)); break;
      case 0xA0: set('Collection', u === 1 ? 'Here one device begins.' : 'What follows belongs together.', COLLECTION[u] ?? 'Vendor'); depth++; break;
      case 0xC0: depth = Math.max(0, depth - 1); it.depth = depth; set('End Collection', 'What belongs together ends here.'); break;
      case 0x14: set('Logical Minimum', `The smallest number is ${s}.`, String(s)); break;
      case 0x24: set('Logical Maximum', `The largest number is ${s}.`, String(s)); break;
      case 0x34: set('Physical Minimum', `In real units the smallest is ${s}.`, String(s)); break;
      case 0x44: set('Physical Maximum', `In real units the largest is ${s}.`, String(s)); break;
      case 0x54: set('Unit Exponent', 'A power of ten for the unit.', String(s)); break;
      case 0x64: set('Unit', u === 0x14 ? 'The unit is degrees.' : u ? 'The unit of the values.' : 'No unit from here on.', u === 0x14 ? 'Degrees' : u ? '0x' + u.toString(16).toUpperCase() : 'None'); break;
      case 0x74: set('Report Size', `Each value takes ${u} bit${u === 1 ? '' : 's'}.`, String(u)); break;
      case 0x94: set('Report Count', `There ${u === 1 ? 'is 1 value' : `are ${u} values`} of this kind.`, String(u)); break;
      case 0x84: set('Report ID', `Reports of this kind start with the number ${u}.`, String(u)); break;
      case 0x80: set('Input', u & 1 ? 'Empty bits that fill up the byte.' : 'The device sends these values to the computer.', flags(u)); break;
      case 0x90: set('Output', 'The computer sends these values to the device.', flags(u)); break;
      case 0xB0: set('Feature', 'Settings that go both ways.', flags(u)); break;
      case 0xA4: set('Push', 'Remember the settings so far.'); break; case 0xB4: set('Pop', 'Go back to the settings remembered.'); break;
      default: set('Other', 'A part that controllers seldom use.');
    }
    out.push(it);
  }
  return out;
}

/** The fields of the first input report, in order: which bits belong to which name. */
export function fieldsOf(bytes, want = 'input') {
  let g = { page: 0, min: 0, max: 0, size: 0, count: 0, id: 0 }, uses = [], lo = null, hi = null; const stack = [], pos = new Map(), out = []; let maxUnsigned = 0;
  for (const it of itemsOf(bytes)) {
    const u = it.value, s = it.signed;
    switch (it.tag) {
      case 0x04: g = { ...g, page: u }; break; case 0x14: g = { ...g, min: s }; break; case 0x24: g = { ...g, max: s }; maxUnsigned = u; g.maxU = maxUnsigned; break; case 0x74: g = { ...g, size: u }; break; case 0x94: g = { ...g, count: u }; break; case 0x84: g = { ...g, id: u }; break;
      case 0xA4: stack.push(g); break; case 0xB4: g = stack.pop() ?? g; break;
      case 0x08: uses.push([it.page, it.use]); break; case 0x18: lo = u; break; case 0x28: hi = u; if (lo !== null) { for (let k = lo; k <= Math.min(hi, lo + 512); k++) uses.push([g.page, k]); lo = null; } break;
      case 0x80: case 0x90: case 0xB0: {
        const kind = { 0x80: 'input', 0x90: 'output', 0xB0: 'feature' }[it.tag], key = kind + g.id; let bit = pos.get(key) ?? 0; const max = g.min >= 0 && g.max < g.min ? g.maxU : g.max;
        for (let k = 0; k < g.count; k++) { const w = uses.length ? uses[Math.min(k, uses.length - 1)] : null; out.push({ kind, id: g.id, bit, size: g.size, min: g.min, max, page: w?.[0] ?? g.page, use: w?.[1] ?? 0, fill: !!(u & 1) || !w, array: !(u & 2), nothing: !!(u & 0x40), count: g.count, name: u & 1 || !w ? 'Empty' : usageName(w[0], w[1]) }); bit += g.size; }
        pos.set(key, bit); uses = []; lo = hi = null; break;
      }
      case 0xA0: case 0xC0: uses = []; lo = hi = null; break;
    }
  }
  return want ? out.filter(f => f.kind === want) : out;
}

/** What a controller with this description has: sticks, triggers, buttons, and how to read its report. */
export function layoutOf(bytes) {
  const all = fieldsOf(bytes), id = all[0]?.id ?? 0, f = all.filter(x => x.id === id), real = f.filter(x => !x.fill && !x.array), desk = real.filter(x => x.page === 1), has = u => desk.some(x => x.use === u);
  const wide = desk.some(x => (x.use === 0x32 || x.use === 0x35) && x.count >= 2), zSticks = !has(0x33) && !has(0x34) && has(0x32) && has(0x35) || wide, alone = x => x.count === 1 && x.min === 0;
  const X = [], Y = [], tr = [null, null]; let lx = null, ly = null, hat = null; const claim = (i, x) => { if (!tr[i]) tr[i] = x; else if (!tr[1 - i]) tr[1 - i] = x; };
  const still = x => { const n = f[f.indexOf(x) + 1]; return x.page === 1 && (x.use === 0x30 || x.use === 0x31) && !!n && !n.fill && n.page === 1 && n.use === x.use; };
  for (const x of real) if (x.page === 2) { if (x.use === 0xC4 || x.use === 0xBA) tr[1] ??= x; else if (x.use === 0xC5 || x.use === 0xBB) tr[0] ??= x; } else if (x.page === 1 && !still(x)) switch (x.use) {
    case 0x30: lx ??= x; break; case 0x31: ly ??= x; break; case 0x39: hat ??= x; break;
    case 0x32: alone(x) || !zSticks ? claim(0, x) : X.push(x); break; case 0x35: alone(x) || !zSticks ? claim(1, x) : Y.push(x); break;
    case 0x33: case 0x36: alone(x) ? claim(0, x) : X.push(x); break; case 0x34: case 0x37: alone(x) ? claim(1, x) : Y.push(x); break;
  }
  const key = x => x.page << 8 | x.use, sticks = []; if (lx) sticks.push([key(lx), ly ? key(ly) : 0]); for (let i = 0; i < Math.min(X.length, Y.length); i++) sticks.push([key(X[i]), key(Y[i])]);
  const buttons = real.filter(x => x.page === 9 || x.page === 0xC), axes = [...new Set(real.filter(x => AXIS_NAME.has(key(x)) && key(x) !== AXES.Hat).map(key))], bits = f.length ? Math.max(...f.map(x => x.bit + x.size)) : 0, fieldOf = new Map(real.map(x => [key(x), x]).reverse());
  const value = (r, x) => { let v = 0; for (let i = 0; i < x.size; i++) { const b = x.bit + i; if ((r[b >> 3] ?? 0) >> (b & 7) & 1) v += 2 ** i; } return x.min < 0 && v >= 2 ** (x.size - 1) ? v - 2 ** x.size : v; };
  return {
    id, fields: f, sticks, triggers: tr.filter(Boolean).map(key), buttons, hat, axes, bits, bytes: Math.ceil(bits / 8) + (id ? 1 : 0), stickBits: lx?.size ?? 0, triggerBits: tr[0]?.size ?? 0, value,
    /** What a page sees in a report: sticks from -1 to 1, triggers from 0 to 1, a bit for each button. */
    read(report) {
      const r = id ? report.slice(1) : report, part = k => { const x = fieldOf.get(k); return x ? (value(r, x) - x.min) / (x.max - x.min || 1) : 0.5; }; let b = 0; buttons.forEach((x, i) => { if (value(r, x) && i < 32) b |= 1 << i; });
      const h = hat ? value(r, hat) : null; return { sticks: sticks.map(([x, y]) => [part(x) * 2 - 1, y ? part(y) * 2 - 1 : 0]), triggers: tr.filter(Boolean).map(x => part(key(x))), buttons: b >>> 0, hat: h === null || h < hat.min || h > hat.max ? 0 : h - hat.min + 1 };
    },
  };
}
