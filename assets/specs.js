/* HIDMaestro site: the specifications. Finds a feature as you type, and marks
   the section in view. The page is complete without it. */
(function () {
    "use strict";

    var all = HM.all, field = document.getElementById("spFind"), hits = document.getElementById("spHits"),
        nav = document.getElementById("spNav"), links = all("a", nav), sections = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });

    /* ── Find ─────────────────────────────────────────────────────
       Every word has to stand in the feature, at the start of a word. */
    function fold(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'"); }
    var rows = all(".sp-row, #comparison tbody tr").map(function (el) {
        return { el: el, section: el.closest(".sp"), text: " " + fold(el.textContent).replace(/[^a-z0-9+.']+/g, " ") };
    });

    function find() {
        var words = fold(field.value).split(/[^a-z0-9+.']+/).filter(Boolean), found = 0;
        rows.forEach(function (r) {
            var on = words.every(function (w) { return r.text.indexOf(" " + w) >= 0; });
            r.el.hidden = !on;
            if (on) found++;
        });
        sections.forEach(function (s) {
            s.hidden = words.length > 0 && !rows.some(function (r) { return r.section === s && !r.el.hidden; });
        });
        links.forEach(function (a, i) { a.hidden = sections[i].hidden; });
        hits.textContent = words.length ? (found === 1 ? "1 match" : found ? found + " matches" : "Nothing") : "";
        // The results start under the bar, wherever the reader was.
        var mark = document.getElementById("spMark");
        if (words.length && scrollY > mark.offsetTop) scrollTo({ top: mark.offsetTop, behavior: "instant" });
    }
    field.addEventListener("input", find);
    field.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && field.value) { e.preventDefault(); field.value = ""; find(); }
    });
    // A link to a feature shows it, whatever is in the field.
    addEventListener("hashchange", function () {
        var to = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (!to || !(to.hidden || (to.closest(".sp") || to).hidden)) return;
        field.value = "";
        find();
        to.scrollIntoView();
    });
    // The browser puts a typed word back after a reload.
    if (field.value) find();

    /* ── The section in view ──────────────────────────────────── */
    var inView = new Set(), now = null;
    var watch = new IntersectionObserver(function (es) {
        es.forEach(function (e) { inView[e.isIntersecting ? "add" : "delete"](e.target); });
        var at = sections.findIndex(function (s) { return inView.has(s); }), a = at < 0 ? null : links[at];
        if (a === now) return;
        if (now) now.removeAttribute("aria-current");
        if (a) {
            a.setAttribute("aria-current", "true");
            nav.scrollTo({ left: a.offsetLeft - nav.offsetLeft - 60, behavior: HM.moves ? "smooth" : "instant" });
        }
        now = a;
    }, { rootMargin: "-130px 0px -70% 0px" });
    sections.forEach(function (s) { watch.observe(s); });
})();
