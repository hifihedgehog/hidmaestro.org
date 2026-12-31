/* The timer lab. A program asks for a wait of one millisecond, 500 times, and gets 500 answers. They come from this browser, measured
   now, from our PC, or from a student's own PC, and each falls as a dot into its column. Median, mean and 95th percentile are lines that
   can be switched on one by one, tries can be left out, and two sets can stand above each other on one axis. No number about the data
   stands in this file: all of them are computed from the tries. */

import { $, el, setup, keep, stat, choice, toggle, chips, slider, button, tasks, top, paste, say, fmt, big, commas, readNumber } from "../lib/ui.js";
import { calm, onLook, look as shade } from "../lib/look.js";
import { numbersIn } from "../lib/say.js";
import { Readings } from "../lib/readings.js";
import { pack } from "../code/share.js";
import { PC, FRAME, measures, left, reach, growing, column, tallest, wide, fit, rank, second } from "./model.js";
import { Pile } from "./pile.js";

top();
const round = (v, digits) => +(v * (1 + 1e-12)).toFixed(digits), show = (v, digits) => big(round(v, digits), digits);          // 39.55 is 39.6, as by hand. Alone, toFixed makes it 39.5
const TRIES = 500, hand = $("#hand"), notes = $("#notes"), stage = $("#stage"), whole = v => big(Math.round(v), 0);
/* finest: the narrowest column that says something. The guess goes from 0 to most in steps of grain. */
const KIND = {
    wait: { unit: "ms", noun: ["Try", "tries"], text: v => show(v, v < 100 ? 2 : 1) + " ms", digits: 2, finest: 0.1, most: 20, grain: 0.5, line: "Thread.Sleep(1)", file: "C09-timer.cs", program: `var clock = new Stopwatch();

for (int i = 0; i < 500; i++)
{
    clock.Restart();
    Thread.Sleep(1);
    double ms = clock.Elapsed.TotalMilliseconds;
    Console.WriteLine($"{ms:F3}");
}
` },
    call: { unit: "\u00b5s", noun: ["Call", "calls"], text: v => show(v, 1) + " \u00b5s", digits: 1, finest: 1, most: 1000, grain: 10, line: "pad.Stick(x, 0)", file: "C09-call.cs", program: `var pad = new Pad();
var clock = new Stopwatch();

for (int i = 0; i < 500; i++)
{
    double x = i % 100 / 100.0;
    clock.Restart();
    pad.Stick(x, 0);
    double us = clock.Elapsed.TotalMicroseconds;
    Console.WriteLine($"{us:F1}");
    Thread.Sleep(1);
}
` },
};
const NAME = { browser: "This browser", pc: "Our PC, December 29, 2026", own: "Your own numbers" }, IN = { browser: "in this browser", pc: "on our PC", own: "in your numbers" };
const MARKS = [["median", "median", "Median"], ["mean", "mean", "Mean"], ["p95", "95th percentile", "95th percentile"]], data = { browser: { wait: null }, pc: PC, own: { wait: null, call: null } };

const one = (v, list, other) => list.includes(v) ? v : other;
let doing = one(setup.do, ["wait", "call", "compare"], "wait"), set = one(setup.set, ["browser", "pc", "own"], setup.pc === "1" ? "own" : "browser"), pair = one(setup.pair, ["wait", "both", "own"], "wait"), out = one(setup.out, ["5", "first", "ends"], ""), view = one(setup.view, ["close", "all"], ""), width = +setup.bin || 0;
let lanes = [], range = null, dots = null, run = null, last = "", box = null, did = {}, said = null, seen = new Set(), pasted = "", placed = setup.run === "1"; const on = new Set(MARKS.map(m => m[0]).filter(m => (setup.show ?? "").includes({ median: "m", mean: "a", p95: "p" }[m]))), guess = { wait: KIND.wait.most / 2, call: KIND.call.most / 2 };

/* ---- the parts of the page. They stay, and only what is in them changes, so that the keyboard never loses its place ---- */

