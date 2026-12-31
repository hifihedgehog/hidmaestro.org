#!/usr/bin/env python3
"""Write specs.html, 404.html, and on the home page the project list, the
comparison and the questions.

    python tools/build_specs.py

tools/data/specs.md holds the text of the specifications:

    # Section {id}
    ## Feature
    Paragraphs, with [links](/docs/...) and figures such as {profiles}.

A figure takes its value from _facts.json and stays marked in the page, so
tools/stamp_facts.py can change it later without this script.
tools/data/compare.md holds the comparison, tools/data/questions.md the
questions and _adopters.json the projects. A star puts a row or a question on
the home page too. The header and the footer are the home page's.

The run stops when a figure is unknown, when two features carry the same
name, or when two of them say the same thing in other words.
"""
import html, itertools, json, os, re

from shell import DATA, DOWNLOAD, FACTS, HOME, ROOT, V, between, head, inline, read, shell, write

PROJECTS = json.loads(read(ROOT, "_adopters.json"))["projects"]


def plain(text):
    return re.sub(r"<[^>]+>", " ", text)


def slug(title):
    s = re.sub(r"\{[a-z-]+\}", "", title).replace("\u2019", "").replace("'", "")
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def entries(text):
    out = []
    for part in re.split(r"(?m)^## ", text)[1:]:
        title, body = part.split("\n", 1)
        out.append((title.strip(), [" ".join(p.split("\n")) for p in body.strip().split("\n\n")]))
    return out


def sections():
    out = []
    for block in re.split(r"(?m)^# ", read(DATA, "specs.md"))[1:]:
        name, body = block.split("\n", 1)
        m = re.match(r"(.+?) \{([a-z-]+)\}$", name)
        out.append((m.group(1), m.group(2), entries(body)))
    return out


def check(secs):
    rows = [(t, " ".join(p)) for _, _, rs in secs for t, p in rs]
    ids = [slug(t) for t, _ in rows] + [i for _, i, _ in secs]
    twice = sorted({i for i in ids if ids.count(i) > 1})
    if twice:
        raise SystemExit("the same name twice: " + ", ".join(twice))
    words = lambda s: set(re.findall(r"[a-z0-9]{4,}", s.lower()))
    for (t1, d1), (t2, d2) in itertools.combinations(rows, 2):
        a, b = words(d1), words(d2)
        if a and b and len(a & b) / len(a | b) > 0.32:
            raise SystemExit("two features say the same thing: %r and %r" % (t1, t2))


def paragraphs(paras):
    return "".join("<p>%s</p>" % inline(p) for p in paras)


def row(title, paras):
    return '<article class="sp-row" id="%s"><h3>%s</h3>%s</article>' % (slug(title), inline(title), paragraphs(paras))


def fold(title, paras, where=""):
    return '<details class="fold%s"><summary>%s</summary><div>%s</div></details>' % (where, inline(title), paragraphs(paras))


def project(p):
    return '<article class="sp-row"><h3><a href="%s">%s</a></h3><p>%s.</p></article>' % (
        html.escape(p["url"]), html.escape(p["name"], quote=False), inline(p["d"]))


# ── The comparison ─────────────────────────────────────────────────

def comparison():
    text = read(DATA, "compare.md")
    lines = [l for l in text.split("\n") if l.startswith("|")]
    cells = [[c.strip() for c in l.strip("|").split("|")] for l in lines]
    if len({len(r) for r in cells}) != 1:
        raise SystemExit("the rows of the comparison have different lengths")
    return cells[0], cells[2:], text[text.rindex("|") + 1:].strip()


def table(names, rows):
    columns = range(1, len(names))

    def cell(i, c):
        us, name = ' class="us"' if i == 1 else "", ' data-l="%s"' % names[i]
        if c == "-":
            return '<td class="no"%s><span aria-hidden="true">\u2013</span><span class="vh">Not listed</span></td>' % name
        return "<td%s%s>%s</td>" % (us, name, inline(c))
    out = ['<table class="cmp">', "  <thead><tr><td></td>" + "".join(
        '<th scope="col"%s>%s</th>' % (' class="us"' if i == 1 else "", inline(names[i])) for i in columns) + "</tr></thead>", "  <tbody>"]
    for r in rows:
        out.append('    <tr><th scope="row">%s</th>%s</tr>' % (inline(r[0].lstrip("* ")), "".join(cell(i, r[i]) for i in columns)))
    return "\n".join(out + ["  </tbody>", "</table>"])


# ── At a glance: the two drivers side by side ──────────────────────

