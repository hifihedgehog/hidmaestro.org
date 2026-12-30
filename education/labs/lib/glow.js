/* A controller whose light bar shines in any color.

     const bar = new Glow(element);          // draws a canvas into the element
     bar.set(255, 90, 31);                   // red, green, blue from 0 to 255

   The picture was rendered once without its light, and once with nothing but its light in white. Light adds, so the two
   are added here: the color, turned into amounts of light, times the white picture, on top of the dark one. The bar
   itself shows the color as a square on the page would. set() draws at once and costs a few milliseconds. */

const here = new URL("./art/", import.meta.url).href, W = 1000, H = 750;
const toLight = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const toScreen = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const v = i / 4096; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) + 0.5; });
const screen = v => toScreen[v >= 1 ? 4096 : (v * 4096) | 0];
const load = name => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = here + name; });

let parts;                                                                                           // the two pictures as numbers, once for the page
async function read() {
    const [dim, glow] = await Promise.all([load("ps-dim.webp"), load("ps-glow.webp")]);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(dim, 0, 0, W, H); const base = x.getImageData(0, 0, W, H); x.drawImage(glow, 0, 0, W, H); const m = x.getImageData(0, 0, W, H).data;
    const at = [], bar = [], halo = []; for (let i = 0; i < W * H; i++) { const b = (m[4 * i] / 255) ** 2.2, h = (m[4 * i + 1] / 255) ** 2.2; if (b > 0.0015 || h > 0.0025) { at.push(i); bar.push(b); halo.push(h); } }
    return { base, at: Uint32Array.from(at), bar: Float32Array.from(bar), halo: Float32Array.from(halo) };
}

export class Glow {
    constructor(root, { label = "A controller with a colored light bar" } = {}) {
        const c = this.canvas = document.createElement("canvas"); c.width = W; c.height = H; c.className = "glow"; c.setAttribute("role", "img"); c.setAttribute("aria-label", label);
        Object.assign(c.style, { width: "100%", height: "auto", display: "block" }); root.append(c); this.x = c.getContext("2d"); this.color = [0, 0, 0];
        this.ready = (parts ||= read()).then(p => { this.p = p; this.out = new ImageData(new Uint8ClampedArray(p.base.data), W, H); this.#draw(); });
    }

    set(r, g, b) { this.color = [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v)))); if (this.p) this.#draw(); return this; }

    #draw() {
        const { base, at, bar, halo } = this.p, s = base.data, o = this.out.data, [R, G, B] = this.color.map(v => toLight[v]);
        for (let k = 0; k < at.length; k++) {
            const i = 4 * at[k], m = bar[k], keep = 1 - m, a = s[i + 3] / 255, h = halo[k];
            // On the controller the light adds to the picture. Past its edge the glow alone stands on the page.
            const cover = a + (1 - a) * Math.min(1, h * Math.max(R, G, B) ** 0.45);
            if (cover < 0.004) { o[i + 3] = 0; continue; }
            const w = m + h * (1 - m) * 0.85, top = Math.max(R, G, B, 0.0001);
            const f = (v, q) => (a * (toLight[v] * keep + w * q) + (cover - a) * (q / top)) / cover;
            o[i] = screen(f(s[i], R)); o[i + 1] = screen(f(s[i + 1], G)); o[i + 2] = screen(f(s[i + 2], B)); o[i + 3] = cover * 255;
        }
        this.x.putImageData(this.out, 0, 0);
    }
}
