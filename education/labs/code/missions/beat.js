/* A drum computer that listens to four buttons. The score shows every beat next to the beat it should have been. */

import { el, stat, slider, choice, toggle, say, fmt, big } from "../../lib/ui.js";
import { colors, sharpCanvas } from "../../lib/look.js";
import { canSound } from "../../lib/sound.js";
import { glyph, NAME } from "../glyphs.js";
import { hit, wake } from "../drums.js";

const LANES = ["y", "b", "x", "a"], DRUM = { a: "Bass drum", x: "Snare", b: "Hi-hat", y: "Bell" }, FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

export const beat = {
    id: "beat", title: "Keep the beat", file: "C02-beat.cs", buttons: ["a", "b", "x", "y"], lead: 0.09,
    program: () => `var pad = new Pad();

for (int i = 0; i < 40; i++)
{
    pad.Press(Button.Cross);
    pad.Wait(100);
    pad.Release(Button.Cross);
    pad.Wait(400);
}

double tempo = 40 / pad.Time * 60;
Console.WriteLine($"{tempo:F1} beats a minute");
`,
    lines: [["Hold a button down", "pad.Press(Button.Cross);"], ["Let go", "pad.Release(Button.Cross);"], ["Wait", "pad.Wait(400);"], ["Wait for a time on the clock", "pad.WaitUntil((i + 1) * 500);"], ["Every fourth time", "if (i % 4 == 0)\n{\n    \n}"], ["Repeat", "for (int i = 0; i < 40; i++)\n{\n    \n}"]],

    make(ctx) {
        const { setup, keep } = ctx; let goal = +setup.bpm || 120, sound = setup.sound !== "0", notes = [], at = 0, over = false, lines = new Set();
        const tempo = stat(ctx.stats, "Tempo", { digits: 1, tone: "live" }), late = stat(ctx.stats, "Late by", { digits: 2, unit: "s" }), count = stat(ctx.stats, "Beats", { digits: 0 });
        slider(ctx.panel, "Goal", { min: 60, max: 180, step: 5, value: goal, unit: "a minute" }, v => { goal = v; keep({ bpm: v === 120 ? null : v }); redraw(); measure(); });
        toggle(ctx.panel, "Sound", sound && canSound(), v => { sound = v; keep({ sound: v ? null : "0" }); if (v) wake(); });
        if (sound) requestAnimationFrame(() => setTimeout(wake));          // opening the sound can hold a slow PC for a second. At the first beat it would swallow the second one
        const steps = [
            { text: "Run the program and listen. How many beats a minute do you count?", done: s => s.n >= 12 },
            { text: "Look at the dots. What happens to them, beat after beat?", hint: "The lines are where a perfect beat would be.", done: s => s.late > 0.3 },
            { text: "The loop waits 100 and 400. In place of the 400, let it wait for the clock.", deskHint: "Insert, “Wait for a time on the clock”.", done: s => s.n >= 20 && Math.abs(s.tempo - goal) < 0.4 && !s.joined },
            { text: "Play 90 beats a minute. How long is one beat?", hint: "60,000 milliseconds are a minute.", done: s => s.n >= 12 && Math.abs(s.tempo - 90) < 0.5 },
            { text: "Add a second drum on every second beat.", done: s => s.lanes > 1 },
        ]; ctx.steps(steps);
        const score = el("div", "score", ctx.stage), redraw = sharpCanvas(score, paint); ctx.tell("Four buttons are four drums. Cross is the bass drum.");
        const main = () => { const c = {}; for (const n of notes) c[n.k] = (c[n.k] ?? 0) + 1; const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; return notes.filter(n => n.k === k); };

        /* How late each beat is: the first one sets the clock. A drum alone plays one beat with each press. Next to other drums, the one that
           plays most may play half beats, or every second beat with another drum between. Then the goal tells which. */
        function measure() {
            const m = main(), first = m[0]?.t, gap = 60 / goal, n = m.length; let L = null, T = null, step = 1;
            if (n > 1) {
                const every = (m.at(-1).t - first) / (n - 1), fits = s => Math.abs(every / gap / s - 1) < 0.12;
                if (lines.size > 1 && !fits(1)) { const others = notes.filter(q => q.k !== m[0].k), between = m.slice(1).filter((q, i) => others.some(o => Math.abs(o.t - (q.t + m[i].t) / 2) < every * 0.2)).length; step = fits(2) && between > (n - 1) / 2 ? 2 : fits(0.5) ? 0.5 : fits(0.25) ? 0.25 : 1; }
                T = 60 / every * step; L = m.at(-1).t - first - (n - 1) * gap * step;
            }
            const beats = Math.round(n * step); tempo.set(T); late.set(L); count.set(beats || null); m.step = step; ctx.check({ n: beats, tempo: T ?? 0, late: L ?? 0, lanes: lines.size, joined: ctx.joined }); return { m, first, gap: gap * step, T, L };
        }

        function paint(g, w, h) {
            const c = colors(), big = w > 560, left = 34, top = 8, low = Math.round(h * 0.6), lane = (low - top) / 4, now = over ? null : at, gap = 60 / goal, first = notes[0]?.t ?? 0, span = 4.2, from = over || now === null ? Math.max(0, (notes.at(-1)?.t ?? span) - span + 0.4) : Math.max(0, now - span * 0.82), X = t => left + (t - from) / span * (w - left - 8);
            g.font = `600 12px ${FONT}`; g.textBaseline = "middle"; g.lineWidth = 1;
            g.save(); g.beginPath(); g.rect(left, 0, w - left, h); g.clip();
            for (let i = Math.floor((from - first) / gap); first + i * gap < from + span; i++) { const x = Math.round(X(first + i * gap)) + 0.5; if (x < left) continue; g.strokeStyle = i % 4 ? c.line : c.line2; g.lineWidth = i % 4 ? 1 : 2; g.beginPath(); g.moveTo(x, top); g.lineTo(x, low - 4); g.stroke(); }
            for (const n of notes) { const x = X(n.t), x2 = X(n.end ?? Math.max(n.t, at)), y = top + lane * (LANES.indexOf(n.k) + 0.5), r = Math.min(15, lane * 0.36); if (x2 < left || x > w) continue; g.fillStyle = c.ember; g.globalAlpha = 0.35; g.beginPath(); g.roundRect(x, y - r * 0.5, Math.max(2, x2 - x), r, 3); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, r * 0.62, 0, 7); g.fill(); }
            if (now !== null && notes.length) { g.strokeStyle = c.text2; g.lineWidth = 1.5; const x = Math.round(X(now)) + 0.5; g.beginPath(); g.moveTo(x, top); g.lineTo(x, low - 4); g.stroke(); }
            g.restore();
            g.strokeStyle = c.line; g.lineWidth = 1; for (let i = 1; i < 4; i++) { const y = Math.round(top + lane * i) + 0.5; g.beginPath(); g.moveTo(left, y); g.lineTo(w, y); g.stroke(); }

            /* Under the score: how late every beat came. */
            const m = main(), y0 = h - 26, H = y0 - low - 26, all = Math.max(40, m.length), st = m.step ?? 1, lates = m.map((n, i) => n.t - m[0].t - i * gap * st), most = Math.max(0.2, ...lates.map(Math.abs)), top2 = most > 0.45 ? Math.ceil(most / 0.25) * 0.25 : most > 0.2 ? 0.5 : 0.2, Y = v => y0 - Math.max(0, v) / top2 * H, XX = i => left + 14 + i / (all - 1) * (w - left - 34);
            g.fillStyle = c.text; g.font = `600 ${big ? 14 : 12.5}px ${FONT}`; g.textAlign = "left"; g.fillText("How late each beat is", 8, low + 12); g.strokeStyle = c.axis; g.lineWidth = 1.5; g.beginPath(); g.moveTo(left, y0 + 0.5); g.lineTo(w - 10, y0 + 0.5); g.stroke();
            g.font = `500 12px ${FONT}`; g.fillStyle = c.text2; g.textAlign = "right"; g.fillText(fmt(top2, top2 < 0.3 || top2 % 0.5 ? 2 : 1) + " s", w - 10, Y(top2) - 9); g.strokeStyle = c.line; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(left, Y(top2)); g.lineTo(w - 10, Y(top2)); g.stroke(); g.setLineDash([]);
            g.textAlign = "center"; for (const i of [1, 10, 20, 30, 40, 60, 80].filter(i => i <= all)) g.fillText(i, XX(i - 1), y0 + 13); g.fillStyle = c.ember; lates.forEach((v, i) => { g.beginPath(); g.arc(XX(i), Y(v), all > 60 ? 2.5 : 3.6, 0, 7); g.fill(); });
        }
        const names = el("div", "score-names", score); for (const k of LANES) { const l = el("span", "", names); l.append(glyph(k, 20)); l.title = `${NAME[k]}: ${DRUM[k]}`; }

        return {
            start(by) { notes = []; lines = new Set(); at = 0; over = false; ctx.tell(""); measure(); redraw(); if (sound) wake(); },
            press(k, t) { if (!DRUM[k]) return; notes.push({ k, t, end: null }); lines.add(k); if (sound && ctx.mode !== "pause") hit(k, ctx.by === "code" && ctx.mode === "run" ? Math.max(0, t - ctx.clock()) : 0); measure(); redraw(); },
            release(k, t) { const n = notes.findLast(q => q.k === k && q.end === null); if (n) n.end = t; },
            tick(t) { if (ctx.mode === "run") { at = t; redraw(); } else if (ctx.mode !== "idle") { at = t; } },
            end() {
                over = true; const { m, T, L } = measure(); redraw(); if (m.length < 3 || !T) return; const off = Math.abs(T - goal);
                if (ctx.joined) return ctx.tell(`${big(T, 1)} beats a minute, but a drum was hit again the moment it was let go. Two beats came as one.`);
                ctx.tell(off < 0.4 ? `${big(T, 1)} beats a minute. That is the tempo you want.` : L > 0.05 ? `${big(T, 1)} beats a minute, not ${goal}. Each beat came a little late, and in the end it was ${fmt(L, 2)} s.` : `${big(T, 1)} beats a minute. The goal is ${goal}.`, off < 0.4 ? "good" : "");
            },
        };
    },
};
