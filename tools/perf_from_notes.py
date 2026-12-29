# -*- coding: utf-8 -*-
"""Build _perf.json from the published release notes.

Each release's notes hold one side-by-side table against the release
before it. This reads each table named in STEPS from the live GitHub
release, keeps the rows every table shares, and writes each step's before
and after values (median and 95th percentile) exactly as published. Then
tools/build_perf.py draws the charts from _perf.json.

For a new release, append its step to STEPS with the method its notes
state, then run this and tools/build_perf.py. A missing row, a unit that
changes or a value that does not parse stops the run.

usage: python -I tools/perf_from_notes.py [<directory holding body-vX.Y.Z.md files>]
"""
import io, json, os, re, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
REPO = "hifihedgehog/HIDMaestro"

METRICS = [
    ('start-ds4', 'Start and create', 'Process start to the first controller, DualShock 4'),
    ('create-ds4', 'Start and create', '`CreateController`, DualShock 4'),
    ('create-x360', 'Start and create', '`CreateController`, Xbox 360'),
    ('create-ds-usbip', 'Start and create', '`CreateController`, DualSense over USB/IP'),
    ('dispose-ds4', 'Removal', '`Dispose`, DualShock 4'),
    ('dispose-x360', 'Removal', '`Dispose`, Xbox 360'),
    ('dispose-ds-usbip', 'Removal', '`Dispose`, DualSense over USB/IP'),
    ('read-ds4', 'Input to the game', "`SubmitState` to a game's `ReadFile`, DualShock 4"),
    ('read-ds', 'Input to the game', "`SubmitState` to a game's `ReadFile`, DualSense"),
    ('read-ds3', 'Input to the game', "`SubmitState` to a game's `ReadFile`, DualShock 3"),
    ('read-ds-usbip', 'Input to the game', "`SubmitState` to a game's `ReadFile`, DualSense over USB/IP"),
    ('xinput-x360', 'Input to the game', '`SubmitState` to `XInputGetState`, Xbox 360'),
    ('output-ds4', 'Output and feature reports', 'Output report 0x05 to `OutputReceived`, DualShock 4'),
    ('feature-ds-usbip', 'Output and feature reports', '`GET_REPORT(Feature 0x05)`, DualSense over USB/IP'),
    ('submit-ds4', 'SubmitState, per call', '`SubmitState`, DualShock 4'),
    ('submit-x360', 'SubmitState, per call', '`SubmitState`, Xbox 360'),
    ('submit-ds3', 'SubmitState, per call', '`SubmitState`, DualShock 3'),
    ('submit-ds-bt', 'SubmitState, per call', '`SubmitState`, DualSense over Bluetooth (report 0x31)'),
    ('submit-ns2', 'SubmitState, per call', '`SubmitState`, Switch 2 Pro'),
    ('rate-x360', 'SubmitState, per call', '`SubmitState` back to back, Xbox 360'),
]

