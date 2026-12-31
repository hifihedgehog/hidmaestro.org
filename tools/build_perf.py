"""Write performance.html and press/performance.svg from _perf.json.

    python tools/build_perf.py

_perf.json holds the published comparisons: each one is a release beside the
one before it, both builds measured in one session. Through 2.1.0 and from 2.4.4 on
that was on the Lenovo Legion Pro 7, from 2.3.0 to 2.4.2 on a desktop PC. A line of a
chart multiplies the steps of its path from 1.12.0 on, so each ratio comes
from one session and values of two sessions never meet in one ratio. A step
whose release notes read it level (its "verdict", from 2.1.0 on) is drawn
flat, and its measured values stay in the table.

tools/perf_from_notes.py writes _perf.json from the release notes.
"""
import html, io, json, math, os, re

from shell import FACTS, ROOT, V, head, inline, read, shell, write

DATA = json.loads(read(ROOT, "_perf.json").lstrip("\ufeff"))
REL, STEPS, METRICS = DATA["releases"], DATA["steps"], DATA["metrics"]
LAST = len(REL) - 1
FIRST, NOW = REL[0], REL[-1]

# A step measured against a release without a comparison of its own (2.0.3, 2.2.0
# and 2.4.3) goes on from the point before that one: "chains_from" names it.
for i, s in enumerate(STEPS):
    assert (s.get("chains_from", s["from"]), s["to"]) == (REL[i], REL[i + 1]), s
for m in METRICS:
    assert len(m["steps"]) == len(STEPS), m["id"]
    assert m["better"] in ("lower", "higher"), m["id"]

# The lines with a name in the first chart, from the top down.
NAMED = [("submit-ds4", "SubmitState, DualShock 4"),
         ("start-ds4", "Start to the first controller"),
         ("create-x360", "Creating an Xbox 360 controller"),
         ("rate-x360", "SubmitState back to back, Xbox 360"),
         ("dispose-ds-usbip", "Removing a DualSense over USB/IP")]

esc = lambda s: html.escape(s, quote=True)


def label_html(label):
    """`code` spans as <code>, the rest escaped."""
    return "".join(("<code>%s</code>" if i % 2 else "%s") % esc(p) for i, p in enumerate(label.replace("'", "\u2019").split("`")))


def plain(label):
    return label.replace("`", "").replace("'", "\u2019")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def fmt(x):
    return ("%.2f" % x).rstrip("0").rstrip(".")


def num(v, unit):
    return "{:,.0f}".format(v) if unit == "frames a second" else "{:,.1f}".format(v)


def pct(v):
    """A chart value: whole percent, and one decimal under 10."""
    return ("%.0f%%" if round(v) >= 10 else "%.1f%%") % v


def flat(s):
    return s.get("verdict") == "level"


def chain(m):
    """The time against 1.12.0 at each release. A rate becomes the time for one
    frame, so lower is faster on every line."""
    out = [100.0]
    for s in m["steps"]:
        b, a = s["before"][0], s["after"][0]
        out.append(out[-1] * (1.0 if flat(s) else a / b if m["better"] == "lower" else b / a))
    return out


def change(s):
    t = ("%+.1f%%" % ((s["after"][0] / s["before"][0] - 1) * 100)).replace("-", "\u2212")
    return t + (", " + s["verdict"] if "verdict" in s else "")


CHAINS = {m["id"]: chain(m) for m in METRICS}
TOP = max(110, 10 * math.ceil(max(max(c) for c in CHAINS.values()) * 1.05 / 10))
TICKS = list(range(0, TOP + 1, 50))
X = lambda i, w: i * w / LAST
Y = lambda v, h: (TOP - v) / TOP * h


def poly(idx, w, h, pad=0):
    return " ".join("%s,%s" % (fmt(X(i, w - 2 * pad) + pad), fmt(Y(v, h - 2 * pad) + pad)) for i, v in enumerate(idx))