GLANCE = [
    ("Where it is used", "Most profiles on x64", "Every profile on ARM64 and in S mode, devices with sound everywhere, and any controller you put on it"),
    ("What Windows sees", "A HID device", "A USB device, bound by Windows' own class drivers"),
    ("Where it runs", "In user mode", "HIDMaestro's part in user mode, behind usbip-win2's signed kernel-mode host controller"),
    ("How it is signed", "With a certificate HIDMaestro makes on the PC", "As the usbip-win2 project ships it, unchanged"),
    ("How it is installed", "InstallDriver()", "InstallDriver() on ARM64, and the first controller that needs it on x64"),
    ("A Bluetooth pad", "On the bus of the real pad", "On a USB port, with the mark by which SDL reads it as Bluetooth"),
    ("Speaker and microphone", "Not on this driver", "DualSense, DualSense Edge and DualShock 4 v2"),
    ("Controllers at once", "No fixed limit", "30 ports, shared by all programs on the PC"),
    ("When a program is killed with a key down", "The driver lets go of it", "The device leaves, and Windows holds the key until it is pressed again"),
]


def glance():
    out = ['<table class="glance">',
           '  <thead><tr><td></td><th scope="col">The UMDF2 driver</th><th scope="col">The USB/IP driver</th></tr></thead>', "  <tbody>"]
    for name, a, b in GLANCE:
        out.append('    <tr><th scope="row">%s</th><td>%s</td><td>%s</td></tr>' % (inline(name), inline(a), inline(b)))
    return "\n".join(out + ["  </tbody>", "</table>"])


# ── The pages ──────────────────────────────────────────────────────

PAGE = """%(head)s
<body class="specs">

<!-- tools/build_specs.py writes this page. The text is in tools/data/specs.md,
     the comparison in compare.md and the questions in questions.md beside it,
     the projects in _adopters.json. -->

<a class="sh-skip" href="#main">Skip to the content</a>

%(header)s

<main id="main">

<div class="sp-top wrap">
  <h1 class="t-hero">Everything, in full.</h1>
  <p class="t-lede">What HIDMaestro does, with the numbers and the limits.</p>
</div>

<section class="wrap" id="glance" aria-label="The two drivers side by side">
%(glance)s
</section>

<div class="sp-mark" id="spMark"></div>
<div class="sp-bar" id="spBar">
  <div class="wrap">
    <div class="sp-find">
      <label class="vh" for="spFind">Find a feature</label>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
      <input type="search" id="spFind" placeholder="Find a feature" autocomplete="off" spellcheck="false" enterkeyhint="search">
      <span class="sp-hits" id="spHits" role="status"></span>
    </div>
    <nav class="sp-nav" id="spNav" aria-label="Sections">%(nav)s</nav>
  </div>
</div>

%(sections)s

<section class="sp" id="comparison" aria-labelledby="comparison-h">
  <div class="wrap">
    <h2 class="sp-h" id="comparison-h">Beside other tools</h2>
    <div class="cmp-scroll" tabindex="0" role="region" aria-labelledby="comparison-h">
%(table)s
    </div>
    <p class="cmp-note">%(note)s A dash means that the project\u2019s documentation does not list the feature.</p>
  </div>
</section>

%(questions)s

<section class="sp-end wrap" aria-label="Download">
  <p class="actions"><a class="btn btn-ember" href="%(download)s">Download the SDK</a><a class="btn btn-steel" href="/docs/start/quickstart/">Quickstart</a></p>
  <p class="fine">Version <span data-fact="version">%(version)s</span>, a ZIP of <span data-fact="size">%(size)s</span> for x64 and one for ARM64. Every class and every call is in the <a href="/docs/sdk/sdk-reference/">SDK reference</a>.</p>
</section>

</main>

%(footer)s

</body>
</html>
"""

SECTION = """<section class="sp" id="%s" aria-labelledby="%s-h">
  <div class="wrap sp-in">
    <h2 class="sp-h" id="%s-h">%s</h2>
    <div class="%s">
      %s
    </div>
  </div>
</section>"""

# What GitHub Pages answers with for every address that has no page.
LOST = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Page not found | HIDMaestro</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0a0e15">
<link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon-64.png">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/shell.css?v=%(v)s">
<link rel="stylesheet" href="/assets/site.css?v=%(v)s">
<style>
/* The two halves of the first picture, apart: lines on one side, the
   controller on the other. */
.lost { position: relative; display: flex; flex-direction: column; justify-content: flex-end; min-height: max(560px, calc(100 * var(--svh) - var(--sh-h))); padding-bottom: clamp(36px, calc(6 * var(--svh)), 64px); overflow: hidden; overflow: clip; }
.lost-art { position: absolute; left: 50%%; top: 42%%; width: min(118vw, calc(128 * var(--svh)), 1500px); aspect-ratio: 16 / 9; transform: translate(-50%%, -56%%); }
.lost-art img { position: absolute; inset: 0; width: 100%%; height: 100%%; object-fit: cover; }
.lost-art img:first-child { clip-path: inset(0 50%% 0 0); transform: translateX(-8%%) rotate(-5deg); }
.lost-art img:last-child { clip-path: inset(0 0 0 50%%); transform: translateX(8%%) rotate(5deg); }
.lost-copy { position: relative; display: grid; gap: 18px; justify-items: start; }
.lost-copy .actions { margin-top: 8px; }
</style>
<script src="/assets/site.js?v=%(v)s" defer></script>
</head>
<body>

