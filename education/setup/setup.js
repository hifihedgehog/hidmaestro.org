/* The check on the setup page. The program Check.cs plays a controller, this page counts what arrives, shakes the
   controller and waits for the answer. The steps, the lists and the links stand in the page without this file. */

import { Controls } from "/education/labs/lib/input.js";
import { Pad } from "/education/labs/lib/pad.js";

const $ = q => document.querySelector(q), box = $("#check"), now = $("#pcNow"), next = $("#pcNext");
const rows = Object.fromEntries([...document.querySelectorAll("#pcList li")].map(li => [li.dataset.part, li]));
const NAMES = ["a", "b", "x", "y", "up", "down", "left", "right", "lb", "rb", "lt", "rt", "ls", "rs", "back", "start"], PARTS = 8;
const DS4 = /054c.*09cc/i, XBOX = /xinput/i, SEEN = "This PC is ready.";

const controls = new Controls();
let pad = new Pad($("#pcPad"), controls, { look: "ds4", play: false });
const dress = look => { if (pad.look !== look) { pad.remove(); pad = new Pad($("#pcPad"), controls, { look, play: false }); } };

/* What has arrived so far, for one run of the program. */
let got = null, asked = 0, done = false;
const fresh = (buttons = []) => ({ buttons: new Set(buttons), l: new Set(), r: new Set(), lt: false, rt: false, shook: false });
const tell = t => { if (now.textContent !== t) now.textContent = t; };
const row = (part, text, ok) => { const li = rows[part], b = li.querySelector("b"); if (b.textContent !== text) b.textContent = text; li.classList.toggle("ok", ok); };

function show() {
    const n = got ? got.buttons.size : 0, s = got ? (got.l.size === PARTS) + (got.r.size === PARTS) : 0, t = got ? got.lt + got.rt : 0;
    row("pad", got ? kind : "", !!got);
    row("buttons", got ? `${n} of 16` : "", n === 16);
    row("sticks", got ? `${s} of 2` : "", s === 2);
    row("triggers", got ? `${t} of 2` : "", t === 2);
    row("shake", done && got.shook ? "yes" : "", done && got.shook);
    return n === 16 && s === 2 && t === 2;
}

/* The program's controller is a DualShock 4 that has just arrived. In Windows Sandbox it is an Xbox controller. A person
   may have one of those beside the PC, so that one has to press five of the program's buttons first, in the program's
   order and at its pace. The program's controller keeps the lead, whatever else is plugged in. */
let mine = null, kind = "DualShock 4", known = new Set(), heard = [], other = 0;
function begin(source, what, buttons) {
    mine = source.id; kind = what; got = fresh(buttons); done = false; asked = 0; next.hidden = true; box.dataset.state = "run"; dress(what === "DualShock 4" ? "ds4" : "xbox"); show();
    tell("There it is. Now the buttons."); controls.choose(mine);
}
function look(source) {
    const real = controls.sources.filter(s => s.kind === "real"), all = real.filter(s => DS4.test(s.raw)), here = all.find(s => !known.has(s.id));
    known = new Set(all.map(s => s.id));
    if (here) { begin(here, "DualShock 4"); return; }
    if (mine && !real.some(s => s.id === mine)) {
        mine = null;
        if (!done) { box.dataset.state = "wait"; got = null; show(); tell("The controller left before the end. Type the line again."); }
    } else if (!mine && !done && source.kind === "real") {
        clearTimeout(other); other = setTimeout(() => { if (!mine && !done) tell(`${source.name} is here too. The check waits for the controller of the program.`); }, 1200);
    }
}
controls.on("source", look);

/* The buttons of an Xbox controller, until five of them are the program's. The program presses one every 0.16 seconds. A
   slow PC may miss a press. Then the next one comes later by as much as the missing one took. */
function hello(k, time) {
    if (heard.length && time - heard.at(-1).time > 600) heard = [];
    heard.push({ k, i: NAMES.indexOf(k), time });
    const five = heard.slice(-5), paced = five.every((p, n) => { const q = five[n - 1], steps = q && p.i - q.i, ms = q && p.time - q.time; return !q || steps > 0 && ms > steps * 90 && ms < steps * 330; });
    if (five.length === 5 && paced) { const buttons = heard.map(p => p.k); heard = []; begin(controls.source, "Xbox controller", buttons); }
}

/* The library reads the controller with each picture that the browser draws. A press lasts 0.08 seconds, and a slow PC draws
   more seldom than that, so this page reads it on a timer as well. */
controls.every(4, () => {});

controls.on("press", (k, time) => {
    if (!mine && controls.source.kind === "real" && XBOX.test(controls.source.raw)) { hello(k, time); return; }
    if (!got || done || controls.source.id !== mine) return;
    if (asked && k === "a" && time - asked < 4000) { got.shook = true; finish(SEEN); return; }
    if (NAMES.includes(k)) got.buttons.add(k);
    if (got.buttons.size === 16) tell("Now the sticks.");
    show();
});

const turn = (set, x, y) => { if (Math.hypot(x, y) > 0.7) set.add(Math.round(Math.atan2(y, x) / (2 * Math.PI) * PARTS + PARTS) % PARTS); };
controls.on("state", s => {
    if (!got || done || s.source !== mine) return;
    turn(got.l, s.lx, s.ly); turn(got.r, s.rx, s.ry);
    if (s.lt > 0.9) got.lt = true;
    if (s.rt > 0.9) got.rt = true;
    if (show() && !asked && Math.hypot(s.lx, s.ly) < 0.2 && Math.hypot(s.rx, s.ry) < 0.2) shake();
});

/* The program waits ten seconds for this. A second and a third time, in case the first one came too early. */
async function shake() {
    tell("Now the page shakes it.");
    for (let i = 0; i < 6 && got && !done; i++) {
        asked = performance.now();
        if (!await controls.rumble({ strong: 0.8, weak: 0.4, ms: 300 })) { finish("This PC is ready. Only the shake is missing, and this browser has none. Edge and Chrome do."); return; }
        await new Promise(yes => setTimeout(yes, 1300));
    }
    if (got && !done) tell("The page shook it, and no answer came. Type the line again.");
}

function finish(text) { done = true; box.dataset.state = "done"; show(); tell(text); next.hidden = false; }
show(); look(controls.source);

/* ── The small helpers of the page ────────────────────────────────── */

if (navigator.clipboard) for (const b of document.querySelectorAll(".pu-copy")) {
    b.hidden = false; const first = b.firstChild; let back = 0;
    b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(b.dataset.copy); first.textContent = "Copied"; } catch { first.textContent = "Ctrl+C"; getSelection().selectAllChildren(b.previousElementSibling); }
        clearTimeout(back); back = setTimeout(() => { first.textContent = "Copy"; }, 1600);
    });
}

/* "Print this list" prints the list for the IT department and nothing else. */
const print = $("#piPrint"), only = on => document.documentElement.classList.toggle("only-it", on);
print.parentElement.hidden = false;
print.addEventListener("click", () => { only(true); window.print(); });
addEventListener("afterprint", () => only(false));