# ── The first chart: every path ───────────────────────────────────────

def axis(cls):
    ticks = "".join('<span class="pc-y" style="top:%s%%">%d%%</span>' % (fmt(Y(t, 100)), t) for t in TICKS)
    # A narrow chart keeps the first, the last and every second release.
    keep = {0, LAST} | set(range(LAST - 2, 1, -2))
    rels = "".join('<span class="pc-x%s%s" style="left:%s%%">%s</span>'
                   % ("" if i in keep else " odd", " mid" if 0 < i < LAST else "", fmt(X(i, 100)), esc(r)) for i, r in enumerate(REL))
    return ticks + rels


def grid(w, h):
    return "".join('<line%s x1="0" y1="%s" x2="%d" y2="%s"/>' % (' class="base"' if t == 100 else "", fmt(Y(t, h)), w, fmt(Y(t, h))) for t in TICKS)


def label_places():
    """The height of each name beside the chart, in percent. Names that would touch move apart around their middle."""
    gap, rows = 6.8, []
    for y, i in sorted((Y(CHAINS[i][-1], 100), i) for i, _ in NAMED):
        rows.append((y, [i]))
        while len(rows) > 1 and rows[-1][0] - rows[-2][0] < gap * (len(rows[-1][1]) + len(rows[-2][1])) / 2:
            (b, bs), (a, as_) = rows.pop(), rows.pop()
            rows.append(((a * len(as_) + b * len(bs)) / len(as_ + bs), as_ + bs))
    return {i: mid + gap * (k - (len(ids) - 1) / 2) for mid, ids in rows for k, i in enumerate(ids)}


def river():
    named, place = dict(NAMED), label_places()
    order = [m for m in METRICS if m["id"] not in named] + [m for m in METRICS if m["id"] in named]
    lines = "".join('<polyline%s data-m="%s" points="%s"/>'
                    % (' class="lead"' if m["id"] in named else "", m["id"], poly(CHAINS[m["id"]], 1000, 500)) for m in order)
    names = "".join('<li style="top:%s%%"><b>%s</b> %s</li>' % (fmt(place[i]), pct(CHAINS[i][-1]), esc(n)) for i, n in NAMED)
    ends = "".join('<i style="top:%s%%"></i>' % fmt(Y(CHAINS[i][-1], 100)) for i, _ in NAMED)
    data = {m["id"]: {"n": plain(m["label"]), "v": [round(v, 1) for v in CHAINS[m["id"]]]} for m in METRICS}
    return ('<div class="pc rv" id="river" role="img" aria-label="%s" data-scene="draw:0-1" data-pass=".95-.4">'
            '<svg viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true">%s%s</svg>%s%s</div>'
            '<ol class="rv-names">%s</ol>'
            '<script type="application/json" id="riverData">%s</script>'
            % (esc("A line chart of %d paths from %s to %s. %s" % (len(METRICS), FIRST, NOW, sums())), grid(1000, 500), lines, axis("rv"), ends, names,
               json.dumps({"rel": REL, "top": TOP, "m": data}, separators=(",", ":"), ensure_ascii=False)))


def sums():
    """How many paths take less time than in the first release, from the data."""
    now = {i: c[-1] for i, c in CHAINS.items()}
    less = [i for i, v in now.items() if v < 99.5]
    rest = sorted(v for i, v in now.items() if i not in less)
    text = "%d of the %d take less time than in %s." % (len(less), len(now), FIRST)
    if rest:
        say = [pct(v) for v in rest]
        text += " The other %s %s at %s." % ({1: "one", 2: "two", 3: "three"}.get(len(rest), len(rest)), "is" if len(rest) == 1 else "are",
                                            say[0] if len(say) == 1 else ", ".join(say[:-1]) + " and " + say[-1])
    return text


# ── One path ──────────────────────────────────────────────────────────

