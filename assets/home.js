/* HIDMaestro site: the home page. The seam in the opening shot, what each
   program reads, the five lines, the seating chart and the ruler. */
(function () {
    "use strict";

    var HM = window.HM, all = HM.all, clamp = HM.clamp, root = document.documentElement;
    function $(id) { return document.getElementById(id); }
    function mix(a, b, k) { return a + (b - a) * k; }
    function soft(t) { return t <= 0 ? 0 : t >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * t); }

    /* Calls back when the element comes near the window and when it leaves. */
    function watch(el, margin, fn) {
        new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, { rootMargin: margin }).observe(el);
    }

    /* ── What each program reads ──────────────────────────────────
       Every controller of the opening shot with its readings. The words
       change behind the seam: they go when it starts and are back, new,
       when it has passed the middle. */
    var PADS = JSON.parse($("readsData").textContent), picks = all("#padPicks input");
    var label = $("rigName"), list = $("readsList"), still = $("readsStill"), rows = all("div", list), told = 0;

    function words(i) {
        var p = PADS[i];
        told = i;
        label.children[0].textContent = p.short;
        label.children[1].textContent = p.ids + ", " + p.bus;
        rows.forEach(function (row, n) {
            var r = p.rows[n];
            row.children[0].textContent = r[0];
            row.children[1].children[0].textContent = r[1] || "Not listed";
            row.children[1].children[1].textContent = r[2];
            row.classList.toggle("not", !r[1]);
        });
        picks[i].checked = true;
    }
    function picture(i) {
        var at = "/assets/hero/" + PADS[i].pic + "-real";
        still.previousElementSibling.srcset = [1000, 1600, 2400].map(function (w) { return at + "-" + w + ".avif " + w + "w"; }).join(", ");
        still.src = at + ".jpg";
        still.alt = PADS[i].name + ", whole and solid";
    }
    function hide(on) { label.classList.toggle("off", on); list.classList.toggle("off", on); }

    /* ── The seam ─────────────────────────────────────────────────
       One controller stands half in light and half solid. The seam goes on
       to its left edge until it is whole, and then the next one comes in
       from the right: its lines first, the solid after them. The pointer
       may lead the seam. With the scroll it goes to the left for good, and
       from there on the buttons change the controller. */
    var LEFT = 0.15, RIGHT = 0.85;      // the body stands between these parts of the picture's width
    var film = document.querySelector(".film"), rig = $("rig");
    var seam = HM.moves && HM.edge ? HM.edge($("rigSeam")) : null, ready = false;
    var width = 0, was = null, now = null;
    var cur = 0, want = 0, asking = -1;
    var pass = 1, slow = 2.9;           // the way of a change, 0 to 1, and its seconds
    var stood = 0, open = 0;            // seconds at rest, and 0 for half to 1 for whole
    var whole = 0;                      // the same from the scroll
    var half = 0.5, led = 0, leads = 0; // where the pointer wants the seam, and for how long
    var frame = 0, clock = 0, seen = true, busy = false;

    function put(dt) {
        var gone = Math.max(soft(open), whole), rest = mix(half, LEFT, gone);
        var b1 = pass < 1 ? mix(RIGHT, LEFT, soft(pass / 0.7)) : -1;
        var b2 = pass < 1 ? mix(RIGHT, rest, soft((pass - 0.2) / 0.8)) : gone >= 1 ? -1 : rest;
        return seam.draw(was || seam.none, now, b1, b2, clock / 1000, dt);
    }
    function change(i, at) {
        if (asking === i) return;
        asking = i;
        width = seam.width();
        /* The one that is seen counts as used last, so its pictures stay. */
        if (at !== "now") seam.pad(PADS[cur].pic, width);
        seam.pad(PADS[i].pic, width).then(function (p) {
            if (asking !== i) return;
            asking = -1;
            was = now;
            now = p;
            stood = 0;
            open = 0;
            cur = i;
            pass = at === "now" ? 1 : 0;
            if (at === "now") { was = null; words(i); hide(false); picture(i); clock = performance.now(); put(0); }
            else { hide(true); picture(i); }
            run();
        }, function () { asking = -1; want = cur; });
    }
    function step(time) {
        var dt = clamp((time - clock) / 1000, 0, 0.05), hand = leads > 0 && whole === 0;
        frame = 0;
        clock = time;
        if (HM.isHeld()) return;
        leads = Math.max(0, leads - dt);
        half += ((hand ? led : 0.5) - half) * (1 - Math.exp(-dt / (hand ? 0.09 : 0.35)));
        if (pass < 1) {
            pass = Math.min(1, pass + dt / (want !== cur ? 0.6 : slow));
            if (pass > 0.4 && told !== cur) { words(cur); hide(false); }
            if (pass >= 1) was = null;
        } else if (want !== cur) {
            /* The one that goes is whole first. */
            open = Math.min(1, open + dt / 0.45);
            if (open >= 1 || whole >= 1) { slow = whole > 0.5 ? 1.35 : 2.2; change(want); }
        } else if (whole > 0) {
            stood = 0;
        } else {
            stood = hand ? 0 : stood + dt;
            open = clamp(open + (stood > 2.6 ? dt : -dt) / 1.5, 0, 1);
            if (stood > 1.2) seam.pad(PADS[(cur + 1) % PADS.length].pic, width).catch(function () {});
            if (stood > 5.2) { slow = 2.9; want = (cur + 1) % PADS.length; }
        }
        if (!put(dt)) { rig.classList.remove("on"); ready = false; return; }
        /* At rest beside the readings there is nothing left to draw. */
        busy = pass < 1 || want !== cur || whole < 1 || !seam.quiet();
        run();
    }
    function run() {
        if (!frame && ready && seen && busy !== null && !document.hidden && !HM.isHeld() && (busy || pass < 1 || want !== cur || whole < 1)) {
            if (performance.now() - clock > 200) clock = performance.now();
            frame = requestAnimationFrame(step);
        }
    }
    function pick(i) {
        want = i;
        if (ready && !HM.isHeld()) { run(); return; }
        cur = i;
        words(i);
        picture(i);
        if (ready) change(i, "now");
    }
    picks.forEach(function (p, i) { p.addEventListener("change", function () { pick(i); }); });

    if (seam) {
        width = seam.width();
        seam.pad(PADS[0].pic, width).then(function (p) {
            now = p;
            clock = performance.now();
            if (!put(0)) return;
            ready = true;
            rig.classList.add("on");
            HM.holdable();
            run();
        }, function () {});
        watch(rig, "0px", function (on) { seen = on; run(); });
        document.addEventListener("visibilitychange", run);
        addEventListener("hm-hold", run);
        /* A larger window asks for larger pictures. */
        var grown = 0;
        addEventListener("resize", function () {
            clearTimeout(grown);
            grown = setTimeout(function () {
                if (!ready) return;
                if (seam.width() > width && pass >= 1 && want === cur) change(cur, "now");
                else { put(0); run(); }
            }, 200);
        });
        film.addEventListener("pointermove", function (e) {
            if (e.pointerType !== "mouse" || whole > 0 || pass < 1) return;
            var r = rig.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
            if (x < 0.1 || x > 0.9 || y < 0.12 || y > 0.86) { leads = Math.min(leads, 0.25); return; }
            led = clamp(x, LEFT + 0.03, RIGHT - 0.03);
            leads = 1.4;
        });
    }

    /* ── The opening shot follows the scroll ──────────────────── */
    var heroCopy = $("heroCopy"), readsCopy = $("readsCopy"), part = { copy: 0, say: 1 };
    HM.scene(film, function (is, at, lies) {
        part = is;
        whole = is.whole;
        film.classList.toggle("film-off", is.copy >= 1);
        film.classList.toggle("film-off-2", is.say <= 0);
        /* Words that do not show take no click. */
        heroCopy.style.pointerEvents = is.copy > 0.6 ? "none" : "";
        readsCopy.style.pointerEvents = is.say < 0.4 ? "none" : "";
        if (whole > 0) busy = true;
        run();
    });
    /* The Tab key reaches the words of both halves, and the shot goes to
       where they show. */
    if (HM.moves) film.addEventListener("focusin", function (e) {
        if (!root.classList.contains("move")) return;
        var live = film.classList.contains("live"), to = -1;
        if (heroCopy.contains(e.target) && live && part.copy > 0.1) to = 0;
        if ((readsCopy.contains(e.target) || $("padPicks").contains(e.target)) && !(live && part.say > 0.9)) to = 0.86;
        if (to >= 0) scrollTo({ top: film.offsetTop + (film.offsetHeight - innerHeight) * to });
    });

    /* ── The five lines ───────────────────────────────────────────
       The third line draws the controller, and it turns solid while Windows
       takes it in. */
    var track = document.querySelector(".code-track"), art = track.querySelector(".code-art");
    var codeSeam = null, codePad = null, codeIs = null, codeFrame = 0, codeClock = 0, codeOn = false, codeAsked = false;
    function codeStep(time) {
        var dt = clamp((time - codeClock) / 1000, 0, 0.05);
        codeFrame = 0;
        codeClock = time;
        if (!codePad || !codeIs) return;
        var b1 = codeIs.drawn >= 1 ? -1 : codeIs.drawn <= 0 ? 2 : mix(RIGHT, LEFT, codeIs.drawn), b2 = codeIs.solid >= 1 ? -1 : codeIs.solid <= 0 ? 2 : mix(RIGHT, LEFT, codeIs.solid);
        if (!codeSeam.draw(codeSeam.none, codePad, b1, b2, time / 1000, dt)) { art.classList.remove("on"); codePad = null; return; }
        if (codeOn && !HM.isHeld() && (b1 > 0 && b1 < 1 || b2 > 0 && b2 < 1 || !codeSeam.quiet())) codeFrame = requestAnimationFrame(codeStep);
    }
    function codeRun() { if (codePad && !codeFrame && !document.hidden) codeFrame = requestAnimationFrame(codeStep); }
    HM.scene(track, function (is) { codeIs = is; codeRun(); });
    if (HM.moves && HM.edge) watch(track, "60% 0px", function (on) {
        codeOn = on;
        if (on && !codeAsked) {
            codeAsked = true;
            codeSeam = HM.edge($("codeSeam"));
            if (codeSeam) codeSeam.pad("xbox360", codeSeam.width()).then(function (p) { codePad = p; codeClock = performance.now(); codeStep(codeClock); if (codePad) art.classList.add("on"); }, function () {});
        }
        codeRun();
    });

    /* ── The seating chart ────────────────────────────────────────
       One light for each profile. The list loads when it is needed. */
    var floor = $("hallFloor"), chart = $("chart"), hits = $("chartHits"), tip = $("hallTip"), field = $("hallQ"), found = $("hallFound");
    var FILES = "https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/", SVG = "http://www.w3.org/2000/svg", waiting = null, timer = 0, lit = [];
    HM.scene(floor);

    function wantList(then) {
        if (window.HM_CATALOG) { then(); return; }
        if (waiting) { waiting.push(then); return; }
        waiting = [then];
        var s = document.createElement("script");
        s.src = "/assets/catalog.js?v=1";
        s.onload = function () { var w = waiting; waiting = null; w.forEach(function (f) { f(); }); };
        s.onerror = function () { waiting = null; };
        document.head.appendChild(s);
    }
    function norm(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
    /* Every word has to be there. A name that starts with the words comes
       before one that has them later, and a short name before a long one. */
    function search(q) {
        var C = window.HM_CATALOG, nq = norm(q), words = nq.split(" "), out = [];
        if (nq.length < 2) return out;
        C.list.forEach(function (p) {
            var name = norm(p[0]), hay = " " + name + " " + norm(p[8]) + " " + norm(p[1]) + " " + norm(C.sections[p[2]]) + " " + norm(C.buses[p[3]]) + " ";
            if (!words.every(function (w) { return hay.indexOf(w) >= 0; })) return;
            var rank = name === nq ? 0 : (" " + name).indexOf(" " + nq) === 0 ? 1 : hay.indexOf(" " + nq) >= 0 ? 2 : words.every(function (w) { return hay.indexOf(" " + w) >= 0; }) ? 3 : 4;
            /* Two letters in the middle of a word are no hit. */
            if (rank === 4 && nq.length < 3) return;
            out.push([rank, p]);
        });
        out.sort(function (a, b) { return a[0] - b[0] || b[1][7] - a[1][7] || a[1][0].length - b[1][0].length || a[1][0].localeCompare(b[1][0]); });
        return out.map(function (h) { return h[1]; });
    }
    function seat(p, kind) {
        var c = document.createElementNS(SVG, "circle");
        c.setAttribute("cx", p[5]);
        c.setAttribute("cy", p[6]);
        c.setAttribute("r", kind === "at" ? 13 : 8);
        c.setAttribute("class", kind || (p[7] ? "" : "open"));
        hits.appendChild(c);
        return c;
    }
    function add(to, tag, text) { var el = document.createElement(tag); el.textContent = text; to.appendChild(el); return el; }
    function kindOf(p) { return HM_CATALOG.sections[p[2]] + ", " + HM_CATALOG.buses[p[3]] + (p[7] ? "" : ", waits for a descriptor"); }

    function find() {
        var q = field.value.trim(), any = norm(q).length > 1;
        hits.textContent = "";
        found.textContent = "";
        found.className = "found";
        lit = window.HM_CATALOG && any ? search(q) : [];
        chart.classList.toggle("asks", !!window.HM_CATALOG && any);
        if (!window.HM_CATALOG || !any) return;
        found.classList.add("on");
        lit.forEach(function (p) { seat(p); });
        lit.slice(0, 40).forEach(function (p) {
            var a = add(found, "a", "");
            a.className = "hit";
            a.href = FILES + p[4] + ".json";
            add(a, "b", p[0]);
            add(a, "i", p[1]);
            add(a, "span", kindOf(p));
        });
        if (lit.length > 40) add(found, "p", "And " + (lit.length - 40) + " more seats are lit above.").className = "hit";
        if (lit.length) return;
        var none = add(found, "div", "");
        none.className = "miss";
        add(none, "b", "No seat has that name yet.");
        var say = add(none, "p", "If you own the device, ");
        var to = add(say, "a", "Profile Extractor");
        to.href = "/docs/profiles/profile-extractor/";
        say.appendChild(document.createTextNode(" reads it into a profile of its own. A device that never existed is "));
        to = add(say, "a", "a few lines of C#");
        to.href = "/docs/profiles/custom-profiles/";
        say.appendChild(document.createTextNode("."));
    }
    field.addEventListener("focus", function () { wantList(function () {}); });
    field.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { wantList(find); }, 90); });
    field.addEventListener("search", function () { wantList(find); });
    if (field.value) wantList(find);

    /* The name of the seat under the pointer. */
    var ring = null, at = null;
    function leave() { tip.hidden = true; at = null; if (ring) { ring.remove(); ring = null; } }
    function ask(e) {
        var r = chart.getBoundingClientRect(), k = 1312 / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, best = null, near = Math.max(18, 20 * k);
        HM_CATALOG.list.forEach(function (p) { var d = Math.hypot(p[5] - x, p[6] - y); if (d < near) { near = d; best = p; } });
        if (!best) { leave(); return; }
        if (best === at) return;
        leave();
        at = best;
        ring = seat(best, "at");
        tip.textContent = "";
        add(tip, "b", best[0]);
        add(tip, "span", best[1] + ", " + (best[7] ? HM_CATALOG.buses[best[3]] : "waits for a descriptor"));
        tip.hidden = false;
        var f = floor.getBoundingClientRect(), px = r.left - f.left + best[5] / k, py = r.top - f.top + best[6] / k;
        tip.style.transform = "translate(" + clamp(px - tip.offsetWidth / 2, 0, f.width - tip.offsetWidth).toFixed(0) + "px," + (py - tip.offsetHeight - 16).toFixed(0) + "px)";
    }
    chart.addEventListener("pointermove", function (e) { if (window.HM_CATALOG) ask(e); else wantList(function () { ask(e); }); });
    chart.addEventListener("pointerdown", function (e) { wantList(function () { ask(e); }); });
    chart.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") leave(); });
    document.addEventListener("pointerdown", function (e) { if (!chart.contains(e.target)) leave(); });

    /* ── The ruler ────────────────────────────────────────────── */
    all(".ruler").forEach(function (r) { HM.scene(r); });

    /* ── Who builds on it: a line about the name in question ──── */
    var say = $("shipSay"), rest = say && say.innerHTML;
    if (say) all(".ship-names a").forEach(function (a) {
        function tell() { say.textContent = ""; add(say, "b", a.textContent); say.appendChild(document.createTextNode(". " + a.getAttribute("data-say"))); }
        function back() { say.innerHTML = rest; }
        a.addEventListener("pointerenter", tell);
        a.addEventListener("focus", tell);
        a.addEventListener("pointerleave", back);
        a.addEventListener("blur", back);
    });

    HM.christmas();
    HM.warm();
})();
