/* The press page's copy buttons. The header and the enlarged pictures come
   from assets/site.js. Without this file every download works. */
(function () {
    "use strict";

    function all(q, from) { return [].slice.call((from || document).querySelectorAll(q)); }

    /* ── Copy a text ──────────────────────────────────────────── */
    var said = document.createElement("p");
    said.className = "vh";
    said.setAttribute("role", "status");
    document.body.appendChild(said);
    all("[data-copy]").forEach(function (b) {
        var words = b.textContent, back = 0;
        b.addEventListener("click", function () {
            var from = document.getElementById(b.dataset.copy), text = from.textContent.replace(/\s+/g, " ").trim();
            function done(answer) {
                b.textContent = answer;
                said.textContent = answer;
                clearTimeout(back);
                back = setTimeout(function () { b.textContent = words; said.textContent = ""; }, 2500);
            }
            function pick() {
                var r = document.createRange(), s = getSelection();
                r.selectNodeContents(from);
                s.removeAllRanges();
                s.addRange(r);
                done("Selected");
            }
            if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done("Copied"); }, pick);
            else pick();
        });
    });
})();