def points(m, idx):
    out = [{"r": FIRST, "v": "100%, the start", "s": ""}]
    for i, s in enumerate(m["steps"]):
        out.append({"r": REL[i + 1], "v": "%s of the time in %s" % (pct(idx[i + 1]), FIRST),
                    "s": "From %s: %s to %s %s (%s)" % (STEPS[i]["from"], num(s["before"][0], m["unit"]), num(s["after"][0], m["unit"]), m["unit"], change(s))})
    return out


def plot(m, idx):
    dots = "".join('<span class="pc-dot%s" style="left:%s%%;top:%s%%"></span>'
                   % (" now" if i == LAST else "", fmt(X(i, 100)), fmt(Y(v, 100))) for i, v in enumerate(idx))
    aria = "%s, its time against %s: %s." % (plain(m["label"]), FIRST, ", ".join("%s at %s" % (r, pct(v)) for r, v in zip(REL, idx)))
    return ('<div class="pc one" role="img" tabindex="0" aria-label="%s" data-points="%s">'
            '<svg viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true">%s<polyline class="lead" points="%s"/></svg>%s%s</div>'
            % (esc(aria), esc(json.dumps(points(m, idx), separators=(",", ":"), ensure_ascii=False)), grid(1000, 500), poly(idx, 1000, 500), axis("one"), dots))


def table(m):
    unit = m["unit"]
    cell = lambda v: num(v[0], unit) + ("" if v[1] is None else "<span>%s</span>" % num(v[1], unit))
    rows = "".join('<tr><th scope="row"><a href="%s">%s to %s</a></th><td>%s</td><td>%s</td><td>%s</td></tr>'
                   % (esc(st["notes"]), esc(st["from"]), esc(st["to"]), cell(s["before"]), cell(s["after"]), esc(change(s)))
                   for st, s in zip(STEPS, m["steps"]))
    note = "Medians in %s" % esc(unit)
    if any(v[1] is not None for s in m["steps"] for v in (s["before"], s["after"])):
        note += ", with the 95th percentile under each"
    note += "."
    if m["better"] == "higher":
        note += " The line is the time for one frame, so lower is faster here too."
    return ('<table class="pf-table"><thead><tr><td></td><th scope="col">Before</th><th scope="col">After</th><th scope="col">Change</th></tr></thead>'
            '<tbody>%s</tbody></table><p class="fine">%s</p>' % (rows, note))


def path(m):
    idx = CHAINS[m["id"]]
    end = poly(idx, 176, 40, 5).split(" ")[-1].split(",")
    spark = ('<svg class="pf-spark" viewBox="0 0 176 40" width="176" height="40" aria-hidden="true"><line x1="5" x2="171" y1="%s" y2="%s"/>'
             '<polyline points="%s"/><circle cx="%s" cy="%s" r="4"/></svg>'
             % (fmt(Y(100, 30) + 5), fmt(Y(100, 30) + 5), poly(idx, 176, 40, 5), end[0], end[1]))
    return '''<details class="pf" id="m-%s">
        <summary><h3>%s</h3>%s<b>%s</b></summary>
        <div>
          %s
          %s
        </div>
      </details>''' % (m["id"], label_html(m["label"]), spark, pct(idx[-1]), plot(m, idx), table(m))


SECTION = '''  <section class="sp" id="%s" aria-labelledby="%s-h">
    <div class="wrap sp-in">
      <h2 class="sp-h" id="%s-h">%s</h2>
      <div class="%s">
      %s
      </div>
    </div>
  </section>'''


def groups():
    seen = []
    for m in METRICS:
        if m["group"] not in seen:
            seen.append(m["group"])
    return seen


# ── How it is measured ────────────────────────────────────────────────

