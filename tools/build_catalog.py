#!/usr/bin/env python3
"""Write what the home page says about the profiles, from HIDMaestro's own files.

    python tools/build_catalog.py --repo <HIDMaestro checkout>

- assets/catalog.js: every profile with its name, IDs, bus and seat, for the
  search on the home page.
- the seating chart in index.html, between <!-- CHART:BEGIN --> and
  <!-- CHART:END -->: one light per profile, in arcs around the conductor.
- the readings in index.html, between <!-- READINGS:BEGIN --> and
  <!-- READINGS:END -->: what five readers name the seven controllers of the
  first scene. They come from identity-pins.txt, which the release gate
  compares with live devices on both drivers.
- wiki/profiles/catalog.md: the whole list as a page of the documentation.

A profile without a descriptor carries a device's names and IDs only and
cannot be deployed. Its seat is drawn empty.
"""
import argparse, glob, html, json, math, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SKIP = {"schema.json", "linux-kernel-fixed-descriptors.json", "scraped_descriptors.json"}

# The sections of the chart from left to right: key, name, profile types.
SECTIONS = (
    ("k", "Keyboards", ("keyboard",)),
    ("m", "Mice", ("mouse",)),
    ("g", "Gamepads", ("gamepad", "arcadestick")),
    ("w", "Wheels and pedals", ("wheel", "pedals")),
    ("f", "Flight", ("joystick", "hotas", "flightstick")),
    ("o", "More", ("other",)),
)
BUS = {"usb": "USB", "bluetooth": "Bluetooth", "wireless-adapter": "Xbox Wireless Adapter"}

# ── The chart ────────────────────────────────────────────────────────────
W, H, CX, CY = 1312, 656, 656, 598
ROWS = [150 + 39 * i for i in range(11)]
FROM, TO = 184.0, -4.0          # degrees, from the conductor's left to the right
GAP = 25.0                      # the aisle between two sections


def profiles(repo):
    base = os.path.join(repo, "profiles")
    out = []
    for p in sorted(glob.glob(base + "/**/*.json", recursive=True)):
        rel = os.path.relpath(p, base).replace("\\", "/")
        if rel in SKIP or rel.startswith("models/"):
            continue
        d = json.load(open(p, encoding="utf-8-sig"))
        section = next(k for k, _, types in SECTIONS if d["type"] in types)
        out.append(dict(id=d["id"], name=d["name"], vendor=d["vendor"], ids="%s:%s" % (d["vid"][2:].upper(), d["pid"][2:].upper()),
                        type=d["type"], section=section, bus=BUS[d["connection"]], path=rel, product=d["productString"],
                        ready=bool(d.get("descriptor") or d.get("nativeDescriptor") or d.get("usbConfiguration"))))
    return out


def seats(count, a, b):
    """count places in the wedge between the angles a and b (degrees, a > b), the same distance apart in every row."""
    span = math.radians(a - b)
    def lay(pitch):
        return [max(0, int((r * span - GAP) / pitch) + 1) if r * span > GAP * 0.8 else 0 for r in ROWS]
    lo, hi = 8.0, 120.0
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if sum(lay(mid)) >= count else (lo, mid)
    n = lay(lo)
    # Rows that would hold a seat too many lose it from the inside.
    i = 0
    while sum(n) > count:
        if n[i % len(n)] > 0:
            n[i % len(n)] -= 1
        i += 1
    out = []
    middle = (a + b) / 2
    for r, k in zip(ROWS, n):
        for j in range(k):
            t = math.radians(middle) - (j - (k - 1) / 2) * lo / r
            out.append((math.degrees(t), r, round(CX + r * math.cos(t)), round(CY - r * math.sin(t))))
    return out