const word = el("div", "word", stage), words = el("span", "", word), scene = el("div", "scene", stage), game = el("div", "game", stage), bare = c => { $("legend", c.root).className = "vh"; return c; }, titled = (root, name) => { const r = el("div", "line", root); el("span", "", r, name).setAttribute("aria-hidden", "true"); return r; };
const boxB = button(word, "The box", () => { box = box ? null : { pick: null }; last = box ? "box" : "done"; if (box && out) { out = ""; leave.set(""); } refresh(); }, "small"), boxRow = el("div", "row tight", word), picks = MARKS.map(([id, , name]) => button(boxRow, name, () => { box.pick = id; did.box = true; on.add(id); marks.set(id, true); last = "box"; refresh(); }, "small"));
const predict = el("form", "row tight", word), field = el("input", "field", predict); field.inputMode = "numeric"; field.autocomplete = "off"; field.setAttribute("aria-label", "How many calls fit into one wait"); el("button", "small", predict, "Check").type = "submit";
predict.addEventListener("submit", e => { e.preventDefault(); const v = readNumber(field.value.replaceAll(",", "")); field.toggleAttribute("aria-invalid", !(v > 0)); if (v > 0) { said = v; did.said = true; last = "said"; refresh(); } });

bare(choice(el("div", "", hand), "What to do", [["wait", "The wait"], ["call", "The call"], ["compare", "Compare"]], doing, v => { doing = v; on.clear(); out = view = ""; width = 0; open(); }));
const from = el("div", "panel from", hand), whose = el("div", "", from), how = el("p", "quiet", from), askBox = el("div", "", from), go = button(from, "", press, "ember");
const stats = el("div", "stats", hand); let sums = [];
const look = el("div", "panel look", hand), marks = chips(look, "Lines", MARKS.map(m => [m[0], m[2]]), on, (id, yes) => { yes ? on.add(id) : on.delete(id); last = yes ? id : "done"; box = null; refresh(); });
const leaveRow = titled(look, "Leave out"); leaveRow.classList.add("four"); const leave = bare(choice(leaveRow, "Leave out", [["", "Nothing"], ["5", "Slowest 5"], ["first", "The first"], ["ends", "2% at each end"]], out, v => { out = v; box = null; last = v ? "out" : "done"; refresh(); }));
const axis = bare(choice(titled(look, "The axis"), "The axis", [["", "From 0"], ["close", "Close up"], ["all", "Show all"]], view, v => { view = v; width = 0; last = "view"; refresh(); })), widthBox = el("div", "", look);
const pictures = toggle(look, "One second of a game", setup.game === "1", v => { v ? play(1) : hush(); refresh(); });
const todo = el("div", "", notes), table = el("div", "panel numbers", notes); let check = () => {}, widthKey = "", widthOf = null;

/* ---- what stands on the stage ---- */

function lane(set, what, title = NAME[set], unit = KIND[what].unit, name = "How long it took") {
    const k = KIND[what], scale = unit === k.unit ? 1 : 0.001, q = { set, what, scale, all: (data[set][what] ?? []).map(v => v * scale), list: [], text: v => k.text(v / scale) };
    q.pile = new Pile(el("div", "", scene), { label: `Histogram, ${title}`, unit, name, noun: k.noun, text: q.text, onSize: moved => { arrange(moved); if (!run && (last === "view" || last === "width")) tell(true); }, onPick: c => { if (!did.slowest && c.includes(q.list.indexOf(Math.max(...q.list)))) { did.slowest = true; steps(); } }, onGuess: v => { guess[what] = Math.max(0, Math.min(k.most, Math.round(v / k.grain) * k.grain)); did.guess = true; guessed?.set(guess[what]); refresh(); } });
    q.pile.title.textContent = title; q.pile.grain = k.grain; return q;
}
const PAIR = {
    wait: () => [lane("browser", "wait", NAME.browser, "ms", ""), lane("pc", "wait")],
    both: () => [lane("pc", "wait", "The wait. " + NAME.pc, "ms", ""), lane("pc", "call", "The call. " + NAME.pc, "ms")],
    own: () => { const what = data.own[pasted] ? pasted : data.own.wait ? "wait" : "call"; return [lane("own", what, NAME.own, KIND[what].unit, ""), lane("pc", what)]; },
};

