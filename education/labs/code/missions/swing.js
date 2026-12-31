/* The stick's x is the angle of a pendulum, in radians. The pendulum hangs on the stage true to scale, its angle runs over time
   under it, and the lab measures how long a swing takes and whether it grows. */

import { el, stat, button, slider, toggle, fmt, big, readNumber } from "../../lib/ui.js";
import { colors, sharpCanvas } from "../../lib/look.js";
import { Chart, fit } from "../../lib/chart.js";

const { PI, sin, cos, abs, sqrt, min, max, ceil, floor } = Math, STEP = 2 / 255, FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';        // STEP: a stick with 8 bits knows 256 places from -1 to 1

const PROGRAM = `var pad = new Pad();
double g = 9.81, length = 1.0;
double angle = 0.1, speed = 0;
double dt = 0.016;

for (double t = 0; t < 30; t += dt)
{
    double pull = -g / length * Math.Sin(angle);
    angle += speed * dt;
    speed += pull * dt;
    pad.Stick(angle, 0);
    pad.WaitUntil(t * 1000);
}
`;
/* What can't be true about a pendulum that nobody pushes. Each of the other two turns into its answer. */
const CLAIMS = [["One swing takes 2 seconds", "The theory says 2 seconds too."], ["Each swing goes farther"], ["It starts at 0.1 rad", "0.1 rad is where it is let go."]];

