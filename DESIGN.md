# hidmaestro.org design guide

This site and [padforge.org](https://padforge.org) are one family. They
share the header, the footer, the type, the colors and the documentation's
style sheet. The family's rules, the color table and the list of things not
to do are in
[padforge.org's design guide](https://github.com/hifihedgehog/padforge.org/blob/master/DESIGN.md).
Read that first. This page says what is different here, and how these pages
are made.

The rule both sites follow:

**Show the product. Say less. Prove it elsewhere.**

## The picture

HIDMaestro has no window to show, so the site shows what it makes. A
controller drawn in thin cold lines is the virtual one. The solid one is what
Windows and the games see. The ember edge between them is HIDMaestro. Every
large picture says this in some form, and ember stands for nothing else than
that edge, what is picked and the main button.

The name is the second motif. The conductor of the logo stands before the
devices, each of them one light in a seating chart.

## The pages

| Page | Job | Made by |
|---|---|---|
| `index.html` | What HIDMaestro is, in large pictures | By hand, with the parts named below |
| `specs.html` | Everything it does, with numbers and limits | `tools/build_specs.py` |
| `performance.html` | Every path of every release, faster or slower | `tools/build_perf.py` |
| `press/` | Texts, pictures and a fact sheet to take away | `tools/build_press.py` |
| `docs/` | How to do it | `python -m mkdocs build --strict`, from `wiki/` |
| `education/` | C# lessons for schools and families, with four labs | Outside this repository, with the builder of padforge.org's lessons. `education/labs/` is written by hand |
| `404.html` | Every address without a page | `tools/build_specs.py` |

New detail goes to the specifications or the documentation. It earns a place
on the home page only when it changes what HIDMaestro is.

The home page in order: the edge that turns light into a controller, with
seven controllers to pick. What five APIs read from the one picked. Five
lines of code beside the controller they make. The seating chart with its
search. Six chapters as tiles of different sizes. One input beside one frame.
The install. The projects, with the comparison closed. The download, the
questions, the invitation, the footer. No two neighbors have one shape.

## Where the words and numbers are

A generated page or part is never edited by hand. The next build would undo
it.

| Source | What it holds | Then run |
|---|---|---|
| `_facts.json` | Every figure that changes with a release | `tools/stamp_facts.py` |
| `tools/data/specs.md` | The specifications | `tools/build_specs.py` |
| `tools/data/compare.md` | The comparison | `tools/build_specs.py` |
| `tools/data/questions.md` | The questions. A star puts one on the home page too | `tools/build_specs.py` |
| `_adopters.json` | The projects that use HIDMaestro | `tools/build_specs.py` |
| `_perf.json` | The measurements of each release | `tools/perf_from_notes.py`, then `tools/build_perf.py` |
| `tools/data/press.md` | The press page and the fact sheet | `tools/build_press.py` |
| HIDMaestro's profiles and `identity-pins.txt` | The seating chart, its search, the readings and the catalog page | `tools/build_catalog.py --repo <checkout>` |
| `wiki/` | The documentation | `python -m mkdocs build --strict` |
| `wiki/` | The GitHub wiki, which lists these pages | `tools/build_wiki.py <wiki checkout>` |
| One PNG for each picture | Every picture file in `assets/` | `tools/build_media.py --src <masters>` |
| The pages that name their own address | `sitemap.xml` | `tools/build_sitemap.py` |

The header and the footer are written in `index.html`. The tools copy them
into the other pages, and the documentation has them in `wiki/overrides`.

`V` in `tools/shell.py` and the `?v=` addresses in `index.html` go up by one
with each change to a style sheet or a script that a returning visitor has to
see.

A project is added only after its own source, README or site was read. The
comparison names what another project's own documentation says and the day it
was read. A dash means that the documentation does not list the feature.

## What differs from padforge.org

- Code is a picture here. The five lines on the home page keep a monospace
  face, in the documentation's colors.
- The performance charts are steel. Ember marks the current release and the
  point under the pointer. All of them share one scale that starts at 0, so
  equal changes have equal heights.
- The documentation is one site and has no product switch.
- A documentation page may draw a file tree or a flow. `tools/docs_hooks.py`
  lists the parts and how each one is written.
- Some of the 3D models have a license without commercial use. Their pictures
  stand on the site with their credits, and neither the press kit nor the
  repository's README has them. The footer names every maker.

## Before you ship

The checklist is section 11 of the family's guide. These commands write
everything that is generated. When all of it is in place, `git status` stays
empty after them:

```
python tools/build_catalog.py --repo <HIDMaestro checkout>
python tools/build_specs.py
python tools/build_perf.py
python tools/build_press.py
python tools/stamp_facts.py
python -m mkdocs build --strict
```

Then look at every changed page at 1440, 1920, 1024, 780 and 390 px, with
motion off, with scripts off, in print, and in both schemes for the
documentation.
