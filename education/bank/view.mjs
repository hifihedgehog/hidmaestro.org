// The questions on a page: practice for a student, a printed form for a teacher,
// and the maker that lets a teacher choose one. Nothing here keeps or sends anything.
//
//   import { practice, paper, maker } from "./view.mjs";
//   practice(document.querySelector("#practice"), "E04", { dark: true });
//   paper(document.querySelector("#paper"), await form("quiz", "E04", "spring", "A"));
//   maker(document.querySelector("#maker"), { what: "quiz", id: "E04" });
//
// The structure and the names of classes stand here, the look stands in view.css.
import { build, judge, html, plain, answer, filled, text, unit, esc, isCode, lines, codeLines, LETTERS } from "./lib.mjs";
import { data, form as makeForm, load, writing, FORMS, tidy } from "./forms.mjs";
import * as plan from "./units.mjs";

let ids = 0;
const newId = () => `as-${++ids}`;
/** An element. `html` sets markup that lib.mjs has made and escaped. */
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false));
  return e;
}
const button = (label, onclick, attrs = {}) => el("button", { type: "button", class: "as-button", onclick, ...attrs }, label);
const picture = (g, look) => el("div", { class: "as-figure", html: g.look(look) });
/** A part that is wider than its place can be reached with Tab and read with the arrow keys. */
function reach(box) {
  new ResizeObserver(() => {
    const wide = box.scrollWidth > box.clientWidth + 1;
    for (const [k, v] of [["tabindex", "0"], ["role", "region"], ["aria-label", "Table"]]) wide ? box.setAttribute(k, v) : box.removeAttribute(k);
  }).observe(box);
  return box;
}
function grid(rows, name, cell = c => el("td", { html: html(c) })) {
  return reach(el("div", { class: "as-scroll" }, el("table", { class: name }, el("thead", {}, el("tr", {}, rows[0].map(c => el("th", { scope: "col", html: html(c) })))), el("tbody", {}, rows.slice(1).map((r, i) => el("tr", {}, r.map((c, j) => cell(c, i + 1, j))))))));
}

/** The program of a question. The numbers are drawn, so that a copy is clean. */
function program({ code, mark, lang }) {
  const term = lang === "terminal", n = lines(code).length;
  return el("pre", { class: `as-program${term ? " as-term" : n > 1 ? " as-num" : ""}`, tabindex: "0", role: "region", "aria-label": `${term ? "A terminal" : "Code"}${mark?.length ? `, marked: line ${mark.join(", ")}` : ""}`, html: `<code>${codeLines({ code, mark, lang })}</code>` });
}
/** A choice, which may be code. */
const said = c => isCode(c) ? `<code class="as-listing">${codeLines(c, true)}</code>` : html(c);
/** What a program prints, line for line. */
const output = s => `<code class="as-listing">${codeLines({ code: s }, true)}</code>`;

// ── Practice ─────────────────────────────────────────────────────────

/** lesson: "E04", or a bank. options: dark for figures on a dark page. */
export async function practice(element, lesson, { dark = false } = {}) {
  const bank = typeof lesson === "string" ? await load(lesson) : lesson, look = dark ? "dark" : "light", total = bank.questions.length;
  let at = 0;
  const seed = () => Math.random().toString(36).slice(2);
  const count = el("p", { class: "as-count" }), place = el("div", { class: "as-place" });
  const root = el("section", { class: "as-practice", "aria-label": `Practice: ${bank.title}`, "data-look": look }, count, place);
  element.replaceChildren(root);
  function go(i, focus) {
    at = (i + total) % total;
    const t = bank.questions[at], q = build(bank, t, seed());
    count.textContent = `Question ${at + 1} of ${total}`;
    place.replaceChildren(card(q, look, [
      button("New numbers", () => go(at, true), { class: "as-button as-again" }),
      button("Back", () => go(at - 1, true), { class: "as-button as-back" }),
      button(at === total - 1 ? "Start again" : "Next question", () => go(at + 1, true), { class: "as-button as-next" }),
    ]));
    if (focus) place.querySelector(".as-ask").focus();
  }
  go(0, false);
  return root;
}