MEASURED = [
    ("One session for each pair",
     "Two releases run in turn on one PC, with diagnostic logging off. Through 2.1.0 and from 2.4.4 on that was a Lenovo Legion Pro 7 with a Ryzen 9 9955HX3D, "
     "from 2.3.0 to 2.4.2 a desktop PC with a Ryzen 9 9950X3D. 2.0.3, 2.2.0 and 2.4.3 have no comparison of their own."),
    ("How a line is made",
     "Each line starts at 100% in 1.12.0 and multiplies the steps after it. A step is the ratio of two medians from one session. "
     "The same release has measured up to 31% apart from one session to the next on a call to SubmitState, and up to 86% on a USB/IP path of a few milliseconds, "
     "so times from two sessions are never set against each other."),
    ("What counts as faster",
     "Since 2.1.0 the release notes say whether a path got faster, slower or stayed level. Since 2.3.0 it takes six rounds that all moved the same way. "
     "A level step is drawn flat, and the table keeps what was measured."),
    ("The {latency} on the home page",
     "That is another test: 10,000 presses, one right after the other, each until XInputGetState shows it. In a comparison a few milliseconds pass between two presses, "
     "and the times are longer. [The latency test](https://github.com/hifihedgehog/HIDMaestro/blob/master/docs/testing/latency.md) has its method and every run."),
]


def method():
    out = "\n      ".join('<article class="sp-row"><h3>%s</h3><p>%s</p></article>' % (inline(t), inline(p).replace("SubmitState", "<code>SubmitState</code>").replace("XInputGetState", "<code>XInputGetState</code>"))
                          for t, p in MEASURED)
    runs = "\n".join('          <li><a href="%s">%s to %s</a>. %s.%s</li>'
                     % (esc(s["notes"]), esc(s["from"]), esc(s["to"]), esc(s["method"][0].upper() + s["method"][1:]).replace("'", "\u2019"),
                        (" " + esc(s["note"]).replace("&#x27;", "\u2019")) if s.get("note") else "") for s in STEPS)
    return out, runs


PAGE = '''%(head)s
<body class="perf">
%(header)s

<main id="main">
  <div class="wrap pf-top">
    <h1 class="t-hero">Timed, release by release.</h1>
    <p class="t-lede">%(lede)s</p>
  </div>

  <figure class="wrap pf-river">
    %(river)s
    <figcaption id="riverSay">%(sums)s</figcaption>
  </figure>

%(groups)s

%(method)s

  <div class="wrap sp-end">
    <p class="actions"><a class="btn btn-ember" href="https://github.com/hifihedgehog/HIDMaestro/releases/latest">Download the SDK</a><a class="btn btn-steel" href="/specs.html">Specifications</a></p>
  </div>
</main>

%(footer)s
</body>
</html>
'''


def page():
    header, footer = shell('<a href="/performance.html">Performance</a>')
    parts = [SECTION % (slug(g), slug(g), slug(g), esc(g), "pf-rows", "\n      ".join(path(m) for m in METRICS if m["group"] == g)) for g in groups()]
    how, runs = method()
    how = SECTION % ("method", "method", "method", "How it is measured", "sp-rows", how)
    # The list stands below the rows and not in their grid: Firefox puts a row of a grid on one sheet of paper, and this one is longer than a sheet.
    how = how.replace('<div class="sp-rows">', '<div><div class="sp-rows">')
    how = how.replace("\n      </div>\n    </div>\n  </section>",
                      '\n      </div>\n      <details class="fold pf-runs"><summary>Every session</summary><div><ol>\n%s\n        </ol></div></details></div>\n    </div>\n  </section>' % runs)
    count = {7: "Seven", 8: "Eight", 9: "Nine", 10: "Ten", 11: "Eleven", 12: "Twelve"}.get(len(REL), str(len(REL)))
    lede = ("%s releases, measured two at a time, each pair in one session on one PC. These %d paths are in every comparison since %s. Lower is faster."
            % (count, len(METRICS), FIRST))
    write(os.path.join(ROOT, "performance.html"), PAGE % {
        "head": head("HIDMaestro performance, release by release",
                     "%d paths through HIDMaestro, from creating a controller to the input a game reads, measured release by release from %s to %s." % (len(METRICS), FIRST, NOW),
                     "/performance.html", ("specs.css", "perf.css"), ("perf.js",)),
        "header": header, "footer": footer, "lede": esc(lede), "river": river(), "sums": esc(sums()),
        "groups": "\n\n".join(parts), "method": how})