# (from, to, release tag, the method its notes state[, what else the step
# carries]). A step measured against a release with no comparison of its
# own names the earlier release it continues from in "chains_from". A step
# with "verdicts" reads each row's verdict from its notes' Change column,
# and its "rule" states how those notes read a row faster or slower. A row
# read level at the median gets the verdict "level", and
# tools/build_perf.py plots that step flat.
STEPS = [
    ('1.12.0', '2.0.0', 'v2.0.0', '30 runs per build, the two builds one after the other for each path'),
    ('2.0.0', '2.0.1', 'v2.0.1', '30 runs per build in each of two passes, with the order of the builds flipped between passes, three passes for start, create and Dispose, and six for the per-call rows'),
    ('2.0.1', '2.0.2', 'v2.0.2', '30 runs per build in each of two passes, with the order of the builds flipped between passes, three passes for start, create and Dispose, and eight rounds alternating the builds for the per-call rows'),
    ('2.0.3', '2.1.0', 'v2.1.0', 'six rounds alternating the two builds in one session, each round installing each build\'s driver once for the device paths',
     {'chains_from': '2.0.2', 'verdicts': True,
      'rule': 'a path reads faster only when every round of a session read it faster and either a second session agreed or a change had named the path as its target before the measurement, and slower only when a second session agreed',
      'note': '2.0.3 changed only the full removal\'s usbip-win2 step, which no charted path runs, so this step continues from the 2.0.2 point.'}),
    ('2.2.0', '2.3.0', 'v2.3.0', 'six rounds alternating the two builds in one session on a desktop PC with an AMD Ryzen 9 9950X3D, each round installing each build\'s driver once for the device paths',
     {'chains_from': '2.1.0', 'verdicts': True,
      'rule': 'a path reads faster or slower only when all six rounds of the one session moved the same way, the exact sign test at p = 0.031',
      'note': '2.2.0 was not measured against 2.1.0, so this step continues from the 2.1.0 point. 2.2.0\'s one change on a charted path is a check for a pending protocol reply before each frame of a profile with a protocol host, such as the DualShock 3.'}),
    ('2.3.0', '2.4.0', 'v2.4.0', 'six rounds alternating the two builds in one session on a desktop PC with an AMD Ryzen 9 9950X3D, each round installing each build\'s own driver once for the device paths',
     {'verdicts': True,
      'rule': 'a path reads faster or slower only when all six rounds of the one session moved the same way, the exact sign test at p = 0.031',
      'note': 'In this session three charted paths moved between groups of runs on one build: CreateController on the Xbox 360, whose 2.3.0 round medians ran from 322 to 475 ms, SubmitState on the DualShock 4, from 152 to 787 ns, and Dispose on the DualSense over USB/IP, from 2.5 to 11.7 ms. The notes read those three level. The one charted path the session read slower is SubmitState on the Switch 2 Pro, 233.7 to 236.5 ns at p50.'}),
    ('2.4.0', '2.4.1', 'v2.4.1', 'six rounds alternating the two builds in one session on a desktop PC with an AMD Ryzen 9 9950X3D, each round installing each build\'s own driver once for the device paths',
     {'verdicts': True,
      'rule': 'a path reads faster or slower only when all six rounds of the one session moved the same way, the exact sign test at p = 0.031',
      'note': 'The session read two charted paths faster at p50, both on the DualShock 4: CreateController, 199.0 to 187.8 ms, and Dispose, 118.2 to 114.5 ms. SubmitState to a game\'s ReadFile on the DualShock 3 reads level: its round medians ran from 36 to 58 µs on 2.4.0 and from 28 to 59 µs on 2.4.1. Dispose on the DualSense over USB/IP moved between 3.4 and 21.8 ms from round to round on 2.4.1 alone.'}),
    ('2.4.1', '2.4.2', 'v2.4.2', 'six rounds alternating the two builds in one session on a desktop PC with an AMD Ryzen 9 9950X3D, each round installing each build\'s own driver once for the device paths',
     {'verdicts': True,
      'rule': 'a path reads faster or slower only when all six rounds of the one session moved the same way, the exact sign test at p = 0.031',
      'note': 'The session read one charted path slower at p50: process start to the first DualShock 4 controller, 470.8 to 472.3 ms. Dispose on the DualSense over USB/IP reads level: its round medians ran from 3.0 to 11.7 ms on 2.4.1 and from 6.9 to 10.4 ms on 2.4.2.'}),
    ('2.4.3', '2.4.4', 'v2.4.4', 'six rounds alternating the two builds in one session on a Lenovo Legion Pro 7 with an AMD Ryzen 9 9955HX3D, each round installing each build\'s own driver once for the device paths',
     {'chains_from': '2.4.2', 'verdicts': True,
      'rule': 'a path reads faster or slower only when all six rounds of the one session moved the same way, the exact sign test at p = 0.031',
      'note': '2.4.3 was not measured against 2.4.2, so this step continues from the 2.4.2 point. The session read five charted paths faster at p50: process start to the first controller, and CreateController and Dispose on the DualShock 4 and the Xbox 360. It read one slower: Dispose on the DualSense over USB/IP, 7.3 to 73.9 ms. That test removes each controller as soon as it is created, and 2.4.4 then waits 60 ms before it plugs the device out. SubmitState to a game\'s ReadFile on the DualShock 3 reads level: its round medians ran from 55 to 86 µs on 2.4.3 and from 66 to 347 µs on 2.4.4.'}),
    ('2.4.4', '2.4.5', 'v2.4.5', 'six rounds alternating the two builds in one session on a Lenovo Legion Pro 7 with an AMD Ryzen 9 9955HX3D in ordinary use for part of the time, each round installing each build\'s own driver once for the device paths',
     {'verdicts': True,
      'rule': 'a path reads faster or slower only when all six rounds of the one session moved the same way, the exact sign test at p = 0.031',
      'note': "Of the 36 paths in the release notes the session read two faster and one slower at p50, in all six rounds. Slower: SubmitState to a game's ReadFile on the DualShock 3 (67.5 to 84.2 µs). Faster: CreateController on the DualShock 4 (164.5 to 145.1 ms) and SubmitState on the Switch 2 Pro (321.8 to 251.7 ns)."}),
]
VALUE = re.compile(r'^\s*(?P<p50>[\d,]+(?:\.\d+)?)(?:\s*\((?P<p95>[\d,]+(?:\.\d+)?)\))?\s*$')


