"""What the documentation does beyond its theme.

mkdocs.yml names this file as a hook. Pages in wiki/ stay plain Markdown. This
is what happens to them on the way into docs/:

  opening line   The italic line under the title becomes the page's lede and
                 its description.
  contents       The list of the page's sections stands beside it, or closed
                 under the opening line on a narrow window.
  quotes         Markdown's own smarty turns them. What it does not see
                 (HTML in a page, the captions) or gets wrong (after a slash,
                 beside a code span) is turned here.
  pictures       A picture of the site (/assets/...) alone in its paragraph
                 becomes a figure with every size its build has made. The
                 alt text says what it shows, a title is its caption.
  tables         Get a frame that scrolls and a class with their column count.
                 A phone shows one of three or more columns row by row, each
                 value beside the name of its column.
  long names     A long name in code, a heading or the rail may break at its
                 joints.
  callouts       A quote that starts with a bold "Tip:", "Note:",
                 "Important:" or "Warning:" becomes a callout.
  trees          A tree or a file list written as text becomes a list that fits
                 any window, each note beside its name (docs_trees.py). Other
                 text drawings shrink to the room they have, then scroll.
  flows          A numbered list in <div class="pf-flow" markdown> is a flow: its
                 stages stand on one line that runs down.
  cards          A list in <div class="pf-cards" markdown> becomes cards, each
                 with the picture it names.
  last updated   The closing line moves to the foot of the article.
  links          A full address into the documentation becomes a relative one,
                 so a build in any folder holds together.
  comments       A writer's marks (<!-- ... -->) stay in the source.
  search         The index is read when somebody searches, not on every page
                 (assets/javascripts/search.js).
"""

from __future__ import annotations

import hashlib
import json
import logging
import pathlib
import posixpath
import re
from html import escape, unescape

import docs_trees
from bs4 import BeautifulSoup, Comment, NavigableString
from mkdocs.plugins import CombinedEvent, event_priority
from PIL import Image

log = logging.getLogger("mkdocs.hooks.hidmaestro")

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORIGIN = "https://hidmaestro.org"

CALLOUTS = {
    "tip": "tip", "note": "note", "important": "warning", "warning": "warning",
    "careful": "warning", "info": "note", "known limit": "note", "example": "example",
}

# How much a match in a section counts.
BOOST = {"start": 2, "sdk": 2, "profiles": 1.5, "troubleshooting.md": 1.5, "reference": 0.7}

# A section with no more pages than this shows its groups open.
OPEN_GROUPS = 20

_state: dict = {}
# ---- Configuration ---------------------------------------------------------

class _SiteFiles(logging.Filter):
    """Drop MkDocs' warning about a link that leaves /docs/ for a file the site has."""

    def filter(self, record):
        link = re.search(r"contains a link '/([^'#?]+)", record.getMessage())
        return not (link and (ROOT / link.group(1)).exists())


logging.getLogger("mkdocs.structure.pages").addFilter(_SiteFiles())


def on_config(config):
    _state.update(pictures={}, searched={})

    # A changed style sheet or script gets a new address, so a reader never
    # sees a new page in an old style.
    sheet = ROOT / "wiki" / "stylesheets" / "extra.css"
    config.extra_css = ["stylesheets/extra.css?v=" + _digest(sheet.read_bytes())]
    for script in config.extra_javascript:
        path = ROOT / "wiki" / "overrides" / str(getattr(script, "path", script))
        if path.is_file() and hasattr(script, "path"):
            script.path = str(script.path).split("?")[0] + "?v=" + _digest(path.read_bytes())
    return config


def _digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:10]


def on_nav(nav, config, files):
    # The groups of a short section stand open under a heading. In a long one
    # they open and close, with the reader's own group open.
    for section in nav.items:
        if section.children:
            pages = sum(len(child.children) if child.children else 1 for child in section.children)
            for child in section.children:
                child.pf_open = bool(child.children) and pages <= OPEN_GROUPS
    return nav