/* Another activity: its sources, its steps, nothing switched on that the address does not ask for. */
function open() {
    if (doing === "call" && set === "browser") set = "pc"; box = said = null; did = {}; field.value = ""; whose.replaceChildren(); todo.replaceChildren(); for (const [id] of MARKS) marks.set(id, on.has(id)); leave.set(out); axis.set(view); pictures.set(setup.game === "1" && doing === "wait");
    if (doing === "compare") { if (pair === "own" && !data.own.wait && !data.own.call) pair = "wait"; bare(choice(whose, "What to compare", [["wait", "Browser, PC"], ["both", "Wait, call"], ...(data.own.wait || data.own.call ? [["own", "Yours, ours"]] : [])], pair, v => { pair = v; width = 0; load(); })); }
    else bare(choice(whose, "Whose tries", [...(doing === "wait" ? [["browser", "This browser"]] : []), ["pc", "Our PC"], ["own", "Your own"]], set, v => { set = v; width = 0; load(); }));
    const list = STEPS[doing], next = tasks(todo, list); check = s => list.forEach(() => next(s)); load();
}
/* Another source. What has fallen once stays, so that a class can go back and forth. In Compare, recorded tries fall by themselves. */
function load() {
    halt(); scene.replaceChildren(); last = out && doing !== "compare" ? "out" : "done"; lanes = doing === "compare" ? PAIR[pair]() : [lane(set, doing)]; scene.classList.toggle("two", lanes.length > 1); aside(); hush();
    const { unit, noun } = KIND[lanes[0].what]; stats.replaceChildren(); sums = [stat(stats, noun[1] === "calls" ? "Calls" : "Tries", { digits: 0 }), stat(stats, "Quickest", { unit }), stat(stats, "Slowest", { unit, tone: "live" })];
    for (const q of lanes) if (q.all.length && (placed || doing !== "compare" && (q.set !== "pc" || seen.has(doing)))) q.list = q.all; else if (doing === "compare" && q.all.length) q.falls = true; placed = false;
    if (doing === "wait" && setup.game === "1" && lanes[0].list.length) play(1); refresh(); if (lanes.some(q => q.falls)) fall(1.2);
}

/* The panel of the source: how the tries were measured, the guess, or the box for numbers from another PC. */
let guessed = null, aim = () => {};                                                    // aim: the link to the code lab takes the look of this page along
onLook(() => aim());
function aside() {
    const q = lanes[0], k = KIND[q.what], own = doing !== "compare" && q.set === "own", live = q.set === "browser"; askBox.replaceChildren(); guessed = null; if (live) clock ||= clockStep();
    how.textContent = doing === "compare" && !live ? "" : live ? `setTimeout in this page, timed with a clock that moves in steps of ${+clock.toFixed(3)} ms.${clock > 2 ? " That is too coarse for this question." : ""}` : own ? data.own[doing] ? `What ${k.file} printed on your PC.` : `On a Windows PC, start ${k.file} and copy what it prints.` : `${k.line} in C# on a Lenovo Legion Pro 7 16AFR10H with Windows 11.`; how.hidden = !how.textContent;
    if (own && !data.own[doing]) {
        const row = el("div", "row tight", askBox), a = el("a", "", row, "See the program"); a.href = "/education/labs/code/"; pack(k.program).then(p => { if (!a.isConnected) return; aim = () => { a.href = "/education/labs/code/#" + new URLSearchParams({ do: "free", p, ...(shade() === "light" && { look: "light" }) }); }; aim(); }); button(row, "Save " + k.file, () => save(k.file, k.program.replaceAll("\n", "\r\n"), "text/plain"), "small");
        const f = paste(askBox, { title: `Your numbers in ${k.unit}`, hint: "One number on each line. Words are skipped.", rows: 4 }, () => take($("textarea", f.root).value)); $("textarea", f.root).placeholder = doing === "wait" ? "15.312\n15.507\n14.988" : "33.1\n36.4\n30.2";
    } else if (!own && doing !== "compare") guessed = slider(askBox, "Your guess", { min: 0, max: k.most, step: k.grain, value: guess[doing], unit: k.unit }, v => { guess[doing] = v; did.guess = true; refresh(); });
}
/* A PC that writes decimal commas prints 15,312. Where a line has several numbers, the last one is the try. What was pasted last is compared with ours. */
function take(text) {
    const list = numbersIn(/\d\.\d/.test(text) ? text : text.replace(/(\d),(\d)/g, "$1.$2")).map(r => r.at(-1)).filter(v => v >= 0 && v < 1e9).slice(0, 5000); if (list.length < 10) { last = "few"; return refresh(); }
    data.own[pasted = doing] = list; load(); lanes[0].list = []; fall(2.5); go.focus();
}

/* ---- tries fall ---- */

