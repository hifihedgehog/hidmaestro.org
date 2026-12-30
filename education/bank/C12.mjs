// The questions of C12, "The Torn Circle". Every key is worked out twice: by running C# in the lab's interpreter, and by
// going through all orders in which the steps of two threads can come.
import { runAll } from "../code/lab.mjs";
import { text } from "./lib.mjs";

const PAIRS = [["x", "y"], ["low", "high"], ["width", "height"], ["row", "column"], ["left", "right"], ["hour", "minute"], ["speed", "angle"], ["north", "east"]];
const DOORS = ["door", "gate", "key", "guard", "latch", "token", "turn", "pass", "ticket", "seat"];
const STD = { find: ["OS-Concurrency outcome 6"], explain: ["CTE-IT.3031.CTS0060.4.6"], repair: ["PDC-Coordination outcome 1"], test: ["Task T-26"], cost: ["3B-AP-11", "HS-ALG-PS-03"], ways: ["PD-02"] };

// ── Two threads, step by step ────────────────────────────────────────

/** Every result that the reader can get. A step is "lock door", "unlock door", "write x" or "read x". */
function results(worker, main) {
  const out = new Set();
  (function go(i, j, held, mem, got) {
    if (i === worker.length && j === main.length) { out.add(got.join()); return; }
    for (const [who, list, k] of [["worker", worker, i], ["main", main, j]]) {
      if (k === list.length) continue;
      const [what, name] = list[k].split(" ");
      if (what === "lock" && held[name]) continue;                    // it waits
      const h = { ...held, ...(what === "lock" && { [name]: who }), ...(what === "unlock" && { [name]: null }) };
      go(i + (who === "worker"), j + (who === "main"), h, what === "write" ? { ...mem, [name]: "new" } : mem, what === "read" ? [...got, mem[name] ?? "old"] : got);
    }
  })(0, 0, {}, {}, []);
  return [...out];
}
const tears = (worker, main) => results(worker, main).some(r => new Set(r.split(",")).size > 1);

/** The steps of some lines of C#, each a bare statement or `lock (name) { … }` on one line. */
const steps = (lines, shared) => lines.flatMap(l => {
  const m = l.match(/^lock \((\w+)\) \{ (.*) \}$/), body = (m ? m[2] : l).split(";").map(s => s.trim()).filter(Boolean).flatMap(s => {
    const w = s.match(/^(\w+) = (.+)$/);
    return w && shared.includes(w[1]) ? ["write " + w[1]] : (w ? w[2] : s).match(/\w+/g).filter(n => shared.includes(n)).map(n => "read " + n);
  });
  return m ? ["lock " + m[1], ...body, "unlock " + m[1]] : body;
});

/** The six orders of two writes and two reads. */
const ORDERS = [["W0", "W1", "R0", "R1"], ["W0", "R0", "W1", "R1"], ["W0", "R0", "R1", "W1"], ["R0", "W0", "W1", "R1"], ["R0", "W0", "R1", "W1"], ["R0", "R1", "W0", "W1"]];
const isNew = (order, k) => order.indexOf("W" + k) < order.indexOf("R" + k), torn = order => isNew(order, 0) !== isNew(order, 1);

const kept = new Map();
/** Runs a program in the lab's C#. It stops the question when the program does not run. */
function run(source) {
  if (kept.has(source)) return kept.get(source);
  const r = runAll(source, { seed: 1 });
  if (!r.ok) throw new Error(`the program stopped: ${JSON.stringify(r.error)}`);
  if (kept.size > 300) kept.clear();
  kept.set(source, r);
  return r;
}
/** Runs one line of a reader against a worker that naps between its two writes. Is a pair torn? */
function runTears(line, [a, b], door) {
  const r = run(`var pad = new Pad();\nobject ${door} = new();\ndouble ${a} = 0, ${b} = 0;\nvar worker = new Thread(() =>\n{\n    for (int i = 1; i < 19; i++)\n    {\n        lock (${door})\n        {\n            ${a} = 0.05 * i;\n            Thread.Sleep(1);\n            ${b} = 0.05 * i;\n        }\n        Thread.Sleep(1);\n    }\n});\nworker.Start();\nwhile (worker.IsAlive)\n{\n    ${line.replace("Show(", "pad.Stick(")}\n    Thread.Sleep(1);\n}`);
  return r.sent.some(s => Math.abs(s.sticks[0][0] + s.sticks[0][1]) > 0.03);
}

