/* A stick that has to hit a post. The page tells the program how far off it is, and the program corrects. Under the track stand the
   runs so far, each from the moment the post moved and all drawn from the same start to the same target, so that gains compare. */

import { el, stat, choice, button, fmt } from "../../lib/ui.js";
import { Chart } from "../../lib/chart.js";
import { colors, onLook, sharpCanvas } from "../../lib/look.js";

const { abs, floor, max, min, round, sign } = Math, FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
const EVERY = [20, 60, 120, 250], NEAR = 0.05, MANY = 30, SHOWN = 24, ROWS = [0, 1, 2, 3, 4, 10], SPANS = [0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20];
/* A DualShock 4 has 256 places for a stick and 255 strengths for a motor. Both posts stand 51 places from the one where a stick
   rests, so the first error is exactly 0.4, a later one 0.8, and a program can end with no error at all. */
const POSTS = [179, 77].map(k => k * 2 / 255 - 1), PUSHES = [0.3, -0.3, -0.3, 0.3];
const LOOKS = [{ color: "cold", dash: [10, 7], wide: 2.25 }, { color: "text2", dash: [1, 6.5], wide: 3.5 }, { color: "cold", dash: [15, 6, 1, 6], wide: 2.25 }];
const plain = v => String(v).replace("-", "\u2212"), unit = v => max(-1, min(1, v));

const PROGRAM = `var pad = new Pad();
double gain = 0.3;
double x = 0;

pad.Shaken += (strong, weak) =>
{
    double error = strong - weak;
    x = Math.Clamp(x + gain * error, -1, 1);
    pad.Stick(x, 0);
};

Console.WriteLine("Enter ends the program.");
Console.ReadLine();
`;

/* Names that stand above each other: where each one belongs and how much room it needs. Those that would touch share the way, and all stay between low and high. */
function apart(at, room, low, high) {
    const blocks = [], top = b => max(low, min(high - (b.ids.length - 1) * room, b.sum / b.ids.length - (b.ids.length - 1) * room / 2));
    for (const i of [...at.keys()].sort((a, b) => at[a] - at[b])) {
        blocks.push({ ids: [i], sum: at[i] });
        for (let b; blocks.length > 1 && top(b = blocks.at(-1)) < top(blocks.at(-2)) + blocks.at(-2).ids.length * room;) { blocks.pop(); const a = blocks.at(-1); a.ids.push(...b.ids); a.sum += b.sum; }
    }
    const out = []; for (const b of blocks) b.ids.forEach((id, i) => { out[id] = top(b) + i * room; }); return out;
}