# ── The chart of the press kit ────────────────────────────────────────

def press_svg():
    w, h, x0, y0, cw, ch = 1920, 1080, 150, 330, 1120, 590
    face = "'Segoe UI Variable Display', 'Segoe UI', system-ui, -apple-system, Roboto, Arial, sans-serif"
    named, place = dict(NAMED), label_places()
    o = ['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" role="img" aria-labelledby="t d">' % (w, h, w, h),
         '<title id="t">HIDMaestro, timed release by release</title>', '<desc id="d">%s</desc>' % esc(sums()),
         '<rect width="%d" height="%d" fill="#0a0e15"/>' % (w, h), '<g font-family="%s" style="font-variant-numeric: tabular-nums">' % face,
         '<text x="%d" y="150" fill="#eef2f7" font-size="84" font-weight="600" letter-spacing="-3">Timed, release by release.</text>' % (x0 - 6),
         '<text x="%d" y="212" fill="#a9b4c4" font-size="28">%d paths through HIDMaestro, as their time against %s. Lower is faster.</text>' % (x0, len(METRICS), FIRST)]
    px = lambda i: x0 + X(i, cw)
    py = lambda v: y0 + Y(v, ch)
    for t in TICKS:
        o.append('<line x1="%d" x2="%d" y1="%s" y2="%s" stroke="%s"/>' % (x0, x0 + cw, fmt(py(t)), fmt(py(t)), "#2a3546" if t == 100 else "#1e2734"))
        o.append('<text x="%d" y="%s" fill="#8693a6" font-size="22" text-anchor="end">%d%%</text>' % (x0 - 20, fmt(py(t) + 8), t))
    for i, r in enumerate(REL):
        o.append('<text x="%s" y="%d" fill="#a9b4c4" font-size="22" text-anchor="middle">%s</text>' % (fmt(px(i)), y0 + ch + 46, esc(r)))
    for lead in (False, True):
        for m in METRICS:
            if (m["id"] in named) == lead:
                pts = " ".join("%s,%s" % (fmt(px(i)), fmt(py(v))) for i, v in enumerate(CHAINS[m["id"]]))
                o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round"/>' % (pts, "#cfd7e3" if lead else "#3a4960", 3.5 if lead else 2))
    for i, n in NAMED:
        v = CHAINS[i][-1]
        o.append('<circle cx="%s" cy="%s" r="8" fill="#ff6b2c" stroke="#0a0e15" stroke-width="3"/>' % (fmt(px(LAST)), fmt(py(v))))
        o.append('<text x="%d" y="%s" fill="#eef2f7" font-size="26" font-weight="600">%s<tspan dx="14" fill="#a9b4c4" font-weight="400">%s</tspan></text>' % (x0 + cw + 30, fmt(y0 + place[i] * ch / 100 + 9), pct(v), esc(n)))
    o += ['<text x="%d" y="%d" fill="#8693a6" font-size="22">Method and every measured value: hidmaestro.org/performance.html</text>' % (x0, h - 50), '</g>', '</svg>']
    return "\n".join(o) + "\n"


if __name__ == "__main__":
    page()
    write(os.path.join(ROOT, "press", "performance.svg"), press_svg())
    print("performance.html and press/performance.svg: %d paths, %s to %s, 0 to %d%%. %s" % (len(METRICS), FIRST, NOW, TOP, sums()))
    for m in METRICS:
        print("  %-18s %s" % (m["id"], " ".join("%6s" % pct(v) for v in CHAINS[m["id"]])))
