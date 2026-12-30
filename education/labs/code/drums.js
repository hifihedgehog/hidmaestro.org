/* Four small drums, made of waves and noise. They play at an exact time, never louder than the other sounds of the labs. */

let ctx, out, noise;
export function wake() {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ctx.state === "suspended") ctx.resume(); return ctx;
}
/** Plays the drum of a button, so many seconds from now. */
export function hit(k, wait = 0) {
    const c = wake(); if (!c) return; const t = c.currentTime + wait, g = c.createGain(); g.connect(out);
    const fade = (v, s) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + s); };
    if (k === "a") { const o = c.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12); fade(0.3, 0.26); o.connect(g); o.start(t); o.stop(t + 0.28); return; }
    if (k === "y") { for (const f of [880, 1318]) { const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.5); } fade(0.09, 0.45); return; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = noise; f.type = k === "b" ? "highpass" : "bandpass"; f.frequency.value = k === "b" ? 7000 : 1700; f.Q.value = 0.6; s.connect(f).connect(g); fade(k === "b" ? 0.14 : 0.26, k === "b" ? 0.06 : 0.16); s.start(t); s.stop(t + 0.2);
}