export const loop = {
    id: "loop", title: "Hit the target", file: "C08-loop.cs", sticks: ["l"],
    program: () => PROGRAM,
    lines: [["Correct the place", "x = Math.Clamp(x + gain * error, -1, 1);"], ["Move the stick", "pad.Stick(x, 0);"], ["Print the error", "Console.WriteLine($\"{error:F2}\");"], ["When the error is large", "if (Math.Abs(error) > 0.1)\n{\n    \n}"]],

    make(ctx) {
        const { setup, keep } = ctx, seen = { gains: new Set(), wild: new Set(), clean: [0, 0, 0, 0], over: [9, 9, 9, 9] }, tried = v => s => [...s.gains].some(g => abs(g - v) < 0.015);
        let every = EVERY.includes(+setup.every) ? +setup.every : 60, late = [1, 2, 3].includes(+setup.late) ? +setup.late : 0;
        let post = 0, push = 0, pushes = 0, stick = 0, jump = "", runs = [], step = null, by = "", count = 0, due = true, shown = "";      // runs: the newest stands in front. step: what goes on since the post moved
        let queue = [], last = 0, armed = false, from = 0, woke = 0, source = "", stood = 0, news = null;

        const track = el("div", "loop-track", ctx.stage), paint = sharpCanvas(track, drawTrack); track.setAttribute("role", "img");
        const box = el("div", "loop-lines", ctx.stage), head = el("div", "loop-head", box); el("b", "", head, "Place over time");
        for (const [text, what] of [["Move the target", "post"], ["Push it", "push"]]) button(head, text, () => { jump = what; woke = performance.now(); if (!by || by === "screen" || ctx.mode === "pause") leap(); }, "small");
        onLook(Object.assign(() => { due = true; }, { now: () => draw() }));       // one layer has the color of the ground, so for paper all of them are made again before the chart is drawn
        const chart = new Chart(el("div", "", box), { x: { min: 0, max: 1, step: 0.2 }, y: { min: 0, max: 1, step: 1 } });
        const time = stat(ctx.stats, "Settled in", { unit: "s" }), past = stat(ctx.stats, "Overshoot", { digits: 0, unit: "%" }), used = stat(ctx.stats, "Corrections", { digits: 0 });
        const changed = () => { const { mode } = ctx; queue = []; if (mode === "run" || mode === "slow") return ctx.run(); if (mode === "pause") ctx.stop(); if (!runs.length) ask(); };
        choice(ctx.panel, "A message every, in ms", EVERY.map(v => [v, v]), every, v => { every = v; keep({ every: v === 60 ? null : v }); changed(); }); choice(ctx.panel, "Answers late by", [0, 1, 2, 3].map(v => [v, v]), late, v => { late = v; keep({ late: v || null }); changed(); });
        const card = el("div", "panel loop-left", ctx.more); el("h2", "", card, "The error after each correction"); const table = el("table", "table", card);

        const opening = () => `The stick starts at 0. The target stands at ${fmt(POSTS[post])}.`, ask = () => ctx.tell(`The program hears how far off it is, ${round(1000 / every)} times a second. How strongly should it correct?`);
        ctx.steps([
            { text: "Run it with a gain of 0.3. How much of the error is left after each correction?", hint: "Strong: go right. Weak: go left.", done: tried(0.3) },
            { text: "Set the gain to 1. What will the line look like? Say it, then run.", done: tried(1) },
            { text: "Try a gain of 2, and then 2.5.", done: s => s.wild.size > 1 },
            { text: "Which is the largest gain that does not pass the target?", done: s => s.over[0] - s.clean[0] < 0.21 },
            { text: "Let the answers come one message late and find it again. Why is it smaller now?", done: s => [1, 2, 3].some(d => s.over[d] - s.clean[d] < 0.11) },
        ]);

        /* ---- runs, and what happened in each since the post moved ---- */

        const gainOf = r => (r.about ? "\u2248 " : "") + plain(r.gain), pushed = x => unit(x + push), here = () => pushed(stick), now = () => by === "code" ? ctx.vm.now / 1e7 : (performance.now() - from) / 1000;
        const nameOf = r => (r.gain === null ? r.name : (r.late || r.every !== 60 ? "" : "gain ") + gainOf(r)) + (r.late ? `, late ${r.late}` : "") + (r.every !== 60 ? `, ${r.every} ms` : "");

        function open() {
            const hand = by === "screen"; runs = runs.filter((r, i) => (i || r.step.told || r.by === "screen") && !(hand && r.by === "screen")).slice(0, 3);
            if (runs[0]) runs[0].look ??= LOOKS.find(l => !runs.some(r => r.look === l)); runs.unshift({ name: hand ? "by hand" : `run ${++count}`, by, gain: null, every, late, look: null, steps: [], step: null });
        }
        function begin(t0, pushed = 0) { step = { t0, to: POSTS[post], pushed, asks: [], left: [], told: 0, state: "" }; set(here()); runs[0].steps.push(step); runs[0].step = step; }
        function set(p) { Object.assign(step, { from: p, at: p, size: max(0.1, abs(step.to - p)), way: step.to < p ? -1 : 1, pts: [[0, p]], over: 0, inside: abs(step.to - p) < NEAR ? 0 : null }); }

        /* The post moves right after a message, so the next one is the first that knows of it. */
        function leap() {
            const p = jump === "push" ? PUSHES[pushes++ % 4] : 0; if (p) push += p; else post = 1 - post; jump = ""; due = true;
            if (!by || !step) return; if (by === "real" && (runs[0].every !== every || runs[0].late !== late)) open(); begin(now(), p); ctx.tell(p ? `Pushed ${fmt(abs(p))} to the ${p > 0 ? "right" : "left"}.${by === "screen" ? "" : " Nobody told the program."}` : `The target moved to ${fmt(POSTS[post])}.`);
        }

        /* One message: how far off, through the two motors. The strong one says right, the weak one left. A motor goes no higher than 1, and a browser refuses more, so a larger error is told as 1. */
        function tell() {
            const x = place(), e = POSTS[post] - pushed(x), note = [step && now() - step.t0]; if (step) { step.asks.push(note); if (step.told) step.left.push(e); else step.left = [e]; }
            queue.push([e, step]); news = { went: x - stood }; stood = x; if (queue.length > late) { const [err, s] = queue.shift(), q = unit(err); ctx.rumble(max(0, q), max(0, -q)); note[1] = news.e = q; if (s && s === step) s.told++; }
            if (step) { if (runs[0].gain === null && by === "code") known(); judge(); }
            if (jump) leap();
        }
        /* Where the stick stands right now. The stage hears of it a little later. */
        const place = () => (by === "code" ? ctx.vm?.pads[0]?.seen?.sticks?.[0]?.[0] : ctx.controls.state.lx) ?? stick;
        function known() {
            const v = ctx.vm.view().find(v => v.name === "gain")?.text ?? /\bgain\s*=\s*(-?[\d.]+)/.exec(ctx.text)?.[1]; if (v !== undefined && Number.isFinite(+v)) name(+v);
        }
        function name(gain, about = false) { const r = runs[0]; Object.assign(r, { gain, about }); runs = runs.filter(q => q === r || nameOf(q) !== nameOf(r)); }
        /* The program of a real controller stands in another window. Both sides count in 255ths, so the right gain leads from message to message to every place the page saw, and of
           several that do, the roundest is taken. Up to three messages may have been on their way when the page saw the stick move, and it may have missed a place. A hand gets no gain, and
           neither does a run in which the push held the marker at an end of its track. Where the first answer came late, the run began that many messages earlier than the page took it to. */
        function measure(s) {
            if (push && s.pts.some(p => abs(p[1]) > 0.996)) return;
            const first = s.pts[0][1] - push, places = s.pts.filter(p => !p[2]).slice(1).map(([t, p]) => [t, p - push]), told = s.asks.filter(a => a[1] !== undefined);
            for (let more = 0; more < 4; more++, told.unshift(told[0])) {
                const fits = []; for (let k = -2000; k <= 4000; k++) {
                    const at = [abs(first) < 0.005 ? 0 : first]; for (const [, q] of told) at.push(unit(at.at(-1) + k / 1000 * q));
                    let i = 0; if (places.every(([t, x]) => { do i++; while (told[i - 1]?.[0] <= t && abs(at[i] - x) > 0.006); return told[i - 1]?.[0] <= t; })) fits.push(k);
                }
                if (!fits.length) continue; const [lo, hi] = [fits[0], fits.at(-1)], grain = [1000, 100, 10, 1].find(u => floor(hi / u) * u >= lo); if (hi - lo >= 100) return; name(round((lo + hi) / 2 / grain) * grain / 1000, true);
                if (more) { const d = more * every / 1000, [p0, ...rest] = s.pts; s.t0 -= d; s.pts = [p0, [d, p0[1], true], ...rest.map(([t, ...p]) => [t + d, ...p])]; if (s.inside !== null) s.inside += d; for (const a of s.asks) a[0] += d; s.left.unshift(...Array(more).fill(s.left[0])); s.told += more; } return;
            }
        }
        /* The messages stand on the program's own clock, so a run is the same on a fast and on a slow computer. Step by step each one waits for its turn. */
        function arm() {
            const m = ctx.vm; if (armed || !step) return; armed = true; last = max(m.now, last + every * 1e4);
            m.at(last, () => { armed = false; tell(); if (ctx.mode === "run") arm(); });
        }

        /* The stick stands somewhere else. The line goes from one message to the next, or from where the hand held still. */
        function moved(x, t) {
            stick = x; due = true; if (!step || step.state === "there") return;
            const s = step, p = here(), d = t - s.t0, old = s.pts.at(-1); if (p === s.at) return;
            if (d < 0.005) return set(p);                                                                  // the answer to a message from before the post moved
            const k = s.asks.findLastIndex(a => a[0] <= d), still = by === "screen" ? d - 0.02 : s.asks[k - 1]?.[0] ?? 0;
            if (still > old[0] + 0.005) s.pts.push([still, old[1], true]);
            if (d < SPANS.at(-1)) s.pts.push([d, p]); s.at = p; const over = (p - s.to) * s.way; if (over > 0.012) s.over = max(s.over, over / s.size);       // one place of the stick is 0.008
            if (abs(p - s.to) >= NEAR) s.inside = null; else s.inside ??= d;
        }

        function judge() {
            const s = step, r = runs[0], state = s.inside !== null && now() - s.t0 - s.inside >= (by === "screen" ? 0.4 : 6 * every / 1000) ? "there" : by !== "screen" && s.left.length > MANY ? "never" : ""; due = true;
            if (!state || state === s.state || s.state === "there") return;                                    // a run that settled is over, whatever the stick does at the end of the program
            s.state = state; if (by === "real" && r.gain === null) measure(s); if (state === "there") s.used = s.left.findLastIndex(e => abs(e) >= NEAR) + 1; ctx.tell(...words(s)); news = null;
            if (r.gain !== null) { const d = r.late; if (state === "there") seen.gains.add(r.gain); else if (s.over) seen.wild.add(r.gain); if (s.over) seen.over[d] = min(seen.over[d], r.gain); else if (state === "there") seen.clean[d] = max(seen.clean[d], r.gain); }
            for (let i = 0; i < 5; i++) ctx.check(seen);
        }
        function words(s) {
            const t = fmt(s.inside ?? 0), who = by === "screen" ? "You" : "It";
            if (s.state === "there") return s.pushed ? [by === "screen" ? `Back on the target ${t} s after the push.` : `Back on the target ${t} s after the push. The error was all the program needed.`, "good"] : s.over ? [`${who} went ${fmt(s.over * 100, 0)}% too far, came back and settled after ${t} s.`] : [`${who} got there in ${t} s without passing the target.`, "good"];
            const l = s.left.slice(-12), n = s.left.length - 1, lo = min(...l), hi = max(...l), end = abs(l.at(-1)), rim = s.pts.slice(-12).some(p => max(abs(p[1]), abs(p[1] - push)) > 0.99);
            if (s.pts.length < 2) return [`The program got ${n} messages, and the stick never moved.`, "bad"];
            if (lo < -NEAR && hi > NEAR) return rim && max(hi, -lo) > 1.2 * abs(s.left[0]) ? ["It never settled. The swings grew up to the rim.", "bad"] : [`It never settled. It swings between ${fmt(s.to - hi)} and ${fmt(s.to - lo)}.`, "bad"];
            const lost = end > abs(s.left[0]) + 0.02, first = s.pts.find(p => p[1] !== s.from); if (lost && (first?.[1] - s.from) * s.way < 0) return ["It went away from the target. Which way does the correction have to go?", "bad"];
            return lost ? [`It never settled. After ${n} corrections it is ${fmt(end)} off.`, "bad"] : [`After ${n} corrections it is still ${fmt(end)} off.`];
        }

        /* ---- drawing ---- */

        function drawTrack(g, w, h) {
            const c = colors(), big = h > 110, f = big ? 15 : 13, k = big ? 1.3 : 1, m = big ? 44 : 32, X = v => w / 2 + v * (w / 2 - m), y = round(h * 0.62), tall = big ? 52 : 44, a = X(here()), b = X(POSTS[post]), e = POSTS[post] - here(), right = POSTS[post] > 0;
            const text = (t, x, q, color, align = "center", weight = 600) => { g.font = `${weight} ${f}px ${FONT}`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(t, x, q); }, bead = x => { g.beginPath(); g.roundRect(x - 10 * k, y - 15 * k, 20 * k, 30 * k, 6); };
            g.fillStyle = c.line2; g.beginPath(); g.roundRect(X(-1) - 9, y - 4, X(1) - X(-1) + 18, 8, 4); g.fill(); for (const v of [-1, -0.5, 0, 0.5, 1]) { g.fillStyle = c.line2; g.fillRect(round(X(v)) - 1, y + 4, 2, 7); text(fmt(v, v % 1 ? 1 : 0), X(v), y + 21 * k, c.text2, "center", 500); }
            g.fillStyle = c.ember; g.globalAlpha = 0.45; g.fillRect(min(a, b), y - 6 * k, abs(b - a), 12 * k); g.globalAlpha = 1;
            g.fillRect(b - 2.5, y - tall, 5, tall + 5); g.beginPath(); g.arc(b, y - tall, 6 * k, 0, 7); g.fill(); text(`target ${fmt(POSTS[post])}`, b + (right ? 13 : -13) * k, y - tall, c.emberText, right ? "left" : "right");
            /* The error is named over its bar. Where the bar is too short the name stands beyond the marker, and where the stage ends, above the marker. */
            const off = abs(e) >= NEAR, name = `error ${fmt(e)}`, half = g.measureText(name).width / 2, q = abs(b - a) > 2 * half + 26 * k ? (a + b) / 2 : max(half + 6, min(w - half - 6, a - sign(e) * (half + 16 * k))), over = x => abs(q - x) < half + 12 * k;
            if (off) text(name, q, y - (over(a) || push && over(X(stick)) ? 25 : 19) * k, c.text);
            if (push) { g.strokeStyle = c.text2; g.lineWidth = 1.5; g.setLineDash([3, 3]); bead(X(stick)); g.stroke(); g.setLineDash([]); if (!off || abs(q - X(stick)) > 56 * k) text("stick", X(stick), y - 23 * k, c.text2); }
            g.fillStyle = c.text; bead(a); g.fill(); g.fillStyle = c.field; g.fillRect(a - 1, y - 8 * k, 2, 16 * k);
        }

        function draw() {
            due = false; paint(); track.setAttribute("aria-label", `The target stands at ${fmt(POSTS[post])}, the stick at ${fmt(here())}.`);
            const r = runs[0], s = r?.step, live = by && step; time.set(s?.state === "there" ? s.inside : null); past.set(s && (s.over || s.state) ? s.over * 100 : null); used.set(s && r.by !== "screen" ? s.used ?? max(0, s.left.length - 1) : null);

            /* Of an earlier run the step from the same start to the same target, or else its last one. */
            const like = q => q.steps.find(p => p.to === s.to && p.pushed === s.pushed && abs(p.from - s.from) < 0.03 && p.state) ?? q.step, lines = runs.map(q => ({ r: q, s: q === r ? s : like(q) }));
            for (const l of lines) { const e = l.r.every / 1000, t = l.s.pts.at(-1)[0]; l.end = l.r === r && live ? now() - s.t0 : l.s.state === "there" ? 1e9 : t; l.need = l.s.state === "there" ? max(l.s.inside + 7 * e, 12 * e) : min(max(l.end, 12 * e), l.r.by === "screen" ? 10 : SHOWN * e); }
            const need = max(0.6, ...lines.map(l => l.need)), far = SPANS.find(v => v >= need - 1e-9) ?? SPANS.at(-1), tick = far > 8 ? 5 : far > 4 ? 2 : far > 2 ? 1 : far > 1 ? 0.5 : far > 0.5 ? 0.2 : 0.1;
            for (const l of lines) { const { from: a, way, size, pts } = l.s, end = min(far, l.end), p = pts.filter(q => q[0] <= end).map(q => [q[0], (q[1] - a) * way / size, q[2]]); l.pts = p.at(-1)[0] < end ? [...p, [end, p.at(-1)[1], true]] : p; }
            const ys = lines.flatMap(l => l.pts.map(p => p[1])), low = min(0, ...ys), high = max(1.5, ...ys), lo = low - 0.07 * (high - low), hi = high + 0.07 * (high - low), { w, h } = chart.frame ?? { w: 380, h: 150 }, f = w > 480 ? 14 : 12, names = lines.map(l => nameOf(l.r)), side = names.length ? 28 + max(...names.map(n => n.length)) * f * 0.53 : 0;
            chart.axis({ max: far * w / (w - side), labels: Array.from({ length: round(far / tick) + 1 }, (_, i) => [i * tick, fmt(i * tick, tick < 1 ? 1 : 0) + (i === round(far / tick) ? " s" : "")]) }, { min: lo, max: hi, labels: [[-1, ""], [-0.5, ""], [0, "start"], [0.5, ""], [1, "target"], [1.5, "+50%"], [2, "+100%"], [2.5, "+150%"]].filter(q => q[0] >= lo && q[0] <= hi) });

            const px = far / (w - side), py = (hi - lo) / h, at = apart(lines.map(l => l.pts.at(-1)[1]), (f + 5) * py, lo + 0.8 * f * py, hi - 0.5 * f * py), band = NEAR / (s?.size ?? 0.4), layers = [{ kind: "band", y0: 1 - band, y1: 1 + band, color: "ember", alpha: 0.13 }, { kind: "hline", y: 1, color: "ember", wide: 1.75 }]; if (side) layers.push({ kind: "band", from: far + 3 * px, to: far * w / (w - side) + 9 * px, color: colors().field, alpha: 1 });
            lines.map((l, i) => [l, at[i], names[i], l.r === r ? { color: "text", wide: 3 } : l.r.look]).reverse().forEach(([l, y, text, look]) => { const [x] = l.pts.at(-1); layers.push({ kind: "line", points: [...l.pts, [x + 9 * px, y], [x + 21 * px, y]], ...look }, { kind: "label", at: [x + 21 * px, y], text, color: look.color, align: "left", dx: 6, dy: f * 0.6 }); });
            if (s && r.by !== "screen") layers.push({ kind: "dots", points: lines[0].pts.filter(p => !p[2]), color: "text", r: 3.75 });
            chart.layers = layers; chart.label = lines.length ? "Where the stick is, over time. " + lines.map((l, i) => `${names[i]}: ${l.s.state === "there" ? `settled after ${fmt(l.s.inside)} s, overshoot ${fmt(l.s.over * 100, 0)} percent` : l.s.state ? "never settled" : "not judged yet"}`).join(". ") + "." : "No run yet.";
            list(lines.filter(l => l.r.by !== "screen" && l.s.left.length));
        }

        function list(cols) {
            const rows = [cols.map(({ r }) => [r.gain === null ? r.name : gainOf(r), r.late && `late ${r.late}`, r.every !== 60 && `${r.every} ms`]), ...ROWS.map(n => cols.map(l => [n in l.s.left ? fmt(l.s.left[n]) : ""]))], key = JSON.stringify(rows); if (key === shown) return;
            shown = key; card.hidden = !cols.length; table.replaceChildren();
            rows.forEach((row, i) => {
                const t = el("tr", "", table), n = ROWS[i - 1]; el("th", "", t, i ? n ? `after ${n}` : "start" : "gain").scope = i ? "row" : "col";
                row.forEach(([v, ...notes], j) => { const c = el(i ? "td" : "th", cols[j].r === runs[0] ? "now" : "", t, v); for (const q of notes) if (q) el("small", "", c, q); });
            });
        }
        ask();

        return {
            start(who) {
                const t = performance.now(); if (who !== "code" && who === by && step.pts.length < 2) { step.t0 -= (t - from) / 1000; from = t; return; }       // the post moved while the hand rested
                by = who; push = pushes = 0; stick = stood = who === "real" ? stood : 0; jump = ""; news = null; armed = false; step = null; due = true; if (who === "code") { queue = []; post = 0; ctx.tell(""); return; }       // a program's run begins with its controller
                from = t; open(); const heard = who === "real" ? every * (late + 1) / 1000 : 0; begin(heard && -heard - min(0.3, max(0, t - last) / 1000)); if (heard) { const e = POSTS[post] - stick; Object.assign(step, { told: 1, left: [e], asks: Array.from({ length: late + 1 }, (_, i) => [(i + 1) * every / 1000, i < late ? undefined : e]) }); }       // a program on this PC moves because it was told
                ctx.tell(who === "screen" ? `You play. Bring the marker to ${fmt(POSTS[post])} and hold it there.` : opening());
            },
            created() { if (step) return; last = ctx.vm.now; open(); begin(now()); arm(); ctx.tell(opening()); },
            move(s, t) { woke = performance.now(); moved(s.lx, t); },
            tick(t, frame) {
                const { mode } = ctx, { id, kind } = ctx.controls.source; if (id !== source) { source = id; if (kind === "real") { by = ""; step = null; woke = frame; post = push = pushes = 0; stick = stood = place(); due = true; } }       // a program on this PC moves only when it is told
                if (mode === "run" || mode === "slow") arm(); if (mode === "slow") moved(place(), now());
                if (mode === "idle" && kind === "real" && frame - woke < 1e4 && frame - last >= every) { last = frame - last > 2 * every ? frame : last + every; tell(); } else if (mode === "idle" && by === "screen") judge();
                if (due) draw();
            },
            /* The step that ends the handler lets the time pass to the next message, so one click can bring both: how far the stick went, and what the program hears now. */
            stepped() {
                if (!step) return; arm(); moved(place(), now()); const went = news ? news.went : stick - stood, far = abs(went) > 0.005, say = [far && `The stick moved by ${fmt(went)}.`, news && (news.e === undefined ? "The message is still on its way." : `${far ? "Now the" : "The"} program hears ${fmt(news.e)}.`)].filter(Boolean); news = null; if (say.length) ctx.tell(say.join(" "));
            },
            end(how) {
                if (step && how !== "fail" && !step.state) ctx.tell(step.told ? `After ${step.told} corrections the stick was ${fmt(abs(POSTS[post] - here()))} off the target.` : how === "end" ? "The program ended before the first message came. Console.ReadLine() keeps it open." : "");
                by = ""; step = null; due = true;
            },
        };
    },
};
