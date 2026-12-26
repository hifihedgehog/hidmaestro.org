#!/usr/bin/env python3
"""Write the figures that change with a release into every page.

    python tools/stamp_facts.py                       the figures of _facts.json go into the pages
    python tools/stamp_facts.py version=2.4.4         change a figure in _facts.json, then the same
    python tools/stamp_facts.py --repo <checkout>     take the counts from HIDMaestro's own files, then the same

A page marks a figure with an element: <span data-fact="profiles">344</span>.
The text of that element is replaced and nothing else. A name that _facts.json
does not know stops the run, so a page cannot keep a figure nobody updates.
"""
import glob, io, json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FACTS = os.path.join(ROOT, "_facts.json")
MARK = re.compile(r'(<([a-z0-9]+)\b[^>]*\bdata-fact="([a-z-]+)"[^>]*>)([^<]*)(</\2>)')


def pages():
    return sorted(glob.glob(os.path.join(ROOT, "*.html")) + glob.glob(os.path.join(ROOT, "press", "*.html")))


def count(repo):
    """The counts, from the profiles, the battery and the list of projects."""
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    from build_catalog import profiles
    items = profiles(repo)
    battery = io.open(os.path.join(repo, "test", "regression", "regression_battery.ps1"), encoding="utf-8-sig").read()
    scenarios = set(re.findall(r"@\{ Name = '(S\d+[a-z]?)_", battery))
    projects = json.load(io.open(os.path.join(ROOT, "_adopters.json"), encoding="utf-8"))["projects"]
    ready = sum(i["ready"] for i in items)
    return {"scenarios": str(len(scenarios)), "profiles": str(len(items)), "ready": str(ready), "waits": str(len(items) - ready), "projects": str(len(projects)),
            "keyboards": str(sum(i["type"] == "keyboard" for i in items)), "mice": str(sum(i["type"] == "mouse" for i in items))}


def main(args):
    facts = json.load(io.open(FACTS, encoding="utf-8"))
    new = {}
    if "--repo" in args:
        new.update(count(args[args.index("--repo") + 1]))
    for a in args:
        if "=" in a:
            name, value = a.split("=", 1)
            if name not in facts:
                raise SystemExit("_facts.json has no figure named " + name)
            new[name] = value
    for name, value in new.items():
        if facts.get(name) != value:
            print("%-18s %s -> %s" % (name, facts.get(name), value))
            facts[name] = value
    if new:
        io.open(FACTS, "w", encoding="utf-8", newline="\n").write(json.dumps(facts, indent=4, ensure_ascii=False) + "\n")

    for p in pages():
        text = io.open(p, encoding="utf-8", newline="").read()
        marks = changed = 0

        def put(m):
            nonlocal marks, changed
            if m.group(3) not in facts:
                raise SystemExit("%s asks for a figure _facts.json does not have: %s" % (p, m.group(3)))
            marks += 1
            changed += m.group(4) != facts[m.group(3)]
            return m.group(1) + facts[m.group(3)] + m.group(5)
        out = MARK.sub(put, text)
        if out.count("data-fact=") != marks:
            raise SystemExit("%s: %d data-fact elements, %d of them could be read" % (p, out.count("data-fact="), marks))
        if changed:
            io.open(p, "w", encoding="utf-8", newline="").write(out)
        if marks:
            print("%-28s %d figures, %d changed" % (os.path.relpath(p, ROOT), marks, changed))


if __name__ == "__main__":
    main(sys.argv[1:])