/** One question that answers back. */
function card(q, look, moves) {
  // The live region stands on the page from the start, or a screen reader misses its first words.
  const say = el("p", { class: "as-say", role: "status" }), more = el("div", { class: "as-more", hidden: true });
  const area = el("div", { class: "as-answer" }), ask = el("h3", { class: "as-ask", tabindex: "-1", id: newId(), html: html(q.ask) });
  const tell = (state, words) => { say.dataset.state = state; say.innerHTML = words; };
  let shown = false;
  function explain(withAnswer) {
    if (shown) return; shown = true;
    if (withAnswer && q.kind === "table") more.append(grid(filled(q), "as-table"));
    else if (withAnswer && q.kind === "several") more.append(el("p", { class: "as-label" }, "The right ones"), el("ul", { class: "as-rights" }, q.rights.map(i => el("li", { html: `<strong>${LETTERS[i]}. ${said(q.choices[i])}</strong>` }))));
    else if (withAnswer && q.kind === "text") more.append(el("p", { class: "as-label" }, "The answer"), el("p", { class: "as-output", html: output(q.text) }));
    else if (withAnswer && q.kind === "one" && isCode(q.choices[q.right])) more.append(el("p", { class: "as-label" }, "The answer"), el("p", { class: "as-output", html: `<strong>${LETTERS[q.right]}.</strong> ${said(q.choices[q.right])}` }));
    else if (withAnswer && q.kind !== "draw") more.append(el("p", { class: "as-key-line", html: `The answer is <strong>${html(answer(q))}</strong>` }));
    if (q.kind === "words") more.append(el("p", { class: "as-label" }, "A model answer"), el("p", { class: "as-model", html: html(q.words).replace(/\n/g, "<br>") }), el("p", { class: "as-label" }, "What earns the points"), el("ul", { class: "as-score" }, q.score.map(([n, s]) => el("li", { html: `${n} point${n > 1 ? "s" : ""}: ${html(s)}` }))));
    if (q.kind === "draw" && (withAnswer || !q.set)) more.append(picture(q.drawn, look));
    if (withAnswer) more.append(el("p", { class: "as-why", html: html(q.why) }));
    if (q.work?.length) more.append(el("p", { class: "as-label" }, "Step by step"), el("ol", { class: "as-work" }, q.work.map(w => el("li", { html: html(w) }))));
    more.hidden = !more.childNodes.length;
  }
  let done = false;
  const right = () => { done = true; tell("right", `<strong>Right.</strong> ${html(q.why)}`); explain(false); reveal.hidden = true; };
  const wrong = slip => { if (done || shown) return tell("wrong", `<strong>This one is wrong.</strong>${slip ? " " + html(slip) : ""}`); tell("wrong", `<strong>Not yet.</strong> ${slip ? html(slip) + " " : ""}Try again.`); reveal.hidden = false; };
  const reveal = button("Show the answer", () => { tell("shown", "The answer and the way to it are below."); explain(true); reveal.hidden = true; }, { class: "as-button as-reveal", hidden: true });
  const check = el("button", { type: "submit", class: "as-button as-check" }, "Check");
  let submit = null;

  if (q.kind === "one") {
    const list = el("ol", { class: "as-choices", "aria-labelledby": ask.id }, q.choices.map((c, i) => {
      const mark = el("span", { class: "as-mark" }), b = el("button", { type: "button", class: "as-choice", html: `<span class="as-letter">${LETTERS[i]}</span> <span class="as-text">${said(c)}</span>`, onclick: () => {
        const j = judge(q, i); b.dataset.state = j.right ? "right" : "wrong"; mark.textContent = j.right ? "right" : "not this one";
        if (j.right) right(); else wrong(j.slip);
      } });
      b.append(mark);
      return el("li", {}, b);
    }));
    area.append(list); check.hidden = true;
  } else if (q.kind === "several") {
    const boxes = q.choices.map((c, i) => el("input", { type: "checkbox", value: i, id: newId() }));
    area.append(el("fieldset", { class: "as-choices" }, el("legend", { class: "as-label" }, "Choose all that are right"), boxes.map((b, i) => el("label", { class: "as-choice", for: b.id }, b, el("span", { class: "as-letter" }, LETTERS[i]), el("span", { class: "as-text", html: said(q.choices[i]) })))));
    submit = () => { const j = judge(q, boxes.filter(b => b.checked).map(b => +b.value)); j.empty ? tell("ask", "Choose at least one.") : j.right ? right() : wrong(j.slip); };
  } else if (q.kind === "number") {
    const id = newId(), input = el("input", { type: "text", inputmode: q.number < 0 || q.slips.some(s => s[0] < 0) ? "text" : "decimal", id, class: "as-input", autocomplete: "off", spellcheck: "false" });
    area.append(el("label", { class: "as-label", for: id }, "Your answer"), el("span", { class: "as-field" }, input, q.unit ? el("span", { class: "as-unit" }, unit(q.unit).trim()) : null));
    submit = () => { const j = judge(q, input.value); input.setAttribute("aria-invalid", j.empty || !j.right); if (j.empty) { tell("ask", "Type a number, such as 0.6 or 3/5."); input.focus(); } else j.right ? right() : wrong(j.slip); };
  } else if (q.kind === "text") {
    const id = newId(), help = newId(), n = lines(q.text).length, attrs = { id, class: "as-input as-mono", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", "aria-describedby": help };
    const input = n > 1 ? el("textarea", { ...attrs, rows: n + 1 }) : el("input", { type: "text", ...attrs });
    area.append(el("label", { class: "as-label", for: id }, "Your answer"), el("div", { class: "as-wide" }, input), el("p", { class: "as-help", id: help }, `${n > 1 ? "One line for each line. " : ""}${q.exact ? "Capital letters and spaces count." : "Capital letters and extra spaces don\u2019t matter."}`));
    submit = () => { const j = judge(q, input.value); input.setAttribute("aria-invalid", j.empty || !j.right); if (j.empty) { tell("ask", "Type your answer first."); input.focus(); } else j.right ? right() : wrong(j.slip); };
  } else if (q.kind === "table") {
    const inputs = [];
    area.append(grid(q.table, "as-table", (c, i, j) => {
      if (c !== null) return el("td", { html: html(c) });
      const input = el("input", { type: "text", class: "as-input", autocomplete: "off", spellcheck: "false", "aria-label": `${plain(q.table[0][j])}, ${q.table[i][0] === null ? `row ${i}` : plain(q.table[i][0])}` });
      inputs.push(input); return el("td", { class: "as-cell" }, input);
    }));
    submit = () => {
      const j = judge(q, inputs.map(i => i.value)), n = j.cells.filter(Boolean).length;
      if (j.empty) return tell("ask", "Fill in the empty cells.");
      inputs.forEach((e, i) => { e.setAttribute("aria-invalid", !j.cells[i]); e.dataset.state = j.cells[i] ? "right" : e.value.trim() ? "wrong" : ""; });
      j.right ? right() : wrong(`${n} of ${j.cells.length} cells ${n === 1 ? "is" : "are"} right.`);
    };
  } else if (q.kind === "words") {
    const id = newId();
    area.append(el("label", { class: "as-label", for: id }, "Your answer"), el("textarea", { id, class: "as-input", rows: Math.max(3, writing(q)) }));
    check.textContent = "Compare with a model answer";
    submit = () => { tell("shown", "Compare your answer with this one."); explain(false); };
  } else if (q.set?.points) {
    const p = plotter(q, look); area.append(p.element);
    submit = () => { const g = p.points(), j = judge(q, g), miss = q.set.points.filter(s => !g[s.name]); if (miss.length) return tell("ask", `Set point ${miss[0].name} first.`); const n = j.cells.filter(Boolean).length; j.right ? right() : wrong(`${n === 0 ? "None of the points is" : n === 1 ? "One point is" : `${n} points are`} in its place. Look at the order of the two numbers and at their signs.`); };
  } else if (q.set?.bits !== undefined) {
    const s = switches(q); area.append(s.element);
    submit = () => { const v = s.value(); v === q.set.bits ? right() : wrong(`These switches make ${v}.`); };
  } else {
    area.append(picture(q.draw, look), el("p", { class: "as-label" }, "Draw it on paper, then compare."));
    check.textContent = "Show the answer";
    submit = () => { tell("shown", "Compare your drawing with this one."); explain(true); };
  }

  return el("form", { class: "as-card", "data-kind": q.kind, novalidate: true, onsubmit: e => { e.preventDefault(); submit?.(); } },
    ask, q.code ? program(q) : null, q.figure ? picture(q.figure, look) : null, q.given ? grid(q.given, "as-table as-given") : null, area,
    el("div", { class: "as-buttons" }, check, reveal), say, more, el("div", { class: "as-moves" }, moves));
}

/** A plane that takes points by mouse, touch and keyboard. */
function plotter(q, look) {
  const F = q.draw.frame, snaps = [q.set.snap].flat(), step = i => snaps[i] ?? snaps[0], show = i => { const d = String(step(i)).split(".")[1]?.length ?? 0; return d ? Math.max(d, 2) : 0; }, names = q.set.points.map(p => p.name), set = {};
  let now = names[0], cur = [0, 0].map((v, i) => Math.min(Math.max(v, [F.x, F.y][i][0]), [F.x, F.y][i][1]));
  const X = v => F.left + (v - F.x[0]) / (F.x[1] - F.x[0]) * (F.right - F.left), Y = v => F.bottom - (v - F.y[0]) / (F.y[1] - F.y[0]) * (F.bottom - F.top);
  const fit = (v, i) => { const [lo, hi] = i ? F.y : F.x; return +Math.min(hi, Math.max(lo, Math.round(v / step(i)) * step(i))).toFixed(6); }, pair = p => `(${text(p[0], show(0))}, ${text(p[1], show(1))})`;
  const letter = (n, x, y) => `<text x="${x + 28 > F.w ? x - 11 : x + 11}" y="${y < 27 ? y + 24 : y - 9}"${x + 28 > F.w ? ' text-anchor="end"' : ""}>${esc(n)}</text>`;
  const live = el("p", { class: "as-where", role: "status" }), group = newId(), help = newId();
  const field = el("div", { class: "as-plane", tabindex: "0", role: "application", "aria-label": "Coordinate plane", "aria-describedby": help, html: q.draw.look(look) });
  const svg = field.querySelector("svg"), layer = document.createElementNS("http://www.w3.org/2000/svg", "g");
  svg.setAttribute("aria-hidden", "true"); svg.append(layer);
  const radios = names.map(n => el("input", { type: "radio", name: group, value: n, id: newId(), checked: n === now, onchange: () => { now = n; draw(); } })), spots = names.map(() => el("span", { class: "as-spot" }, "not set"));
  function draw() {
    const x = X(cur[0]), y = Y(cur[1]);
    layer.innerHTML = `<g class="as-cross"><path d="M${x - 13} ${y}H${x + 13}M${x} ${y - 13}V${y + 13}"/></g>` + names.filter(n => set[n]).map(n => `<g class="as-point"><circle cx="${X(set[n][0])}" cy="${Y(set[n][1])}" r="7"/>${letter(n, X(set[n][0]), Y(set[n][1]))}</g>`).join("");
    names.forEach((n, i) => { spots[i].textContent = set[n] ? pair(set[n]) : "not set"; radios[i].checked = n === now; });
  }
  function put() {
    set[now] = [...cur];
    const done = now; now = names.find(n => !set[n]) ?? now;
    live.textContent = `${done} is at ${pair(cur)}.${now !== done ? ` Now point ${now}.` : ""}`; draw();
  }
  field.addEventListener("click", e => {
    const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * F.w, py = (e.clientY - b.top) / b.height * F.h;
    cur = [fit(F.x[0] + (px - F.left) / (F.right - F.left) * (F.x[1] - F.x[0]), 0), fit(F.y[0] + (F.bottom - py) / (F.bottom - F.top) * (F.y[1] - F.y[0]), 1)]; put();
  });
  field.addEventListener("keydown", e => {
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (m) { cur = [fit(cur[0] + m[0] * step(0), 0), fit(cur[1] + m[1] * step(1), 1)]; live.textContent = pair(cur); draw(); } else if (e.key === "Enter" || e.key === " ") put(); else return;
    e.preventDefault();
  });
  draw();
  return { points: () => set, element: el("div", { class: "as-plot" }, el("p", { class: "as-help", id: help }, "Click or tap to set a point. With the keyboard, the arrow keys move the cross and Enter sets the point."), field, live,
    el("fieldset", { class: "as-names" }, el("legend", { class: "as-label" }, "Point to set"), radios.map((r, i) => el("label", { for: r.id }, r, el("span", {}, names[i]), " ", spots[i])))) };
}

/** Switches to press. */
function switches(q) {
  const n = q.draw.width8 ?? 8, on = Array(n).fill(false);
  const buttons = on.map((_, i) => el("button", { type: "button", class: "as-switch", "aria-pressed": "false", "aria-label": `Switch worth ${2 ** (n - 1 - i)}`, onclick: e => { on[i] = !on[i]; const b = e.currentTarget; b.setAttribute("aria-pressed", on[i]); b.querySelector("b").textContent = on[i] ? "1" : "0"; } }, el("span", {}, String(2 ** (n - 1 - i))), el("b", {}, "0")));
  return { value: () => on.reduce((v, b) => v * 2 + (b ? 1 : 0), 0), element: el("div", { class: "as-switches", role: "group", "aria-label": "Switches" }, buttons) };
}

// ── Paper ────────────────────────────────────────────────────────────

const points = n => `${n} point${n === 1 ? "" : "s"}`;
/** A form from forms.mjs, laid out for printing: the form, then its key on a new page. */
export function paper(element, form) {
  const f = data(form), name = `${f.what === "quiz" ? "Quiz" : "Exam"}, form ${f.letter}`, all = f.parts.flatMap(p => p.questions);
  const head = (h, line) => el("header", { class: "as-head" }, el("h2", { class: "as-title", html: html(h) }), el("p", { class: "as-line" }, line));
  const item = q => el("li", { class: "as-item", value: q.n, "data-kind": q.kind }, el("div", { class: "as-ask" }, el("span", { html: html(q.ask) }), " ", el("span", { class: "as-points" }, points(q.points))),
    q.code ? program(q) : null, q.figure ? picture(q.figure, "print") : null, q.given ? grid(q.given, "as-table as-given") : null,
    q.kind === "one" ? el("ol", { class: `as-options${q.choices.every(c => plain(c).length < 58 / q.choices.length && !plain(c).includes("\n")) ? " as-across" : ""}` }, q.choices.map(c => el("li", { html: said(c) }))) : null,
    q.kind === "several" ? el("ul", { class: "as-squares" }, q.choices.map((c, i) => el("li", { html: `<b>${LETTERS[i]}.</b> ${said(c)}` }))) : null,
    q.kind === "number" ? el("p", { class: "as-blank", "data-points": q.points }, "Answer ", el("span", { class: "as-rule" }), q.unit) : null,
    q.kind === "text" ? el("div", { class: "as-prints" }, lines(q.text).map(() => el("div"))) : null,
    q.kind === "table" ? grid(q.table, "as-table as-fill", c => el("td", c === null ? { class: "as-cell" } : { html: html(c) })) : null,
    q.kind === "words" ? el("div", { class: "as-lines" }, Array.from({ length: q.lines }, () => el("div"))) : null,
    q.kind === "draw" ? picture(q.draw, "print") : null);
  const solved = q => el("li", { class: "as-item", value: q.n },
    el("div", { class: "as-ask" }, el("span", { html: html(q.ask) }), " ", el("span", { class: "as-points" }, points(q.points))),
    q.code ? program(q) : null, q.kind === "table" ? grid(q.filled, "as-table") : q.kind === "draw" ? picture(q.drawn, "print") : null,
    el("dl", { class: "as-notes" }, [
      ...(q.kind === "table" || q.kind === "draw" ? [] : [["Answer", q.kind === "words" ? html(q.answer) : q.answer.split("\n").map(l => `<strong>${html(l)}</strong>`).join("<br>")]]),
      ...(q.within ? [["", `Accept answers up to ${+q.within.toFixed(3)} away.`]] : []), ["Why", html(q.why)],
      ...(q.work ?? []).map((w, i) => [i ? "" : "Steps", html(w)]), ...(q.score ?? []).map(([n, s]) => [points(n), html(s)]), ...(q.slips ?? []).map(([a, s]) => a[0] === "`" ? ["If", `${html(a)}: ${html(s)}`] : [`If ${a}`, html(s)]),
    ].flatMap(([a, b]) => [el("dt", { html: html(a) }), el("dd", { html: b })])));
  const many = Object.keys(f.goals).length > 1;
  const root = el("div", { class: "as-paper", "data-band": f.band },
    el("section", { class: "as-form", "aria-label": name }, head(f.title, `${f.course ? f.course + ". " : ""}${name}. ${points(f.points)}, ${f.minutes} minutes.`),
      el("p", { class: "as-names-line" }, el("span", {}, "Name"), el("span", {}, "Date"), el("span", {}, "Class")),
      f.parts.map(p => [p.title ? el("h3", { class: "as-part" }, p.title, " ", el("span", { class: "as-points" }, points(p.questions.reduce((s, q) => s + q.points, 0)))) : null, el("ol", { class: "as-list" }, p.questions.map(item))])),
    el("section", { class: "as-key", "aria-label": `Key of ${name}` }, head(f.title, `Key, ${f.what}, form ${f.letter}, code ${f.code}. For teachers.`), el("ol", { class: "as-list" }, all.map(solved)),
      el("h3", { class: "as-part" }, "What each question checks"),
      grid([["Question", "Points", ...(many ? ["Lesson"] : []), "Goal", "Standard", "Level"], ...all.map(q => [String(q.n), String(q.points), ...(many ? [q.lesson] : []), f.goals[q.lesson][q.goal - 1], q.std.join(", "), String(q.level)])], "as-table", (c, i, j) => el("td", j === (many ? 4 : 3) ? { html: c.split(", ").map(s => `<span class="as-std">${esc(s)}</span>`).join(", ") } : { html: html(c) }))));
  element.replaceChildren(root);
  return root;
}

/** Prints one paper and nothing else of the page. which: "form", "key" or "all". */
export function print(root, which = "all") {
  const path = []; for (let e = root.parentElement; e; e = e.parentElement) path.push(e);
  const page = document.documentElement, done = () => { page.classList.remove("as-printing"); path.forEach(e => e.classList.remove("as-path")); delete root.dataset.print; removeEventListener("afterprint", done); };
  path.forEach(e => e.classList.add("as-path")); page.classList.add("as-printing"); root.dataset.print = which;
  addEventListener("afterprint", done);
  globalThis.print();
}

// ── The maker ────────────────────────────────────────────────────────

/** A teacher picks a quiz or an exam, types a word, and prints. offer: what to choose from. "B" is a
 *  strand, "U9" a unit with the quizzes of its lessons, "B01" one quiz. A list of these works too. */
export function maker(element, { what, id, offer } = {}) {
  const only = offer ? [offer].flat() : null, units = plan.units.filter(u => u.minutes && (!only || only.some(o => o === u.id || o.length === 1 && u.lessons.every(l => l.startsWith(o)))));
  const lessons = Object.entries(plan.lessons).filter(([k, l]) => l.quiz && (!only || only.some(o => k.startsWith(o) || plan.units.find(u => u.id === o)?.lessons.includes(k))));
  const pick = el("select", { class: "as-input", id: newId() },
    lessons.length ? el("optgroup", { label: "Quizzes" }, lessons.map(([k, l]) => el("option", { value: `quiz ${k}`, selected: what === "quiz" && k === id }, l.title))) : null,
    units.length ? el("optgroup", { label: "Exams" }, units.map(u => el("option", { value: `exam ${u.id}`, selected: what === "exam" && u.id === id }, `${u.title} (${u.course})`))) : null);
  const code = el("input", { type: "text", class: "as-input", id: newId(), value: "", maxlength: 40, autocomplete: "off" }), letter = el("select", { class: "as-input", id: newId() }, [...FORMS].map(l => el("option", { value: l }, l)));
  const say = el("p", { class: "as-say", role: "status" }), out = el("div", { class: "as-out" }), tools = el("div", { class: "as-buttons", hidden: true });
  const field = (label, input, help) => el("div", { class: "as-row" }, el("label", { class: "as-label", for: input.id }, label), input, help ? el("p", { class: "as-help" }, help) : null);
  async function make() {
    const [w, k] = pick.value.split(" ");
    if (!code.value.trim()) { say.dataset.state = "ask"; say.textContent = "Type a word of your own first, such as maple."; code.focus(); return; }
    say.textContent = "Making it."; tools.hidden = true;
    try {
      const f = await makeForm(w, k, code.value, letter.value), root = paper(out, f);
      say.dataset.state = "right"; say.textContent = `Form ${f.letter} for the word ${tidy(code.value)} is ready. The same word and letter always make this form again.`;
      tools.replaceChildren(button("Print the form and the key", () => print(root, "all")), button("Print the form", () => print(root, "form")), button("Print the key", () => print(root, "key"))); tools.hidden = false;
    } catch (e) { out.replaceChildren(); say.dataset.state = "wrong"; say.textContent = "This one isn't ready yet."; console.error(e); }
  }
  const root = el("section", { class: "as-maker", "aria-label": "Quiz and exam maker" }, el("form", { class: "as-card", onsubmit: e => { e.preventDefault(); make(); } },
    field("Quiz or exam", pick), field("A word of your own", code, "It decides the questions and the numbers. Keep it to yourself until the class has the paper."), field("Form", letter, "Each letter is another set of questions for the same word."),
    el("div", { class: "as-buttons" }, el("button", { type: "submit", class: "as-button as-check" }, "Make it"))), say, tools, out);
  element.replaceChildren(root);
  return root;
}
