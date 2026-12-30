/* The stick draws. Its place is a point (x, y), and beside the plane both numbers run over time. */

import { el, stat, choice, say, fmt } from "../../lib/ui.js";
import { Plane } from "../../lib/plane.js";
import { Chart } from "../../lib/chart.js";

const { cos, sin, PI, hypot, abs, max, min } = Math, TURN = 2 * PI;
const FIGURES = {
    circle: ["Circle", t => [0.8 * cos(t), 0.8 * sin(t)]], half: ["Half as large", t => [0.4 * cos(t), 0.4 * sin(t)]], ellipse: ["Ellipse", t => [0.8 * cos(t), 0.4 * sin(t)]],
    eight: ["Figure eight", t => [0.8 * cos(t), 0.8 * sin(2 * t)]], knot: ["Knot", t => [0.8 * sin(3 * t), 0.8 * sin(2 * t)]], rose: ["Three petals", t => [0.8 * cos(3 * t) * cos(t), 0.8 * cos(3 * t) * sin(t)]],
};
const path = (f, n = 360) => Array.from({ length: n }, (_, i) => f(i / n * TURN));
/* Both ways: how much of the figure the pen passed, and how much of the pen's way lies on the figure. */
function match(points, figure) {
    if (points.length < 8) return 0; const near = (p, l) => l.some(q => hypot(p[0] - q[0], p[1] - q[1]) < 0.045), a = figure.filter(p => near(p, points)).length / figure.length, b = points.filter(p => near(p, figure)).length / points.length; return min(a, b);
}
/* The pen's way with points in between, so that a coarse step still passes the figure. */
const dense = pts => pts.flatMap((p, i) => { const q = pts[i + 1]; if (!q) return [p]; const n = max(1, Math.ceil(hypot(q[0] - p[0], q[1] - p[1]) / 0.03)); return n > 20 ? [p] : Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); });

const CIRCLE = `var pad = new Pad();

for (double t = 0; t < 2 * Math.PI; t += 0.05)
{
    double x = 0.8 * Math.Cos(t);
    double y = 0.8 * Math.Sin(t);
    pad.Stick(x, y);
    pad.Wait(10);
}
`;
const TORN = `var pad = new Pad();
double x = 0.8, y = 0;

var worker = new Thread(() =>
{
    for (double t = 0; t < 200; t += 0.7)
    {
        x = 0.8 * Math.Cos(t);
        Thread.Sleep(1);
        y = 0.8 * Math.Sin(t);
        Thread.Sleep(1);
    }
});
worker.Start();

while (worker.IsAlive)
{
    pad.Stick(x, y);
    Thread.Sleep(1);
}
`;

