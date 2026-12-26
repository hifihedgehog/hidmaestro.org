/* HIDMaestro site: the performance page. Names the line under the pointer in
   the first chart, and reads the values of a path's own chart by pointer,
   touch and arrow keys. The page is complete without it. */
(function () {
    "use strict";

    var all = HM.all;
    function $(id) { return document.getElementById(id); }

    /* ── Every path in one ──────────────────────────────────────── */
    (function () {
        var box = $("river"), say = $("riverSay"), d = JSON.parse($("riverData").textContent), rest = say.textContent;
        var lines = all("polyline", box), last = d.rel.length - 1, on = null;

        function pick(line, i) {
            if (on !== line) {
                if (on) on.classList.remove("on");
                if (line) { line.classList.add("on"); line.parentNode.appendChild(line); }
                box.classList.toggle("asks", !!line);
                on = line;
            }
            if (!line) { say.textContent = rest; return; }
            var m = d.m[line.getAttribute("data-m")], v = m.v[i];
            say.textContent = m.n + ", " + (Math.round(v) >= 10 ? Math.round(v) : v) + "% of the time in " + d.rel[0] + (i ? " with " + d.rel[i] : "") + ".";
        }
        function at(e) {
            var r = box.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * last;
            var y = d.top - (e.clientY - r.top) / r.height * d.top, a = Math.floor(f), b = Math.min(last, a + 1), best = null, near = 9;
            lines.forEach(function (l) {
                var v = d.m[l.getAttribute("data-m")].v, off = Math.abs(v[a] + (v[b] - v[a]) * (f - a) - y);
                if (off < near) { near = off; best = l; }
            });
            pick(best, Math.round(f));
        }
        box.addEventListener("pointermove", at);
        box.addEventListener("pointerdown", at);
        box.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") pick(null); });
        document.addEventListener("pointerdown", function (e) { if (!box.contains(e.target)) pick(null); });
    })();

    /* ── One path ───────────────────────────────────────────────── */
    var active = null;
    all(".one").forEach(function (plot) {
        var pts = JSON.parse(plot.getAttribute("data-points")), dots = all(".pc-dot", plot), last = pts.length - 1, cur = -1;
        var hair = document.createElement("div"), tip = document.createElement("div");
        var rel = document.createElement("b"), val = document.createElement("span"), step = document.createElement("span");
        hair.className = "pc-hair"; tip.className = "pc-tip";
        hair.hidden = tip.hidden = true;
        tip.append(rel, val, step);
        plot.append(hair, tip);

        function hide() {
            cur = -1;
            hair.hidden = tip.hidden = true;
            dots.forEach(function (m) { m.classList.remove("on"); });
            if (active === hide) active = null;
        }
        function show(i) {
            if (active && active !== hide) active();
            active = hide;
            cur = i;
            rel.textContent = pts[i].r;
            val.textContent = pts[i].v;
            step.textContent = pts[i].s;
            step.hidden = !pts[i].s;
            dots.forEach(function (m, n) { m.classList.toggle("on", n === i); });
            hair.hidden = tip.hidden = false;
            var w = plot.clientWidth, h = plot.clientHeight, x = w * i / last, y = parseFloat(dots[i].style.top) / 100 * h;
            hair.style.left = x + "px";
            tip.style.left = Math.max(-40, Math.min(w - tip.offsetWidth + 10, x - tip.offsetWidth / 2)) + "px";
            tip.style.top = (y > h / 2 ? y - tip.offsetHeight - 18 : y + 18) + "px";
        }
        function near(e) {
            var b = plot.getBoundingClientRect();
            show(Math.max(0, Math.min(last, Math.round((e.clientX - b.left) / b.width * last))));
        }
        plot.addEventListener("pointermove", near);
        plot.addEventListener("pointerdown", near);
        plot.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") hide(); });
        plot.addEventListener("focus", function () { show(cur < 0 ? last : cur); });
        plot.addEventListener("blur", hide);
        plot.addEventListener("keydown", function (e) {
            var n = cur < 0 ? last : cur;
            if (e.key === "ArrowLeft") n = Math.max(0, n - 1);
            else if (e.key === "ArrowRight") n = Math.min(last, n + 1);
            else if (e.key === "Home") n = 0;
            else if (e.key === "End") n = last;
            else if (e.key === "Escape") { hide(); return; }
            else return;
            e.preventDefault();
            show(n);
        });
        document.addEventListener("pointerdown", function (e) { if (!plot.contains(e.target)) hide(); });
    });

    /* A link to a path opens it. */
    function open() {
        var to = location.hash && $(decodeURIComponent(location.hash.slice(1)));
        if (to && to.matches("details")) { to.open = true; to.scrollIntoView(); }
    }
    addEventListener("hashchange", open);
    open();
})();
