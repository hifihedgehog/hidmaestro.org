"""Write the press page, the fact sheet and the press kit.

    python tools/build_press.py                      the page, the fact sheet and the ZIP
    python tools/build_press.py --src <masters>      the picture files as well

The texts are in tools/data/press.md. <masters> holds one PNG for each picture
named there. Each becomes a JPEG in full size in press/pictures, with its
caption and its credit in the file, and small previews for the page in
press/preview. A file is made again only when its master is newer.
"""
import argparse, datetime, html, io, os, re, shutil, textwrap, zipfile
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

from build_media import CLEAR, newer, put
from shell import DATA, FACTS, ROOT, SITE, V, head, inline, read, shell, write

PRESS = os.path.join(ROOT, "press")
ZIP = "HIDMaestro-press-kit.zip"
CREDIT = "HIDMaestro"
GAP = 32


def sections(text):
    parts = re.split(r"^# (.+)$", text, flags=re.M)
    return {parts[i].strip(): parts[i + 1].strip() for i in range(1, len(parts), 2)}


S = sections(read(DATA, "press.md"))


def rich(text):
    """inline() plus `code` and version numbers and units that never break.
    An address may break after a slash."""
    out = re.sub(r"`([^`]+)`", r"<code>\1</code>", inline(text))
    out = re.sub(r"(?<=>)[\w-]+(?:\.[\w-]+)+(?:/[\w.-]+)+(?=</a>)", lambda m: m.group(0).replace("/", "/<wbr>"), out)
    return re.sub(r"\b(Windows|\.NET|Ryzen 9|Legion Pro|Snapdragon X2|Switch|DualShock|Version) (\d\w*|Plus)\b", lambda m: '<span class="pr-nb">%s %s</span>' % m.groups(), out)


def plain(text):
    """A line of press.md as plain text, for the fact sheet and the files."""
    text = re.sub(r"\{([a-z-]+)\}", lambda m: FACTS[m.group(1)], text).replace("`", "")
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: m.group(1) if m.group(2).split("//")[-1] == m.group(1) else "%s (%s)" % (m.group(1), SITE + m.group(2) if m.group(2).startswith("/") else m.group(2)), text)
    return text


def size(path):
    n = os.path.getsize(path)
    return "%.1f MB" % (n / 1048576) if n >= 1048576 * 0.95 else "%d KB" % round(n / 1024)


# ── The pictures ─────────────────────────────────────────────────────

ROWS = []
note, _, listing = S["Pictures"].partition("\n\n")
for block in listing.split("\n=\n"):
    ROWS.append([dict(zip(("file", "title", "caption", "alt"), (c.strip() for c in l[2:].split(" | ")))) for l in block.strip().splitlines()])
PICS = [p for row in ROWS for p in row]
WIDTHS = (560, 900, 1400, 1920)


def full(p):
    return os.path.join(PRESS, "pictures", p["file"] + ".jpg")


def make(p, src):
    master = os.path.join(src, p["file"] + ".png")
    if not os.path.exists(master):
        return "  no master: " + p["file"]
    im, dst = None, full(p)
    said = []
    if newer(master, dst):
        im = Image.open(master).convert("RGB")
        exif = Image.Exif()
        exif[0x010E], exif[0x013B], exif[0x8298] = "%s. %s" % (p["title"], p["caption"]), CREDIT, CREDIT
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        im.save(dst, quality=90, optimize=True, progressive=True, subsampling=0, exif=exif)
        said.append(size(dst))
    base = os.path.join(PRESS, "preview", p["file"])
    todo = [("%s-%d.avif" % (base, w), w) for w in WIDTHS] + [(base + ".jpg", 900)]
    if any(newer(master, d) for d, _ in todo):
        im = (im or Image.open(master).convert("RGB")).point(CLEAR)
        for d, w in todo:
            put(im.resize((w, round(im.height * w / im.width)), Image.LANCZOS), d, 60)
        said.append("previews")
    return "  %-32s %s" % (p["file"], ", ".join(said)) if said else None


# ── The page ─────────────────────────────────────────────────────────

def picture(name, sizes, alt, eager=False):
    small = Image.open(os.path.join(PRESS, "preview", name + ".jpg"))
    return ('<picture><source type="image/avif" srcset="%s" sizes="%s"><img src="preview/%s.jpg" width="%d" height="%d" alt="%s"%s></picture>'
            % (", ".join("preview/%s-%d.avif %dw" % (name, w, w) for w in WIDTHS), sizes, name, small.width, small.height, html.escape(alt.replace("'", "\u2019")), ' fetchpriority="high"' if eager else ' loading="lazy"'))