def _relative(target: str, page) -> str:
    """A path from the site root, seen from a page."""
    if page is None:
        return target
    here = "/docs/" + page.url
    path, mark, anchor = target.partition("#")
    result = posixpath.relpath(path, here)
    if path.endswith("/") and not result.endswith("/"):
        result += "/"
    return result + mark + anchor


def home_link(page) -> str:
    return _relative("/docs/", page)


def on_env(env, config, files):
    env.globals["site_link"] = _relative
    env.globals["home_link"] = home_link
    return env


# ---- Pages -----------------------------------------------------------------

def on_page_markdown(markdown, page, config, files):
    # A page for the reader stands above a page about the inside, and both
    # above a list of links, when a search finds them all.
    src = page.file.src_uri
    boost = 0.4 if src.endswith("index.md") else BOOST.get(src.split("/")[0], 1)
    page.meta["search"] = {"boost": boost, **(page.meta.get("search") or {})}

    # A front page has the whole width for its cards, and so has the first
    # page of a section, beside the section's own list. A page outside the
    # sections has no list, so its contents stand there (extra.css).
    if "hide" not in page.meta:
        if page.is_homepage:
            page.meta["hide"] = ["navigation", "toc", "footer"]
        elif src.endswith("index.md"):
            page.meta["hide"] = ["toc"]
        elif page.parent is None:
            page.meta["hide"] = ["navigation"]

    return markdown


def on_page_content(html, page, config, files):
    soup = BeautifulSoup(html, "html.parser")
    for comment in soup.find_all(string=lambda text: isinstance(text, Comment)):
        comment.extract()
    _lede(soup, page)
    _closing_line(soup, page)
    _callouts(soup)
    _cards(soup, page)
    _figures(soup, page)
    _facts(soup)
    _text_diagrams(soup)
    _links(soup, page)
    _quotes(soup)
    _contents(soup, page)
    _tables(soup)
    _long_names(soup)
    _long_labels(page)
    html = MARKED.sub("", soup.decode(formatter="minimal"))
    _state["searched"][page.file.src_uri] = _for_the_search(soup, page)
    return html


def _text(node) -> str:
    return re.sub(r"\s+", " ", node.get_text()).strip()


def _only_child(node, name):
    """The one element a paragraph holds, if it holds nothing else."""
    found = [c for c in node.children if not (isinstance(c, NavigableString) and not c.strip())]
    return found[0] if len(found) == 1 and getattr(found[0], "name", None) == name else None


def _lede(soup, page):
    title = soup.find("h1")
    lede = title.find_next_sibling() if title else None
    if lede is None or lede.name != "p":
        return
    emphasis = _only_child(lede, "em")
    if emphasis is not None:
        emphasis.unwrap()
        lede["class"] = ["pf-lede"]
    if (emphasis is not None or "pf-lede" in (lede.get("class") or [])) and not page.meta.get("description"):
        page.meta["description"] = escape(_text(lede), quote=True)


CLOSING = re.compile(r"^Last updated for (HIDMaestro [0-9]+(?:\.[0-9]+)*)\.?$")


def _closing_line(soup, page):
    for paragraph in reversed(soup.find_all("p", recursive=False)):
        match = CLOSING.match(_text(paragraph))
        if match is None:
            break
        rule = paragraph.find_previous_sibling()
        if rule is not None and rule.name == "hr":
            rule.decompose()
        paragraph.decompose()
        page.meta["pf_updated"] = match.group(1)
        break


def _contents(soup, page):
    """For a window without room for the rail: the page's sections, closed."""
    items = list(page.toc)
    if items and items[0].level == 1:
        items = items[0].children
    if len(items) < 3 or "toc" in (page.meta.get("hide") or []):
        return
    bar = soup.new_tag("details", attrs={"class": "pf-contents", "data-search-exclude": ""})
    summary = soup.new_tag("summary")
    summary.string = "On this page"
    bar.append(summary)
    rows = soup.new_tag("ul")
    for item in items:
        link = soup.new_tag("a", href=item.url)
        link.string = unescape(item.title)
        row = soup.new_tag("li")
        row.append(link)
        rows.append(row)
    bar.append(rows)
    (soup.select_one("p.pf-lede") or soup.find("h1")).insert_after(bar)