/* Browsers make their clock coarse on purpose. Its step is the smallest difference between two looks at it. */
let clock = 0;
function clockStep() { let best = Infinity, a = performance.now(); const end = a + 12; while (a < end) { const b = performance.now(); if (b > a) best = Math.min(best, b - a); a = b; } return best; }

/* The big button: ask the browser, play a recording, skip the rest of it, or stop. */
function press() {
    const q = lanes[0]; if (run) { if (run.live) { halt(); q.list = q.all = []; refresh(); } else for (const l of run.lanes) l.list = l.all; return; }
    did.go = true; box = null; hush(); stage.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
    if (q.set === "own") { data.own[doing] = null; load(); return $("textarea", askBox).focus(); } q.pile.clear(); q.list = []; if (q.set === "browser") ask(q); else fall(q.what === "wait" ? 0 : 3.5);
}

/* 500 waits in a chain: each one begins when the last one has ended. Browsers treat a chain of timers in a way of its own from the
   seventh link on, and that shows in the data. The chain begins when the page has drawn what the click changed, because that work would
   lengthen the first wait. While it measures, the page draws, as every page does. */
function ask(q) {
    const mine = run = { live: true, lanes: [q], list: q.all = [], told: 0, drawn: 0 }; let from; const link = () => { const now = performance.now(); if (run !== mine) return; mine.list.push(Math.round((now - from) * 1000) / 1000); if (mine.list.length < TRIES) next(); }, next = () => { from = performance.now(); setTimeout(link, 1); };
    refresh(); requestAnimationFrame(() => requestAnimationFrame(() => { if (run === mine) { next(); turn(); } }));
}
/* Tries that are there already fall in the given time, or in the time they really took when it is 0. */
function fall(seconds) {
    const l = lanes.filter(q => q.falls || doing !== "compare"); for (const q of l) { q.falls = false; let t = 0; q.at = q.all.map((v, i) => seconds ? 1000 * seconds * (i + 1) / q.all.length : t += v); }
    run = { lanes: l, from: performance.now(), told: 0, drawn: 0 }; if (calm()) for (const q of l) q.list = q.all; requestAnimationFrame(turn); refresh();
}
/* While tries fall, the page does as little as it can, because its own work makes the waits of the browser longer: 60 to 80 pictures a
   second on every screen, and words and numbers ten times a second, which is as fast as anybody reads. */
function turn() {
    if (!run) return; const now = performance.now(), t = now - run.from; if (now - run.drawn < 12) return void requestAnimationFrame(turn); run.drawn = now;
    for (const q of run.lanes) if (run.live) q.list = [...run.list]; else { let n = q.list.length; while (n < q.all.length && q.at[n] <= t) n++; if (n > q.list.length) q.list = q.all.slice(0, n); }
    if (run.lanes.some(q => q.list.length < (run.live ? TRIES : q.all.length))) { requestAnimationFrame(turn); if (now - run.told > 100) { run.told = now; lines(); arrange(); figures(); tell(false); } else if (dots) for (const q of run.lanes) { q.pile.list = q.list; q.pile.lay(range, dots); } return; }
    if (run.live) data.browser.wait = run.lanes[0].all = run.lanes[0].list; else for (const q of run.lanes) if (q.set === "pc") seen.add(q.what); run = null; last = "done"; refresh();
}
function halt() { run = null; }
document.addEventListener("visibilitychange", () => { if (document.hidden && run?.live) { halt(); lanes[0].list = lanes[0].all = []; last = "hidden"; refresh(); } });

/* ---- one second of a game: 60 pictures, and before each of them the game rests once. Every page has seconds of its own, so that a class
   can put them together. With the same luck= in the address, two pages have the same ones ---- */

