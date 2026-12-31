/* HIDMaestro site: the Christmas layer. Loaded from December 24 through
   January 6 and never else (site.js decides). Fine snow falls over the first
   picture of a page, settles on the letters of its headline and melts where
   it meets the seam. One star stands above it. The page is whole without
   this file.

   <section data-snow data-star="82 17" data-heat="50 10 48"> holds the
   layer: the star's place in percent, and the hot line's x with the y where
   it starts and ends, in percent of the picture [data-hot]. */
(function () {
    "use strict";

    var is = document.documentElement.classList, moves = is.contains("move") || is.contains("low");
    var DEEP = 0.085;        // the deepest the snow lies, as a share of the letters' size
    var FULL_IN = 75;        // seconds until it lies that deep
    var NONE = 1e5;          // the edge of a column without a letter
    var UP = 0.4, DOWN = 0.94, SIDE = 0.3;   // how far the star's rays reach, as a share of half its size

    [].forEach.call(document.querySelectorAll("[data-snow]"), function (host) {
        var words = host.querySelector("h1"), hot = host.querySelector("[data-hot]");
        var star = (host.getAttribute("data-star") || "").split(" ").map(Number);
        var heat = (host.getAttribute("data-heat") || "").split(" ").map(Number);
        var c = document.createElement("canvas"), pen = c.getContext("2d");
        var pile = document.createElement("canvas"), pileAt = 0;
        [c, pile].forEach(function (x) { x.setAttribute("aria-hidden", "true"); });
        c.className = "snow";
        host.appendChild(c);
        /* What lies on the letters is part of the headline, so it goes where
           the headline goes. */
        pile.className = "snow-lies";

        var W = 0, H = 0, scale = 1, flakes = [], lies = [], letter = 100, glow = null, shines = null;
        var frame = 0, before = 0, inView = true, held = false, melt = null, mouse = null;

        /* ── The ground of the snow: the upper edge of every letter ── */
        function measure() {
            var box = c.getBoundingClientRect();
            W = Math.round(box.width);
            H = Math.round(box.height);
            scale = Math.min(2, devicePixelRatio || 1);
            c.width = W * scale;
            c.height = H * scale;
            var style = getComputedStyle(words);
            letter = parseFloat(style.fontSize);
            lies = [];
            var own = words.getBoundingClientRect(), rest = place(words), rows = lettersOf(words);
            rows.forEach(function (row) {
                var w = Math.ceil(row.right - row.left) + 4, h = Math.ceil(letter * 1.5);
                if (w < 8) return;
                /* Measured at twice the size, so that a curve has no steps. */
                var o = document.createElement("canvas"), q = o.getContext("2d", { willReadFrequently: true });
                o.width = w * 2;
                o.height = h * 2;
                q.scale(2, 2);
                q.font = style.fontWeight + " " + letter + "px " + style.fontFamily;
                q.fillStyle = "#fff";
                /* A letter's box is the font's own box around the baseline. */
                var m = q.measureText("Ag"), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
                var base = (row.high - (up + down)) / 2 + up, lift = Math.ceil(letter * 0.3);
                row.letters.forEach(function (l) { q.fillText(l[0], l[1], base + lift); });
                var data = q.getImageData(0, 0, w * 2, h * 2).data, n = w * 2, x, y, k;
                var edge = new Float32Array(n).fill(NONE);
                for (x = 0; x < n; x++) for (y = 0; y < h * 2; y++) if (data[(y * n + x) * 4 + 3] > 127) { edge[x] = y / 2; break; }
                /* Snow bridges a notch narrower than itself: the edge raised by
                   its neighbors, then let down again. */
                var r2 = Math.max(3, Math.round(letter * 0.085)), high = new Float32Array(n), over = new Float32Array(n);
                for (x = 0; x < n; x++) { high[x] = NONE; for (k = -r2; k <= r2; k++) if (x + k >= 0 && x + k < n) high[x] = Math.min(high[x], edge[x + k]); }
                for (x = 0; x < n; x++) { over[x] = 0; for (k = -r2; k <= r2; k++) over[x] = Math.max(over[x], x + k < 0 || x + k >= n ? NONE : high[x + k]); }
                blur(over, 3);
                /* It holds on flat places and slides off steep ones. Each flat
                   place gets a cap of its own, rounded at both ends and deeper
                   the wider it is. */
                var most = new Float32Array(n), from = -1;
                for (x = 4; x <= n - 4; x++) {
                    var flat = x < n - 4 && edge[x] - over[x] < letter * 0.13 && Math.abs(over[x + 4] - over[x - 4]) < 4.6;
                    if (flat && from < 0) from = x;
                    if (flat || from < 0) continue;
                    var long = x - from, deepest = Math.min(letter * DEEP, long * 0.17 + 1.5);
                    if (long > 7) for (var i = 0; i < long; i++) {
                        var at = (i + 0.5) / long;
                        most[from + i] = deepest * Math.pow(4 * at * (1 - at), 0.42) * (0.94 + 0.09 * Math.sin(from * 1.7 + at * 5.1));
                    }
                    from = -1;
                }
                var deep = new Float32Array(n);
                for (x = 0; x < n; x++) deep[x] = most[x] * (moves ? 0.6 : 1);
                lies.push({ x0: rest.x + row.left - own.left, y0: rest.y + row.top - own.top - lift, n: n, edge: edge, over: over, most: most, deep: deep });
            });
            if (pile.parentNode !== words) words.appendChild(pile);
            var room = Math.ceil(letter * 0.4);
            pile.left = rest.x - room;
            pile.top = rest.y - room;
            pile.style.cssText = "left:" + -room + "px;top:" + -room + "px;width:" + Math.ceil(own.width + 2 * room) + "px;height:" + Math.ceil(own.height + 2 * room) + "px";
            pile.width = Math.ceil(own.width + 2 * room) * scale;
            pile.height = Math.ceil(own.height + 2 * room) * scale;
            pileAt = 0;
            melt = null;
            if (hot && heat.length === 3) {
                var a = hot.getBoundingClientRect();
                melt = { x: a.left - box.left + a.width * heat[0] / 100, y1: a.top - box.top + a.height * heat[1] / 100, y2: a.top - box.top + a.height * heat[2] / 100 };
            }
            glow = drawStar();
            shines = glow && placeStar(rows.map(function (row) {
                var x = rest.x - own.left, y = rest.y + row.top - own.top;
                return { left: x + row.left - 6, right: x + row.right + 6, top: y, bottom: y + row.high };
            }));
            var many = Math.round(Math.min(260, Math.max(80, W * H / 5600)));
            while (flakes.length < many) flakes.push(flake(true));
            flakes.length = many;
        }
        /* The letters of the headline in rows, as the browser breaks them and
           sets them apart. */
        function lettersOf(el) {
            var rows = [], row, text, i, r, range = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            while ((text = walk.nextNode())) for (i = 0; i < text.length; i++) {
                if (!text.data[i].trim()) continue;
                range.setStart(text, i);
                range.setEnd(text, i + 1);
                r = range.getBoundingClientRect();
                if (!row || Math.abs(r.top - row.top) > letter / 2) rows.push(row = { left: r.left, top: r.top, high: r.height, letters: [] });
                row.letters.push([text.data[i], r.left - row.left]);
                row.right = r.right;
            }
            return rows;
        }
        /* Where the headline stands when nothing has moved it. */
        function place(el) {
            for (var x = 0, y = 0; el && el !== host; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
            return { x: x, y: y };
        }
        function blur(a, times) {
            while (times--) for (var x = 1, was = a[0], now; x < a.length - 1; x++) {
                now = a[x];
                if (was < NONE && a[x + 1] < NONE) a[x] = (was + now * 2 + a[x + 1]) / 4;
                was = now;
            }
        }
        function flake(anywhere) {
            var near = Math.pow(Math.random(), 1.7);
            return { x: Math.random() * W, y: anywhere ? Math.random() * H : -6, near: near, r: 0.45 + near * 1.45, fall: 17 + near * 46, sway: 6 + Math.random() * 16, turn: Math.random() * 6.28, rate: 0.35 + Math.random() * 0.8, hot: 0 };
        }

        /* ── The star ─────────────────────────────────────────────── */
        /* No light of it crosses the headline. Where a ray would, the star
           stands below the last line. */
        function placeStar(rows) {
            var half = glow.size / 2, x = W * star[0] / 100, y = H * star[1] / 100;
            var crosses = rows.some(function (r) {
                return (x > r.left && x < r.right && y - half * UP < r.bottom && y + half * DOWN > r.top) ||
                       (y > r.top && y < r.bottom && x - half * SIDE < r.right && x + half * SIDE > r.left);
            });
            if (crosses) y = Math.max.apply(null, rows.map(function (r) { return r.bottom; })) + half * UP + 4;
            return { x: x - half, y: y - half };
        }
        function drawStar() {
            if (star.length !== 2) return null;
            var s = document.createElement("canvas"), size = Math.round(Math.min(W, H) * 0.62), g = s.getContext("2d"), m = size / 2;
            s.width = s.height = size * scale;
            s.size = size;
            g.scale(scale, scale);
            var halo = g.createRadialGradient(m, m, 0, m, m, m);
            halo.addColorStop(0, "rgba(255,214,160,.34)");
            halo.addColorStop(0.1, "rgba(255,196,132,.15)");
            halo.addColorStop(0.36, "rgba(255,176,104,.045)");
            halo.addColorStop(1, "rgba(255,170,96,0)");
            g.fillStyle = halo;
            g.fillRect(0, 0, size, size);
            g.globalCompositeOperation = "lighter";
            /* Its rays: the angle and how far each end reaches. The long one points down. */
            [[0, SIDE, SIDE], [Math.PI / 2, UP, DOWN], [Math.PI / 4, 0.12, 0.12], [-Math.PI / 4, 0.12, 0.12]].forEach(function (ray) {
                var up = m * ray[1], down = m * ray[2];
                g.save();
                g.translate(m, m);
                g.rotate(ray[0]);
                var l = g.createLinearGradient(-up, 0, down, 0);
                l.addColorStop(0, "rgba(255,206,150,0)");
                l.addColorStop(up / (up + down), "rgba(255,240,220,.95)");
                l.addColorStop(1, "rgba(255,206,150,0)");
                g.fillStyle = l;
                g.beginPath();
                g.moveTo(-up, 0);
                g.lineTo(0, -0.9);
                g.lineTo(down, 0);
                g.lineTo(0, 0.9);
                g.fill();
                g.restore();
            });
            var core = g.createRadialGradient(m, m, 0, m, m, 9);
            core.addColorStop(0, "rgba(255,252,246,1)");
            core.addColorStop(0.28, "rgba(255,240,216,.92)");
            core.addColorStop(1, "rgba(255,214,160,0)");
            g.fillStyle = core;
            g.fillRect(m - 9, m - 9, 18, 18);
            return s;
        }

        /* ── One picture of it ────────────────────────────────────── */
        function draw(dt, time) {
            pen.setTransform(scale, 0, 0, scale, 0, 0);
            pen.clearRect(0, 0, W, H);
            if (glow) {
                pen.globalAlpha = 0.92 + 0.08 * Math.sin(time * 0.0013) * Math.sin(time * 0.0037 + 1);
                pen.drawImage(glow, shines.x, shines.y, glow.size, glow.size);
                pen.globalAlpha = 1;
            }
            flakes.forEach(function (f) {
                f.turn += f.rate * dt;
                f.y += f.fall * dt;
                f.x += Math.sin(f.turn) * f.sway * dt + 4 * dt * (1 + f.near);
                if (f.x > W + 4) f.x -= W + 8;
                if (f.x < -4) f.x += W + 8;
                var warm = 0;
                if (melt && f.y > melt.y1 - 80 && f.y < melt.y2 + 80) {
                    var away = Math.abs(f.x - melt.x);
                    warm = Math.max(0, 1 - away / 230);
                    warm *= warm;
                    if (away < 24 && f.y > melt.y1 && f.y < melt.y2) f.hot += dt * 3.4;
                }
                if (f.hot >= 1 || f.y > H + 4) { if (f.last) f.gone = true; else Object.assign(f, flake(false)); return; }
                /* It lands on the snow that lies there already. */
                if (f.near > 0.18) for (var i = 0; i < lies.length; i++) {
                    var l = lies[i], x = Math.round((f.x - l.x0) * 2);
                    if (x < 0 || x >= l.n || l.most[x] < 1) continue;
                    var floor = l.y0 + l.over[x] - l.deep[x];
                    if (f.y < floor || f.y > floor + 7) continue;
                    Object.assign(f, flake(false));
                    return;
                }
                /* Toward the lower edge they fade, so that no line shows where the layer ends. */
                var k = (0.26 + 0.66 * f.near) * Math.max(0, Math.min(1, (H - f.y) / 110));
                pen.fillStyle = "rgba(" + Math.round(226 + 29 * warm) + "," + Math.round(236 - 74 * warm - 60 * f.hot) + "," + Math.round(250 - 150 * warm - 70 * f.hot) + "," + (k * (1 - f.hot)).toFixed(3) + ")";
                pen.beginPath();
                pen.arc(f.x, f.y, f.r * (1 - 0.6 * f.hot), 0, 6.2832);
                pen.fill();
            });
            if (flakes.length > 300) flakes = flakes.filter(function (f) { return !f.gone; });
            if (mouse) shake();
            if (!pileAt || time - pileAt > 500) { heap(pileAt ? (time - pileAt) / 1000 : 0); pileAt = time || 1; }
            mouse = null;
        }

        /* The snow on the letters, kept as a picture between two changes. */
        function heap(dt) {
            var g = pile.getContext("2d");
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.clearRect(0, 0, pile.width, pile.height);
            g.setTransform(scale, 0, 0, scale, -pile.left * scale, -pile.top * scale);
            lies.forEach(function (l) {
                for (var x = 0; x < l.n; x++) if (l.deep[x] < l.most[x]) l.deep[x] = Math.min(l.most[x], l.deep[x] + dt * l.most[x] / FULL_IN);
                [["#c3d2e3", 0], ["#fff", 0.42]].forEach(function (coat) {
                    g.fillStyle = coat[0];
                    g.beginPath();
                    for (var x = 0, open = -1; x <= l.n; x++) {
                        var on = x < l.n && l.deep[x] > 0.3;
                        if (on && open < 0) open = x;
                        if (on) { if (open === x) g.moveTo(l.x0 + x / 2, l.y0 + l.over[x]); g.lineTo(l.x0 + x / 2, l.y0 + l.over[x] - l.deep[x]); }
                        if (on || open < 0) continue;
                        for (var b = x - 1; b >= open; b--) g.lineTo(l.x0 + b / 2, l.y0 + (coat[1] ? l.over[b] - l.deep[b] * coat[1] : Math.min(l.edge[b], l.over[b] + letter * 0.13) + 1.3));
                        g.closePath();
                        open = -1;
                    }
                    g.fill();
                });
            });
        }
        /* The pointer brushes it off. */
        function shake() {
            var hit = false;
            lies.forEach(function (l) {
                var mid = (mouse.x - l.x0) * 2;
                for (var x = Math.max(0, mid - 44) | 0; x < Math.min(l.n, mid + 44); x++) {
                    var y = l.y0 + l.over[x];
                    if (l.deep[x] < 0.6 || Math.abs(y - mouse.y) > letter * 0.55) continue;
                    if (Math.random() < 0.07 && flakes.length < 460) flakes.push({ x: l.x0 + x / 2, y: y + 9, near: 0.5 + Math.random() * 0.5, r: 0.7 + Math.random() * 1.6, fall: 80 + Math.random() * 130, sway: 10, turn: Math.random() * 6, rate: 1, hot: 0, last: true });
                    l.deep[x] *= 0.7;
                    hit = true;
                }
            });
            if (hit) pileAt = 0;
        }

        function step(t) {
            var dt = before ? Math.min(0.05, (t - before) / 1000) : 0.016;
            before = t;
            draw(dt, t);
            frame = requestAnimationFrame(step);
        }
        function run() {
            var on = moves && inView && !held && !document.hidden;
            if (on && !frame) { before = 0; frame = requestAnimationFrame(step); }
            if (!on && frame) { cancelAnimationFrame(frame); frame = 0; }
        }
        function begin() {
            if (!c.offsetWidth) return;   /* on paper it does not show */
            measure();
            draw(0.016, 0);
            run();
        }

        (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(begin);
        var again = 0;
        addEventListener("resize", function () { clearTimeout(again); again = setTimeout(begin, 160); });
        document.addEventListener("visibilitychange", run);
        new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; run(); }).observe(host);
        host.addEventListener("pointermove", function (e) {
            var r = c.getBoundingClientRect();
            mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
        }, { passive: true });
        addEventListener("hm-hold", function (e) { held = e.detail; run(); });
    });
})();