# ---- Quotes ----------------------------------------------------------------

VERBATIM = ("code", "pre", "kbd", "samp", "script", "style", "svg", "math")
BLOCKS = ("p", "li", "td", "th", "h1", "h2", "h3", "h4", "h5", "h6", "figcaption", "summary", "dt", "dd", "label",
          "caption", "blockquote", "div", "ul", "ol", "table", "tr", "figure", "details", "section", "article", "video")
LSQ, RSQ, LDQ, RDQ = "\u2018", "\u2019", "\u201c", "\u201d"
MARKS = re.compile("[\"'\u2018\u2019\u201c\u201d]")


def _turn(text: str) -> str:
    """Every quote mark in a run of text, facing the word it belongs to."""
    out, double, single = list(text), 0, False
    for at, mark in enumerate(out):
        if mark not in "\"'" + LSQ + RSQ + LDQ + RDQ:
            continue
        before = out[at - 1] if at else " "
        after = text[at + 1] if at + 1 < len(text) else " "
        opens = before.isspace() or before in "([{\u2013\u2014" + LSQ + LDQ
        closes = after.isspace() or after in ".,;:!?)]}" + RSQ + RDQ
        if mark in "\"" + LDQ + RDQ:
            # Where the place leaves it open, an open quotation closes.
            left = opens if opens != closes else double == 0
            out[at] = LDQ if left else RDQ
            double = double + 1 if left else max(0, double - 1)
        elif opens != closes:
            # Before a word it opens, if another one closes later. If none
            # does, letters were left out.
            if closes or mark == RSQ:
                left = False
            else:
                left = mark == LSQ or bool(re.search("[^\\s([{]['\u2019](?!\\w)", text[at + 1:]))
            out[at], single = (LSQ, True) if left else (RSQ, False)
        elif opens:
            out[at], single = (RSQ, False) if single else (LSQ, True)
        else:
            out[at] = RSQ
    return "".join(out)


def _quotes(soup):
    """The page's text block by block, a code span standing for a word."""
    runs: dict[int, list] = {}
    for node in soup.find_all(string=True):
        if type(node) is not NavigableString or any(p.name in VERBATIM for p in node.parents):
            continue
        block = next((p for p in node.parents if p.name in BLOCKS), soup)
        runs.setdefault(id(block), []).append(node)
    for nodes in runs.values():
        if not any(MARKS.search(node) for node in nodes):
            continue
        text, spans, last = "", [], None
        for node in nodes:
            if last is not None and _word_between(last, node):
                text += "x"
            spans.append((node, len(text), len(text) + len(node)))
            text += node
            last = node
        # A quote at an edge of the run may stand beside a code span.
        head, tail = _word_beside(nodes[0], "previous_sibling"), _word_beside(nodes[-1], "next_sibling")
        turned = _turn(("x" if head else "") + text + ("x" if tail else ""))[1 if head else 0:]
        for node, start, end in spans:
            if turned[start:end] != text[start:end]:
                node.replace_with(NavigableString(turned[start:end]))


def _word_between(first, second) -> bool:
    """Whether a code span, a key or a picture stands between two texts."""
    for element in first.next_elements:
        if element is second:
            return False
        if getattr(element, "name", None) in (*VERBATIM, "img"):
            return True
    return False


def _word_beside(node, way) -> bool:
    beside = getattr(node, way)
    return getattr(beside, "name", None) in (*VERBATIM, "img")


def _callouts(soup):
    for quote in soup.find_all("blockquote"):
        first = quote.find("p")
        strong = first.find("strong") if first else None
        if strong is None or first.contents.index(strong) != 0:
            continue
        label = _text(strong).rstrip(":").lower()
        kind = CALLOUTS.get(label)
        if kind is None:
            continue
        title = soup.new_tag("p", attrs={"class": "admonition-title"})
        title.string = _text(strong).rstrip(":")
        strong.decompose()
        if first.contents and isinstance(first.contents[0], NavigableString):
            rest = first.contents[0].lstrip(": \n")
            first.contents[0].replace_with(rest[:1].upper() + rest[1:])
        quote.name = "div"
        quote["class"] = ["admonition", kind]
        quote.insert(0, title)