const luck = setup.luck || Math.random().toString(36).slice(2), gameHead = el("div", "game-head", game); el("p", "", gameHead, `A game has ${fmt(FRAME, 2)} ms for each of its 60 pictures a second. Here it asks for 1 ms of rest each time. A rest over ${fmt(FRAME, 2)} ms makes the picture late.`); button(gameHead, "Another second", () => play(show60.n + 1), "small"); const cells = el("div", "cells", game), show60 = { n: 0, late: 0, sum: 0 }; cells.setAttribute("role", "img"); for (let i = 0; i < 60; i++) el("i", "", cells);
const lateText = () => show60.late ? `${show60.late} of 60 pictures come${show60.late === 1 ? "s" : ""} late` : "None of these 60 pictures comes late";
function play(n) {
    const q = lanes[0], s = second(q.all, `${luck} ${n}`), from = performance.now(), quick = calm(), late = s.filter(v => v > FRAME).length; Object.assign(show60, { n, late, sum: n > 1 ? show60.sum + late : late }); game.hidden = false; pictures.set(true); last = "game"; box = null; cells.setAttribute("aria-label", lateText());
    [...cells.children].forEach((c, i) => { c.className = s[i] > FRAME ? "late" : ""; c.classList.toggle("off", !quick); }); const id = show60.id = {};
    if (!quick) requestAnimationFrame(function light() { if (show60.id !== id) return; const n = Math.floor((performance.now() - from) * 0.06); [...cells.children].forEach((c, i) => c.classList.toggle("off", i >= n)); if (n < 60) requestAnimationFrame(light); }); refresh();
}
function hush() { game.hidden = true; pictures.set(false); show60.id = null; if (last === "game") last = "done"; }

/* ---- everything that follows from the tries ---- */

/* All piles share one axis, one width of the columns and one size of the dots, so that they can be compared. A recording that nobody has
   played yet does not show its axis, because that would give the answer away. */
function arrange(resized = false) {
    const rooms = lanes.map(q => q.pile.room); if (!rooms.length || rooms.some(r => !(r?.px > 40 && r.high > 20))) return; const px = Math.min(...rooms.map(r => r.px)), high = Math.min(...rooms.map(r => r.high)), k = KIND[lanes[0].what], known = lanes.filter(q => q.all.length && (run || q.list.length) && !(run?.live && run.lanes.includes(q))), finest = Math.max(k.finest, ...lanes.map(q => q.set === "browser" ? clock : 0));
    const live = run?.live && run.lanes[0].list, r = known.length ? reach(known.map(q => q.all), view, px, high, finest, width) : live ? growing(live, finest) : { min: 0, max: k.most, w: k.grain, under: false, over: false }; if (live) r.over ||= live.some(v => v >= r.max);
    /* While a browser is measured, the pile keeps room to grow, and its dots shrink in a few steps and not with every try. */
    const t = tallest(lanes.map(q => live && q === run.lanes[0] ? live : q.all), r); range = r; dots = fit(live ? Math.max(t, 150 * 1.25 ** Math.ceil(Math.log(Math.max(1, t / 150)) / Math.log(1.25))) : t, wide(r, px), high); for (const q of lanes) q.pile.lay(r, dots, resized);
    if (known.length && !live) { const key = `${r.low} ${k.unit}`; if (key !== widthKey) { widthKey = key; widthBox.replaceChildren(); widthOf = slider(widthBox, "Column width", { min: r.low, max: 20 * r.low, step: 10 ** Math.floor(Math.log10(r.low) + 1e-9), value: r.w, unit: k.unit, slim: true }, v => { width = v; last = "width"; refresh(); }); } widthOf.set(r.w); }
}

const guessText = () => `${big(guess[doing], KIND[doing].grain < 1 ? 1 : 0)} ${KIND[doing].unit}`, marked = q => MARKS.filter(([id]) => on.has(id)).map(([id, name]) => ({ id, name, short: id === "p95" ? "95th" : name, v: q.now[id], was: q.gone.size ? q.whole[id] : undefined }));
/* What the piles have to show: their tries, which of them are left out, and the lines over them. */
function lines() {
    for (const q of lanes) {
        const n = q.list.length, alone = doing !== "compare"; q.gone = !alone || n < 10 || run ? new Set() : left(q.list, out); q.whole = n ? measures(q.list) : null; q.now = q.gone.size ? measures(q.list.filter((v, i) => !q.gone.has(i))) : q.whole;
        const plain = [...(alone && !run && (!n || did.guess) ? [{ id: "guess", name: "your guess", v: guess[doing], text: guessText() }] : []), ...(alone && q.what === "wait" ? [{ id: "asked", name: "asked for", v: 1, text: "1 ms" }] : [])];
        Object.assign(q.pile, { list: q.list, gone: q.gone, marks: q.now ? marked(q) : [], plain, guess: alone ? guess[doing] : null, empty: !run && !lanes.some(q => q.list.length), paced: !!run?.lanes.includes(q), above: box?.pick ? q.whole[box.pick] : null, plot: view === "close" && n >= 10 && !run ? q.now : null, sum: n ? `${n} ${KIND[q.what].noun[1]}, from ${q.text(q.whole.min)} to ${q.text(q.whole.max)}${view === "close" && !run ? `, half of them from ${q.text(q.now.q1)} to ${q.text(q.now.q3)}` : ""}` : "" });
    }
}
const figures = () => { const q = lanes[0], n = q.list.length; sums.forEach((s, i) => s.set(n ? i ? q.text([q.whole.min, q.whole.max][i - 1]).split(" ")[0] : n : null)); };

