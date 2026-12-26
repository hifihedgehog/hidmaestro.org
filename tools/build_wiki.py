"""Writes the GitHub wiki from the documentation in wiki/.

    python tools/build_wiki.py ../HIDMaestro.wiki

The wiki holds no text of its own. Home.md lists every page with its opening
line, _Sidebar.md has the same order, and each older wiki page says what its
successor covers and links to it. Titles and lines come from the pages, and the
order from the nav in mkdocs.yml.
"""
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://hidmaestro.org/docs/"
REPO = "https://github.com/hifihedgehog/HIDMaestro"
PICTURE = "https://raw.githubusercontent.com/hifihedgehog/HIDMaestro/master/docs/readme/header.png"


class Loader(yaml.SafeLoader):
    """mkdocs.yml names Python objects this script does not need."""


Loader.add_multi_constructor("tag:yaml.org,2002:python/", lambda *_: None)
Loader.add_multi_constructor("!", lambda *_: None)


def address(source):
    page = source.removesuffix(".md")
    page = page.removesuffix("index")
    return SITE + (page + "/" if page and not page.endswith("/") else page)


def opening(source):
    text = (ROOT / "wiki" / source).read_text(encoding="utf-8")
    line = re.search(r"^\*([^*\n][\s\S]*?[^*\n])\*$", text, re.M)
    return re.sub(r"\s+", " ", line.group(1)) if line else ""


def absolute(line, source):
    """Links in a line are relative to its page. The wiki needs them whole."""
    def fix(match):
        text, target = match.groups()
        if re.match(r"https?:", target):
            return match.group(0)
        path, _, anchor = target.partition("#")
        full = (Path(source).parent / path).as_posix() if path else source
        parts = []
        for part in full.split("/"):
            if part == "..":
                parts.pop()
            elif part != ".":
                parts.append(part)
        return f"[{text}]({address('/'.join(parts))}{'#' + anchor if anchor else ''})"
    return re.sub(r"\[([^\]]*)\]\(([^)\s]+)\)", fix, line)


def pages(entry):
    """(title, source) of every named page below a nav entry, in order."""
    if isinstance(entry, dict):
        for title, value in entry.items():
            if isinstance(value, str):
                yield title, value
            else:
                for child in value:
                    yield from pages(child)


def main():
    out = Path(sys.argv[1]).resolve()
    nav = yaml.load((ROOT / "mkdocs.yml").read_text(encoding="utf-8"), Loader)["nav"]
    groups = []
    for entry in nav:
        (title, value), = entry.items()
        if isinstance(value, str):
            if value != "index.md":
                groups.append((None, None, [(title, value)]))
        else:
            index = next((v for v in value if isinstance(v, str)), None)
            groups.append((title, index, [p for child in value for p in pages(child)]))

    home = [f"[![HIDMaestro]({PICTURE})]({SITE})", "",
            f"HIDMaestro's documentation is at **[hidmaestro.org/docs]({SITE})**. "
            "It has a search, and it describes the newest release. These are its pages.", ""]
    side = [f"**[Documentation]({SITE})**", ""]
    by_name = {}
    for title, index, entries in groups:
        if title:
            home += [f"### [{title}]({address(index)})", "", absolute(opening(index), index), ""]
            side += [f"**[{title}]({address(index)})**", ""]
        else:
            home += ["### Help", ""]
        home += ["| Page | What it covers |", "|---|---|"]
        for name, source in entries:
            home.append(f"| [{name}]({address(source)}) | {absolute(opening(source), source)} |")
            side.append(f"- [{name}]({address(source)})")
            by_name[Path(source).stem] = (name, source)
        home.append("")
        side.append("")
    home += [f"The source, the downloads and the bug reports are in the [repository]({REPO}).", ""]
    foot = [f"[hidmaestro.org](https://hidmaestro.org) · [Documentation]({SITE}) · "
            f"[Source]({REPO}) · [Downloads]({REPO}/releases/latest) · "
            "[Common questions](https://hidmaestro.org/specs.html#faq)", ""]

    def write(name, lines):
        (out / name).write_text("\n".join(lines), encoding="utf-8", newline="\n")

    write("Home.md", home)
    write("_Sidebar.md", side)
    write("_Footer.md", foot)
    done = 0
    for old in sorted(out.glob("*.md")):
        if old.stem in ("Home", "_Sidebar", "_Footer"):
            continue
        name, source = by_name[old.stem.lower()]
        write(old.name, [absolute(opening(source), source), "",
                         f"### [Read “{name}” on hidmaestro.org]({address(source)})", "",
                         "[Home](Home) lists every page.", ""])
        done += 1
    print(f"Home, sidebar, footer and {done} pages, {len(by_name)} pages listed")


if __name__ == "__main__":
    main()
