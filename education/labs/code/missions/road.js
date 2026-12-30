/* A model car on a road, seen from above. Twenty times a second the page tells the program through the two motors how far off the middle the car is
   and how fast it goes. The program steers with the stick and drives with R2. There is no luck in it: the same program gives the same run, and the same
   word in the address gives the same three roads. When a run is over, its way along the road stands above those of the versions before it. */

import { el, stat, choice, button, fmt, say } from "../../lib/ui.js";
import { Chart } from "../../lib/chart.js";
import { calm, colors, onLook, sharpCanvas } from "../../lib/look.js";
import { stream } from "../../lib/practice.js";

const { abs, cos, max, min, round, sign, sin } = Math, clip = v => max(-1, min(1, v)), FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
/* Meters and seconds. The road is 1 m wide, and the hedge lets the car's middle go 0.9 m to each side. */
const LONG = 40, HALF = 0.5, HEDGE = 0.9, START = 0.4, CELL = 0.05, BEFORE = 6, AFTER = 9, DT = 0.01, EVERY = 5;
const ROADS = { 1: { name: "Easy", tight: 0.2, gap: [2, 4], swing: 0.7 }, 2: { name: "Middle", tight: 0.45, gap: [1, 2.5], swing: 0.9 }, 3: { name: "Hard", tight: 0.85, gap: [0, 1], swing: 1.1 } };

const PROGRAM = `var pad = new Pad();
double gain = 0.5;

pad.Shaken += (strong, weak) =>
{
    double off = strong * 2 - 1;
    pad.Stick(-gain * off, 0);
    pad.Triggers(0, 0.4);
};

Console.WriteLine("Enter ends the program.");
Console.ReadLine();
`;

/* ---- the road ---- */

/* A road from a word: how much it turns on each 5 cm (right is positive), and where its middle runs. A bend begins and ends gently, as real ones do. */
export function course(word, level) {
    const { tight, gap, swing } = ROADS[level], r = stream(`road ${word} ${level}`), n = round((LONG + BEFORE + AFTER) / CELL), bend = new Float64Array(n), mid = [[0, -BEFORE, 0]], bends = []; let s = 3, h = 0;
    while (s < LONG - 3) {
        let to; do to = (r() * 2 - 1) * swing; while (abs(to - h) < 0.55 * swing);                    // the direction after the bend, never far from straight ahead
        const long = 1.5 * abs(to - h) / (tight * (0.7 + 0.3 * r())); if (s + long > LONG - 1) break;
        for (let i = 0; i <= long / CELL; i++) { const u = i * CELL / long; bend[round((s + BEFORE) / CELL) + i] = 6 * u * (1 - u) * (to - h) / long; }
        bends.push([s, s + long, sign(to - h)]); h = to; s += long + gap[0] + r() * (gap[1] - gap[0]);
    }
    for (let i = 1; i < n; i++) { const [x, y, a] = mid[i - 1], b = a + bend[i - 1] * CELL; mid.push([x + CELL * sin((a + b) / 2), y + CELL * cos((a + b) / 2), b]); }
    return { bend, mid, bends };
}
const cell = s => max(0, min((LONG + BEFORE + AFTER) / CELL - 1, (s + BEFORE) / CELL));
/* Where a point of the road lies: s along it, d to the right of its middle. */
function spot({ mid }, s, d) { const k = cell(s), i = min(mid.length - 2, Math.floor(k)), p = mid[i], q = mid[i + 1], u = k - i, a = p[2] + (q[2] - p[2]) * u; return [p[0] + (q[0] - p[0]) * u + d * cos(a), p[1] + (q[1] - p[1]) * u - d * sin(a), a]; }

/* ---- the car ---- */

/* It goes 5 m/s with R2 all the way down and needs 1.2 s to follow the pedals. The wheels need 0.045 s to turn. The tires hold 4 m/s per second, so a fast car takes a bend in a wide arc.
   s, d and a belong to the rear axle: how far along the road, how far right of its middle, and how it points against the road. The page measures at the car's middle, 0.13 m farther on. */
const TOP = 5, GRASS = 1, LAG = 1.2, SERVO = 0.045, TURN = 1.5, GRIP = 4, BRAKE = 4, AHEAD = 0.13;
const newCar = () => ({ s: 0, d: START * HALF, a: 0, v: 0, wheel: 0, t: 0, on: false, over: false, beats: 0, far: 0, sum: 0, outs: 0, out: false, left: null, most: 0, line: [[0, START]], trail: [] });
const offset = c => (c.d + AHEAD * sin(c.a)) / HALF, strong = e => (128 + 127 * clip(e)) / 255;