# The names of rows no longer than this stay on one line.
SHORT_NAME = 22
# On a phone a value longer than this stands under its column's name, a shorter
# one beside it. A description that is the row's only long value needs no name.
LONG_VALUE = 56
PLAIN = {"description", "what it does", "what it means", "meaning"}


# Lines such as "**File:** `x`" that follow one another say where a part stands
# and what it is. One alone is one of these, or a line of text. A search reads
# the files, not the namespace that half the reference shares.
FACTS_ALONE, FACTS_UNREAD = {"File", "Files", "Namespace"}, {"Namespace", "Visibility"}


def _facts(soup):
    for paragraph in soup.find_all("p", class_=False):
        if getattr(next(paragraph.children, None), "name", None) != "strong":
            continue
        lines = [[]]
        for child in paragraph.children:
            if isinstance(child, NavigableString):
                first, *rest = str(child).split("\n")
                lines[-1].append(NavigableString(first))
                lines += [[NavigableString(text)] for text in rest]
            elif child.name != "br":
                lines[-1].append(child)
        rows, named = [], 0
        for line in lines:
            line = [part for part in line if str(part)]
            strong = bool(line) and getattr(line[0], "name", None) == "strong"
            name = _text(line[0]) if strong else ""
            if strong and not name.endswith(":") and len(line) > 1 and str(line[1]).startswith(":"):
                line[1] = NavigableString(line[1][1:])
                name += ":"
            if name.endswith(":"):
                rows.append((name[:-1], line[1:]))
                named += 1
            elif strong:
                rows.append((None, line))
            elif rows and line:
                rows[-1][1].extend([NavigableString(" "), *line])
        if named < 2 and not (named == len(lines) == 1 and rows[0][0] in FACTS_ALONE):
            continue
        if not all("".join(part if isinstance(part, str) else part.get_text() for part in value).strip() for _, value in rows):
            continue
        facts, inner = soup.new_tag("div", attrs={"class": "pf-facts"}), None
        for name, value in rows:
            if name is None:
                place, inner = soup.new_tag("p"), None
                facts.append(place)
            else:
                if inner is None:
                    inner = soup.new_tag("dl")
                    facts.append(inner)
                row, term, place = soup.new_tag("div"), soup.new_tag("dt"), soup.new_tag("dd")
                term.string = name
                term["data-search-exclude"] = "true"
                if name in FACTS_UNREAD:
                    place["data-search-exclude"] = "true"
                row.extend([term, place])
                inner.append(row)
            if isinstance(value[0], NavigableString):
                value[0] = NavigableString(value[0].lstrip())
            place.extend(value)
        paragraph.replace_with(facts)


def _tables(soup):
    for table in soup.find_all("table"):
        if table.get("class"):
            continue
        rows = [row.find_all(["th", "td"], recursive=False) for row in table.find_all("tr")]
        columns = len(rows[0]) if rows else 0
        table["class"] = ["pf-table", "pf-table--%s" % (columns if columns < 6 else "many")]
        body = [[_text(cell) for cell in row] for row in rows if row and row[0].name == "td"]
        if body and max(len(row[0]) for row in body) <= SHORT_NAME:
            table["class"].append("pf-table--short")
        if columns > 2 and body and all(len(row) == columns for row in rows):
            heads = [_text(cell) for cell in rows[0]]
            long = [at for at in range(1, columns) if heads[at].lower() in PLAIN or max(len(row[at]) for row in body) > LONG_VALUE]
            named = [at for at in range(1, columns) if heads[at] and not (long == [at] and heads[at].lower() in PLAIN)]
            if columns == 3 and set(long) & set(named):
                long = [1, 2]   # two names in one row, both above their value
            table["class"].append("pf-table--rows")
            table["style"] = ";".join('--c%d:"%s"' % (at + 1, heads[at].replace("\\", "\\\\").replace('"', '\\"')) for at in named)
            table["data-long"] = " ".join(str(at + 1) for at in long)
        table.wrap(soup.new_tag("div", attrs={"class": "pf-table-frame"}))


