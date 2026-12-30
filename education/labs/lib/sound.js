/* Quiet tones. A browser lets a page make sound only after a click or a key, so call one of these from there.
   The volume starts low, rises and falls softly, and stops by itself. */

let ctx, out;
function open() {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); out = ctx.createGain(); out.gain.value = 0.7; out.connect(ctx.destination); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
}

export const canSound = () => !!(window.AudioContext || window.webkitAudioContext);

/* hz: how many waves in a second. gain: 0 to 0.3. shape: sine, triangle, square, sawtooth. Returns a function that stops it. */
export function tone(hz = 220, ms = 400, { gain = 0.12, shape = "sine" } = {}) {
    const c = open(); if (!c) return () => {};
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime, end = t + Math.min(ms, 8000) / 1000, v = Math.min(gain, 0.3);
    o.type = shape; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setValueAtTime(v, Math.max(t + 0.02, end - 0.03)); g.gain.linearRampToValueAtTime(0, end);
    o.connect(g).connect(out); o.start(t); o.stop(end + 0.02);
    return () => { const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.012); o.stop(n + 0.08); };
}

/* The delay between "play" and the ear, as far as the browser knows it, in milliseconds. */
export const soundDelay = () => { const c = open(); return c ? 1000 * ((c.outputLatency || 0) + (c.baseLatency || 0)) : 0; };