const pairOf = p => `(${p.join(", ")})`;
const TERMS = {
  "race condition": ["bug", "A race condition is a bug whose outcome depends on which thread gets there first.", "Two threads add to one counter, and the total depends on which of them gets there first. What is such a bug called?", "A program gives 200 on one day and 199 on the next, because its threads came in another order. What is such a bug called?"],
  "critical section": ["code", "A critical section is code that uses shared data. One thread at a time may be in it.", "These four lines change an account that several threads use. One thread at a time may run them. What is such a piece of code called?", "Between these two braces a thread uses shared data, and it has to be alone there. What is such a piece of code called?"],
  "mutual exclusion": ["guarantee", "Mutual exclusion is the guarantee that one thread at a time is inside.", "While one thread changes the shared list, every other thread that wants to change it stays outside. What is this guarantee called?", "Two threads are never in the code for the shared account at the same time. What is this guarantee called?"],
  lock: ["object", "A lock is an object that one thread at a time can hold.", "One thread holds this object, and the next one waits until it is free. What is such an object called?", "A thread has to get this object before it goes in, and it gives it back when it comes out. What is such an object called?"],
  atomic: ["write", "A write is atomic when no other thread ever sees it half done.", "Other threads see the old value or the new one, and never something in between. What is such a write called?", "This write is done as a whole. No other thread can look into the middle of it. What is such a write called?"],
};

