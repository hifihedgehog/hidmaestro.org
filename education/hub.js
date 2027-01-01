/* The start page of the lessons: its program and the picker of the labs. Run does the lines of the program one after another,
   and the controller does what they say. The words, the links and the first pictures stand in the page without this file. */

const $ = q => document.querySelector(q), art = $("#ghArt"), box = $("#ghCode"), say = $("#ghSay"), link = $("#ghOpen"), canvas = art.querySelector("canvas");
const picks = [...box.querySelectorAll("select")], lines = [...box.querySelectorAll("li")], calm = matchMedia("(prefers-reduced-motion: reduce)");

/* The middle of each button in the picture, in percent of its width and height. */
const AT = { Up: [29, 42.15], Down: [29.21, 53.93], Left: [25.5, 48.07], Right: [32.71, 48.15], Cross: [70.71, 56.22], Circle: [75.71, 48.3], Square: [65.96, 48.22], Triangle: [71.08, 40.37] };
const HALF = 0.5, SOLID = 0.155;                       // where the seam rests, and where it has passed the whole controller

const wait = ms => new Promise(yes => setTimeout(yes, ms)), list = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;

/* ── The picture ──────────────────────────────────────────────────── */

const lamps = {}, whole = new Image(); let edge = null, pad = null, dark = null, seam = HALF, before = 0, move = 0;          // dark: the same controller, and no spark starts on it
for (const k of picks.length ? Object.keys(AT) : []) {
    const i = new Image(); i.className = "lit"; i.alt = ""; i.decoding = "async"; i.style.left = AT[k][0] + "%"; i.style.top = AT[k][1] + "%"; lamps[k] = i;
}

/* The seam from where it is to another place. A newer move takes over from an older one. After the way the last sparks
   burn out without new ones, and then nothing is drawn any more. Without motion the seam jumps. */
const paint = (dt, one = pad) => edge.draw(edge.none, one, -1, seam <= SOLID ? -1 : seam, before / 1000, dt);
function slide(to, ms) {
    const mine = ++move;
    if (!edge) { whole.classList.toggle("on", to === SOLID); return wait(calm.matches ? 0 : ms); }
    if (calm.matches) { seam = to; paint(0); return Promise.resolve(); }
    const from = seam, start = performance.now(); before = start;
    return new Promise(yes => requestAnimationFrame(function step(now) {
        if (mine !== move) return yes();
        const dt = Math.min(0.05, Math.max(0, now - before) / 1000), k = Math.min(1, Math.max(0, now - start) / ms); before = now;
        if (k < 1) { seam = from + (to - from) * k * k * (3 - 2 * k); paint(dt); } else { seam = to; paint(dt, dark); yes(); }
        if (k < 1 || !edge.quiet()) requestAnimationFrame(step);
    }));
}

const ready = (async () => {
    await wait(60); edge = window.HM?.edge?.(canvas) ?? null;
    if (edge) { try { pad = await edge.pad("dualshock4", edge.width()); dark = { ...pad, rows: null }; paint(0); art.classList.add("on"); } catch { edge = null; } }
    if (!edge) { whole.className = "whole"; whole.alt = ""; whole.src = "/assets/hero/dualshock4-real.jpg"; art.append(whole); }
    for (const [k, i] of Object.entries(lamps)) { i.src = `/education/img/lit/${k.toLowerCase()}.webp`; art.append(i); }
    addEventListener("resize", () => { if (edge) paint(0); });
})();

/* ── The program ──────────────────────────────────────────────────── */

const text = () => `var pad = new Pad();\n\n${picks.map(s => `pad.Tap(Button.${s.value});`).join("\n")}\n`, mark = n => lines.forEach((l, i) => l.classList.toggle("now", i + 1 === n));
let turn = 0, touched = false;

async function run() {
    const mine = ++turn, on = () => mine === turn; for (const i of Object.values(lamps)) i.classList.remove("on");
    await ready; if (!on()) return; mark(1); await slide(SOLID, 800); if (!on()) return; await wait(120);
    for (const [i, s] of picks.entries()) {
        if (!on()) return; mark(i + 2); const lamp = lamps[s.value]; lamp.classList.add("on"); await wait(calm.matches ? 700 : 260); lamp.classList.remove("on"); await wait(230);
    }
    if (!on()) return; mark(0); if (touched) say.textContent = `The controller pressed ${list(picks.map(s => s.value))}.`; await wait(260); if (on()) await slide(HALF, 900);
}
$("#ghRun").addEventListener("click", () => { touched = true; say.textContent = ""; run(); });

/* The width of a menu is that of the word it shows. The link carries the program as it stands. */
const fit = s => { s.style.width = `calc(${s.value.length}ch + 2.4em)`; };
async function changed() { try { const { pack } = await import("/education/labs/code/share.js"); link.href = `/education/labs/code/#do=free&p=${await pack(text())}`; } catch { /* the link stays as it is */ } }
for (const s of picks) { fit(s); s.addEventListener("change", () => { touched = true; fit(s); changed(); }); }
changed();

/* ── The labs: the chosen one shows its words and its picture ─────── */

const parts = [...document.querySelectorAll(".gl-part")], views = [...document.querySelectorAll(".gl-art picture")];
const show = () => parts.forEach((p, i) => { const on = p.querySelector("input").checked; for (const q of [p, views[i]]) q.classList.toggle("on", on); });
for (const p of parts) p.addEventListener("change", show); addEventListener("pageshow", show);          // a page that comes back keeps the choice of its reader

/* The program once by itself, for those who allow motion and still look at it. */
ready.then(() => wait(900)).then(() => { if (!touched && !calm.matches && scrollY < 160 && !document.hidden) run(); });