/* A hundredth of a second. The clock starts with the car. */
function pace(c, bend, turn, gas, brake) {
    c.on ||= gas > 0.02; if (!c.on) return; const grass = abs(offset(c)) > 1, want = grass ? min(GRASS, gas * TOP) : gas * TOP, k = bend[round(cell(c.s))];
    c.v = max(0, c.v + DT * ((want - c.v) / (grass ? LAG / 3 : LAG) - BRAKE * brake)); const hold = GRIP / max(c.v, 0.01), yaw = max(-hold, min(hold, c.v * TURN * c.wheel)); c.wheel += (turn - c.wheel) * DT / SERVO;
    const ds = DT * c.v * cos(c.a) / (1 - k * c.d); c.s += ds; c.d += DT * c.v * sin(c.a); c.a += DT * yaw - k * ds; if (abs(c.d) > HEDGE) { c.d = sign(c.d) * HEDGE; c.a *= 0.8; }
    const e = abs(offset(c)); c.t += DT; c.far += ds; c.sum += e * ds; if (e > 1 && !c.out) { c.outs++; c.left = [c.s, c.v]; } c.out = e > 1;
}

/* ---- the stage ---- */

/* What tells two versions apart: the numbers a program sets for itself, and its R2. */
function numbers(text) {
    const own = [...text.matchAll(/^\s*(?:const )?(?:double|float|int|var) ([^;(]*);/gm)].flatMap(m => m[1].split(",")).map(q => /^\s*(\w+)\s*=\s*(-?[\d.]+)\s*$/.exec(q)).filter(q => q && +q[2]).slice(0, 2).map(q => `${q[1]} ${q[2]}`), gas = [...text.matchAll(/Triggers\([^,;]*,\s*([\d.]+)\)/g)], all = text.split("Triggers(").length - 1;
    if (all) own.push(gas.length === 1 && all === 1 ? `R2 ${gas[0][1]}` : "R2 varies"); return own.join(", ").replaceAll("-", "\u2212");
}
const times = n => n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;

/* The runs on the roads of each word. They stay while the page is open, so a team can go to a new word and back. */
const saved = new Map();

export const road = {
    id: "road", title: "Autopilot", file: "C14-road.cs", sticks: ["l"], buttons: ["lt", "rt"],
    program: () => PROGRAM,
    lines: [["The change since the last message", "double change = off - last;\nlast = off;"], ["Steer", "pad.Stick(-gain * off, 0);"], ["Brake with L2, drive with R2", "pad.Triggers(0, 0.4);"], ["When it is far off", "if (Math.Abs(off) > 0.5)\n{\n    \n}"], ["Print the offset", "Console.WriteLine($\"{off:F2}\");"]],

    make(ctx) {
        const { setup, keep } = ctx, word = (setup.code || "linden").toLowerCase(), seen = { runs: 0, texts: new Set(), hand: false, calm: false, hard: false };
        let level = ROADS[setup.road] ? +setup.road : 1, way = course(word, level), car = newCar(), by = "", run = null, { runs, count } = saved.get(word) ?? { runs: [], count: 0 }, due = true, lines = false;       // runs: the newest stands in front
        let armed = false, at = 0, last = 0, behind = 0, woke = 0, source = "", spoken = 0, roll = 0, code = "", size = "";

        const view = el("div", "road-view", ctx.stage), paint = sharpCanvas(view, draw), graph = el("div", "road-lines", ctx.stage), chart = new Chart(el("div", "", graph), { x: { min: 0, max: LONG, labels: [0, 10, 20, 30, 40].map(v => [v, v === LONG ? `${v} m` : `${v}`]) }, y: { min: 0, max: 1, name: "Offset" }, grid: false }); view.setAttribute("role", "img");
        const time = stat(ctx.stats, "Time", { digits: 1, unit: "s" }), mean = stat(ctx.stats, "Off the middle"), outs = stat(ctx.stats, "Off road", { digits: 0, unit: "\u00d7" });
        choice(ctx.panel, "Road", Object.entries(ROADS).map(([k, r]) => [k, r.name]), level, v => { level = +v; keep({ road: level === 1 ? null : level }); way = course(word, level); map(); rows(); if (["run", "slow"].includes(ctx.mode)) return ctx.run(); if (ctx.mode === "pause") ctx.stop(); back(); });
        const row = el("div", "road-buttons", ctx.panel), other = button(row, "", () => show(!lines), "small"); button(row, "Start again", () => back(), "small").title = "Puts the car back at the start";
        const card = el("div", "panel road-table", ctx.more), form = el("form", "road-word", card), label = el("label", "", form, "Your word"), field = el("input", "field", label), about = el("p", "quiet", card, "The same word makes the same three roads for everybody."), title = el("h2", "", card, "The versions on this road"), table = el("table", "table", card);
        Object.assign(field, { type: "text", autocomplete: "off", spellcheck: false, maxLength: 24, value: setup.code ?? "", placeholder: "none" }); el("button", "small", form, "Use it").type = "submit";
        form.addEventListener("submit", e => { e.preventDefault(); const w = field.value.trim().toLowerCase(); if (w === (setup.code ?? "").toLowerCase()) return; ctx.stop(); keep({ code: w || null }); ctx.again(true); say(w ? `Three roads for the word ${w}` : "The three roads of the start"); });

        ctx.steps([
            { text: "Run it. How far off the middle does the car swing?", hint: "0 is the middle, 1 is the edge of the road.", done: s => s.runs > 0 },
            { text: "Try other gains. Does one of them stop the swinging?", hint: "A larger one and a smaller one.", done: s => s.texts.size > 2 },
            { text: "Drive by hand. Do you steer back at the middle or before it?", hint: "The left stick steers. The car drives by itself.", done: s => s.hand },
            { text: "Let the program do that too: steer against the change of the offset as well.", hint: "double change = off - last;", done: s => s.calm },
            { text: "Stay on the hard road. How much R2 is too much there, and why?", done: s => s.hard },
        ]);

        /* ---- a run ---- */

        const ask = () => ctx.tell("The program hears how far off the middle the car is. Will it stay on the road?");
        const side = () => { const e = offset(car); return `${fmt(abs(e))} ${e < 0 ? "left" : "right"} of the middle`; };
        function begin() {
            car = newCar(); run = { by, text: by === "code" ? code : "", road: level }; behind = spoken = 0; show(false);
            ctx.tell(by === "screen" ? "You drive. The stick steers, and the car goes as if R2 were at 0.4." : `The car starts ${side()}.`);
        }
        /* The car stands at the start again. A program that still runs goes on from there. */
        function back() { woke = performance.now(); if (by && (by !== "screen" || !car.over)) begin(); else { car = newCar(); show(false); if (ctx.mode === "idle") { by = ""; ctx.over(); ask(); } } }

        /* One beat of 10 ms. Every fifth sends a message, right after the car has moved. */
        function beat(turn, gas, brake) {
            pace(car, way.bend, turn, gas, brake); due = true; if (++car.beats % EVERY) { if (car.s >= LONG) finish(); return; }
            const e = offset(car), { s, v, line } = car; if (car.on) { const [x, y] = spot(way, s, car.d), h = spot(way, s, 0)[2] + car.a; car.trail.push([x + AHEAD * sin(h), y + AHEAD * cos(h)]); line.push([s, e]); }
            if (s >= LONG) return finish(); if (by !== "screen") ctx.rumble(strong(e), v / TOP);
            const [p, q] = line.slice(-3).map(l => abs(l[1]));
            if (car.left) { const [place, speed] = car.left; car.left = null; ctx.tell(by !== "screen" && sign(turn) === sign(e) && car.outs === 1 && place < 6 ? "The car steers away from the middle. Which sign does the offset need?" : `Off the road at ${fmt(place, 1)} m. ${fast(place, speed) ? `The bend is too tight for ${fmt(speed, 1)} m/s.` : "On the grass the car is slow."}`); }
            else if (by !== "screen" && q > p && q > abs(e) && q > car.most + 0.05 && q <= 1) { car.most = q; ctx.tell(`It swings ${fmt(q)} to the ${e < 0 ? "left" : "right"}.`); }       // a swing turns back, and none was wider so far
            if (run && !car.on && car.beats === 40 * EVERY) ctx.tell("The car stands. R2 makes it drive.");
        }
        /* Whether the road turned faster, just before, than the tires can turn the car at this speed. */
        const fast = (s, v) => way.bend.slice(cell(s - 1.5), cell(s) + 1).some(k => v * v * abs(k) > GRIP);
        /* A program in the lab has the beat on its own clock, so its run is the same on every computer. Line by line it gets one message at a time. */
        function arm() {
            const m = ctx.vm; if (armed || !run || car.over) return; armed = true; at = max(m.now, at + DT * 1e7);
            m.at(at, () => { armed = false; if (!run || car.over) return; const s = m.pads[0]?.seen; beat(s?.sticks?.[0]?.[0] ?? 0, s?.triggers?.[1] ?? 0, s?.triggers?.[0] ?? 0); if (ctx.mode === "run" || car.beats % EVERY) arm(); });
        }
        /* One mouse can't steer and hold R2, so the controller on the screen drives at 0.4 by itself. */
        function hands() { const s = ctx.controls.state; return by === "screen" ? [s.lx, s.rt || (s.lt ? 0 : 0.4), s.lt] : [s.lx, s.rt, s.lt]; }

        function finish() {
            car.over = true; if (by !== "screen") ctx.rumble(0, 0); car.line.push([car.s, offset(car)]);
            const r = { ...run, t: car.t, mean: car.sum / car.far, outs: car.outs, line: car.line }, same = q => q.road === level && q.by === r.by && (r.by === "screen" || r.text && q.text === r.text), old = runs.find(same);
            r.id = old?.id ?? (r.by === "screen" ? 0 : ++count); r.name = numbers(r.text); r.title = !r.id ? "by hand" : r.name ? `${r.id}: ${r.name}` : `version ${r.id}`; runs = [r, ...runs.filter(q => !same(q))]; for (const k in ROADS) runs = runs.filter((q, i) => q.road !== +k || runs.slice(0, i).filter(p => p.road === +k).length < 4); saved.set(word, { runs, count });
            const mine = r.by === "screen", rival = mine && runs.find(q => q.road === level && q.by !== "screen"), on = !r.outs;
            ctx.tell(`${mine ? "You" : "It"} took ${fmt(r.t, 1)} s and ${on ? "stayed on the road" : `left the road ${times(r.outs)}`}. ${rival ? `Your program took ${fmt(rival.t, 1)} s.` : `On average ${mine ? "you were" : "it was"} ${fmt(r.mean)} off the middle.`}`, on ? "good" : "");
            if (mine) seen.hand = true; else { seen.runs++; seen.texts.add(r.text || r.id); seen.calm ||= on && r.mean < 0.2; seen.hard ||= on && level === 3; } for (let i = 0; i < 5; i++) ctx.check(seen); rows(); roll = calm() ? 1 : 1000; due = true;
        }

        /* ---- drawing ---- */

        let shape = null;
        /* The road in meters, once for all pictures. */
        function map() {
            const line = d => { const p = new Path2D(); for (let s = -BEFORE; s < LONG + AFTER; s += 0.1) p.lineTo(...spot(way, s, d)); return p; }, r = stream(`grass ${word} ${level}`), grass = new Path2D();
            for (let i = 0; i < 1500; i++) { const [x, y] = spot(way, r() * (LONG + BEFORE + AFTER) - BEFORE, (r() < 0.5 ? -1 : 1) * (1.2 + 2.6 * r())), q = 0.03 + 0.03 * r(); grass.moveTo(x - q, y + 0.09); grass.lineTo(x, y); grass.lineTo(x + q, y + 0.07); }
            shape = { middle: line(0), hedges: [line(-1.05), line(1.05)], grass }; due = true;
        }

        function draw(g, w, h) {
            const c = colors(), k = max(66, min(150, h / 3.9)), f = h > 420 ? 16 : 13, [mx] = spot(way, car.s + 1.1, 0), [, cy] = spot(way, car.s, 0), X = x => w / 2 + (x - mx) * k, Y = y => h * 0.7 - (y - cy) * k;
            const put = (p, color, wide, dash = [], alpha = 1) => { g.strokeStyle = color; g.lineWidth = wide; g.setLineDash(dash); g.globalAlpha = alpha; g.stroke(p); g.setLineDash([]); g.globalAlpha = 1; };
            g.lineCap = g.lineJoin = "round"; g.save(); g.setTransform(new DOMMatrix(g.getTransform()).multiply(new DOMMatrix([k, 0, 0, -k, X(0), Y(0)])));
            put(shape.grass, c.line2, 0.018); for (const q of shape.hedges) put(q, c.axis, 0.17, [0, 0.21], 0.55); put(shape.middle, c.axis, 2 * HALF + 0.05); put(shape.middle, c.line2, 2 * HALF); g.lineCap = "butt"; put(shape.middle, c.cold, 0.025, [0.3, 0.25], 0.9);
            const across = (s, draw) => { const [x, y, a] = spot(way, s, 0); g.save(); g.translate(x, y); g.rotate(-a); draw(); g.restore(); };
            across(0, () => { g.fillStyle = c.text; g.fillRect(-HALF, 0.36, 2 * HALF, 0.05); }); across(LONG, () => { for (let i = 0; i < 16; i++) { g.fillStyle = (i + (i >> 3)) % 2 ? c.ground : c.text; g.fillRect((i % 8) / 8 - HALF, (i >> 3) / 8, 1 / 8, 1 / 8); } });
            g.lineCap = "round"; if (car.trail.length) { const p = new Path2D(); for (const q of car.trail.slice(-160)) p.lineTo(...q); put(p, c.ember, 0.045, [], 0.85); }
            across(car.s, () => { g.translate(car.d, 0); g.rotate(-car.a); g.fillStyle = c.text; for (const [x, y, a] of [[-0.12, 0, 0], [0.12, 0, 0], [-0.12, 0.27, car.wheel], [0.12, 0.27, car.wheel]]) { g.save(); g.translate(x, y); g.rotate(-0.5 * a); g.fillRect(-0.025, -0.06, 0.05, 0.12); g.restore(); } g.fillStyle = c.ember; g.beginPath(); g.roundRect(-0.115, -0.12, 0.23, 0.5, 0.06); g.fill(); g.fillStyle = c.ground; g.beginPath(); g.roundRect(-0.08, 0.13, 0.16, 0.1, 0.03); g.roundRect(-0.07, -0.05, 0.14, 0.05, 0.02); g.fill(); });
            g.restore();
            const text = (t, x, y, color, align, weight = 600) => { g.font = `${weight} ${f}px ${FONT}`; g.textAlign = align; g.textBaseline = "alphabetic"; g.lineWidth = 5; g.strokeStyle = c.field; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
            for (let s = 5; s < LONG; s += 5) { const [x, y] = spot(way, s, 0.76); if (Y(y) > -9 && Y(y) < h - 4 * f) text(`${s} m`, X(x), Y(y) + 4, c.text2, "center", 500); }
            const e = offset(car); text(`offset ${fmt(e)}`, 12, h - 12 - f * 1.35, c.text, "left"); text(`strong ${fmt(strong(e))}`, 12, h - 12, c.text2, "left", 500); text(`${fmt(car.v, 1)} m/s`, w - 12, h - 12 - f * 1.35, c.text, "right"); text(`weak ${fmt(car.v / TOP)}`, w - 12, h - 12, c.text2, "right", 500);
        }

        /* The ways of the last versions under each other, each between the edges of the road. A strip is as high as its line needs, and its name has a row of its own above it. */
        function graphs() {
            const list = runs.filter(r => r.road === level), { w, h } = chart.frame ?? { w: 340, h: 198 }, row = w > 510 ? 23 : 20, spans = list.map(r => r.line.reduce(([a, b], [, e]) => [min(a, e), max(b, e)], [-1, 1])), layers = [], marks = [];
            const fit = () => (h - 4 - row * (1 + list.length)) / spans.slice(0, list.length).reduce((n, [a, b]) => n + b - a, 0); while (list.length > 1 && fit() < 9) list.pop();       // a small stage has no room for four wild ones
            const unit = fit(), room = min(...way.bends.map(([a, b]) => b - a)) / LONG * w > 34; let y = -row / unit;
            for (const [a, b, d] of way.bends) { const name = d > 0 ? "right" : "left"; layers.push({ kind: "band", from: a, to: b, color: "text2", alpha: 0.1 }, { kind: "label", at: [(a + b) / 2, y], text: room ? name : name[0].toUpperCase(), color: "text2", align: "center", dx: 0, dy: -1 }); }
            list.forEach((r, i) => {
                const [low, high] = spans[i], top = y - row / unit, o = top - high; y = o + low; marks.push([o, "0"]); if (unit > 13) marks.push([o + 1, "1"], [o - 1, "\u22121"]);
                layers.push({ kind: "band", y0: o - 1, y1: o + 1, color: "cold", alpha: 0.09 }, ...[-1, 1].map(q => ({ kind: "hline", y: o + q, color: "line", wide: 1.25 })), { kind: "hline", y: o, color: "cold", wide: 1.5, dash: [6, 6] }, { kind: "line", points: r.line.map(([s, e]) => [s, o + e]), color: i ? "text2" : "ember", wide: i ? 2 : 2.75 });
                layers.push({ kind: "label", at: [0, top], text: `${r.title}, ${fmt(r.t, 1)} s`, color: "text", align: "left", dx: 7, dy: -4 });
            });
            chart.axis({}, { min: -h / unit, max: 0, labels: marks }); chart.layers = layers; chart.label = `Offset along the road. ${list.map(r => `${r.title}, ${fmt(r.mean)} off the middle on average, ${r.outs} times off the road`).join(". ")}.`;
        }
        function show(on) { const list = runs.filter(r => r.road === level); roll = 0; lines = on && list.length > 0; view.hidden = lines; graph.hidden = !lines; other.hidden = !list.length; other.textContent = lines ? "Map" : "Lines"; other.title = lines ? "Shows the road from above" : "Shows the way of each version"; if (lines) graphs(); due = true; }
        function rows() {
            const list = runs.filter(r => r.road === level), row = (cells, tag, now) => { const t = el("tr", now ? "now" : "", table); cells.forEach((c, i) => { el(i ? tag : "th", "", t, c).scope = tag === "th" ? "col" : "row"; }); }; title.hidden = table.hidden = !list.length; about.hidden = !!list.length; table.replaceChildren(); row(["", "Time", "Off the middle", "Off road"], "th");
            list.forEach((r, i) => { row([r.id ? `${r.id}` : "You", `${fmt(r.t, 1)} s`, fmt(r.mean), `${r.outs}\u00d7`], "td", !i); if (r.name) { const t = el("tr", "road-name" + (i ? "" : " now"), table); el("th", "", t); el("td", "", t, r.name).colSpan = 3; } });
        }
        map(); rows(); show(false); ask(); onLook(() => { due = true; if (lines) graphs(); });

        return {
            start(who) { if (who !== "code" && who === by && car.on && !car.over) return; by = who; run = null; if (who === "code") { code = ctx.text; armed = false; at = 0; car = newCar(); show(false); ctx.tell(""); } else begin(); },       // a hand that rests for a while goes on with the same drive
            created() { if (by === "code" && !run) { begin(); arm(); } },
            move() { woke = performance.now(); },
            tick(t, now) {
                const { mode, controls: { source: { id, kind } } } = ctx, gone = min(100, now - last); last = now; if (mode === "idle" && id !== source) { source = id; if (kind === "real") { by = ""; run = null; car = newCar(); woke = now; show(false); } }       // a program on this PC drives after it was told
                if (mode === "run" || mode === "slow") arm();
                else if (mode === "idle" && !car.over && (by === "screen" ? run : kind === "real" && (car.on || now - woke < 1e4))) for (behind += gone; behind >= 1000 * DT && !car.over; behind -= 1000 * DT) beat(...hands());
                if (roll) { roll = max(0, roll - gone); car.s += car.v * gone / 1000; car.d *= 0.97; car.a *= 0.9; car.v *= 0.96; due = true; if (!roll) show(true); }
                if (lines && chart.frame && size !== (size = `${chart.frame.w} ${chart.frame.h}`)) graphs();
                if (due) { due = false; const { on, over } = car, r = over ? runs[0] : null; time.set(on ? r?.t ?? car.t : null); mean.set(on && car.far ? r?.mean ?? car.sum / car.far : null); outs.set(on ? car.outs : null); view.setAttribute("aria-label", `The car is ${side()}, ${fmt(max(0, car.s), 0)} m from the start.`); if (!lines) paint(); }
            },
            stepped() { arm(); if (car.beats > spoken && car.beats % EVERY === 0) { spoken = car.beats; if (!car.over) ctx.tell(`The program hears strong ${fmt(strong(offset(car)))} and weak ${fmt(car.v / TOP)}. The car is ${side()}.`); } },
            end(how) { if (run && !car.over && how !== "fail") ctx.tell(car.on ? `${how === "stop" ? "Stopped" : "The program ended"} after ${fmt(car.s, 1)} m.` : how === "end" ? "The program ended before the car could drive. Console.ReadLine() keeps it open." : ""); by = ""; run = null; },
        };
    },
};
