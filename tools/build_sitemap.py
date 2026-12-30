#!/usr/bin/env python3
"""Write sitemap.xml: every page of the site that names its own address.

    python tools/build_sitemap.py

A page is in the list when it has a link rel="canonical", so 404.html stays
out. So does the page of a folder that only forwards to another one. The
documentation writes docs/sitemap.xml itself, and robots.txt names both. Run
this after a page has come or gone.
"""
import os, re

from shell import ROOT, SITE, read, write


def pages():
    for folder, folders, files in os.walk(ROOT):
        folders[:] = sorted(d for d in folders if not d.startswith(".") and (folder != ROOT or d not in ("docs", "tools", "wiki")))
        for name in sorted(f for f in files if f.endswith(".html")):
            page = read(folder, name)
            m = re.search(r'<link rel="canonical" href="([^"]+)">', page)
            if m and 'http-equiv="refresh"' not in page:
                assert m.group(1).startswith(SITE + "/"), "%s names %s" % (name, m.group(1))
                yield m.group(1)


def main():
    found = sorted(pages(), key=lambda a: (a.count("/"), a))
    assert len(found) == len(set(found)), "two pages with one address"
    write(os.path.join(ROOT, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s\n</urlset>\n' % "\n".join("  <url><loc>%s</loc></url>" % a for a in found))
    print("sitemap.xml: %d pages" % len(found))


if __name__ == "__main__":
    main()