def figure_html(p, share):
    w, h = Image.open(full(p)).size
    title = inline(p["title"])
    return """        <figure class="pr-pic" style="--r:%.4f">
          <button type="button" class="pr-open" data-zoom="pictures/%s.jpg">%s</button>
          <figcaption>
            <h3>%s</h3>
            <p>%s</p>
            <p class="pr-meta"><span>Credit: %s</span> <a href="pictures/%s.jpg" download aria-label="Download: %s">Download</a> <span>JPEG, %s \u00d7 %s, %s</span></p>
          </figcaption>
        </figure>""" % (w / h, p["file"], picture(p["file"], "(max-width: 760px) calc(100vw - 40px), min(%dpx, %dvw)" % (round(1440 * share), round(91 * share)), p["alt"]),
                       title, inline(p["caption"]), CREDIT, p["file"], title, w, h, size(full(p)))


def rows_html():
    out = []
    for row in ROWS:
        rs = [(lambda s: s[0] / s[1])(Image.open(full(p)).size) for p in row]
        out.append('      <div class="pr-row">\n%s\n      </div>' % "\n".join(figure_html(p, r / sum(rs)) for p, r in zip(row, rs)))
    return "\n".join(out)


def news():
    out = []
    for i, part in enumerate(re.split(r"^## ", S["News"], flags=re.M)[1:]):
        title, pic, text, links = part.strip().split("\n")
        a, b = (rich(t.strip()) for t in title.split(" | "))
        name = pic.split(": ")[1]
        alt = {"dualsense-half": PICS[0]["alt"], "touch": next(p["alt"] for p in PICS if "touch" in p["file"])}[name]
        out.append("""  <article class="pr-half">
    %s
    <div class="pr-copy">
      <h2>%s <span>%s</span></h2>
      <p id="news-%d">%s</p>
      <p class="pr-links"><button type="button" class="pr-take-text" data-copy="news-%d">Copy this text</button> %s</p>
    </div>
  </article>""" % (picture("news-" + name, "(max-width: 760px) 100vw, 50vw", alt, True), a, b, i + 1, rich(text), i + 1, inline(links)))
    return "\n".join(out)


def tables():
    out = []
    for part in re.split(r"^## ", S["Facts"], flags=re.M)[1:]:
        title, _, body = part.strip().partition("\n")
        if not body.startswith("|"):
            out.append((title, "        <h3>%s</h3>\n        <p>%s</p>" % (rich(title), rich(body))))
            continue
        rows = []
        for l in body.splitlines():
            term, value, more = (c.strip() for c in l.strip().strip("|").split(" | ")[:3]) if l.count(" | ") >= 2 else [c.strip() for c in l.strip().strip("|").split("|")][:3]
            rows.append('            <tr><th scope="row">%s</th><td>%s%s</td></tr>' % (rich(term), rich(value), " <span>%s</span>" % rich(more) if more else ""))
        out.append((title, "        <table>\n          <caption>%s</caption>\n          <tbody>\n%s\n          </tbody>\n        </table>" % (rich(title), "\n".join(rows))))
    return "      <div>\n%s\n      </div>\n      <div>\n%s\n      </div>" % (out[0][1], "\n".join(o[1] for o in out[1:]))


def marks():
    text, _, listing = S["Marks"].partition("\n- ")
    items = []
    for l in ("- " + listing).splitlines():
        name, src, use = (c.strip() for c in l[2:].split(" | "))
        dst = os.path.join(PRESS, "logo", name + ".png")
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(os.path.join(ROOT, "assets", src), dst)
        w, h = Image.open(dst).size
        items.append('      <li><img src="logo/%s.png" width="%d" height="%d" alt="The conductor of HIDMaestro\u2019s logo with a gamepad in one hand" loading="lazy"><a href="logo/%s.png" download>%s</a> <span>PNG, %d \u00d7 %d</span></li>' % (name, w, h, name, use, w, h))
    return "    <p>%s</p>\n    <ul class=\"pr-marks\">\n%s\n    </ul>" % (inline(text.strip()), "\n".join(items))


def attempt():
    first, _, steps = S["Try it"].partition("\n1. ")
    return "    <p>%s</p>\n    <ol class=\"pr-steps\">\n%s\n    </ol>" % (rich(first), "\n".join("      <li>%s</li>" % rich(re.sub(r"^\d+\. ", "", l)) for l in ("1. " + steps).splitlines()))


