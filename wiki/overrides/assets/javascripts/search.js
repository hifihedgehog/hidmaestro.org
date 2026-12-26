/* The search of the documentation: the theme's own worker, with two changes.
   The pages are read when somebody searches and not on every page: the index
   that the theme loads by itself is empty, and this file fetches the full one
   at the first question (docs.js asks as soon as the box has the focus). And a
   name such as "USB/IP" is one word, in the pages and in the question, where
   the theme would look for "usb" and "ip". */
(function () {
  "use strict";
  /* Names that the pages write with a line or a slash in them. For the index
     they lose it, and a mark behind them brings it back in the pages found. */
  var NAMES = ["USB/IP", "Joy-Con", "D-Pad", "D-pad", "root-hub", "Wi-Fi"];
  var MARK = "\u2060";
  /* What people type for them, and for other names of the pages. */
  var TYPED = [
    [/\busb[\/ -]?ip\b/gi, "usbip"], [/\bjoy[- ]con/gi, "joycon"], [/\bd[- ]pad/gi, "dpad"],
    [/\broot[- ]hub/gi, "roothub"], [/\bwi[- ]fi\b/gi, "wifi"],
    [/\bdual sense/gi, "dualsense"], [/\bdual shock/gi, "dualshock"], [/\bplay station/gi, "playstation"],
    [/\bps5 (?:controller|pad)/gi, "dualsense"], [/\bps([34]) (?:controller|pad)/gi, "dualshock $1"],
    [/\b(x|direct) input\b/gi, "$1input"], [/\btouch (pad|screen)/gi, "touch$1"], [/\bffb\b/gi, "force feedback"],
    /* The name of a source file without its ending. */
    [/\b(\w{3,}(?:\.\w+)*?)\.(?:cs|cpp|c|h)\b/gi, "$1"]
  ];
  function joined(name) { return name.replace(/[-\/]/, "") + MARK; }
  function shut(text) {
    return NAMES.reduce(function (now, name) { return now.split(name).join(joined(name)); }, text);
  }
  function open(text) {
    return NAMES.reduce(function (now, name) { return now.split(joined(name)).join(name); }, text);
  }

  /* The theme's worker listens and answers through these two. */
  var listen = self.addEventListener.bind(self);
  var tell = self.postMessage.bind(self);
  var engine, built;
  self.addEventListener = function (name, listener) { engine = listener; };
  self.postMessage = function (message) {
    if (message.type === 1) { built(); return; }
    message.data.items.forEach(function (page) {
      page.forEach(function (part) {
        part.title = open(part.title);
        part.text = open(part.text);
      });
    });
    message.data.suggest = (message.data.suggest || []).map(function (word) { return word.split(MARK).join(""); });
    tell(message);
  };
  importScripts(new URL(location.href).searchParams.get("worker"));
  self.addEventListener = listen;

  var options, question, reading = false, ready = false;
  function read() {
    return fetch("../../search/pages.json").then(function (answer) {
      if (!answer.ok) throw new Error("The index is not there: " + answer.status);
      return answer.json();
    }).then(function (index) {
      index.docs.forEach(function (part) {
        part.title = shut(part.title);
        part.text = shut(part.text);
      });
      return new Promise(function (done) {
        built = done;
        engine({ data: { type: 0, data: { config: index.config, docs: index.docs, options: options } } });
      });
    });
  }
  /* Of the questions that came while one was answered only the last counts. The
     index parts words at these marks (mkdocs.yml), the question does not by
     itself. A line at the end of a word is a word half typed: alone it finds
     every page. */
  var BETWEEN = /[,:;!?=()[\]{}\/\\'\u2019\u201c\u201d`]+|\.(?!\d)/g;
  var soon;
  function ask() {
    clearTimeout(soon);
    soon = setTimeout(function () {
      var words = TYPED.reduce(function (now, name) { return now.replace(name[0], name[1]); }, question);
      engine({ data: { type: 2, data: words.replace(BETWEEN, " ").replace(/(\S)-+(?=\s|$)/g, "$1") } });
    });
  }

  listen("message", function (event) {
    var message = event.data;
    if (message.type === 0) {
      options = message.data.options;
      tell({ type: 1 });
      return;
    }
    question = message.data;
    if (ready) { ask(); return; }
    if (!question && !reading) { tell({ type: 3, data: { items: [] } }); return; }
    if (reading) return;
    reading = true;
    /* The last question is answered. A failed fetch is tried again at the next. */
    read().then(function () { ready = true; ask(); }, function () { reading = false; });
  });
})();
