/* A controller and nothing else: try anything. */

import { el, stat, big } from "../../lib/ui.js";
import { glyph, NAME } from "../glyphs.js";

export const free = {
    id: "free", title: "Try anything", file: "mine.cs", sticks: ["l", "r"], buttons: Object.keys(NAME),
    program: () => `var pad = new Pad();\n\npad.Tap(Button.Cross);\npad.Stick(0.5, 0.5);\npad.Wait(500);\nConsole.WriteLine("Hello, controller");\n`,
    lines: [["Press a button and let go", "pad.Tap(Button.Cross);"], ["Move the stick", "pad.Stick(0.5, 0);"], ["Wait", "pad.Wait(100);"], ["Repeat four times", "for (int i = 0; i < 4; i++)\n{\n    \n}"], ["Only if", "if (true)\n{\n    \n}"], ["Print a line", "Console.WriteLine(\"hello\");"], ["Other sticks and triggers", "pad.Triggers(0, 1);"]],
    make(ctx) {
        const sx = stat(ctx.stats, "x"), sy = stat(ctx.stats, "y"), n = stat(ctx.stats, "Presses", { digits: 0, tone: "live" }), log = el("div", "tape", ctx.stage); let count = 0, down = {};
        ctx.tell("Everything the controller does stands here, the newest on top.");
        ctx.steps([{ text: "Run the program. What does each line do?", done: s => s.runs > 0 }, { text: "Change a number and predict what happens.", done: s => s.runs > 1 }, { text: "Repeat something with a loop." }]);
        const line = (k, t) => { const r = el("div", "tape-row"); el("small", "", r, t.toFixed(2) + " s"); r.append(glyph(k, 26)); el("b", "", r, NAME[k] ?? k); const d = el("span", "", r, "down"); log.prepend(r); while (log.childElementCount > 60) log.lastChild.remove(); down[k] = { d, t }; };
        return {
            start() { count = 0; n.set(0); log.replaceChildren(); ctx.check({ runs: ctx.runs }); },
            press(k, t) { if (!NAME[k]) return; n.set(++count); line(k, t); }, release(k, t) { const q = down[k]; if (q) q.d.textContent = `for ${big((t - q.t) * 1000, 0)} ms`; delete down[k]; },
            move(s) { sx.set(s.lx); sy.set(s.ly); },
        };
    },
};