def page(top, date):
    header, footer = shell('href="/press/">', renders=True) if 'href="/press/">' in read(ROOT, "index.html") else shell(renders=True)
    return """%(head)s
<body class="press">

%(header)s

<main id="main">

<div class="wrap">
  <div class="pr-folio">
    <p><time datetime="%(iso)s">%(date)s</time></p>
    <nav aria-label="On this page">
      <a href="#pictures">Pictures</a>
      <a href="#facts">Facts</a>
      <a href="#try">Try it</a>
      <a href="#brand">Logo</a>
      <a href="#about">About HIDMaestro</a>
    </nav>
  </div>
  <div class="pr-top">
    <h1 class="t-hero">%(title)s</h1>
    <div class="pr-take">
      <p class="t-lede">%(lede)s</p>
      <p class="actions">
        <a class="btn btn-ember" href="%(zip)s" download>Download the press kit</a>
        <a class="btn btn-steel" href="fact-sheet.txt">Fact sheet</a>
      </p>
      <p class="fine">ZIP, %(zipsize)s: every picture in full size, the logo and the fact sheet. Each picture file carries its caption and credit.</p>
    </div>
  </div>
</div>

<section class="pr-news" id="new" aria-label="The news">
%(news)s
</section>

<section class="pr-pictures wrap" id="pictures" aria-labelledby="pictures-h">
  <div class="pr-head">
    <h2 class="t-1" id="pictures-h">HIDMaestro in pictures.</h2>
    <p>%(note)s</p>
  </div>
%(rows)s
</section>

<section class="pr-facts" id="facts" aria-labelledby="facts-h">
  <div class="wrap">
    <div class="pr-head">
      <h2 class="t-1" id="facts-h">The facts.</h2>
      <p>The <a href="fact-sheet.txt">fact sheet</a> has them as plain text, and the <a href="/specs.html">specifications</a> go through every detail.</p>
    </div>
    <div class="pr-tables">
%(tables)s
    </div>
  </div>
</section>

<section class="pr-desk wrap" aria-label="Try it, and the logo">
  <div id="try">
    <h2>Try it</h2>
%(attempt)s
  </div>
  <div id="brand">
    <h2>Logo</h2>
%(marks)s
  </div>
</section>

<section class="pr-about" id="about" aria-labelledby="about-h">
  <div class="wrap pr-about-in">
    <div>
      <h2 id="about-h">About HIDMaestro</h2>
      <p id="about-text">%(about)s</p>
      <p class="pr-links"><button type="button" class="pr-take-text" data-copy="about-text">Copy this text</button></p>
    </div>
    <div>
      <h2>In one sentence</h2>
      <p>%(sentence)s</p>
      <h2>Use and credit</h2>
      <p>%(credit)s</p>
      <h2>Questions</h2>
      <p>%(questions)s</p>
    </div>
  </div>
</section>

</main>

%(footer)s

<dialog class="zoom" id="zoomBox" aria-label="Picture">
  <button type="button" class="cinema-x" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
  <img src="data:," alt="" id="zoomImg">
  <p id="zoomCap"></p>
</dialog>

</body>
</html>
""" % {"head": head("HIDMaestro press kit", "Texts, pictures, facts and the logo for stories about HIDMaestro, the free SDK for virtual game controllers on Windows.", "/press/", ("press.css",), ("press.js",)),
       "header": header, "footer": footer, "iso": date.isoformat(), "date": "%s %d, %d" % (date.strftime("%B"), date.day, date.year),
       "title": rich(top["title"]), "lede": rich(top["lede"]), "zip": ZIP, "zipsize": size(os.path.join(PRESS, ZIP)), "news": news(), "note": inline(note),
       "rows": rows_html(), "tables": tables(), "attempt": attempt(), "marks": marks(), "about": rich(S["About"]), "sentence": inline(S["Sentence"]),
       "credit": inline(S["Credit"]), "questions": inline(S["Questions"])}


# ── The fact sheet ───────────────────────────────────────────────────