# From this length on a name in code may break, behind a point, a slash or a
# line, and between its words where a part is still that long. The columns of a
# table are narrower than a line of text. A mark at the start of a word, and a
# short ending such as .cs, stay where they are.
LONG_CODE, LONG_IN_TABLE = 24, 17
SCRAP = 3
JOINTS = re.compile(r"(?<=[^\s(\[][/\\._:(])(?=[^/\\._:()])(?!\w{1,4}\W*$)|(?<=\w)(?=<\w)")
HUMPS = re.compile(r"(?<=[a-z0-9])(?=[A-Z])|(?<=\w[A-Z])(?=[A-Z][a-z])")


def _parts(name, longest=LONG_CODE):
    """A long name in the pieces it may break into."""
    parts = []
    for part in JOINTS.split(name):
        parts += HUMPS.split(part) if len(part) >= longest else [part]
    whole = [parts[0]]   # HM, C:\ and W do not stand alone
    for part in parts[1:]:
        if len(whole[-1]) <= SCRAP:
            whole[-1] += part
        else:
            whole.append(part)
    if len(whole) > 1 and len(whole[-1]) <= SCRAP:
        whole[-2:] = [whole[-2] + whole[-1]]
    return whole


def _pieces(text, longest=LONG_CODE):
    """The same for a text of several words."""
    parts = [""]
    for word in re.split(r"(?<=\s)", text):
        first, *rest = _parts(word, longest) if len(word) >= LONG_IN_TABLE else [word]
        parts[-1] += first
        parts += rest
    return parts


def _jointed(soup, element, parts):
    """The element's text, with a joint between its pieces."""
    element.clear()
    for at, part in enumerate(parts):
        if at:
            element.append(soup.new_tag("wbr"))
        element.append(NavigableString(part))


HEADINGS = ("h1", "h2", "h3", "h4", "h5", "h6")


def _long_names(soup):
    """Where a long name may break. On a wide page only the longest names of a
    table do (extra.css)."""
    for code in soup.find_all("code"):
        table = code.find_parent("table")
        length = max(map(len, (code.string or "").split()), default=0)
        longest = LONG_IN_TABLE if table else LONG_CODE
        if length < longest or code.find_parent(["pre", *HEADINGS]):
            continue
        _jointed(soup, code, _pieces(code.string, longest))
        many = table is not None and {"pf-table--5", "pf-table--many"} & set(table.get("class") or [])
        if table and length > (LONG_IN_TABLE if many else LONG_CODE):
            code["class"] = [*(code.get("class") or []), "pf-long"]
    for heading in soup.find_all(HEADINGS):
        for text in heading.find_all(string=True):
            parts = _pieces(text)
            if len(parts) > 1 and max(map(len, text.split())) >= LONG_CODE:
                for at, part in enumerate(parts):
                    text.insert_before(*([soup.new_tag("wbr")] if at else []), NavigableString(part))
                text.extract()


def _long_labels(page):
    """The same joints for the names in the rail beside the page."""
    items = list(page.toc)
    while items:
        item = items.pop()
        items += item.children
        item.title = re.sub(r"[^\s<>&;]{%d,}" % LONG_CODE, lambda m: "<wbr>".join(_parts(m.group(0))), item.title)


# ---- Search ----------------------------------------------------------------

THEME_WORKER = re.compile(r'("search": "[^"]*assets/javascripts/)(workers/search\.[0-9a-f]+\.min\.js)"')


# What the reader sees and the search passes over has this mark.
MARKED = re.compile(' data-search-exclude="[^"]*"')


