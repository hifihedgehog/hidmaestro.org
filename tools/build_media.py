#!/usr/bin/env python3
"""Make the site's picture files from one master each.

    python tools/build_media.py --src <masters> [--only hero,pads] [--force]

A master is one PNG per picture, in the folder layout of PICTURES below:
<masters>/hero/dualsense-half.png and so on. Each one becomes AVIF files in
the widths its place on the page needs and one JPEG for a browser without
AVIF. A file is made again only when its master is newer.

The renders stand on the page's own ground, #0a0e15, and nobody should see
where a picture ends. Eight bits cannot hold that color in a picture, so the
files are written with ten. They say that they are sRGB, which the renders
are. The nudges to the color channels put the ground in the middle of the
step that browsers round to. A render also has a haze one level above the
ground, which would end in a faint line near its border, so everything
brighter than the ground loses one level.
"""
import argparse, os, shutil, subprocess
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "assets")
PADS = ("dualsense", "robot", "switch2pro", "dualshock4", "steamcontroller", "xbox360", "ds3")

# picture: (widths, width of the fallback JPEG or 0 for none, AVIF quality)
PICTURES = {}
for n in PADS:
    PICTURES["hero/%s-half" % n] = ((3200, 2200, 1400, 900), 1400, 62)
    PICTURES["hero/%s-real" % n] = ((2400, 1600, 1000), 1600, 62)
    PICTURES["hero/%s-light" % n] = ((2400, 1600, 1000), 1600, 62)
PICTURES.update({
    "code/pressed":     ((2400, 1600, 1000), 1600, 62),
    "tiles/rumble":     ((1600, 900), 1600, 62),
    "tiles/audio":      ((1600, 900), 1600, 62),
    "tiles/desk":       ((2560, 1600, 900), 1600, 62),
    "tiles/touch":      ((1600, 900), 1600, 62),
    "tiles/hands":      ((1600, 900), 1600, 62),
    "tiles/deck":       ((2560, 1600, 900), 1600, 62),
    "tiles/padforge":   ((2560, 1600, 900), 1600, 62),
    "shots/extractor":  ((1960, 1400, 900), 1400, 62),
})
# Where a body stands in its picture, as one gray channel. Written as it is.
MASKS = ["hero/%s-cover" % n for n in PADS]
MASK_WIDTH = 960

FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
GROUND = (10, 14, 21)
CLEAR = [v - (v > g) for g in GROUND for v in range(256)]
SRGB = "setparams=color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709:range="


def newer(src, dst):
    return not os.path.exists(dst) or os.path.getmtime(src) > os.path.getmtime(dst)


def put(im, dst, quality):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if dst.endswith(".avif"):
        chain = "zscale=matrixin=gbr:rangein=full:matrix=709:range=full,format=yuv444p10le,lutyuv=y=val:u=val+1:v=val+1," + SRGB + "pc"
        subprocess.run([FFMPEG, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % im.size, "-i", "-",
                        "-vf", chain, "-frames:v", "1", "-c:v", "libaom-av1", "-still-picture", "1", "-b:v", "0",
                        "-crf", str(round((100 - quality) * 0.63)), "-cpu-used", "4", "-row-mt", "1", "-tiles", "2x1", dst],
                       input=im.tobytes(), check=True)
    else:
        im.save(dst, quality=86, optimize=True, progressive=True, subsampling=0)


def picture(name, widths, fallback, quality, args):
    src = os.path.join(args.src, *name.split("/")) + ".png"
    if not os.path.exists(src):
        return "  no master: " + name
    base = os.path.join(ASSETS, *name.split("/"))
    im = Image.open(src).convert("RGB")
    w0, h0 = im.size
    ws = sorted({min(w, w0) for w in widths}, reverse=True)
    todo = [("%s-%d.avif" % (base, w), w) for w in ws] + ([(base + ".jpg", min(fallback, w0))] if fallback else [])
    if not args.force and not any(newer(src, d) for d, _ in todo):
        return None
    im = im.point(CLEAR)
    sizes = []
    for dst, w in todo:
        put(im if w == w0 else im.resize((w, round(h0 * w / w0)), Image.LANCZOS), dst, quality)
        sizes.append("%s %.0f KB" % (os.path.basename(dst).rsplit("-", 1)[-1], os.path.getsize(dst) / 1024))
    return "  %-28s %dx%d  %s" % (name, w0, h0, "  ".join(sizes))


def mask(name, args):
    src, dst = os.path.join(args.src, *name.split("/")) + ".png", os.path.join(ASSETS, *name.split("/")) + ".png"
    if not os.path.exists(src) or not args.force and not newer(src, dst):
        return None
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im = Image.open(src).convert("L")
    im.resize((MASK_WIDTH, round(im.height * MASK_WIDTH / im.width)), Image.LANCZOS).quantize(32).save(dst, optimize=True)
    return "  %-28s %.0f KB" % (name, os.path.getsize(dst) / 1024)


def icons(args):
    src = os.path.join(ASSETS, "logo-light.png")
    im = Image.open(src).convert("RGBA")
    im = im.crop(im.getbbox())
    side = max(im.size)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)
    for px in (64, 128, 192):
        dst = os.path.join(ASSETS, "icon-%d.png" % px)
        if args.force or newer(src, dst):
            sq.resize((px, px), Image.LANCZOS).save(dst, optimize=True)
            print("  icon-%d.png  %.1f KB" % (px, os.path.getsize(dst) / 1024))
    dst = os.path.join(ASSETS, "apple-touch-icon.png")
    if args.force or newer(src, dst):
        bg = Image.new("RGB", (180, 180), GROUND)
        i = sq.resize((136, 136), Image.LANCZOS)
        bg.paste(i, (22, 22), i)
        bg.save(dst, optimize=True)
        print("  apple-touch-icon.png  %.1f KB" % (os.path.getsize(dst) / 1024))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--jobs", type=int, default=6)
    args = ap.parse_args()
    only = [s for s in args.only.split(",") if s]
    want = lambda n: not only or any(n.startswith(o) for o in only)
    if want("icons"):
        icons(args)
    with ThreadPoolExecutor(args.jobs) as pool:
        jobs = [pool.submit(picture, n, *spec, args) for n, spec in PICTURES.items() if want(n)]
        jobs += [pool.submit(mask, n, args) for n in MASKS if want(n)]
        for j in jobs:
            line = j.result()
            if line:
                print(line, flush=True)


if __name__ == "__main__":
    main()