function refresh() {
    lines(); arrange(); figures(); const q = lanes[0], n = q.list.length, ready = lanes.some(q => q.list.length) && !run; if (ready) did.done = true; for (const l of lanes) if (l.pile.r) l.pile.aria();
    stats.hidden = doing === "compare"; look.hidden = !ready && !did.done; leaveRow.hidden = doing === "compare"; pictures.root.hidden = doing !== "wait"; if (guessed) guessed.root.hidden = !look.hidden;
    go.hidden = doing === "compare" ? q.set !== "browser" : q.set === "own" && !q.all.length; go.textContent = run ? run.live ? "Stop" : "Skip to the end" : q.set === "browser" ? n ? "Ask again" : `Ask for 1 ms, ${TRIES} times` : q.set === "pc" ? n ? "Play it again" : "Play the recording" : "Paste other numbers"; go.classList.toggle("again", ready && !!n);
    numbers(ready); tell(ready); steps();
    if (!run) keep({ do: doing, set: doing === "compare" ? null : set, pair: doing === "compare" ? pair : null, show: [...on].map(m => ({ median: "m", mean: "a", p95: "p" })[m]).join(""), out, view, bin: width || null, game: !game.hidden, run: doing !== "compare" && set === "pc" && n > 0 });
}
const steps = () => check({ ...did, go: did.go || lanes[0].list.length > 0, n: run ? 0 : lanes[0].list.length, m: on.has("median"), a: on.has("mean"), p: on.has("p95"), out, view, browser: !run && !!data.browser.wait });

/* ---- the line over the stage ---- */

