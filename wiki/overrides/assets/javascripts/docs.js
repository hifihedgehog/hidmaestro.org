/* What the documentation pages do beyond the theme: a wide table says that it
   scrolls, the drawer works from the keyboard, Ctrl+K searches. Every page
   reads the same with scripts off. */
(function () {
  "use strict";

  /* Tables, drawings and code: a frame that has more to show can be reached
     with the keyboard, and its edge says so. */
  var frames = document.querySelectorAll(".pf-table-frame, .md-typeset pre > code");
  function measure(frame) {
    var room = frame.scrollWidth - frame.clientWidth;
    frame.classList.toggle("pf-more", room > 1 && frame.scrollLeft < room - 1);
    if (room > 1) frame.tabIndex = 0;
    else frame.removeAttribute("tabindex");
    if (frame.matches("code")) return;
    if (room > 1) { frame.setAttribute("role", "region"); frame.setAttribute("aria-label", "Scrolls sideways"); }
    else { frame.removeAttribute("role"); frame.removeAttribute("aria-label"); }
  }
  frames.forEach(function (frame) {
    measure(frame);
    frame.addEventListener("scroll", function () { measure(frame); }, { passive: true });
  });
  if (frames.length && window.ResizeObserver) {
    var watcher = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) { measure(entry.target); });
    });
    frames.forEach(function (frame) { watcher.observe(frame); });
  }

  /* On a phone the rows of a table stand one below the other. It says that it
     is a table all the same. */
  if (window.matchMedia && matchMedia("(max-width: 44.984375em)").matches) {
    [["table", ""], ["rowgroup", " > *"], ["row", " tr"], ["columnheader", " th"], ["cell", " td"]].forEach(function (kind) {
      document.querySelectorAll(".pf-table--rows" + kind[1]).forEach(function (part) { part.setAttribute("role", kind[0]); });
    });
  }

  /* Search: the pages are read once the box has the focus (search.js). A blank
     and its removal, as two questions, start it. */
  var query = document.querySelector("[data-md-component=search-query]");
  var results = document.querySelector("[data-md-component=search-result]");
  if (query && results) {
    query.addEventListener("focus", function () {
      var words = query.value;
      results.querySelector(".md-search-result__meta").textContent = "Loading the pages";
      [words + " ", words].forEach(function (text) {
        query.value = text;
        query.dispatchEvent(new Event("keyup"));
      });
    }, { once: true });
  }

  /* The light and dark button is two radio buttons: the one of the page's
     scheme is the chosen one, and the space bar changes it as Enter does. */
  var schemes = [].slice.call(document.querySelectorAll("[data-md-component=palette] .md-option"));
  schemes.forEach(function (one, at) {
    one.checked = one.getAttribute("data-md-color-scheme") === document.body.getAttribute("data-md-color-scheme");
    one.addEventListener("keydown", function (event) {
      if (event.key !== " ") return;
      var next = schemes[(at + 1) % schemes.length];
      event.preventDefault();
      next.click();
      next.focus();
    });
  });

  /* The drawer of a narrow window, from the keyboard. Its buttons and those of
     its levels are labels, which a Tab passes over. While it is open the Tab
     stays in it, on what its open level shows. */
  var drawer = document.getElementById("__drawer");
  var side = document.querySelector(".md-sidebar--primary");
  var menu = document.querySelector(".pf-menu");
  function button(label, open) {
    label.tabIndex = 0;
    label.setAttribute("role", "button");
    if (open !== undefined) label.setAttribute("aria-expanded", open);
  }
  function level() {
    var open = side.querySelectorAll(".md-nav__toggle:checked ~ .md-nav:not(.md-nav--secondary)");
    return open.length ? open[open.length - 1] : side.querySelector(".md-nav");
  }
  function stops() {
    var here = level();
    return [].slice.call(side.querySelectorAll("a[href], label[tabindex]")).filter(function (one) {
      return (one.closest(".md-nav") === here || one.closest(".pf-drawer-head, .pf-drawer-foot")) && one.getClientRects().length;
    });
  }
  /* The drawer slides, and a browser that scrolls to the focus would push it. */
  function go(to) {
    var list = to && to.closest(".md-nav__list");
    if (!to) return;
    to.focus({ preventScroll: true });
    if (!list) return;
    var part = to.getBoundingClientRect(), room = list.getBoundingClientRect();
    if (part.top < room.top || part.bottom > room.bottom) list.scrollTop += part.top - room.top - (room.height - part.height) / 2;
  }
  function openLevel(toggle) {
    side.querySelectorAll('label[for="' + toggle.id + '"]').forEach(function (label) { button(label, toggle.checked); });
  }
  if (drawer && side && menu) {
    menu.setAttribute("aria-label", menu.title);
    button(menu, false);
    drawer.addEventListener("change", function () {
      menu.setAttribute("aria-expanded", drawer.checked);
      if (!drawer.checked) { if (side.contains(document.activeElement)) menu.focus(); return; }
      var shut = side.querySelector(".pf-drawer-head__close");
      shut.setAttribute("aria-label", shut.title);
      button(shut);
      side.querySelectorAll(".md-nav__toggle:not(#__toc)").forEach(openLevel);
      go(level().querySelector(":scope > .md-nav__list > li > [aria-current=page]") || shut);
    });
    side.addEventListener("change", function (event) {
      var toggle = event.target;
      if (!drawer.checked || !toggle.matches(".md-nav__toggle")) return;
      openLevel(toggle);
      go(side.querySelector((toggle.checked ? "label.md-nav__title" : "label.md-nav__link") + '[for="' + toggle.id + '"]'));
    });
    document.addEventListener("keydown", function (event) {
      if (!drawer.checked || !menu.getClientRects().length) return;
      if (event.key === "Escape") { drawer.click(); return; }
      if (event.key !== "Tab") return;
      var all = stops(), at = all.indexOf(document.activeElement), last = all.length - 1;
      event.preventDefault();
      go(all[event.shiftKey ? (at > 0 ? at - 1 : last) : (at < last ? at + 1 : 0)]);
    });
  }
  /* The space bar presses such a button, as Enter does. */
  document.addEventListener("keydown", function (event) {
    if (event.key !== " " || !event.target.matches("label[tabindex]")) return;
    event.preventDefault();
    event.target.click();
  });

  /* Search: Ctrl+K and Command+K, beside the theme's own slash. */
  document.addEventListener("keydown", function (event) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
      if (!query) return;
      event.preventDefault();
      query.focus();
    }
  });
})();
