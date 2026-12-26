"""What every page of the site shares: the header, the footer and the head.

index.html holds the header and the footer. The other pages are written by
tools/build_specs.py, tools/build_perf.py and tools/build_press.py, and each
takes both from there, so a change on the home page reaches all of them with
the next build.
"""
import html, io, json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATA = os.path.join(ROOT, "tools", "data")
FACTS = json.load(io.open(os.path.join(ROOT, "_facts.json"), encoding="utf-8"))
HOME = os.path.join(ROOT, "index.html")
SITE = "https://hidmaestro.org"
REPO = "https://github.com/hifihedgehog/HIDMaestro"
DOWNLOAD = REPO + "/releases/latest"

# The number behind ?v= in every address of a style sheet or a script. Raise it
# in index.html and here with each change a returning visitor has to see.
V = "1"


def read(*path):
    return io.open(os.path.join(*path), encoding="utf-8", newline="").read().replace("\r\n", "\n")


def write(path, text):
    io.open(path, "w", encoding="utf-8", newline="\n").write(text)


def figure(m):
    name = m.group(1)
    if name not in FACTS:
        raise SystemExit("no figure named " + name)
    return '<span data-fact="%s">%s</span>' % (name, FACTS[name])


def inline(text):
    """A line of tools/data as HTML: links, figures and curly apostrophes."""
    text = html.escape(text, quote=False).replace("'", "\u2019")
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
    return re.sub(r"\{([a-z-]+)\}", figure, text)


def between(text, mark, new):
    """text with the part between <!-- MARK:BEGIN ... --> and <!-- MARK:END --> replaced."""
    out, n = re.subn(r"(<!-- %s:BEGIN[^>]*-->\n).*?(<!-- %s:END -->)" % (mark, mark), lambda m: m.group(1) + new + "\n" + m.group(2), text, flags=re.S)
    if n != 1:
        raise SystemExit("%d places for %s" % (n, mark))
    return out


def shell(here="", renders=False):
    """The header and the footer, with the page's own entry picked. A page
    without a render of a controller does not credit the models."""
    home = read(HOME)
    header = re.search(r'<header class="sh".*?</header>', home, re.S).group(0).replace(" data-clear", "").replace(' aria-current="page"', "")
    footer = re.search(r'<footer class="sf">.*?</footer>', home, re.S).group(0)
    if not renders:
        footer, n = re.subn(r"\n      <p>The 3D controllers in the pictures.*?</p>", "", footer)
        assert n == 1
    if here:
        assert here in header and here in footer, here
        header, footer = (s.replace(here, here.replace('">', '" aria-current="page">')) for s in (header, footer))
    return header, footer


HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%(title)s</title>
<meta name="description" content="%(description)s">
<link rel="canonical" href="%(url)s">
<meta name="theme-color" content="#0a0e15">
<meta property="og:type" content="website">
<meta property="og:site_name" content="HIDMaestro">
<meta property="og:url" content="%(url)s">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(description)s">
<meta property="og:image" content="%(image)s">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="%(alt)s">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="%(title)s">
<meta name="twitter:description" content="%(description)s">
<meta name="twitter:image" content="%(image)s">
<meta name="twitter:image:alt" content="%(alt)s">
<link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon-64.png">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
%(styles)s
<script>document.documentElement.classList.add("js", matchMedia("(prefers-reduced-motion: reduce)").matches ? "calm" : "move");</script>
%(scripts)s
</head>"""

CARD = ("hidmaestro.jpg", "A DualSense, its left half drawn in thin lines of light and its right half solid. Virtual controllers. Real identity.")


def head(title, description, path, styles=(), scripts=(), card=CARD):
    esc = lambda s: html.escape(s, quote=True)
    return HEAD % {
        "title": esc(title), "description": esc(description), "url": SITE + path,
        "image": "%s/assets/social/%s" % (SITE, card[0]), "alt": esc(card[1]),
        "styles": "\n".join('<link rel="stylesheet" href="/assets/%s?v=%s">' % (s, V) for s in ("shell.css", "site.css") + tuple(styles)),
        "scripts": "\n".join('<script src="/assets/%s?v=%s" defer></script>' % (s, V) for s in ("site.js",) + tuple(scripts)),
    }