const START = { "browser wait": "This browser is asked to wait 1 millisecond. How long will it really take?", "pc wait": "A program on our PC asked for 1 millisecond. How long did it really take?", "pc call": "One line of a program moves the stick of a controller. How long does it take?", own: "Your own PC can answer, too. Paste what the program printed." };
function tell(ready) {
    const q = lanes[0], n = q.list.length, m = q.now, all = q.whole, k = KIND[q.what], many = k.noun[1], t = q.text, two = lanes.length > 1 && lanes[1].now, both = f => `${f(t, m)} ${IN[q.set]} and ${f(lanes[1].text, two)} ${IN[lanes[1].set]}`, half = (t, m) => `${t(m.q1).split(" ")[0]} to ${t(m.q3)}`; let s;
    if (run && !two) s = n ? `${commas(n)} of ${commas(run.live ? TRIES : q.all.length)}. The last one took ${t(q.list.at(-1))}.` : "Here they come.";
    else if (last === "hidden") s = "The page was in the background, and there a browser slows its timers down. Ask again.";
    else if (last === "few") s = "Ten numbers or more make a picture. Paste what the program printed.";
    else if (doing === "compare") s = pair === "both" ? said ? `One wait of ${t(m.median)} is as long as ${whole(m.median / two.median)} calls of ${lanes[1].text(two.median)}. You said ${whole(said)}.` : "Both were recorded on our PC. How many calls fit into one wait?" : !n ? `Both are asked for 1 millisecond, ${TRIES} times. How long does this browser take?`
        : last === "view" && view === "close" ? `Half of the tries took ${both(half)}.` : last === "median" || last === "mean" ? `The ${last} is ${both((t, m) => t(m[last]))}.` : last === "p95" ? `95 of 100 tries took no longer than ${both((t, m) => t(m.p95))}.` : `The tries took ${t(m.min)} to ${t(m.max)} ${IN[q.set]}, and ${lanes[1].text(two.min)} to ${lanes[1].text(two.max)} ${IN[lanes[1].set]}.`;
    else if (!n) s = START[`${q.set} ${q.what}`] ?? START.own;
    else if (last === "median") s = `Put the ${commas(m.n)} ${many} in order. The middle is at ${t(m.median)}.`;
    else if (last === "mean") s = `All ${commas(m.n)} ${many} together took ${whole(m.mean * m.n)} ${k.unit}. Shared equally, that is ${t(m.mean)} for each.`;
    else if (last === "p95") s = `In order, number ${commas(rank(m.n, 95))} of ${commas(m.n)} took ${t(m.p95)}. 95 of 100 took no longer.`;
    else if (last === "out") s = `${out === "5" ? `The slowest 5 are left out, from ${t(Math.min(...[...q.gone].map(i => q.list[i])))} up.` : out === "first" ? `${k.noun[0]} 1 took ${t(q.list[0])} and is left out.` : q.gone.size === 2 ? `The quickest ${k.noun[0].toLowerCase()} and the slowest one are left out, 2 percent at each end.` : q.gone.size ? `The quickest ${q.gone.size / 2} and the slowest ${q.gone.size / 2} are left out, 2 percent at each end.` : `2 percent of ${n} ${many} is less than one, so none is left out.`}${q.gone.size ? " The table shows what that changes." : ""}`;
    else if (last === "box") s = box.pick ? `The box says ${t(all[box.pick])}. ${commas(q.list.filter(v => v > all[box.pick]).length)} of ${commas(n)} ${many} took longer.` : "One number goes on the box. Which one?";
    else if (last === "game") { const mean = 60 * q.list.filter(v => v > FRAME).length / n; s = mean ? `${lateText()}. ${show60.n > 1 ? `That makes ${show60.sum} in ${show60.n} seconds. ` : ""}On average it is ${show(mean, 1)} a second.` : `No picture comes late. Even the slowest rest took only ${t(all.max)}.`; }
    else if (last === "view" && view === "close") s = `Half of the ${many} took ${half(t, m)}. ${m.far > 1 ? `${m.far} ${many} are outliers. They lie` : m.far ? `One ${k.noun[0].toLowerCase()} is an outlier. It lies` : `No ${k.noun[0].toLowerCase()} lies`} more than 1.5 interquartile ranges away.`;
    else if (last === "view" || last === "width") { const r = range, far = q.list.filter(v => typeof column(v, r) === "string").length; s = `The axis goes from ${commas(+r.min.toFixed(3))} to ${commas(+r.max.toFixed(3))} ${k.unit}, and each column is ${+r.w.toFixed(3)} ${k.unit} wide. ${far ? `${far} ${many} stand beside it.` : `All ${many} are on it.`}`; }
    else s = `${commas(n)} ${many}. The quickest took ${t(all.min)}, the slowest ${t(all.max)}.${did.guess ? ` You guessed ${guessText()}.` : ""}`;
    if (words.textContent !== s) { words.textContent = s; if (!run) say(s); }
    const boxes = ready && doing !== "compare" && n >= 10; boxB.hidden = !boxes; boxB.setAttribute("aria-pressed", !!box); boxRow.hidden = !boxes || !box; picks.forEach((b, i) => b.setAttribute("aria-pressed", box?.pick === MARKS[i][0])); predict.hidden = !(doing === "compare" && pair === "both" && !run);
}

/* ---- the table, and all tries for a spreadsheet ---- */