def body(tag):
    if len(sys.argv) > 1:
        return io.open(os.path.join(sys.argv[1], 'body-%s.md' % tag), encoding='utf-8').read()
    out = subprocess.run(['gh', 'release', 'view', tag, '--repo', REPO, '--json', 'body', '--jq', '.body'],
                         capture_output=True, text=True, encoding='utf-8', check=True)
    return out.stdout


def table(text, before, after):
    """label -> (unit, [b50, b95], [a50, a95], change) from the table headed before | after."""
    lines = text.splitlines()
    head = next((i for i, l in enumerate(lines) if l.startswith('| Path | Unit | %s | %s' % (before, after))), None)
    if head is None:
        sys.exit('no %s -> %s table' % (before, after))

    def val(s):
        m = VALUE.match(s)
        if not m:
            return None
        f = lambda x: float(x.replace(',', '')) if x else None
        return [f(m.group('p50')), f(m.group('p95'))]
    out = {}
    for l in lines[head + 2:]:
        if not l.startswith('|'):
            break
        cells = [c.strip() for c in l.strip().strip('|').split('|')]
        out[cells[0]] = (cells[1], val(cells[2]), val(cells[3]), cells[4] if len(cells) > 4 else '')
    return out


tables = [table(body(s[2]), s[0], s[1]) for s in STEPS]
metrics = []
for mid, group, label in METRICS:
    steps, unit = [], None
    for s, t in zip(STEPS, tables):
        if label not in t:
            sys.exit('%r missing from a table' % label)
        u, b, a, change = t[label]
        if unit and u != unit:
            sys.exit('%r changes unit: %s then %s' % (label, unit, u))
        if b is None or a is None:
            sys.exit('%r has a value that does not parse' % label)
        unit = u
        step = {'before': b, 'after': a}
        if len(s) > 4 and s[4].get('verdicts'):
            if not re.search(r'(^|, )(level|(faster|slower) at )', change):
                sys.exit('%r has no verdict in %s\'s Change column: %r' % (label, s[1], change))
            m = re.search(r'\b(faster|slower) at p50\b', change)
            step['verdict'] = m.group(1) if m else 'level'
        steps.append(step)
    metrics.append({'id': mid, 'group': group, 'label': label, 'unit': unit,
                    'better': 'higher' if unit == 'frames a second' else 'lower', 'steps': steps})

data = {
    'about': "Release-over-release performance of HIDMaestro, measured on the development laptop, a Lenovo Legion Pro 7 16AFR10H, through 2.1.0 and from 2.4.4 on, and on a desktop PC with an AMD Ryzen 9 9950X3D from 2.3.0 to 2.4.2. "
             "Each step is the side-by-side comparison published in that release's notes, written by tools/perf_from_notes.py. "
             "tools/build_perf.py draws performance.html and the home and press sections from this file.",
    'releases': [STEPS[0][0]] + [s[1] for s in STEPS],
    'steps': [dict({'from': s[0], 'to': s[1], 'notes': 'https://github.com/%s/releases/tag/%s' % (REPO, s[2]), 'method': s[3]},
                   **(s[4] if len(s) > 4 else {}))
              for s in STEPS],
    'metrics': metrics,
}
io.open(os.path.join(ROOT, '_perf.json'), 'w', encoding='utf-8', newline='\n').write(
    json.dumps(data, indent=2, ensure_ascii=False) + '\n')
print('_perf.json: %d paths, %d steps' % (len(metrics), len(STEPS)))
