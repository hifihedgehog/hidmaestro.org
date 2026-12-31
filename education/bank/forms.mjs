// Builds a quiz or an exam. The same code and letter always give the same form.
//
//   node forms.mjs quiz E04 --code spring --form A
//   node forms.mjs exam U3 --code spring --form A,B      several forms come as a list
//
// In a browser: import { quizForm, examForm, load } from "./forms.mjs".
import { build, random, slack, show, text, answer, filled, plain, ticks, typed, isCode, lines as codeLines, LETTERS, unit as unitText } from "./lib.mjs";
import * as plan from "./units.mjs";

export const FORMS = "ABCDEF";
export const tidy = code => String(code ?? "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40) || "print";
export const load = async lesson => (await import(`./${lesson}.mjs`)).default;

// ── Room on paper ────────────────────────────────────────────────────

/** About how many millimeters a question takes on paper, at 12 point type. */
export function room(q, band = "6-8") {
  const lines = (s, wide = 80) => Math.max(1, Math.ceil(plain(s).length / wide));
  let mm = 9 + 5.6 * lines(q.ask);
  if (q.figure) mm += 5 + q.figure.height * .2156;
  if (q.code) mm += 6 + 4.1 * codeLines(q.code).length;
  if (q.given) mm += 5 + 8.6 * q.given.length;
  if (q.kind === "one" || q.kind === "several") {
    const across = q.kind === "one" && q.choices.every(c => plain(c).length < 58 / q.choices.length && !String(c).includes("$") && !plain(c).includes("\n"));
    mm += across ? 8 : q.choices.reduce((s, c) => s + (isCode(c) ? 2 + 4.6 * codeLines(c.code).length : 6.4 * lines(c, 74)), 2);
  }
  if (q.kind === "number") mm += 12 + 15 * (q.points - 1);
  if (q.kind === "text") mm += 5 + 9.5 * codeLines(q.text).length;
  if (q.kind === "table") mm += 5 + 9.4 * q.table.length;
  if (q.kind === "words") mm += 4 + 9.5 * writing(q);
  if (q.kind === "draw") mm += 5 + q.draw.height * .2156;
  // Type and lines for younger students are larger.
  return mm * ({ "K-2": 1.6, "3-5": 1.25 }[band] ?? 1);
}
/** Writing lines for an answer in words. */
export const writing = q => q.lines ?? Math.min(6, 1 + q.points * 2);

// ── Choosing questions ───────────────────────────────────────────────

const ones = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
const sum = a => a.reduce((s, v) => s + v, 0);
export const isWords = q => q.kind === "words";

const kept = new WeakMap();
/** Every set of questions of a bank that meets the blueprint: a bit mask and its millimeters on
 *  paper, the shortest first. */
function sets(bank, want) {
  const id = JSON.stringify([want.points, want.minutes, want.questions, want.words]);
  if (!kept.has(bank)) kept.set(bank, new Map());
  if (!kept.get(bank).has(id)) kept.get(bank).set(id, find(bank, want));
  return kept.get(bank).get(id);
}
function find(bank, want) {
  const q = bank.questions, n = q.length;
  const made = q.map(t => build(bank, t, "room")), size = made.map(q => room(q, plan.lessons[bank.lesson]?.band ?? bank.band)), words = made.map(isWords);
  const goals = new Set(q.map(t => t.goal)), old = bank.grades[0] >= 6, some = words.some(Boolean), out = [];
  const why = { points: 0, minutes: 0, goals: 0, levels: 0, words: 0, family: 0 };
  for (let m = 1; m < 1 << n; m++) {
    const c = ones(m);
    if (want.questions && (c < want.questions[0] || c > want.questions[1])) continue;
    let points = 0, minutes = 0, two = 0, three = 0, mm = 0, w = 0, g = 0, twins = false;
    const fam = new Set();
    for (let i = 0; i < n; i++) if (m >> i & 1) {
      const t = q[i]; points += t.points; minutes += t.minutes; mm += size[i]; w += words[i]; g |= 1 << t.goal;
      if (t.level === 2) two += t.points; if (t.level === 3) three += t.points;
      if (t.family) { if (fam.has(t.family)) twins = true; fam.add(t.family); }
    }
    if (points !== want.points) { why.points++; continue; }
    if (minutes > want.minutes + 1e-9) { why.minutes++; continue; }
    if (ones(g) < goals.size) { why.goals++; continue; }
    if (old && (two * 3 < points - 1e-9 || three * 5 < points - 1e-9)) { why.levels++; continue; }
    if (twins) { why.family++; continue; }
    if (want.words && some && !w || !want.words && w > 2) { why.words++; continue; }
    out.push([m, mm]);
  }
  if (!out.length) throw new Error(`${bank.lesson}: no set of its ${n} questions gives ${want.points} points in ${want.minutes} minutes with every goal and enough of level 2 and 3. Sets that failed first by: ${Object.entries(why).filter(e => e[1]).map(e => e.join(" ")).join(", ")}`);
  return out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** Shares the paper of an exam among its lessons, by their points at first. A lesson with many
 *  figures takes more, and the others take less: enough
 *  to choose from thirty sets each, or from fewer where the paper is short. */
function shares(banks, wants) {
  const least = n => banks.map((b, i) => { const s = sets(b, wants[i]); return s[Math.min(n, s.length) - 1][1] + 1; }), tight = new Set();
  const need = [30, 10, 3, 1].map(least).find((mm, i) => i === 3 || sum(mm) <= plan.examRoom);
  if (sum(need) > plan.examRoom) throw new Error(`the questions take more than three sheets: ${banks.map((b, i) => `${b.lesson} ${Math.round(need[i])} mm`).join(", ")}, and there are ${plan.examRoom} mm. Shorter questions or smaller figures help`);
  for (;;) {
    const left = plan.examRoom - sum([...tight].map(i => need[i])), points = sum(wants.filter((_, i) => !tight.has(i)).map(w => w.points));
    const room = wants.map((w, i) => tight.has(i) ? need[i] : left * w.points / points), more = room.findIndex((mm, i) => !tight.has(i) && mm < need[i]);
    if (more < 0) return room;
    tight.add(more);
  }
}

/** The questions of form `letter`: the set that shares the least with the forms before it. */
function choose(bank, want, code, letter) {
  const id = JSON.stringify(want), all = sets(bank, want).filter(s => s[1] <= want.room).map(s => s[0]).sort((a, b) => a - b);
  if (!all.length) throw new Error(`${bank.lesson}: every set that fits the blueprint is too long for ${Math.round(want.room)} mm of paper`);
  const n = bank.questions.length, used = Array(n).fill(0), r = random(`${bank.lesson}/${id}/${code}`);
  // The points of the harder levels: a form is no easier than the one before it, where the bank allows it.
  const hard = m => [2, 3].map(l => sum(bank.questions.map((q, i) => m >> i & 1 && q.level === l ? q.points : 0)));
  let mask = 0, last = 0, first = null;
  for (const l of FORMS.slice(0, FORMS.indexOf(letter) + 1)) {
    const order = r.shuffle(all);
    let best = Infinity;
    // The first form leaves room for a second one that shares nothing with it.
    const cost = l === "A" ? m => Math.min(...all.map(o => ones(o & m))) : m => { let c = 4 * ones(m & last); for (let i = 0; i < n; i++) if (m >> i & 1) c += 5 * used[i] ** 2; const h = hard(m); return c + .1 * (Math.abs(h[0] - first[0]) + Math.abs(h[1] - first[1])); };
    for (const m of l === "A" ? order.slice(0, 80) : order) { const c = cost(m); if (c < best) { best = c; mask = m; if (!c) break; } }
    for (let i = 0; i < n; i++) if (mask >> i & 1) used[i]++;
    last = mask; first ??= hard(mask);
  }
  return bank.questions.filter((_, i) => mask >> i & 1);
}

/** What makes two questions the same for a student who saw the other form. */
export const face = q => JSON.stringify([plain(q.ask), q.figure?.alt, q.given, q.choices && q.choices.map(ticks).sort(), q.table, q.code]);

// What a student sees of a question before answering it.
const printed = q => [q.ask, ...(q.choices ?? []).map(ticks), ...(q.given ?? []).flat(), ...(q.table ?? []).flat().filter(c => c !== null), q.figure?.alt ?? "", q.draw?.alt ?? ""].map(s => plain(s)).join("\n") + "\n" + (q.code ?? "");
// The answers somebody could copy: three digits and more, a row of bits, a hex number, a formula.
// Single words and the places 1 to 256 stand in many questions and give nothing away.
const copied = s => !/^(1|2|4|8|16|32|64|128|256)$/.test(s) && (/^[01 ]{4,}$/.test(s) || /^#?(?=.*[A-F])(?=.*\d)[0-9A-F ]{2,}$/.test(s) || s.replace(/\D/g, "").replace(/^0+|0+$/g, "").length >= 3 || /[=²³√]/.test(s) && /\d/.test(s));
const keys = q => (q.kind === "one" ? [plain(ticks(q.choices[q.right]))] : q.kind === "text" ? [q.text] : q.kind === "number" || q.kind === "table" ? answer(q).split(/, (?!\d{3}\b)/).map(s => s.replace(/ .*$/, "")) : []).map(s => s.trim()).filter(copied);
/** Does question p print an answer of question q? Gives that answer. */
export function tells(p, q) {
  const flat = s => s.replace(/(\d),(?=\d{3}(?!\d))/g, "$1"), t = flat(printed(p));
  return keys(q).map(flat).find(k => new RegExp(`(?:^|[^\\w.,])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w]|[.,]\\d)`, "i").test(t));
}

/** The questions of a form out of one bank, or out of several for an exam. */
function draw(banks, wants, code, letter) {
  const before = new Map(), clash = (p, q) => tells(p, q) || tells(q, p);
  let made = [];
  for (const l of FORMS.slice(0, FORMS.indexOf(letter) + 1)) {
    // New numbers when an earlier form already has this very question, or when one
    // question of this form would print the answer of another.
    const fresh = (bank, t, others, from = 0) => {
      const old = before.get(bank.lesson + t.id);
      let some = null;
      for (let k = from; k < from + 40; k++) {
        const c = build(bank, t, `${code}/${l}${k ? "/" + k : ""}`);
        if (old?.has(face(c))) continue;
        if (!others.some(p => clash(p, c))) return [c, true];
        some ??= c;
      }
      return [some ?? build(bank, t, `${code}/${l}`), false];
    };
    made = [];
    banks.forEach((bank, i) => {
      for (const t of choose(bank, wants[i], code, l)) {
        const [q, good] = fresh(bank, t, made.map(m => m.q));
        // Some questions name a number in every version, like the 255 that is 100 percent.
        // Then the question it would answer gets new numbers.
        if (!good) made.forEach((m, j) => {
          if (!clash(m.q, q)) return;
          const [p, free] = fresh(m.bank, m.t, [...made.filter((_, k) => k !== j).map(o => o.q), q], 40);
          if (free) m.q = p;
        });
        made.push({ bank, t, q });
      }
    });
    for (const { bank, t, q } of made) before.set(bank.lesson + t.id, (before.get(bank.lesson + t.id) ?? new Set()).add(face(q)));
  }
  return made.map(m => m.q);
}

// ── Forms ────────────────────────────────────────────────────────────

const easy = (a, b) => a.level - b.level || a.minutes - b.minutes || a.points - b.points;
function finish(form, parts, times = 1) {
  let n = 0;
  form.parts = parts.filter(p => p.questions.length).map(p => ({ ...p, questions: p.questions.map(q => ({ ...q, n: ++n, points: q.points * times, ...(q.score && { score: q.score.map(([k, s]) => [k * times, s]) }) })) }));
  form.points = sum(form.parts.flatMap(p => p.questions.map(q => q.points)));
  form.count = n;
  return form;
}
const check = letter => { if (!FORMS.includes(letter) || letter.length !== 1) throw new Error(`a form is one of ${FORMS.split("").join(", ")}, not ${letter}`); };

export function quizForm(bank, code = "print", letter = "A") {
  check(letter); code = tidy(code);
  const l = plan.lessons[bank.lesson] ?? bank, want = { ...plan.quiz, ...bank.quiz };
  return finish({ what: "quiz", id: bank.lesson, title: l.title, band: l.band, code, letter, minutes: want.minutes, goals: { [bank.lesson]: bank.goals }, titles: { [bank.lesson]: l.title } },
    [{ title: "", questions: draw([bank], [{ ...want, words: 0 }], code, letter).sort(easy) }]);
}

/** banks: those of the unit's lessons, in any order. */
export function examForm(unit, banks, code = "print", letter = "A") {
  check(letter); code = tidy(code);
  const total = sum(Object.values(unit.points)), mine = unit.lessons.map(id => {
    const bank = banks.find(b => b.lesson === id);
    if (!bank) throw new Error(`the exam of ${unit.id} needs the questions of ${id}`);
    return bank;
  }), wants = mine.map(b => ({ points: unit.points[b.lesson], minutes: unit.minutes * unit.points[b.lesson] / total, words: 1 })), rooms = shares(mine, wants);
  const all = draw(mine, wants.map((w, i) => ({ ...w, room: rooms[i] })), `${unit.id}/${code}`, letter).map((q, i) => [q, i]).sort(([a, i], [b, j]) => easy(a, b) || i - j).map(q => q[0]);
  return finish({ what: "exam", id: unit.id, title: unit.title, course: unit.course, band: unit.band, code, letter, minutes: unit.minutes, goals: Object.fromEntries(banks.map(b => [b.lesson, b.goals])), titles: Object.fromEntries(banks.map(b => [b.lesson, plan.lessons[b.lesson]?.title ?? b.title])) },
    [{ title: "Choose", questions: all.filter(q => q.kind === "one" || q.kind === "several") }, { title: "Work it out", questions: all.filter(q => ["number", "text", "table", "draw"].includes(q.kind)) }, { title: "Explain", questions: all.filter(isWords) }], unit.times);
}

/** A form by names alone: form("quiz", "E04", "spring", "B"). It loads the banks it needs. */
export async function form(what, id, code, letter) {
  if (what === "quiz") return quizForm(await load(id), code, letter);
  const unit = plan.units.find(u => u.id === id);
  if (!unit) throw new Error(`there is no unit ${id}`);
  if (!unit.minutes) throw new Error(`${id} has no exam`);
  return examForm(unit, await Promise.all(unit.lessons.map(load)), code, letter);
}

/** The other answers that count, for a person who scores by hand: { list, rule }. Answers that differ
 *  only in their spaces, commas, parentheses or order, or in 0x or an article, are told as a rule. */
function also(q) {
  const an = /^an? (?!(?:and|or|[a-z])\b)/i, words = s => String(s).replace(/`/g, "").replace(an, "").toLowerCase().replace(/\b(the|on|at|and)\b|\b0x|[,+-]/g, " ").split(/\s+/).filter(Boolean).map(w => w.replace(/^0+(?=.)/, "")), core = s => words(s).sort().join(" "), joined = s => String(s).toLowerCase().replace(/[\s,]|\band\b/g, "");
  const list = [], rules = [], rule = s => { if (!rules.includes(s)) rules.push(s); };
  const plainly = (a, s) => {
    if (/^\s*0x/i.test(s) && !/^\W*0x/i.test(a)) rule("0x in front is fine.");
    if (/^(on |at )?the /.test(s)) rule("\u201cThe\u201d in front is fine.");
    if (an.test(s) && !an.test(a)) rule("\u201cA\u201d in front is fine.");
    if (words(s).join(" ") !== words(a).join(" ")) rule("Another order is fine.");
    else if (/,|\band\b/.test(s) && !/,|\band\b/.test(a)) rule("Commas are fine.");
  };
  if (q.kind === "text") {
    const bare = /^[\w\s,.+-]+$/.test(q.text), flat = bare ? core : s => typed(s, q.exact).replace(/[\s()]/g, ""), parens = s => s.split("(").length, tight = s => s.replace(/[()]/g, "");
    for (const s of q.same ?? []) {
      const kin = [q.text, ...list].find(a => flat(a) === flat(s));
      if (kin === undefined) { if (bare && joined(s) === joined(q.text)) rule("Spaces may be left out."); else list.push(s); continue; }
      if (bare) { plainly(kin, s); continue; }
      if (parens(s) > parens(kin)) rule("More parentheses are fine where they change nothing.");
      if (q.exact && tight(typed(s, true)) !== tight(typed(kin, true))) rule("Other spaces are fine.");
    }
    rules.unshift(!q.exact ? "Capital letters and extra spaces don\u2019t count." : rules.includes("Other spaces are fine.") ? "Capital letters count." : "Capital letters and spaces count.");
    return { list: list.map(s => ticks({ code: s }).replace(/\n/g, "  ")), rule: rules.join(" ") };
  }
  if (q.kind !== "table") return undefined;
  for (const b of q.blanks) {
    const rest = [];
    for (const s of b.accept ?? []) { const kin = [b.answer, ...rest].find(a => core(a) === core(s)); if (kin === undefined) rest.push(s); else plainly(kin, s); }
    const said = `${rest.join(" or ")} for ${b.answer}`;
    if (rest.length && !list.includes(said)) list.push(said);
  }
  return list.length || rules.length ? { list, rule: rules.join(" ") } : undefined;
}

/** A form as plain data for the paper: answers in words, tables filled in, figures as SVG. */
export const data = f => ({ ...f, parts: f.parts.map(p => ({ ...p, questions: p.questions.map(q => ({
  ...q, answer: answer(q), also: also(q), lines: q.kind === "words" ? writing(q) : undefined, unit: unitText(q.unit),
  filled: q.kind === "table" ? filled(q) : undefined,
  slips: q.kind === "text" ? q.slips.map(([v, s]) => [ticks({ code: v }).replace(/\n/g, ", "), s]) : q.kind === "number" ? q.slips.map(([v, s, u]) => { const said = show({ number: v, round: q.round ?? Math.min(4, (String(+v.toFixed(4)).split(".")[1] ?? "").length), plain: q.plain }); return [said + unitText(u ?? q.unit, said), s]; }) : q.slips?.map((s, i) => s && [LETTERS[i], s]).filter(Boolean),
  // Said in the key only where it is more than the rounding itself.
  within: q.kind === "number" && slack(q) > .6 * 10 ** -(q.round ?? 3) ? slack(q) : undefined })) })) });

const args = globalThis.process?.argv;
if (args?.[1] && import.meta.url.endsWith("/" + args[1].replace(/\\/g, "/").split("/").pop()) && /forms\.mjs$/.test(args[1])) {
  const opt = (n, d) => { const i = args.indexOf("--" + n); return i < 0 ? d : args[i + 1]; };
  const [what, id] = args.slice(2), out = [];
  if (!["quiz", "exam"].includes(what) || !id) { console.error("node forms.mjs quiz E04 --code spring --form A\nnode forms.mjs exam U3 --code spring --form A,B"); process.exit(2); }
  const letters = opt("form", "A").toUpperCase().split(",");
  for (const l of letters) out.push(data(await form(what, id, opt("code", "print"), l)));
  console.log(JSON.stringify(letters.length > 1 ? out : out[0], null, 1));
}