function numbers(ready) {
    table.hidden = look.hidden; table.classList.toggle("old", !ready); table.classList.toggle("long", view === "close"); if (!ready) return; const two = lanes.length > 1, q = lanes[0], digits = KIND[q.what].digits, had = document.activeElement?.dataset?.id; table.replaceChildren();
    const head = el("div", "readings-head", table); el("h2", "", head, two ? "Side by side" : `In ${q.what === "wait" ? "milliseconds" : "microseconds"}`); const bar = el("div", "readings-bar", head), copy = button(bar, "Copy", () => sheet().copy().then(() => { copy.textContent = "Copied"; }), "small"), file = button(bar, "Save as CSV", () => sheet().save(), "small"); copy.dataset.id = "copy"; file.dataset.id = "file"; copy.setAttribute("aria-label", "Copy all tries"); file.setAttribute("aria-label", "Save all tries as CSV"); if (had) $(`[data-id="${had}"]`, bar)?.focus();
    const t = el("table", "table", table), h = el("tr", "", el("thead", "", t)), b = el("tbody", "", t), th = (r, s, scope) => { el("th", "", r, s).scope = scope; }, column = q => q.set === "browser" ? "Browser" : q.set === "own" ? "Yours" : pair === "both" ? { wait: "The wait", call: "The call" }[q.what] : "Our PC"; th(h, "", "col");
    for (const c of two ? lanes.map(column) : q.gone.size ? [`All ${commas(q.list.length)}`, `Without ${q.gone.size}`, "Change"] : [`All ${commas(q.list.length)}`]) th(h, c, "col");
    for (const [id, name, isOn] of [...MARKS.map(([id, , name]) => [id, name, on.has(id)]), ["max", "Slowest", true], ...(view === "close" ? [["q1", "First quartile", true], ["q3", "Third quartile", true]] : [])]) {
        const r = el("tr", "", b), cell = s => el("td", "", r, isOn ? s : "\u2013"), a = q.whole && round(q.whole[id], digits); th(r, name, "row");
        if (two) for (const l of lanes) cell(l.now ? pair === "both" ? l.text(l.now[id]) : show(l.now[id] / l.scale, digits) : "\u2013");
        else { cell(big(a, digits)); if (q.gone.size) { const z = round(q.now[id], digits); cell(big(z, digits)); cell((z > a ? "+" : "") + big(z - a, digits)); } }          // the difference of the two numbers in the row, so that a student who subtracts gets the same
    }
}
/* Every try in the order it came, in its own unit. */
function sheet() {
    const long = lanes.filter(q => q.list.length), name = q => (long.length > 1 ? `${{ browser: "browser", pc: "our PC", own: "yours" }[q.set]} ${q.what} ` : "") + KIND[q.what].unit.replace("\u00b5", "u"), s = new Readings(el("div"), { columns: [{ key: "n", name: "number", digits: 0 }, ...long.map((q, i) => ({ key: i, name: name(q), digits: 3 }))], file: `timer-${doing === "compare" ? "compare" : `${doing}-${set}`}`, max: 1e5, removable: false });
    s.set(Array.from({ length: Math.max(...long.map(q => q.list.length)) }, (_, i) => ({ n: i + 1, ...long.map(q => q.list[i] === undefined ? "" : q.list[i] / q.scale) }))); return s;
}
function save(name, text, type) { const a = el("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

const STEPS = {
    wait: [
        { text: "You ask for 1 ms. How long will it take? Set your guess.", hint: "Drag the line to your number.", done: s => s.guess || s.go },
        { text: "Press the orange button. What shape do 500 tries make?", hint: "Every dot is one try.", done: s => s.n >= 10 },
        { text: "Switch on median and mean. Which one is larger?", hint: "The median is the middle try. The mean shares all the time equally.", done: s => s.m && s.a },
        { text: "Leave out the slowest 5. Which number hardly moves?", hint: "The table shows all changes.", done: s => s.out === "5" && s.m && s.a },
        { text: "You sell this timer. Press The box. Which number goes on it, and why?", hint: "Look at how many tries took longer.", done: s => s.box },
    ],
    call: [
        { text: "How long does the line pad.Stick(x, 0) take? Set your guess.", hint: "1,000 \u00b5s (microseconds) are 1 ms.", done: s => s.guess || s.go },
        { text: "Press the orange button. Where do most of the 500 calls land?", hint: "Every dot is one call.", done: s => s.n >= 10 },
        { text: "Switch on median and mean, then press Close up. Where is the mean?", hint: "The box over the dots holds half of all calls.", done: s => s.m && s.a && s.view === "close" },
        { text: "Press Show all and point at the slowest call. Which one was it?", hint: "The arrow keys do it, too.", done: s => s.slowest },
        { text: "Leave out the first call, then 2% at each end. What does the mean do?", hint: "The second one is the rule of a test lab.", done: s => s.out === "ends" && s.m && s.a },
    ],
    compare: [
        { text: "Ask this browser. Its tries land above those of our PC.", hint: "Both were asked for 1 ms, 500 times.", done: s => s.browser },
        { text: "Switch on the median. How many times as long does our PC wait?", hint: "Divide the larger number by the smaller one.", done: s => s.m },
        { text: "Switch on the 95th percentile. Which set stays closer to its median?", hint: "Subtract the median from it, once for each set.", done: s => s.m && s.p },
        { text: "Press Wait, call. How many calls fit into one wait? Predict it, then check.", hint: "1 ms is 1,000 \u00b5s.", done: s => s.said },
    ],
};
globalThis.lab = { data, KIND, get lanes() { return lanes; }, get run() { return run; }, get range() { return range; } };
open();