def fact_sheet(top, date):
    wrap = lambda t, first="", rest="": textwrap.fill(t, 78, initial_indent=first, subsequent_indent=rest, break_long_words=False, break_on_hyphens=False)
    out = ["HIDMaestro fact sheet", "%s %d, %d" % (date.strftime("%B"), date.day, date.year), "", wrap(plain(S["About"])), "",
           "Website        %s/" % SITE, "Press page     %s/press/" % SITE, "Documentation  %s/docs/" % SITE,
           "Release        https://github.com/hifihedgehog/HIDMaestro/releases/tag/v%s" % FACTS["version"], "Questions      https://discord.gg/qawTZHVhNH"]
    for part in re.split(r"^## ", S["Facts"], flags=re.M)[1:]:
        title, _, body = part.strip().partition("\n")
        out += ["", "", plain(title), "-" * len(plain(title))]
        if not body.startswith("|"):
            out += [wrap(plain(body))]
            continue
        for l in body.splitlines():
            term, value, more = [c.strip() for c in l.strip().strip("|").split("|")][:3]
            out.append(wrap(plain(value) + (". " + plain(more) if more else ""), "%-15s" % plain(term), " " * 15))
    for i, part in enumerate(re.split(r"^## ", S["News"], flags=re.M)[1:]):
        title, _, text, _ = part.strip().split("\n")
        title = title.replace(" | ", " ")
        out += ["", "", title, "-" * len(title), wrap(plain(text))]
    first, _, steps = S["Try it"].partition("\n1. ")
    out += ["", "", "Try it", "------", wrap(plain(first))] + [wrap(plain(l[3:]), l[:3], "   ") for l in ("1. " + steps).splitlines()]
    out += ["", "", "Pictures", "--------", wrap(plain(S["Credit"]))] + [""] + ["%s.jpg\n%s" % (p["file"], wrap("%s. %s" % (p["title"], p["caption"]), "    ", "    ")) for p in PICS]
    out += ["", "", "Models and parts", "----------------",
            wrap("The controllers in the pictures are 3D models by hado (https://www.cgtrader.com/designers/hado) and 3doverstock (https://www.cgtrader.com/designers/3doverstock), bought on CGTrader under its Royalty Free License. The keyboard, the mouse, the tablet, the pen and the VR controllers are HIDMaestro's own."),
            wrap("HIDMaestro's user-mode driver follows the approach of DsHidMini by Nefarius Software Solutions (https://github.com/nefarius/DsHidMini). Its USB/IP devices use the host controller of usbip-win2 by Vadym Hrynchyshyn (https://github.com/vadimgrn/usbip-win2)."),
            wrap("Xbox, PlayStation, DualSense, DualShock, Nintendo Switch, Steam and other names belong to their owners. HIDMaestro is not affiliated with them.")]
    return "\n".join(out) + "\n"


def kit():
    files = [("pictures/%s.jpg" % p["file"], full(p)) for p in PICS]
    files += [("logo/" + n, os.path.join(PRESS, "logo", n)) for n in sorted(os.listdir(os.path.join(PRESS, "logo")))]
    files += [("performance.svg", os.path.join(PRESS, "performance.svg")), ("fact-sheet.txt", os.path.join(PRESS, "fact-sheet.txt"))]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for name, path in files:
            info = zipfile.ZipInfo("HIDMaestro-press-kit/" + name, (2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_STORED if name.endswith((".jpg", ".png")) else zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, open(path, "rb").read())
    dst = os.path.join(PRESS, ZIP)
    if not os.path.exists(dst) or open(dst, "rb").read() != buf.getvalue():
        open(dst, "wb").write(buf.getvalue())
    return len(files)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src")
    args = ap.parse_args()
    top = dict(l.split(": ", 1) for l in S["Top"].splitlines())
    date = datetime.date.fromisoformat(top["date"])
    if args.src:
        names = PICS + [{"file": "news-" + re.search(r"^picture: (.+)$", part, re.M).group(1), "title": "", "caption": "", "alt": ""} for part in re.split(r"^## ", S["News"], flags=re.M)[1:]]
        with ThreadPoolExecutor(4) as pool:
            for line in pool.map(lambda p: make(p, args.src), names):
                if line:
                    print(line)
        for p in names[len(PICS):]:
            if os.path.exists(full(p)):
                os.remove(full(p))
    marks()
    write(os.path.join(PRESS, "fact-sheet.txt"), fact_sheet(top, date))
    n = kit()
    write(os.path.join(PRESS, "index.html"), page(top, date))
    print("%d pictures, %d files in %s, %s" % (len(PICS), n, ZIP, size(os.path.join(PRESS, ZIP))))


if __name__ == "__main__":
    main()