def _for_the_search(soup, page):
    """The page as the search reads it. Not in it: what is marked, and the
    words under a picture, which would be the first line of a result. A row of
    a table is a point of a list here, so that a result shows the row with the
    word and not the first ones."""
    for part in soup.select("[data-search-exclude], figcaption, thead"):
        if not part.decomposed:
            part.decompose()
    for table in soup.find_all("table"):
        rows = soup.new_tag("ul")
        for row in table.find_all("tr"):
            point = soup.new_tag("li")
            for cell in row.find_all(["td", "th"], recursive=False):
                if not _text(cell):
                    continue
                for block in cell.find_all(["p", "ul", "ol", "li"]):
                    block.insert_after(" ")
                    block.unwrap()
                if point.contents:
                    point.append(" \u00b7 ")
                for part in list(cell.contents):
                    point.append(part.extract())
            if point.contents:
                rows.append(point)
        table.replace_with(rows)
    for facts in soup.select(".pf-facts > dl"):
        for value in facts.find_all("dd"):
            value.unwrap()
        for row in facts.find_all("div", recursive=False):
            row.name = "li"
        facts.name = "ul"
    return soup.decode(formatter="minimal")


# The theme's search reads a page here. It gets the one above, and the reader's
# page comes back behind it.
@event_priority(100)
def _page_for_the_search(context, page, config, nav):
    _state["page"], page.content = page.content, _state["searched"].pop(page.file.src_uri, page.content)


@event_priority(-100)
def _page_for_the_reader(context, page, config, nav):
    page.content = _state.pop("page")


on_page_context = CombinedEvent(_page_for_the_search, _page_for_the_reader)


def _own_worker(output):
    script = ROOT / "wiki" / "overrides" / "assets" / "javascripts" / "search.js"
    return THEME_WORKER.sub(lambda m: '%ssearch.js?v=%s&worker=%s"' % (m.group(1), _digest(script.read_bytes()), m.group(2)), output)


def on_post_page(output, page, config):
    return _own_worker(output)


def on_post_template(output, template_name, config):
    return _own_worker(output)


def on_post_build(config):
    """The theme loads search_index.json with every page. It finds no pages in
    it: they lie in pages.json, for search.js."""
    folder = pathlib.Path(config.site_dir) / "search"
    index = json.loads((folder / "search_index.json").read_text(encoding="utf-8"))
    for name, docs in (("pages.json", index["docs"]), ("search_index.json", [])):
        text = json.dumps({"config": index["config"], "docs": docs}, ensure_ascii=False, separators=(",", ":"))
        (folder / name).write_text(text, encoding="utf-8", newline="\n")


# ---- Trees, flows and text drawings ----------------------------------------

DRAWN = re.compile(r"[\u2500-\u257f\u2190-\u21ff]|--+[+>]|\+--|^\s*[|v^]\s*$", re.M)


def _text_diagrams(soup):
    for steps in soup.select("div.pf-flow > ol"):
        steps["class"] = ["pf-flow__steps"]
    for block in soup.select("div.highlight"):
        language = [name for name in block["class"] if name.startswith("language-")]
        if language not in ([], ["language-text"]):
            continue
        text = block.get_text().strip("\n")
        roots = docs_trees.read(text)
        if roots:
            block.replace_with(_tree(soup, roots))
        elif DRAWN.search(text) and "\n" in text:
            block["class"].append("pf-drawing")
            block["style"] = "--wide: %d" % max(len(line.rstrip()) for line in text.split("\n"))


def _tree(soup, roots):
    def branch(nodes):
        rows = soup.new_tag("ul")
        for node in nodes:
            item, row = soup.new_tag("li"), soup.new_tag("div", attrs={"class": "pf-tree__row"})
            name = soup.new_tag("code")
            _jointed(soup, name, _pieces(node.name))
            row.append(name)
            if node.note:
                note = soup.new_tag("span")
                _jointed(soup, note, _pieces(_turn(node.note)))
                row.extend([" ", note])
            item.append(row)
            if node.children:
                item.append(branch(node.children))
            rows.append(item)
        return rows

    tree = soup.new_tag("div", attrs={"class": "pf-tree"})
    names = docs_trees.name_width(roots)
    if names:
        tree["style"] = "--name: %d" % names
    tree.append(branch(roots))
    return tree


# ---- Links -----------------------------------------------------------------