def chart(items):
    total = len(items)
    # Each section takes the share of the arc that its seats need.
    wide = FROM - TO
    at, places = FROM, {}
    for key, _, _ in SECTIONS:
        mine = sorted((p for p in items if p["section"] == key), key=lambda p: (p["vendor"].lower(), p["name"].lower()))
        share = wide * (len(mine) + 5.5) / (total + 5.5 * len(SECTIONS))
        a, b = at, at - share
        at = b
        places[key] = (a, b)
        for p, s in zip(mine, sorted(seats(len(mine), a, b), key=lambda s: (-s[0], s[1]))):
            p["x"], p["y"], p["row"] = s[2], s[3], ROWS.index(s[1])
    rows = []
    for i in range(len(ROWS)):
        lit = "".join("M%d %dh0" % (p["x"], p["y"]) for p in items if p["row"] == i and p["ready"])
        dark = "".join("M%d %da4 4 0 1 0 8 0a4 4 0 1 0-8 0" % (p["x"] - 4, p["y"]) for p in items if p["row"] == i and not p["ready"])
        rows.append('<g style="--r:%d"><path class="lit" d="%s"/><path class="dark" d="%s"/></g>' % (i, lit, dark))
    names = []
    for key, name, _ in SECTIONS:
        a, b = places[key]
        t = math.radians((a + b) / 2)
        r = ROWS[-1] + 34
        x, y = CX + r * math.cos(t), CY - r * math.sin(t)
        anchor = "end" if math.cos(t) < -0.3 else "start" if math.cos(t) > 0.3 else "middle"
        n = sum(p["section"] == key for p in items)
        names.append('<text x="%d" y="%d" text-anchor="%s"><tspan class="n">%s</tspan> <tspan>%d</tspan></text>' % (x, y, anchor, html.escape(name), n))
    ready = sum(p["ready"] for p in items)
    label = "A seating chart around a conductor with one light for each of the %d devices: %s. %d are lit, and %d wait for a descriptor." % (
        total, ", ".join("%d %s" % (sum(p["section"] == k for p in items), n.lower()) for k, n, _ in SECTIONS), ready, total - ready)
    svg = ['<svg class="chart" id="chart" viewBox="0 0 %d %d" role="img" aria-label="%s">' % (W, H, html.escape(label)),
           "  " + "\n  ".join(rows), '  <g class="names">' + "".join(names) + "</g>", '  <g id="chartHits"></g>', "</svg>"]
    svg.append('<ul class="chart-list">' + "".join("<li><b>%d</b> %s</li>" % (sum(p["section"] == k for p in items), html.escape(n)) for k, n, _ in SECTIONS) + "</ul>")
    return "\n".join(svg)


def catalog_js(items):
    keys = [k for k, _, _ in SECTIONS]
    buses = list(BUS.values())
    rows = [[p["name"], p["ids"], keys.index(p["section"]), buses.index(p["bus"]), p["path"][:-5], p["x"], p["y"], int(p["ready"]), p["product"] if p["product"].lower() not in p["name"].lower() else ""] for p in items]
    head = "/* Every profile for the search on the home page. Written by tools/build_catalog.py. */\n"
    return head + "window.HM_CATALOG = " + json.dumps({"sections": [n for _, n, _ in SECTIONS], "buses": buses, "list": rows}, ensure_ascii=False, separators=(",", ":")) + ";\n"


# ── The readings ─────────────────────────────────────────────────────────
# picture, profile, the name on its button
PADS = (
    ("dualsense", "dualsense", "DualSense"),
    ("robot", "xbox-series-xs-bt", "Xbox Series X|S"),
    ("switch2pro", "switch2-pro-controller", "Switch 2 Pro"),
    ("dualshock4", "dualshock-4-v2", "DualShock 4"),
    ("steamcontroller", "steam-controller-2", "Steam Controller"),
    ("xbox360", "xbox-360-wired", "Xbox 360"),
    ("ds3", "dualshock-3-full", "DualShock 3"),
)
SDL_TYPE = {"ps5": "PS5", "ps4": "PS4", "ps3": "PS3", "xboxone": "Xbox One", "xbox360": "Xbox 360", "steam": "Steam"}


def pins(repo):
    out, now = {}, None
    for line in open(os.path.join(repo, "test", "probes", "identity_fidelity_check", "identity-pins.txt"), encoding="utf-8"):
        line = line.rstrip("\n")
        if not line or line.startswith("#"):
            continue
        if not line.startswith(" "):
            now = out.setdefault(line.strip(), [])
        elif not line.strip().startswith("#"):
            now.append(line.strip())
    return out


def reading(lines, product, bus):
    """One name and one line of detail per reader. A device that exists on one driver only is read there, the others on UMDF2."""
    def of(reader):
        for want in ("umdf2:", "", "usbip:"):
            hit = [l[len(want):] for l in lines if l.startswith(want + reader + " ")]
            if hit:
                return hit[0]
        return None
    rows = []
    h = of("hid")
    rows.append(("HID class", re.search(r'product "([^"]*)"', h).group(1), "%s, %s" % (re.search(r"[0-9A-F]{4}:[0-9A-F]{4}", h).group(0), "Bluetooth LE" if "Bluetooth LE" in h else bus)))
    s = of("sdl")
    kind = re.search(r"gamepad (\w+)/", s)
    rows.append(("SDL3", re.search(r'"([^"]*)"', s).group(1), re.search(r"[0-9A-F]{4}:[0-9A-F]{4}", s).group(0) + (", type %s" % SDL_TYPE[kind.group(1)] if kind and kind.group(1) in SDL_TYPE else "")))
    c = of("chrome")
    if c:
        m = re.match(r"chrome \w+: (.*?) \((.*)\)$", c)
        rows.append(("Chrome", m.group(1), m.group(2)))
    else:
        rows.append(("Chrome", None, "Nor is the real one"))
    g = of("wgi")
    if g:
        b, a, w = (int(re.search(k + r" (\d+)", g).group(1)) for k in ("buttons", "axes", "switches"))
        # Its name for a pad is Windows' own on one driver and the profile's on the other, so the page shows what it counts.
        rows.append(("Windows.Gaming.Input", "%d buttons, %d axes%s" % (b, a, ", %d hat" % w if w else ""), re.search(r"[0-9A-F]{4}:[0-9A-F]{4}", g).group(0)))
    else:
        rows.append(("Windows.Gaming.Input", None, "Nor is the real one"))
    x = of("xinput")
    rows.append(("XInput", "Gamepad", re.search(r"[0-9A-F]{4}:[0-9A-F]{4}", x).group(0)) if x else ("XInput", None, "XInput knows Xbox controllers only"))
    return rows