<!-- tools/build_specs.py writes this page. -->

<a class="sh-skip" href="#main">Skip to the content</a>

%(header)s

<main id="main">
<section class="lost" aria-labelledby="lost-h">
  <div class="lost-art" aria-hidden="true">%(halves)s</div>
  <div class="wrap lost-copy">
    <h1 class="t-hero" id="lost-h">No page here.</h1>
    <p class="t-lede">The address may be mistyped, or the page has moved.</p>
    <p class="actions"><a class="btn btn-ember" href="/">Go to the home page</a><a class="btn btn-steel" href="/docs/">Open the documentation</a></p>
  </div>
</section>
</main>

%(footer)s

</body>
</html>
"""


HALF = '<img src="/assets/hero/dualsense-half.jpg" srcset="/assets/hero/dualsense-half-900.avif 900w, /assets/hero/dualsense-half-1400.avif 1400w, /assets/hero/dualsense-half-2200.avif 2200w" sizes="min(118vw, 128svh, 1500px)" width="1400" height="788" alt="">'


def main():
    secs = sections()
    questions = entries(read(DATA, "questions.md"))
    check(secs)
    names, rows, note = comparison()

    # ── The home page ──
    home = was = read(HOME)
    first, rest = PROJECTS[0], PROJECTS[1:]
    assert first["name"] == "PadForge" and str(len(PROJECTS)) == FACTS["projects"], "projects: %d" % len(PROJECTS)
    home = between(home, "ADOPT", '  <ul class="ship-names">\n%s\n  </ul>' % "\n".join(
        '    <li><a href="%s" data-say="%s">%s</a></li>' % (html.escape(p["url"]), html.escape(p["d"], quote=True).replace("&#x27;", "\u2019"), html.escape(p["name"], quote=False)) for p in rest))
    short = [r for r in rows if r[0].startswith("*")]
    home = between(home, "CMP", "\n".join("      " + l for l in table(names, short).split("\n")))
    home = between(home, "FAQ", "\n".join("    " + fold(t.lstrip("* "), p) for t, p in questions if t.startswith("*")))
    if home != was:
        write(HOME, home)

    # ── The specifications ──
    header, footer = shell('<a href="/specs.html">Specifications</a>')
    out = [SECTION % (sid, sid, sid, inline(title), "sp-rows", "\n      ".join(row(t, p) for t, p in items)) for title, sid, items in secs]
    out.append(SECTION % ("adopters", "adopters", "adopters", "Projects", "sp-rows",
                          "\n      ".join(project(p) for p in PROJECTS)))
    nav = [(sid, title) for title, sid, _ in secs] + [("adopters", "Projects"), ("comparison", "Beside other tools"), ("faq", "Questions")]
    page = PAGE % {
        "head": head("HIDMaestro specifications",
                     "Every feature of HIDMaestro with the numbers and the limits, its two drivers side by side, the projects that use it, and HIDMaestro beside libvirtualhid, VIIPER, ViGEmBus, vJoy and WinUHid.",
                     "/specs.html", ("specs.css",), ("specs.js",)),
        "header": header, "footer": footer, "glance": glance(),
        "nav": "".join('<a href="#%s">%s</a>' % (i, inline(t)) for i, t in nav),
        "sections": "\n\n".join(out),
        "questions": SECTION % ("faq", "faq", "faq", "Questions", "folds", "\n      ".join(fold(t.lstrip("* "), p, " sp-row") for t, p in questions)),
        "table": table(names, rows), "note": inline(note),
        "download": DOWNLOAD, "version": FACTS["version"], "size": FACTS["size"],
    }
    write(os.path.join(ROOT, "specs.html"), page)

    # ── The page for a lost address ──
    header, footer = shell(renders=True)
    write(os.path.join(ROOT, "404.html"), LOST % {"header": header, "footer": footer, "v": V, "halves": HALF * 2})

    print("specs.html: %d features in %d sections, %d projects, %d questions" % (sum(len(r) for _, _, r in secs), len(secs), len(PROJECTS), len(questions)))
    print("comparison: %d rows, %d of them on the home page" % (len(rows), len(short)))
    print("words: %d" % len(plain(page[page.index("<main"):]).split()))


if __name__ == "__main__":
    main()