def _links(soup, page):
    for link in soup.find_all("a", href=True):
        href = link["href"]
        for start in (ORIGIN + "/docs/", "/docs/"):
            if href.startswith(start):
                link["href"] = _relative("/docs/" + href[len(start):], page)
                break


# ---- Pictures --------------------------------------------------------------

def _size(path):
    if path not in _state["pictures"]:
        with Image.open(path) as image:
            _state["pictures"][path] = image.size
    return _state["pictures"][path]


def _drawn_by_the_site(soup, image, page, sizes):
    """A picture of the site, with every size its build has made."""
    file = ROOT / image["src"].lstrip("/")
    if not image["src"].startswith("/assets/") or not file.is_file():
        log.warning("%s: the site has no picture %s", page.file.src_uri, image["src"])
        return image
    width, height = _size(file)
    image["width"], image["height"], image["decoding"] = str(width), str(height), "async"
    drawn = sorted(int(m.group(1)) for m in (re.fullmatch(re.escape(file.stem) + r"-(\d+)\.avif", other.name)
                                             for other in file.parent.glob(file.stem + "-*.avif")) if m)
    if not drawn:
        return image
    stem = image["src"].rsplit(".", 1)[0]
    picture = image.wrap(soup.new_tag("picture"))
    picture.insert(0, soup.new_tag("source", attrs={
        "type": "image/avif", "srcset": ", ".join("%s-%d.avif %dw" % (stem, w, w) for w in drawn), "sizes": sizes}))
    return picture


FIGURE_SIZES = "(min-width: 76.25em) 780px, (min-width: 60em) 70vw, 96vw"
CARD_SIZES = "(min-width: 76.25em) 440px, (min-width: 45em) 48vw, 94vw"


def _figures(soup, page):
    first = True
    for image in soup.find_all("img", src=True):
        if image.find_parent(class_=["pf-cards", "pf-hero"]):
            continue
        parent = image.parent
        if parent is None or parent.name != "p" or _only_child(parent, "img") is not image:
            continue
        # A caption is a title in the page: ![what it shows](/assets/x.jpg "Caption").
        caption = _turn(image["title"]) if image.get("title") else ""
        if image.has_attr("title"):
            del image["title"]
        image["alt"] = _turn(image.get("alt", ""))
        if not first:
            image["loading"] = "lazy"
        first = False
        figure = soup.new_tag("figure", attrs={"class": ["pf-figure"]})
        parent.replace_with(figure)
        figure.append(image)
        _drawn_by_the_site(soup, image, page, FIGURE_SIZES)
        if caption:
            note = soup.new_tag("figcaption")
            note.string = caption
            figure.append(note)


def _cards(soup, page):
    """Markdown lists in <div class="pf-cards" markdown> are cards."""
    for part in soup.select("div.pf-hero"):
        for image in part.find_all("img", src=True):
            if image.has_attr("class"):
                del image["class"]
            image["fetchpriority"] = "high"
            picture = _drawn_by_the_site(soup, image, page, "(min-width: 60em) min(62vw, 893px), 110vw")
            holder = picture.parent
            if holder is not part and holder.name == "p" and not _text(holder):
                holder.name, holder["class"] = "div", ["pf-hero__picture"]
            else:
                picture.wrap(soup.new_tag("div", attrs={"class": "pf-hero__picture"}))
    for grid in soup.select("div.pf-cards"):
        for steps in grid.find_all("ol", recursive=False):
            steps["class"] = ["pf-steps"]
        for item in grid.select("ul > li, ol > li"):
            # The picture leaves its paragraph, so the card is picture, title,
            # line, whatever blank lines the page has between them.
            image = item.find("img", src=True)
            if image is None:
                continue
            holder = image.parent
            frame = soup.new_tag("span", attrs={"class": "pf-card-picture"})
            item.insert(0, frame)
            frame.append(image.extract())
            if holder is not item and holder.name == "p" and not _text(holder) and not holder.find("img"):
                holder.decompose()
            image["loading"] = "lazy"
            _drawn_by_the_site(soup, image, page, CARD_SIZES)