export default {
  lesson: "C12",
  title: "The Torn Circle",
  grades: [13, 13],
  goals: [
    "Find the order of steps that makes a pair of x and y that never existed.",
    "Repair the program with a lock, and say what the lock guarantees and what it costs.",
    "Repair it without a lock by swapping one reference, and compare the two.",
  ],
  questions: [
    {
      id: "term", goal: 1, std: STD.explain, level: 1, points: 1, minutes: 1,
      make(r) {
        const names = Object.keys(TERMS), term = r.pick(names), ask = r.pick(TERMS[term].slice(2)), all = [term, ...r.sample(names.filter(n => n !== term), 2)];
        return {
          ask,
          choices: all, right: 0, slips: all.map(n => n === term ? null : TERMS[n][1]),
          why: TERMS[term][1],
          again: names.find(n => ask.match(/(\w+) called\?$/)[1] === TERMS[n][0]),
        };
      },
    },
    {
      id: "which-pair", goal: 1, std: STD.find, level: 2, points: 1, minutes: 1, family: "order",
      make(r) {
        const [p, q] = r.pick(PAIRS), o = r.pick([...ORDERS, ORDERS[2], ORDERS[3], ORDERS[2], ORDERS[3]]), v = r.sample([2, 3, 4, 5, 6, 7, 8, 9], 4), old = v.slice(0, 2), now = v.slice(2);
        const line = { W0: `${p} = ${now[0]};`, W1: `${q} = ${now[1]};`, R0: `a = ${p};`, R1: `b = ${q};` }, wide = Math.max(...Object.values(line).map(s => s.length)) + 3;
        const got = [0, 1].map(k => (isNew(o, k) ? now : old)[k]), all = [got, [old[0], now[1]], [now[0], old[1]], now, old].filter((c, i, l) => l.findIndex(d => d.join() === c.join()) === i);
        const say = k => `\`${line["R" + k]}\` runs ${isNew(o, k) ? "after" : "before"} \`${line["W" + k]}\`, so \`${"ab"[k]}\` is ${got[k]}.`;
        return {
          ask: `At first \`${p}\` is ${old[0]} and \`${q}\` is ${old[1]}. The lines of two threads come in this order. Which pair does the main thread get in \`a\` and \`b\`?`,
          code: o.map(s => line[s].padEnd(wide) + (s[0] === "W" ? "// the worker" : "// the main thread")).join("\n"),
          choices: all.map(pairOf), right: 0, slips: all.map((c, i) => i ? say(c[0] !== got[0] ? 0 : 1) : null),
          why: `${say(0)} ${say(1)}${torn(o) ? " This pair is torn." : ""}`,
          again: pairOf(run(`double ${p} = ${old[0]}, ${q} = ${old[1]}, a = 0, b = 0;\n${o.map(s => line[s]).join("\n")}\nConsole.WriteLine($"{a} {b}");`).text.trim().split(" ")),
        };
      },
    },
    {
      id: "torn-orders", goal: 1, std: STD.find, level: 2, points: 2, minutes: 2, family: "order",
      make(r) {
        const pair = r.pick(PAIRS), some = r.shuffle([...ORDERS.filter(torn), ...r.sample(ORDERS.filter(o => !torn(o)), 2)]);
        const say = o => o.map(s => (s[0] === "W" ? "write " : "read ") + pair[s[1]]).join(", ");
        const ran = o => run(`double ${pair[0]} = 1, ${pair[1]} = 1, a = 0, b = 0;\n${o.map(s => s[0] === "W" ? `${pair[s[1]]} = 2;` : `${"ab"[s[1]]} = ${pair[s[1]]};`).join("\n")}\nConsole.WriteLine(a == b);`).text.trim();
        return {
          ask: `The worker writes \`${pair[0]}\`, then \`${pair[1]}\`. The main thread reads \`${pair[0]}\`, then \`${pair[1]}\`. Which orders give a pair that never existed? Choose all.`,
          choices: some.map(say), rights: some.flatMap((o, i) => torn(o) ? [i] : []),
          slips: some.map(o => torn(o) ? null : isNew(o, 0) ? "Each number is read after its write, so both are new." : "Each number is read before its write, so both are old."),
          why: "A pair is torn when one of its numbers is read before its write and the other one after it.",
          again: some.filter(o => ran(o) === "False").map(say),
        };
      },
    },
    {
      id: "torn-share", goal: 1, std: STD.explain, level: 2, points: 2, minutes: 2,
      make(r) {
        const [p, q] = r.pick(PAIRS), a = r.int(1, 5), b = r.pick([1, 2, 3, 4, 5].filter(n => n !== a)), all = a + b, n = all * r.pick([20, 30, 40, 50, 60, 80, 100]), ticks = k => `${k} ${k === 1 ? "tick" : "ticks"}`;
        return {
          ask: `The worker writes \`${p}\`, naps ${ticks(a)}, writes \`${q}\`, naps ${ticks(b)}, and so on. The main thread reads both once a tick. How many of ${r.n(n)} reads give a torn pair?`,
          number: n * a / all,
          slips: [[n * b / all, `This is the number of true pairs. The pair is torn from the write of \`${p}\` to the write of \`${q}\`.`], [n / 2, "Half of the reads would be right for two naps of equal length."]],
          why: `The pair is torn from the write of \`${p}\` to the write of \`${q}\`. That is ${a} of ${all} ticks.`,
          work: [`$${text(n)} \\times \\frac{${a}}{${all}} = ${text(n * a / all)}$`],
          again: Array.from({ length: n }, (_, k) => k % all < a).filter(Boolean).length,
        };
      },
    },
    {
      id: "it-passed", goal: 1, std: [...STD.test, ...STD.explain], level: 3, points: 3, minutes: 3,
      make(r) {
        const [p, q] = r.pick(PAIRS), n = r.int(3, 60) * 5;
        return {
          ask: `Two threads share \`${p}\` and \`${q}\` without a lock. In ${n} runs no pair was torn. Is the program right? Say why, and name an order of steps they may have missed.`,
          words: `No. A run shows only the order of steps that came up in it. The others are still possible, such as write ${p}, read ${p}, read ${q}, write ${q}. That order gives the new \`${p}\` with the old \`${q}\`.`,
          score: [[1, "Says no."], [1, "Says that the runs show only some of the possible orders."], [1, "Names an order in which the main thread reads one number before its write and the other one after it."]],
          lines: 3,
          why: "A test can show that a mistake is there. It can't show that none is there.",
          again: [[tears(["write a", "write b"], ["read a", "read b"]), true], [ORDERS.filter(torn).length, 2]],
        };
      },
    },
    {
      id: "guarantee", goal: 2, std: STD.repair, level: 1, points: 2, minutes: 1.5,
      make(r) {
        const door = r.pick(DOORS);
        const good = r.sample([`No other thread is in a block that locks \`${door}\``, `A thread that asks for \`${door}\` now has to wait`, "At the closing brace the next thread can get the lock"], 2);
        const wrong = r.sample([["The computer stops all other threads for that time", "The others run on. Only a thread that asks for the same lock waits."], ["No other thread can read the variables in that block", "A lock guards blocks and no variables. A thread that never asks for it can read them."],
          ["The system never interrupts it before the block ends", "The system can interrupt it at any time. It keeps the lock, so the others still wait."], ["The block runs faster than the same lines without a lock", "A lock makes nothing faster. Whoever comes second has to wait."]], 2);
        // One at a time, as the orders show: with the lock no pair is torn, and a thread that never asks reads in between.
        const L = ["lock d", "write a", "write b", "unlock d"], one = !tears(L, ["lock d", "read a", "read b", "unlock d"]) && tears(L, ["read a", "read b"]) && results(L, ["lock d", "read a", "unlock d"]).length === 2;
        return {
          ask: `A thread is in a block with \`lock (${door})\`. What is guaranteed? Choose all.`,
          choices: [...good, ...wrong.map(w => w[0])], rights: [0, 1], slips: [null, null, ...wrong.map(w => w[1])],
          why: `One thread at a time can hold the lock \`${door}\`. Whoever asks for it in the meantime waits until it is free.`,
          again: one ? good : [],
        };
      },
    },
    {
      id: "what-is-wrong", goal: 2, std: [...STD.find, ...STD.repair], level: 2, points: 2, minutes: 2, family: "line",
      make(r) {
        const pair = r.pick(PAIRS), [p, q] = pair, [door, gate] = r.sample(DOORS, 2), [v, w] = r.sample([2, 3, 4, 5, 6, 7, 8, 9], 2), k = r.int(0, 3);
        const names = ["The two threads lock different objects", "The main thread takes no lock", "The worker lets go between its two writes", "The main thread lets go between its two reads"];
        const worker = k === 2 ? [`lock (${door}) { ${p} = ${v}; }`, `lock (${door}) { ${q} = ${w}; }`] : [`lock (${door}) { ${p} = ${v}; ${q} = ${w}; }`];
        const main = [[`lock (${gate}) { Show(${p}, ${q}); }`], [`Show(${p}, ${q});`], [`lock (${door}) { Show(${p}, ${q}); }`], [`lock (${door}) { a = ${p}; }`, `lock (${door}) { b = ${q}; }`, "Show(a, b);"]][k];
        const slips = [
          k === 1 ? "Only one of the threads takes a lock here." : `Every \`lock\` in this program names \`${door}\`.`,
          k === 0 ? `It takes \`${gate}\`. That is a lock, but it is another one.` : `It does take \`${door}\`.`,
          "Both writes stand in one block.", k === 1 ? "The main thread never has the lock." : "Both reads stand in one block."];
        const why = [`The worker holds \`${door}\`, and the main thread asks for \`${gate}\`. So both are inside at the same time.`, "A lock stops only a thread that asks for it. The main thread never asks.",
          `After the first write the lock is free. The main thread can come in and read the new \`${p}\` with the old \`${q}\`.`, "Between its two reads the main thread gives the lock back. The worker can write both numbers there."][k];
        // The second way repairs one thing at a time and looks which repair ends the torn pairs.
        const W = steps(worker, pair), M = steps(main, pair), first = W[0].slice(5), one = l => l.map(s => s.replace(/^(lock|unlock) .*/, `$1 ${first}`)), joined = l => [l[0], ...l.slice(1, -1).filter(s => !/lock/.test(s)), l.at(-1)];
        const repairs = [[one(W), one(M)], [W, M.some(s => /lock/.test(s)) ? M : [`lock ${first}`, ...M, `unlock ${first}`]], [joined(W), M], [W, /lock/.test(M[0]) ? joined(M) : M]];
        if (!tears(W, M)) throw new Error("this program never tears a pair");
        return {
          ask: `Two threads share \`${p}\` and \`${q}\`, and torn pairs still come. What is wrong?`,
          code: ["// The worker", ...worker, "// The main thread", ...main].join("\n"),
          choices: names, right: k, slips: slips.map((s, i) => i === k ? null : s),
          why,
          again: names.filter((_, i) => !tears(...repairs[i])).join(" or "),
        };
      },
    },
    {
      id: "write-the-line", goal: 2, std: STD.repair, level: 2, points: 2, minutes: 2, family: "line",
      make(r) {
        const pair = r.pick(PAIRS), [p, q] = pair, door = r.pick(DOORS), [v, w] = r.sample([2, 3, 4, 5, 6, 7, 8, 9], 2), bare = `Show(${p}, ${q});`, line = `lock (${door}) { ${bare} }`, tight = `Show(${p},${q});`;
        const same = [bare, tight].flatMap(b => [`lock (${door})`, `lock(${door})`, `lock ( ${door} )`].flatMap(l => [`${l} { ${b} }`, `${l} {${b}}`, `${l}{ ${b} }`, `${l}{${b}}`, `${l} ${b}`, `${l}\n{\n${b}\n}`, `${l} {\n${b}\n}`, `${l}\n${b}`])).filter(s => s !== line);
        const worker = `lock (${door}) { ${p} = ${v}; ${q} = ${w}; }`;
        if (!runTears(bare, pair, door) || runTears(line, pair, door) || tears(steps([worker], pair), steps([line], pair))) throw new Error("the repair does not repair it");
        return {
          ask: `Two threads share \`${p}\` and \`${q}\`. Write the last line again so that it never shows a torn pair.`,
          code: ["// The worker", worker, "// The main thread", bare].join("\n"), mark: [4],
          text: line, same,
          slips: [[bare, "The main thread has to ask for the lock too."], [`lock { ${bare} }`, `The lock needs its object: \`lock (${door})\`.`], [`lock (${p}) { ${bare} }`, `Both threads have to ask for the same object, \`${door}\`.`]],
          why: `A lock stops only a thread that asks for it. So the main thread has to ask for \`${door}\` too.`,
          again: `lock (${door}) ${bare}`,
        };
      },
    },
    {
      id: "waiting-time", goal: 2, std: STD.cost, level: 2, points: 2, minutes: 2,
      make(r) {
        const [free, sent] = (() => { for (;;) { const n = r.int(400, 700), m = Math.round(n * r.int(50, 75) / 100), s = (n - m) * 0.156; if (Math.abs(s - Math.floor(s) - 0.5) > 0.12) return [n, m]; } })(), sec = n => Math.round(n * 0.156) / 10;
        return {
          ask: `Without a lock the main thread sends ${free} points, one every 15.6 ms. With a lock it sends ${sent} in that time. How long does it wait? Round to one decimal.`,
          number: sec(free - sent), round: 1, unit: "s",
          slips: [[sec(sent), "This is the time in which it sends points."], [sec(free), "This is the whole run."], [Math.round((free - sent) * 15.6), "This is the time in milliseconds.", "ms"]],
          why: "Each point that is missing stands for one tick of waiting.",
          work: [`$${free} - ${sent} = ${free - sent}$ ticks`, `$${free - sent} \\times 0.0156 = ${text(Math.round((free - sent) * 156) / 10000)}$ seconds`],
          again: Math.round((free * 15.6 / 1000 - sent * 15.6 / 1000) * 10) / 10,
        };
      },
    },
    {
      id: "shorter-lock", goal: 2, std: [...STD.repair, ...STD.cost], level: 3, points: 2, minutes: 2,
      make(r) {
        const pair = r.pick(PAIRS), [p, q] = pair, door = r.pick(DOORS), ms = r.pick([5, 8, 10, 12, 15, 20, 25, 30, 40, 50]);
        const all = [["Move line 3 in front of line 1"], ["Put lines 4 and 5 into a lock each", "The main thread can then come in between the two writes."], ["Take the lock out of the main thread", "It never waits then, and it can read between the two writes."], ["Let the main thread keep the lock longer", "The worker waits then too, and the main thread gains nothing."]];
        // Each change as steps: does a pair tear, and how much slow work stands inside the lock?
        const L = "lock d", U = "unlock d", w0 = "write a", w1 = "write b", slow = "slow work", read = [L, "read a", "read b", U];
        const ways = [[[slow, slow, L, w0, w1, U], read], [[L, slow, slow, w0, U, L, w1, U], read], [[L, slow, slow, w0, w1, U], ["read a", "read b"]], [[L, slow, slow, w0, w1, U], [L, "read a", "read b", slow, U]]];
        const inside = l => { let n = 0, on = false; for (const s of l) { if (s === L) on = true; if (s === U) on = false; if (s === slow && on) n++; } return n; };
        const good = ways.flatMap(([w, m], i) => !tears(w, m) && !inside(w) ? [i] : []);
        return {
          ask: `These are the worker's lines. \`Measure\` takes ${ms} ms each time, so the main thread often waits. Which change lets it wait less and keeps every pair whole?`,
          code: `lock (${door})\n{\n    double a = Measure(), b = Measure();\n    ${p} = a;\n    ${q} = b;\n}`,
          choices: all.map(a => a[0]), right: 0, slips: all.map(a => a[1] ?? null),
          why: "Nobody else sees `a` and `b`, so line 3 needs no lock. Only the two writes have to stay together.",
          again: good.map(i => all[i][0]).join(" or "),
        };
      },
    },
    {
      id: "atomic-write", goal: 3, std: STD.ways, level: 1, points: 1, minutes: 1,
      make(r) {
        const place = r.pick(["place", "spot", "latest", "point", "shown"]), next = r.pick(["next", "made", "done"]), d = r.pick(["speed", "angle", "height", "power"]), l = r.pick(["total", "bytes", "steps"]), c = r.pick(["count", "turns", "hits"]), n = r.int(2, 9);
        const kinds = { [`\`${place} = ${next};\``]: "reference", [`\`${d} = 0.${n};\``]: "double", [`\`${l} = ${n};\``]: "long", [`\`${c}++;\``]: "read, add, write" }, all = Object.keys(kinds);
        return {
          ask: `\`${place}\` and \`${next}\` are arrays, \`${d}\` is a \`double\`, \`${l}\` is a \`long\` and \`${c}\` is an \`int\`. Which line is one atomic write by the rules of C#?`,
          choices: all, right: 0,
          slips: [null, "C# makes no such promise for a `double`, which has 64 bits.", "C# makes no such promise for a `long`, which has 64 bits.", "This line reads the number, adds 1 and writes it back."],
          why: `\`${place} = ${next};\` writes one reference, and C# promises that this write is atomic.`,
          again: all.find(k => ["reference", "int", "float", "bool"].includes(kinds[k])),
        };
      },
    },
    {
      id: "old-reference", goal: 3, std: STD.ways, level: 2, points: 1, minutes: 1,
      make(r) {
        const place = r.pick(["place", "spot", "latest", "point", "shown"]), [a, b, c, d] = r.sample([2, 3, 4, 5, 6, 7, 8, 9], 4), swap = r.int(0, 2) > 0, one = swap ? `${place} = [${c}, ${d}];` : `${place}[0] = ${c};`;
        const code = `double[] ${place} = [${a}, ${b}];\ndouble[] p = ${place};\n${one}\nConsole.WriteLine($"{p[0]} {p[1]}");`;
        return {
          ask: "What does this program print?",
          code, text: run(code).text.trim(), same: [run(code).text.trim().replace(" ", ", ")],
          slips: swap ? [[`${c} ${d}`, "`p` still points to the old array."], [`${c} ${b}`, "Line 3 puts a new array in place. It changes nothing in the old one."]] : [[`${a} ${b}`, "There is one array with two names, so `p` sees the change."], [`${c} ${c}`, "Line 3 changes one of the two numbers."]],
          why: swap ? `Line 3 makes a new array. \`p\` still points to the old one, and that pair is whole.` : "Both names stand for one array. Line 3 changes the first number in it, so `p` holds a mixed pair.",
          again: swap ? `${a} ${b}` : `${c} ${b}`,
        };
      },
    },
    {
      id: "which-reader", goal: 3, std: STD.ways, level: 3, points: 2, minutes: 2,
      make(r) {
        const place = r.pick(["place", "spot", "latest", "point", "shown"]), p = r.pick(["p", "q", "now", "seen", "mine"]), [x, y] = r.pick(PAIRS);
        const all = [`double[] ${p} = ${place};\nShow(${p}[0], ${p}[1]);`, `Show(${place}[0], ${place}[1]);`, `double a = ${place}[0], b = ${place}[1];\nShow(a, b);`, `double[] ${p} = [${place}[0], ${place}[1]];\nShow(${p}[0], ${p}[1]);`];
        // Each time its name stands in a reader, the reference is read again.
        const reads = s => s.match(new RegExp(`\\b${place}\\b`, "g")).map(() => "read ref");
        return {
          ask: `The worker runs \`${place} = [${x}, ${y}];\` again and again. Which lines of the main thread never show a torn pair?`,
          choices: all.map(code => ({ code })), right: 0,
          slips: [null, "This reads the reference two times. The swap can come in between.", "The swap can come between the two reads in the first line.", "This makes a copy, and it reads the reference two times for it."],
          why: `The main thread reads \`${place}\` once. After that it has one array, and nobody changes that one.`,
          again: { code: all.filter(s => !tears(["write ref"], reads(s))).join("\n\n") },
        };
      },
    },
    {
      id: "which-repair", goal: 3, std: [...STD.ways, ...STD.find, ...STD.cost], level: 3, points: 3, minutes: 3,
      make(r) {
        const [p, q] = r.pick(PAIRS), swap = r.int(0, 1) === 0, n = r.pick([100, 125, 200, 250, 400, 500, 800, 1000]), k = r.int(3, 60);
        const end = "Do you take a lock, or do you swap a reference? Give a reason and the cost.";
        return {
          ask: swap ? `One thread measures \`${p}\` and \`${q}\`. Another shows the newest pair ${r.n(n)} times a second and must never wait. ${end}`
            : `Several threads move money among ${k} accounts, out of one and into another. ${end}`,
          words: swap ? "The swap. The thread that shows the pair reads one reference, so it never waits, and its pair is always whole. It costs a new array for each pair."
            : "The lock. A transfer changes two accounts, and both changes have to stay together. With a lock, one thread at a time makes a transfer. It costs time, because the others wait.",
          score: swap ? [[1, "Takes the swap."], [1, "Says that nobody waits, or that one write puts the whole pair in place."], [1, "Says that every pair needs a new array."]]
            : [[1, "Takes the lock."], [1, "Says that both changes stay together, or that one thread at a time is inside."], [1, "Says that the other threads wait."]],
          lines: 3,
          why: swap ? "A swap makes nobody wait, and it works for one reference." : "A lock keeps any number of variables together. A swap works for one reference only.",
          again: swap ? [[tears(["write ref"], ["read ref"]), false]] : [[tears(["lock d", "write a", "write b", "unlock d"], ["lock d", "read a", "read b", "unlock d"]), false], [tears(["write a", "write b"], ["read a", "read b"]), true]],
        };
      },
    },
  ],
};
