/* HIDMaestro site: what more than one page uses. The header, the scenes that
   follow the scroll, the pause button, the enlarged pictures, the release's
   version and the Christmas layer. No page needs this file to be read. */
(function () {
    "use strict";

    var root = document.documentElement;
    var low = root.classList.contains("low"), moves = low || root.classList.contains("move");

    function all(q, from) { return [].slice.call((from || document).querySelectorAll(q)); }
    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

    /* A stage that sticks has to hold all its words. In a window lower than
       520 px, such as a phone on its side or a page enlarged four times, it
       cannot, so html.low stands there in place of html.move and every scene
       is still. The bars of a phone's browser come and go with the scroll:
       a change of height as small as theirs alone changes nothing. */
    var size = [innerWidth, innerHeight];
    addEventListener("resize", function () {
        if (!moves || innerWidth === size[0] && Math.abs(innerHeight - size[1]) < 120) return;
        size = [innerWidth, innerHeight];
        low = innerHeight < 520;
        root.classList.toggle("low", low);
        root.classList.toggle("move", !low);
    });

    /* ── Header ───────────────────────────────────────────────────
       Clear over a page's first picture, away on the way down, back on
       the way up. */
    var head = document.querySelector(".sh"), menu = document.querySelector(".sh-menu");
    if (head) {
        var last = scrollY, clear = head.hasAttribute("data-clear");
        var onScroll = function () {
            var y = scrollY;
            if (clear) head.classList.toggle("sh-clear", y < 24);
            if (y > last + 6) { if (y > 240 && !(menu && menu.open)) head.classList.add("sh-away"); last = y; }
            else if (y < last - 6 || y < 24) { head.classList.remove("sh-away"); last = y; }
        };
        addEventListener("scroll", onScroll, { passive: true });
        onScroll();
        if (menu) {
            menu.addEventListener("click", function (e) { if (e.target.closest("nav a")) menu.open = false; });
            document.addEventListener("click", function (e) { if (!menu.contains(e.target)) menu.open = false; });
            document.addEventListener("keydown", function (e) {
                if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
            });
        }
    }

    /* ── Scenes ───────────────────────────────────────────────────
       A scene is an element taller than the window whose stage sticks while
       it passes. data-scene="part:.05-.36 open:.34-.5" names its phases by
       where they start and end on the way. Each becomes a custom property
       from 0 to 1 that the style sheet uses. The value follows the scroll
       with a little weight, so a wheel's steps do not show. data-lead is the
       part of the window's height by which the way starts before the stage
       is in its place. An element that does not stick has data-pass=".95-.45"
       in its place: its way starts when its top edge stands at the first
       part of the window's height and ends when it stands at the second.

       The class "live" is there while somebody scrolls through the scene.
       Before the first scroll and away from the window the style sheet lays
       the scene out whole, so that a picture of the full page, or a jump
       past it, never meets an empty stretch. Both layouts have one height. */
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

    function scene(track, onStep) {
        var phases = track.getAttribute("data-scene").trim().split(/\s+/).map(function (s) {
            var m = s.match(/^([\w-]+):([\d.]+)-([\d.]+)$/);
            return { name: "--" + m[1], from: +m[2], to: +m[3], was: -1 };
        });
        var lead = +track.getAttribute("data-lead") || 0, pass = (track.getAttribute("data-pass") || "").match(/^([\d.]+)-([\d.]+)$/);
        var at = null, frame = 0, before = 0, near = false, live = null;

        function goal() {
            var r = track.getBoundingClientRect(), from = lead * innerHeight, way = r.height - innerHeight + from;
            if (pass) { from = pass[1] * innerHeight; way = from - pass[2] * innerHeight; }
            return way <= 0 ? 1 : clamp((from - r.top) / way, 0, 1);
        }
        function lay() {
            var on = near && !low && (scrollY >= 1 || at > 0);
            track.classList.toggle("past", !on && track.getBoundingClientRect().bottom <= 0);
            if (on === live) return;
            /* What moves between the two layouts does so unseen. */
            if (on || live !== null) {
                track.classList.add("turns");
                requestAnimationFrame(function () { requestAnimationFrame(function () { track.classList.remove("turns"); }); });
            }
            live = on;
            track.classList.toggle("live", on);
            if (on) return;
            var is = {}, css;
            phases.forEach(function (p) { track.style.removeProperty(p.name); p.was = -1; });
            css = getComputedStyle(track);
            phases.forEach(function (p) { is[p.name.slice(2)] = parseFloat(css.getPropertyValue(p.name)); });
            if (onStep) onStep(is, at, low);
        }
        function draw() {
            lay();
            if (!live) return;
            var now = {};
            phases.forEach(function (p) {
                var v = Math.round(ease(clamp((at - p.from) / (p.to - p.from), 0, 1)) * 1e4) / 1e4;
                now[p.name.slice(2)] = v;
                if (v !== p.was) { track.style.setProperty(p.name, v); p.was = v; }
            });
            if (onStep) onStep(now, at);
        }
        function step(time) {
            var to = goal(), dt = Math.min(64, time - before || 16);
            before = time;
            at += (to - at) * (1 - Math.exp(-dt / 85));
            if (Math.abs(to - at) < 0.0004) at = to;
            draw();
            frame = at !== to ? requestAnimationFrame(step) : 0;
        }
        /* Asked with every scroll and not left to an observer, which answers
           late on a busy machine: the layouts change places in the frame the
           scroll belongs to, a window and a half before anyone sees it. */
        function look() {
            var r = track.getBoundingClientRect(), was = near;
            near = r.top < innerHeight * 2.5 && r.bottom > innerHeight * -1.5;
            if (near) {
                if (!live) draw();
                if (!frame) { before = 0; frame = requestAnimationFrame(step); }
            } else if (was) {
                cancelAnimationFrame(frame);
                frame = 0;
                at = goal();
                draw();
            }
        }
        at = goal();
        draw();
        look();
        addEventListener("scroll", look, { passive: true });
        addEventListener("resize", look);
    }

    /* On paper a page is its own end state, as it is without motion, and
       every question stands with its answer. */
    var unfolded = [];
    addEventListener("beforeprint", function () {
        root.classList.remove("move");
        unfolded = all("details.fold:not([open])");
        unfolded.forEach(function (d) { d.open = true; });
    });
    addEventListener("afterprint", function () {
        root.classList.toggle("move", moves && !low);
        unfolded.forEach(function (d) { d.open = false; });
    });

    /* ── The season ───────────────────────────────────────────────
       December 24 through January 6 by the reader's own clock.
       ?season=christmas and ?season=none show either one at any time. A
       page that greets has asked in its head, so the words stand from the
       first moment. The others learn it here. */
    var season = root.classList.contains("christmas") || (function () {
        var asked = /[?&]season=(\w+)/.exec(location.search), d = new Date(), m = d.getMonth(), day = d.getDate();
        if (asked) return asked[1] === "christmas";
        return (m === 11 && day >= 24) || (m === 0 && day <= 6);
    })();
    if (season) root.classList.add("christmas");
    function christmas() {
        if (!season) return;
        var s = document.createElement("script");
        s.src = "/assets/season.js?v=1";
        document.head.appendChild(s);
        if (moves) holdable();
    }

    /* ── The pause button ─────────────────────────────────────────
       Whoever wants the motion to stop has one button for it, beside the
       first picture's other buttons. */
    var held = false;
    function holdable() {
        var row = document.querySelector(".actions[data-hold]");
        if (!row || row.querySelector(".btn-hold")) return;
        var b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-steel btn-hold";
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="hold-stop" d="M8.5 5.5v13M15.5 5.5v13"/><path class="hold-go" d="M8 5.2v13.6l11-6.8Z"/></svg>';
        function say() {
            b.setAttribute("aria-label", held ? "Play the motion" : "Pause the motion");
            b.title = b.getAttribute("aria-label");
            root.classList.toggle("held", held);
        }
        b.addEventListener("click", function () {
            held = !held;
            say();
            dispatchEvent(new CustomEvent("hm-hold", { detail: held }));
        });
        say();
        row.appendChild(b);
    }

    /* ── The pictures below the first view ────────────────────────
       They wait for the first view. Then they come in by themselves, so a
       jump to the end of the page passes no empty frames. */
    function warm() {
        if (navigator.connection && navigator.connection.saveData) return;
        function go() { setTimeout(function () { all('img[loading="lazy"]').forEach(function (i) { i.loading = "eager"; }); }, 900); }
        if (document.readyState === "complete") go(); else addEventListener("load", go);
    }

    /* ── Enlarged pictures ─────────────────────────────────────── */
    var zoom = document.getElementById("zoomBox");
    if (zoom) {
        all("[data-zoom]").forEach(function (b) {
            b.setAttribute("aria-label", "Enlarge: " + b.querySelector("img").alt);
            b.addEventListener("click", function () {
                var from = b.querySelector("img"), big = document.getElementById("zoomImg");
                big.src = from.currentSrc || from.src;
                big.alt = from.alt;
                document.getElementById("zoomCap").textContent = from.alt;
                zoom.showModal();
                var full = new Image();
                full.onload = function () { if (zoom.open && big.alt === from.alt) big.src = full.src; };
                full.src = b.getAttribute("data-zoom");
            });
        });
        zoom.addEventListener("click", function () { zoom.close(); });
    }

    /* ── The newest release ───────────────────────────────────────
       The page carries the version it was written with. When GitHub has a
       newer one, these lines follow it, so a small release needs no new
       page. Only on hidmaestro.org. */
    function newer(a, b) {
        a = a.split("."); b = b.split(".");
        for (var i = 0; i < 3; i++) if ((+a[i] || 0) !== (+b[i] || 0)) return (+a[i] || 0) > (+b[i] || 0);
        return false;
    }
    if (location.hostname === "hidmaestro.org" && document.querySelector('[data-fact="version"]') && window.fetch) {
        addEventListener("load", function () {
            fetch("https://api.github.com/repos/hifihedgehog/HIDMaestro/releases/latest").then(function (r) { return r.json(); }).then(function (r) {
                var v = String(r.tag_name || "").replace(/^v/, "");
                if (!/^\d+\.\d+\.\d+$/.test(v)) return;
                all('[data-fact="version"]').forEach(function (el) { if (newer(v, el.textContent)) el.textContent = v; });
            }).catch(function () {});
        });
    }

    window.HM = Object.assign(window.HM || {}, { all: all, clamp: clamp, moves: moves, scene: moves ? scene : function () {}, warm: warm, christmas: christmas, holdable: holdable, isHeld: function () { return held; } });
})();