/* The numbers of a program. A plain one stands in its text, one that is worked out in the list of its variables. The angle changes all the time, so only the text says where it starts. */
const NAMES = { g: /^(g|gravity)$/i, length: /^(l|len|length)$/i, angle: /^(angle|theta)$/i, dt: /^(dt|step)$/i };
function numbers(text, vars = []) {
    const t = text.replace(/\/\/.*|\/\*[^]*?\*\//g, ""), plain = [...t.matchAll(/\b([a-z]\w*)\s*=\s*(-?\d*\.?\d+)\s*[,;]/gi)], o = {}, where = q => t.search(new RegExp(`\\b(${q})\\s*([+-]=|=\\s*\\1\\s*[+-])`, "i"));
    for (const k in NAMES) { const a = plain.find(m => NAMES[k].test(m[1])), b = k !== "angle" && vars.find(v => NAMES[k].test(v.name)), n = a ? +a[2] : b ? parseFloat(b.text) : 0; if (n) o[k] = n; }
    /* The loop goes around, so the one that comes next after the pull is the first. With the pull below the angle's line that is the speed. */
    const angle = where("angle|theta"), speed = where("speed|velocity|omega|v"), sine = t.search(/\bsin\s*\(/i), pull = sine < 0 ? 0 : max(t.lastIndexOf(";", sine), t.lastIndexOf("{", sine)) + 1, after = i => (i - pull + t.length) % t.length;
    if (angle > 0 && speed > 0) o.order = after(speed) < after(angle) ? "Speed first" : "Angle first"; return o;
}

/* What the stick did, cut into half swings: where it passed zero, and how far it went between two passes. */
class Track {
    pts = []; line = []; passes = []; tops = [0]; peak = 0; cut = false; #side = 0; #new = 0; #end = null;

    add(t, x) {
        const { pts, line, tops, passes } = this, a = abs(x), side = Math.sign(x) || this.#side; pts.push([t, x]); if (line.length > 1 && t - line.at(-2)[0] < 0.012) line.pop(); line.push([t, x]);
        this.peak = max(this.peak, a); if (a < 1) this.#end = null; else { this.#end ??= t; this.cut ||= t - this.#end > 0.1; }                    // it stays at the end of its way: the rest is cut off
        this.#side ||= side; if (side === this.#side) { this.#new = 0; tops[tops.length - 1] = max(tops.at(-1), a); return; }
        this.#new ||= pts.length - 1; if (a < max(0.012, 0.3 * tops.at(-1))) return;                                                                // a tremble around zero is no pass
        passes.push(this.#new); tops.push(a); this.#side = side; this.#new = 0;
    }
    /* When it passed zero: a line through all readings near it. With steps of 0.0078 the two on both sides alone can be 16 ms off. */
    when(i) {
        const p = this.pts, k = this.passes.indexOf(i), w = 0.6 * min(this.tops[k], this.tops[k + 1]), near = j => p[j] && abs(p[j][1]) < w && abs(p[j][0] - p[i][0]) < 0.5; let a = i - 1, b = i; while (near(a - 1)) a--; while (near(b + 1)) b++;
        const { slope, start } = fit(p.slice(a, b + 1)); return -start / slope;
    }
    get up() { return this.passes.filter(i => this.pts[i][1] > 0); }
}

/* n full swings, their mean time, the first top and the last. A difference of one step of the stick is none. Two values at the
   start can come within 4 ms, and the page sees the second. So the program's own start counts as the first top, if it fits. */
function measure({ track, num }) {
    const { tops, up } = track, n = max(0, up.length - 1), told = min(1, abs(num.angle ?? 0)), first = tops[0] > told / 2 && tops[0] < told + STEP ? told : tops[0], high = max(tops.at(-1), tops.at(-2) ?? 0);
    return { n, T: n ? (track.when(up.at(-1)) - track.when(up[0])) / n : null, first, high, size: abs(high - first) < 1.01 * STEP ? 100 : 100 * high / first, over: high >= 1 && track.cut };
}
const less = v => +v.toPrecision(3), percent = m => m.over ? m.first >= 1 ? null : `> ${big(floor(2.01 / m.first) * 50, 0)}` : m.size;

export const swing = {
    id: "swing", title: "Swing", file: "C04-swing.cs", sticks: ["l"], buttons: [],
    program: () => PROGRAM,
    lines: [["Gravity pulls it back", "double pull = -g / length * Math.Sin(angle);"], ["The pull changes the speed", "speed += pull * dt;"], ["The speed changes the angle", "angle += speed * dt;"], ["Send the angle", "pad.Stick(angle, 0);"], ["Wait for the clock", "pad.WaitUntil(t * 1000);"], ["A little friction", "speed -= 0.1 * speed * dt;"], ["Print time and angle", "Console.WriteLine($\"{t:F2} {angle:F3}\");"]],

    make(ctx) {
        const { setup, keep, panel } = ctx, pc = setup.pc === "1", typed = {}, runs = []; let run = null, old = null, idle = {}, two = setup.two !== "0", at = 0, fresh = false, drawn = 0, guess = null, said = false;
        const of = k => { const n = (run?.num ?? idle)[k]; return n > 0 ? n : typed[k]; }, theory = () => 2 * PI * sqrt(of("length") / of("g")), sizes = () => ({ length: of("length"), g: of("g") });

        const sT = stat(ctx.stats, "Period", { digits: 3, unit: "s", tone: "live" }), sF = stat(ctx.stats, "Theory", { digits: 3, unit: "s", tone: "cold" }), sH = stat(ctx.stats, "Largest swing", { digits: 0, unit: "%" }); sH.root.title = "The last swing in percent of the first";
        /* What the page can't read a student sets here: a program on the PC is out of sight, and some programs have no length. */
        const known = el("p", "swing-known", panel), own = [["length", "Length", 0.1, 5, "m", 1], ["g", "g", 1, 25, "m/s²", 9.81]].map(([k, name, lo, hi, unit, usual]) => { typed[k] = min(hi, max(lo, +setup[k] || usual)); return [k, slider(panel, name, { min: lo, max: hi, step: 0.01, value: typed[k], unit, slim: true }, v => { typed[k] = v; keep({ [k]: v === usual ? null : v }); set(); check(); }).root]; });
        toggle(panel, "Two runs", two, v => { two = v; keep({ two: v ? null : "0" }); redraw(); plot(); list(); }).root.title = "Keeps the last run in blue behind the new one";

        const box = el("div", "swing", ctx.stage), scene = el("div", "swing-scene", box), redraw = sharpCanvas(scene, paint), chart = new Chart(el("div", "", box), { x: { min: 0, max: 30, step: 5 }, y: { min: -0.2, max: 0.2, step: 0.2 }, label: "Angle over time" }); scene.setAttribute("role", "img"); scene.setAttribute("aria-label", "The pendulum");

        ctx.tell(pc ? "Start C04-swing.cs on this PC. The stick's x is the angle of this pendulum." : "The stick's x is the angle of this pendulum, in radians.");
        ctx.steps([
            { text: "Run it and watch for 30 seconds. How far does each swing go?", done: s => s.time > 28 },
            { text: "Nobody pushes it. What can't be true?", done: s => s.said },
            { text: "Swap two lines, so that the new speed moves the angle.", hint: "Line 9 still works with the old speed.", done: s => s.n > 3 && s.steady && s.order !== "Angle first" },
            { text: "Let it swing ten times. How close are period and theory?", hint: "One swing is there and back.", done: s => s.n > 9 && s.steady && s.close },
            { text: "Change the length. What will the period be? Type it, then run.", hint: pc ? "Set the same length on this page." : "", done: s => s.guess && s.n > 2 && s.other },
        ]);
        /* Two steps have a part of their own: a sentence to pick, a number to type. */
        const items = ctx.more.previousElementSibling.querySelectorAll("li"), part = i => el("div", "swing-part", items[i].lastChild), pick = part(1), type = part(4);
        pick.setAttribute("aria-live", "polite"); for (const [text, answer] of CLAIMS) { const b = button(pick, text, () => { if (!answer) { said = true; energy(); check(); return; } b.replaceWith(el("p", "", null, answer)); pick.querySelector("button").focus(); }, "small"); }
        { const l = el("label", "", type, "I expect "), i = el("input", "field", l); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; l.append(" s"); i.addEventListener("change", () => { const v = readNumber(i.value); guess = v > 0 ? v : null; if (guess) ctx.tell(`You expect ${fmt(guess)} s for one swing. Now run it.`); }); }

        /* The live pendulum is drawn as large as the stage allows, beside a longer one of the last runs true to scale, unless that is more than four times as long. */
        function paint(g, w, h) {
            const c = colors(), L = of("length"), far = max(L, ...runs.map(r => r.sizes.length).filter(d => d <= 4 * L)), big = min(w, h) > 330, size = big ? 15 : 12.5, r = max(10, min(20, h * 0.055)), X = w / 2, Y = 15, S = max(0, min(h - Y - r * 1.9 - 3, (X - 26) / sin(1) - r - 4)) / far, R = L * S;
            const to = (a, d = R) => [X + sin(a) * d, Y + cos(a) * d], ray = (a, from, till) => { g.beginPath(); g.moveTo(...to(a, from)); g.lineTo(...to(a, till)); g.stroke(); }, arc = (a, b, d) => { g.beginPath(); g.arc(X, Y, d, PI / 2 - b, PI / 2 - a); };
            const p = run?.track.pts ?? [], now = p.at(-1)?.[1] ?? 0, m = run && p.length ? measure(run) : null; g.lineCap = "round"; g.font = `500 ${size}px ${FONT}`; g.textBaseline = "middle"; g.textAlign = "center";

            /* The way of the weight, as far as a stick can say it, and a ruler for the length. The number at each end stands outside, or above it on a narrow stage. */
            g.strokeStyle = c.line2; g.lineWidth = 1.5; arc(-1, 1, R); g.stroke(); ray(0, 0, R); g.fillStyle = c.text2; for (let i = -10; i <= 10; i++) ray(i / 10, R, R + (i % 5 ? 4 : 9)); for (const a of [-0.5, 0.5]) g.fillText(fmt(a, 1), ...to(a, R + r + 14)); for (const a of [-1, 1]) { const out = to(a, R + r + 14), [x, y] = to(a); g.fillText(fmt(a, 0), ...abs(out[0] - X) < X - 38 ? out : [x, y - r - 11]); }
            const u = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5].find(v => far / v < 5.5) ?? 10, x = 14.5, end = Y + far * S; g.beginPath(); g.moveTo(x + 10, end); g.lineTo(x, end); g.lineTo(x, Y); for (let i = 0; i * u < far; i++) { g.moveTo(x, Y + i * u * S); g.lineTo(x + 6, Y + i * u * S); } g.stroke(); g.textAlign = "left"; g.fillText(`${less(far)} m`, x + 15, end);

            if (m) {
                /* Where it has been in the last full swing: a picture of the string twenty times a swing. */
                const T = theory(), gap = T / 20; g.fillStyle = g.strokeStyle = c.ember; g.lineWidth = 1.5; for (let i = p.length - 1; i > 0 && at - p[i][0] < T; i--) if (floor(p[i][0] / gap) !== floor(p[i - 1][0] / gap)) { g.globalAlpha = 0.42 * (1 - (at - p[i][0]) / T); ray(p[i][1], 0, R); g.beginPath(); g.arc(...to(p[i][1]), r * 0.3, 0, 7); g.fill(); } g.globalAlpha = 1;
                g.strokeStyle = c.text2; g.lineWidth = 1.5; g.setLineDash([5, 5]); for (const s of [-1, 1]) ray(s * m.first, 0, R + r + 4); g.setLineDash([]);
            }
            /* The last run at the same time. It fades when it was shorter than this one. */
            if (run && old && two && old.sizes.length <= far) { const q = old.track.line.findLast(q => q[0] <= at), d = old.sizes.length * S; if (q) { g.globalAlpha = at > old.track.line.at(-1)[0] + 0.5 ? 0.3 : 1; g.strokeStyle = c.cold; g.lineWidth = 2; ray(q[1], 0, d - r + 1); g.lineWidth = 2.5; g.beginPath(); g.arc(...to(q[1], d), r - 1, 0, 7); g.stroke(); g.globalAlpha = 1; } }

            if (abs(now) > 0.01) { const d = R * 0.55; g.fillStyle = g.strokeStyle = c.ember; g.lineWidth = 2.5; arc(min(0, now), max(0, now), d); g.stroke(); g.lineTo(X, Y); g.globalAlpha = 0.2; g.fill(); g.globalAlpha = 1; }
            g.strokeStyle = c.text; g.lineWidth = 2.5; ray(now, 0, R); const [bx, by] = to(now), glow = g.createRadialGradient(bx, by, r * 0.5, bx, by, r * 1.9); glow.addColorStop(0, "rgba(255,107,44,.4)"); glow.addColorStop(1, "rgba(255,107,44,0)"); g.fillStyle = glow; g.beginPath(); g.arc(bx, by, r * 1.9, 0, 7); g.fill();
            g.fillStyle = c.ember; g.strokeStyle = c.field; g.lineWidth = 3; g.beginPath(); g.arc(bx, by, r, 0, 7); g.stroke(); g.fill();
            g.strokeStyle = c.axis; g.lineWidth = 6; g.beginPath(); g.moveTo(X - 44, 6); g.lineTo(X + 44, 6); g.stroke(); g.fillStyle = c.axis; g.beginPath(); g.arc(X, Y, 4.5, 0, 7); g.fill();
            if (m) { g.font = `600 ${big ? 34 : min(25, w / 13)}px ${FONT}`; g.textAlign = "right"; g.textBaseline = "top"; g.fillStyle = c.emberText; g.fillText(`${fmt(now)} rad`, w - 16, 12); }
        }

        /* The angle over the whole run. The scale grows with the swing, so that the start is seen as well as the end. */
        function plot() {
            const l = run?.track.line ?? [], back = two && old ? old.track : null, to = max(1, ceil(((l.at(-1)?.[0] ?? 0) - 0.3) / 30)) * 30, from = max(0, to - 60), top = max(run?.track.peak ?? 0, back?.peak ?? 0), R = [0.2, 0.3, 0.5, 0.75].find(v => v > 1.2 * top) ?? 1, gap = to > 30 ? 10 : 5, first = run && l.length ? measure(run).first : 0;
            chart.axis({ min: from, max: to, labels: Array.from({ length: (to - from) / gap + 1 }, (_, i) => [from + i * gap, `${from + i * gap}${from + i * gap === to ? " s" : ""}`]) }, { min: -R, max: R, labels: [[-R, `\u2212${R}`], [0, "0"], [R, `${R} rad`]] });
            chart.layers = [...first ? [-first, first].map(y => ({ kind: "hline", y, color: "text2", wide: 1.5, dash: [5, 5] })) : [], ...back ? [{ kind: "line", points: back.line, color: "cold", wide: 1.75, alpha: 0.8 }] : [], { kind: "line", points: l, color: "ember", wide: 2.25 }, { kind: "dots", points: l.slice(-1), r: 4.5 }];
        }

        function set() { for (const [k, slide] of own) slide.hidden = (run?.num ?? idle)[k] > 0; known.replaceChildren("Theory: ", el("b", "", null, `2π√(${less(of("length"))} m / ${less(of("g"))} m/s²)`)); if (run) sF.set(theory()); redraw(); }
        /* A run can have done the next steps too, and each call checks off one. */
        function check() {
            const m = run?.track.pts.length ? measure(run) : { n: 0 }, hand = run?.by === "screen";
            const s = { said, time: hand ? 0 : at, n: hand ? 0 : m.n, steady: m.size === 100 && !m.over, close: abs(m.T / theory() - 1) < 0.02, order: run?.num.order, guess: run?.guess, other: abs(of("length") - 1) > 0.02 || abs(of("g") - 9.81) > 0.05 }; for (let i = 0; i < 3; i++) ctx.check(s);
        }
        function show() {
            if (!run.track.pts.length) return; const m = measure(run); sT.set(m.n < 5 && m.T ? fmt(m.T) : m.T); sH.set(m.n || run.track.passes.length ? percent(m) : null); plot(); check();
            if (run.track.cut && !run.told) { run.told = true; if (run.by !== "screen") ctx.tell("The angle is past 1 rad, and a stick can't go farther. The rest is cut off.", "bad"); }
            else if (run.guess && m.n > 2 && !run.told) { run.told = true; answer(m); }
        }
        const answer = m => ctx.tell(`You expected ${fmt(run.guess)} s. One swing takes ${fmt(m.T, 3)} s.`, abs(run.guess / m.T - 1) < 0.03 ? "good" : "");
        const energy = () => { const r = run?.track.pts.length ? run : runs[0], m = r && measure(r); if (m?.size > 105) { const k = (1 - cos(m.high)) / (1 - cos(m.first)); ctx.tell(`At ${fmt(m.high)} rad it has ${m.over ? "more than " : ""}${big(k, k < 10 ? 1 : 0)} times the energy it started with. Nobody gave it any.`); } };

        /* What the student saw, when the run is over. */
        function report(how) {
            if (how === "fail") return; const m = measure(run), a = run.by === "code" && ctx.vm?.view().find(v => NAMES.angle.test(v.name)), real = abs(parseFloat(a?.text));
            if (!run.track.pts.length) { if (how === "end") ctx.tell("The stick's x never moved. Send the angle with pad.Stick(angle, 0).", "bad"); return; }
            if (run.track.cut) ctx.tell(real > PI ? `The program's pendulum went over the top: its angle is ${fmt(real, 1)} rad. A stick stops at 1.` : "The swing went past 1 rad, and a stick stops there. The tops are cut off.", "bad");
            else if (!m.n) ctx.tell("It ended before one full swing. Let it run longer.");
            else if (run.guess) answer(m);
            else if (m.size !== 100) ctx.tell(`It started at ${fmt(m.first)} rad. After ${fmt(at, 0)} s it swings ${m.size > 100 ? "up" : "only"} to ${fmt(m.high)} rad.`);
            else { const T = theory(), d = m.T - T, near = abs(d) / T < 0.005; ctx.tell(`${near ? `After ${fmt(at, 0)} s it` : "It"} still swings to ${fmt(m.first)} rad. One swing takes ${fmt(m.T, 3)} s, ${near ? "as the theory says" : `${fmt(abs(d), 3)} s ${d > 0 ? "more" : "less"} than small swings in theory`}.`, abs(d) / T < 0.02 ? "good" : ""); }
        }

        /* The runs so far. Their names say what was different, and a student can write another one. A new row comes in front and the
           others stay, so that nobody loses the name that is being typed. */
        const card = el("div", "panel swing-runs", ctx.more); el("h2", "", card, "Your runs"); const table = el("table", "table", card), head = el("tr", "", el("thead", "", table)), body = el("tbody", "", table); for (const n of ["Name", "Period", "Largest"]) el("th", "", head, n).scope = "col";
        const store = r => { if (r.stored || r.track.up.length < 3) return; r.stored = true; runs.unshift(r); runs.splice(4); };
        function name({ by, num: { order, dt }, sizes: { length: L, g } }, first) {
            const also = [dt && dt !== 0.016 && `dt ${less(dt)}`, abs(L - 1) > 0.005 && `${less(L)} m`, abs(g - 9.81) > 0.005 && `g ${less(g)}`, abs(first - 0.1) > STEP && `${fmt(first, 1)} rad`].filter(Boolean);
            return by === "screen" ? "By hand" : [by === "real" ? "Controller" : order ?? "Program", ...also].join(", ");
        }
        function list() {
            ctx.more.hidden = !runs.length;
            for (const r of runs) {
                if (!r.row) {
                    const m = measure(r), size = percent(m), th = el("th", "", r.row = el("tr")); body.prepend(r.row); th.scope = "row"; r.field = el("input", "", th); r.field.value = name(r, m.first);
                    el("td", "", r.row, `${fmt(m.T, 3)} s`); el("td", "", r.row, size === null ? "\u2013" : `${typeof size === "number" ? big(size, 0) : size} %`);
                }
                const kind = r === run ? "now" : r === old && two ? "old" : ""; r.field.parentNode.className = kind; r.field.title = ({ now: "On the stage now. ", old: "The blue line. " }[kind] ?? "") + "Type another name"; r.field.setAttribute("aria-label", r.field.title);
            }
            while (body.children.length > runs.length) body.lastChild.remove();
        }
        const rest = () => { idle = pc ? {} : numbers(ctx.text); set(); }; queueMicrotask(() => { rest(); plot(); list(); });            // the text is not in the editor yet

        return {
            start(by) {
                if (run) { run.sizes ??= sizes(); store(run); } old = runs[0] ?? null;                      // a play by hand has no end of its own
                const num = pc || by === "real" ? {} : numbers(ctx.text); if (by === "screen") delete num.angle; run = { by, num, track: new Track(), guess: by === "screen" ? null : guess }; if (run.guess) guess = null; at = 0; fresh = false; sT.set(null); sH.set(null); set(); plot(); list();
                ctx.tell(by === "screen" ? `You swing it now. One swing of a pendulum like this takes ${fmt(theory())} s.` : "");
            },
            move(s, t) {
                if (!run || run.over || !run.track.pts.length && abs(s.lx) < 0.01) return; run.track.add(t, s.lx); at = max(at, t); fresh = true;
                if (run.track.pts.length > 1 || run.by === "screen") return; if (run.by === "code") { run.num = numbers(ctx.text, ctx.vm.view()); set(); }
                ctx.tell(abs(s.lx) > 0.03 ? `It starts at ${fmt(measure(run).first)} rad, the dashed line.${two && old ? " Blue is your last run." : " Watch how far it swings."}` : "Watch how far it swings.");
            },
            tick(t, now) {
                if (!run || run.over) return; if (run.by === "code") at = max(at, t); if (fresh || ctx.mode === "run") redraw();
                if (fresh && now - drawn > 90) { drawn = now; fresh = false; show(); }
            },
            end(how) { if (!run || run.over) return; show(); run.over = true; run.sizes = sizes(); report(how); store(run); redraw(); list(); check(); },
            edited() { if (!run) rest(); },
        };
    },
};