def readings(items, repo):
    by, pin = {p["id"]: p for p in items}, pins(repo)
    data = []
    for pic, pid, short in PADS:
        p = by[pid]
        rows = reading(pin[pid], p["product"], p["bus"])
        data.append(dict(pic=pic, id=pid, short=short, name=p["name"], ids=p["ids"], bus=p["bus"], rows=[list(r) for r in rows]))
    first = data[0]
    out = ['<dl class="reads-list" id="readsList">']
    for i, (who, name, more) in enumerate(first["rows"]):
        out.append('  <div%s style="--i:%d"><dt>%s</dt><dd><b>%s</b><span>%s</span></dd></div>' % ("" if name else ' class="not"', i, html.escape(who), html.escape(name or "Not listed"), html.escape(more)))
    out.append("</dl>")
    out.append('<script type="application/json" id="readsData">' + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>")
    return "\n".join(out), data


# ── The documentation's page ─────────────────────────────────────────────
TYPE = {"gamepad": "Gamepad", "wheel": "Wheel", "mouse": "Mouse", "keyboard": "Keyboard", "joystick": "Joystick", "pedals": "Pedals", "hotas": "HOTAS",
        "arcadestick": "Arcade stick", "flightstick": "Flight stick", "other": "Other"}


def page(items):
    ready = sum(p["ready"] for p in items)
    version = json.load(open(os.path.join(ROOT, "_facts.json"), encoding="utf-8"))["version"]
    out = ["# All %d profiles" % len(items), "",
           "*Every device that ships with HIDMaestro, by kind and maker.*", "",
           "Pass the ID to `ctx.GetProfile(...)`. The name links to the profile's JSON file.", "",
           "%d of them can be created as they are. The other %d, marked **no descriptor**, carry a device's names and IDs. `CreateController` throws `HMProfileException` for those until the profile has a descriptor. If you own the device, the [profile extractor](profile-extractor.md) reads it from the hardware." % (ready, len(items) - ready), ""]
    base = "https://github.com/hifihedgehog/HIDMaestro/blob/master/profiles/"
    for key, name, _ in SECTIONS:
        mine = sorted((p for p in items if p["section"] == key), key=lambda p: (p["vendor"].lower(), p["name"].lower()))
        out += ["## %s" % name, "", "| Device | Profile ID | VID:PID | Bus |", "|---|---|---|---|"]
        for p in mine:
            out.append("| [%s](%s)%s | `%s` | `%s` | %s |" % (p["name"].replace("|", "\\|"), base + p["path"].replace(" ", "%20"), "" if p["ready"] else ", **no descriptor**", p["id"], p["ids"], p["bus"]))
        out.append("")
    out += ["---", "", "*Last updated for HIDMaestro %s.*" % version, ""]
    return "\n".join(out)


def between(text, mark, new):
    a, b = "<!-- %s:BEGIN" % mark, "<!-- %s:END -->" % mark
    i = text.index(a)
    i = text.index("-->", i) + 3
    j = text.index(b)
    return text[:i] + "\n" + new + "\n" + text[j:]


def write(path, text):
    if os.path.exists(path) and open(path, encoding="utf-8", newline="").read() == text:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8", newline="\n").write(text)
    print("  wrote", os.path.relpath(path, ROOT), "%.1f KB" % (len(text.encode()) / 1024))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", required=True)
    args = ap.parse_args()
    items = profiles(args.repo)
    svg = chart(items)
    assert len({(p["x"], p["y"]) for p in items}) == len(items), "two profiles share a seat"
    write(os.path.join(ROOT, "assets", "catalog.js"), catalog_js(items))
    write(os.path.join(ROOT, "wiki", "profiles", "catalog.md"), page(items))
    home = os.path.join(ROOT, "index.html")
    text = open(home, encoding="utf-8").read()
    read, data = readings(items, args.repo)
    text = between(between(text, "CHART", svg), "READINGS", read)
    write(home, text)
    print("  %d profiles, %d deploy, %d wait for a descriptor" % (len(items), sum(p["ready"] for p in items), sum(not p["ready"] for p in items)))
    for d in data:
        print("  ", d["id"], d["ids"], d["bus"])
        for r in d["rows"]:
            print("       ", r)


if __name__ == "__main__":
    main()