export const draw = {
    id: "draw", title: "Draw with the stick", file: "C03-draw.cs", sticks: ["l"], fileOf: s => s.ring === "1" ? "C12-torn.cs" : "C03-draw.cs",
    program: s => s.ring === "1" ? TORN : CIRCLE,
    lines: [["Move the stick", "pad.Stick(x, y);"], ["Wait", "pad.Wait(10);"], ["Cosine", "double x = 0.8 * Math.Cos(t);"], ["Sine", "double y = 0.8 * Math.Sin(t);"], ["Print x and y", "Console.WriteLine($\"{x:F2} {y:F2}\");"]],

    make(ctx) {
        const { setup, keep } = ctx, ring = setup.ring === "1", st = { runs: 0, n: 0, half: false, top: false, ellipse: false, eight: false, torn: 0, sound: false };
        let pts = [], figure = setup.figure || (ring ? "circle" : ""), over = true, off = 0, cut = 0;
        const box = el("div", "drawing", ctx.stage), p = new Plane(el("div", "", box), { step: 0.5, minor: 0.1, label: "The way of the stick", trail: 40 }), strips = el("div", "strips", box);
        const axis = { min: 0, max: 2, step: 0.5, digits: 1, name: "seconds" }, high = { min: -1, max: 1, labels: Array.from({ length: 11 }, (_, i) => [i / 5 - 1, i % 5 ? "" : fmt(i / 5 - 1, 0)]) };             // a line for every 0.2, so that 0.8 can be read
        const cx = new Chart(el("div", "", strips), { x: { ...axis, name: "" }, y: { ...high, name: "x" }, label: "x over time" }), cy = new Chart(el("div", "", strips), { x: axis, y: { ...high, name: "y" }, label: "y over time" });
        const sx = stat(ctx.stats, "x", { tone: "live" }), sy = stat(ctx.stats, "y", { tone: "live" }), sd = stat(ctx.stats, ring ? "Torn dots" : figure ? "Match" : "Distance", ring ? { digits: 0 } : figure ? { digits: 0, unit: "%" } : {});
        if (!ring) choice(ctx.panel, "Show a figure to trace", [["", "None"], ["circle", "Circle"], ["ellipse", "Ellipse"], ["eight", "Eight"], ["knot", "Knot"], ["rose", "Petals"]], figure, v => { keep({ figure: v }); ctx.again(true); }).root.classList.add("small");
        const line = figure && FIGURES[figure] && path(FIGURES[figure][1]);

        ctx.tell(ring ? "Two threads share x and y. Every dot should lie on the ring." : figure ? `Trace the ${FIGURES[figure][0].toLowerCase()}. What do x and y have to do?` : "The stick is a pen. x goes right, y goes up.");
        ctx.steps(ring ? [
            { text: "Run the program. How many dots lie off the ring?", done: s => s.runs > 0 && s.torn > 5 },
            { desk: true, text: "Step through it. Between which two lines does a wrong pair come up?", hint: "The variables under the program show x and y.", done: s => s.stepped > 5 },
            { text: "Put a lock around the two writes and one around the read. Count again.", hint: "object door = new(); and then lock (door) { ... }", done: s => s.sound },
            { text: "Take out the locks and swap one array with both numbers. Does that work too? Why?" },
        ] : [
            { text: "Run the program. Where does the point start, and which way does it go?", done: s => s.runs > 0 },
            { text: "Draw a circle half as large.", done: s => s.half },
            { text: "Start at the top and go clockwise.", hint: "Which of the two is 1 at the start, and which is 0?", done: s => s.top },
            { text: "Draw an ellipse, twice as wide as it is high.", done: s => s.ellipse },
            { text: "Let y go twice as fast as x. Predict the figure first.", done: s => s.eight },
        ]);

        function show() {
            const s = []; if (ring) s.push({ kind: "circle", r: 0.8, color: "cold", wide: 2, dash: true }); else if (line) s.push({ kind: "polygon", points: line, color: "cold", wide: 6, alpha: 0.5 });
            if (ring) { const bad = pts.filter(q => abs(hypot(q[0], q[1]) - 0.8) > 0.03); s.push({ kind: "dots", points: pts.filter(q => abs(hypot(q[0], q[1]) - 0.8) <= 0.03), color: "cold", r: 3 }, { kind: "dots", points: bad, color: "ember", r: 4.5 }); }
            else if (pts.length > 1) s.push({ kind: "polygon", points: pts, open: true, color: "ember", wide: 3 });
            p.shapes = s; const end = pts.at(-1)?.[2] ?? 2, from = ring ? max(0, end - 2) : 0, far = max(2, end), step = far > 12 ? 5 : far > 5 ? 2 : far > 2.2 ? 1 : 0.5;
            for (const [c, i] of [[cx, 0], [cy, 1]]) { c.axis({ min: from, max: ring ? from + 2 : far, step: ring ? 1 : step, digits: step < 1 ? 1 : 0 }); c.layers = [{ kind: "line", points: pts.filter(q => q[2] >= from).map(q => [q[2], q[i]]), color: "ember", wide: 2.25 }]; }
        }
        let due = false; show();
        const live = { trail: pts };
        return Object.assign(live, {
            start(by) { pts = []; off = 0; cut = 0; over = false; st.runs++; st.torn = 0; p.clear(); p.point = null; if (by !== "screen") ctx.tell(""); show(); ctx.check(st); },
            move(s, t) {
                sx.set(s.lx); sy.set(s.ly); p.point = [s.lx, s.ly]; if (!pts.length && hypot(s.lx, s.ly) < 0.03) return; const l = pts.at(-1); if (l && l[0] === s.lx && l[1] === s.ly) return;
                pts.push([s.lx, s.ly, t]); if (pts.length > 6000) pts.splice(0, 1000); if (abs(s.lx) >= 1 || abs(s.ly) >= 1) cut++; const d = hypot(s.lx, s.ly);
                if (ring) { if (abs(d - 0.8) > 0.03) { off++; st.torn = off; } sd.set(off); } else if (!line) sd.set(d); due = true;
            },
            tick() { if (due) { due = false; show(); if (ring) ctx.check(st); } },
            stepped() { st.stepped = (st.stepped ?? 0) + 1; ctx.check(st); },
            end(how) {
                over = true; show(); if (how === "stop" || how === "fail" || pts.length < 8) return;
                if (ring) { st.sound = off === 0 && pts.length > 100; st.torn = off; ctx.tell(off ? `${off} of ${pts.length} dots lie off the ring. They have the x of one point and the y of another.` : `All ${pts.length} dots lie on the ring.`, off ? "bad" : "good"); ctx.check(st); return; }
                const way = dense(pts), hit = f => match(way, path(FIGURES[f][1])), a = pts[0], b = pts[Math.min(6, pts.length - 1)], X = max(...pts.map(q => abs(q[0]))), Y = max(...pts.map(q => abs(q[1])));
                st.half ||= hit("half") > 0.95; st.top ||= hypot(a[0], a[1] - Y) < 0.08 && Y > 0.2 && b[0] > a[0] + 0.02 && match(way, path(t => [X * cos(t), Y * sin(t)])) > 0.95; st.ellipse ||= abs(X / Y - 2) < 0.12 && match(way, path(t => [X * cos(t), Y * sin(t)])) > 0.95; st.eight ||= X > 0.2 && match(way, path(t => [X * cos(t), Y * sin(2 * t)])) > 0.95;
                if (line) { const m = match(way, line); sd.set(m * 100); ctx.tell(m > 0.97 ? "That is the figure." : `${fmt(m * 100, 0)}% of it fits. Where does your line leave the blue one?`, m > 0.97 ? "good" : ""); }
                else if (cut > 6) ctx.tell("A stick can't go past 1. What is farther out was cut off at the edge.", "bad");
                else ctx.tell(`${pts.length} points in ${fmt(pts.at(-1)[2] - pts[0][2], 2)} s, from (${fmt(a[0])}, ${fmt(a[1])}) to (${fmt(pts.at(-1)[0])}, ${fmt(pts.at(-1)[1])}).`);
                ctx.check(st);
            },
        });
    },
};
