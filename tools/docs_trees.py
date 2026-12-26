"""The trees and file lists of the documentation, read back as lists.

A page writes them as text, in a code block without a language:

    PadForge.App/                      Grid
      Common/                          |-- Row 0: the header
        CurveLut.cs   # A note         |   +-- Line 1: a name,
                                       |         and more of it

A block of text has one width. As a list it fits a phone and a wide window
alike, each note beside its name or under it. read() knows a tree by its
branches (box characters, |--, +--, an arrow) and a file list by its first
line, which is a folder. A drawing with boxes, and a flow whose arrows point
down, are none: read() returns None, and the block stays as it is.
"""

from __future__ import annotations

import re

BRANCH = re.compile(r"^([\s\u2502|]*?)(?:[\u251c\u2514]\u2500+|\|--|\+--|\+->|\u2192|->)\s*(?=\S)")
GUIDES = re.compile(r"^[\s\u2502|]*")
FOLDER = re.compile(r"^[^\s/\\][^\s]*[/\\]\s*(?:$|\s{2,}|\s#)")

# Between a name and its note: a column of two spaces or more, a # or --, or
# the bracket a note stands in.
SPLIT = re.compile(r"\s{2,}(?:(?:#|--|->)\s+)?|\s(?:#|--)\s+|\s(?=\[)|(?<=[/\\])\s(?=\()")

# What a list never has: the corners of a box, a line drawn at its right edge,
# an arrow pointing down or up at the start of a line.
DRAWN = re.compile(r"[\u250c\u2510\u2518\u2534\u253c]|\+-{2,}[^|]*\+$|[^\s|\u2502].*[|\u2502]$|^[\s|\u2502]*[vV^\u25bc\u25b2](?:\s|$)")


class Node:
    def __init__(self, name, note="", note_at=0):
        self.name, self.note, self.note_at, self.children = name, note, note_at, []

    def goes_on(self, column, text):
        """A line without a branch of its own belongs to the line above it."""
        open_note = self.note[:1] in ("[", "(") and _bare(self.note) == self.note and not SPLIT.search(text)
        if text.startswith("#") or self.note and (open_note or column >= self.note_at - 3):
            self.note = (self.note + " " + text.lstrip("# ")).strip()
        elif text.startswith("[") and not self.note:
            self.note, self.note_at = text, column
        else:
            name, note, at = _split(text, column)
            self.name += " " + name
            if note:
                self.note = (self.note + " " + note).strip()
                self.note_at = self.note_at or at


def _split(text, column):
    match = SPLIT.search(text)
    if match is None:
        return text, "", 0
    return text[: match.start()], text[match.end():], column + match.end()


def _bare(note):
    """A note without the brackets around all of it."""
    pair = {"[": "]", "(": ")"}.get(note[:1])
    if pair and note.endswith(pair):
        depth = 0
        for at, mark in enumerate(note):
            depth += (mark == note[0]) - (mark == pair)
            if depth == 0:
                return note[1:-1] if at == len(note) - 1 else note
    return note


def read(text):
    """The roots of the tree that a block of text draws, or None."""
    lines = [line.rstrip() for line in text.split("\n") if line.strip()]
    branches = sum(1 for line in lines if BRANCH.match(line))
    if branches < 2 and not (len(lines) > 2 and FOLDER.match(lines[0])):
        return None
    if any(DRAWN.search(line) for line in lines):
        return None
    roots, open_nodes, last = [], [], None
    for line in lines:
        column = GUIDES.match(line).end()
        words = line[column:]
        if not words:
            continue
        branch = BRANCH.match(line)
        if branch:
            column, words = len(branch.group(1)), line[branch.end():]
            text_at = branch.end()
        else:
            text_at = column
            if last and (column > 0 if branches else words.startswith("#") or last.name.endswith(",")):
                last.goes_on(column, words)
                continue
            if branches:
                column = -1
        last = Node(*_split(words, text_at))
        while open_nodes and open_nodes[-1][0] >= column:
            open_nodes.pop()
        (open_nodes[-1][1].children if open_nodes else roots).append(last)
        open_nodes.append((column, last))
    for node, _ in walk(roots):
        node.note = _bare(node.note)
    return roots


def walk(nodes, depth=0):
    """Every node with its depth, top to bottom."""
    for node in nodes:
        yield node, depth
        yield from walk(node.children, depth + 1)


def name_width(roots):
    """How wide the column of names stands, in letters: most names on one line,
    and room for the notes."""
    widths = sorted(len(node.name) + 3 * depth for node, depth in walk(roots) if node.note)
    return min(44, max(14, widths[int(len(widths) * 0.85)] + 1)) if widths else 0
