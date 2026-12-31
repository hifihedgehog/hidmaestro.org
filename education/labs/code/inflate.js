/* Unpacks what "deflate-raw" packed (RFC 1951), for a browser without DecompressionStream: Safari before 16.4. A link from a new
   PC opens on an old iPad this way. */
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
/* For each code of a length or a distance: its first value and how many bits follow. */
const values = (first, n, extra) => Array.from({ length: n }, (_, i) => { const more = extra(i), v = [first, more]; first += 1 << more; return v; });
const LENGTHS = [...values(3, 28, i => Math.max(0, (i >> 2) - 1)), [258, 0]], WAYS = values(1, 30, i => Math.max(0, (i >> 1) - 1));

/** The codes of a tree, from how many bits each symbol has. */
function tree(sizes) {
    const count = Array(16).fill(0), at = Array(16).fill(0), symbols = []; for (const s of sizes) if (s) count[s]++;
    for (let i = 1; i < 16; i++) at[i] = at[i - 1] + count[i - 1]; sizes.forEach((s, i) => { if (s) symbols[at[s]++] = i; }); return { count, symbols };
}
const FIXED = [tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)), tree(Array(30).fill(5))];

export function inflate(data) {
    const out = []; let pos = 0, held = 0, have = 0, last = 0;
    const bits = n => { while (have < n) { if (pos >= data.length) throw new Error("the packed text ends too early"); held |= data[pos++] << have; have += 8; } const v = held & (1 << n) - 1; held >>>= n; have -= n; return v; };
    const symbol = t => { let code = 0, first = 0, at = 0; for (let n = 1; n < 16; n++) { code |= bits(1); const c = t.count[n]; if (code - c < first) return t.symbols[at + code - first]; at += c; first = first + c << 1; code <<= 1; } throw new Error("this is no packed text"); };
    while (!last) {
        last = bits(1); const kind = bits(2); if (kind === 3) throw new Error("this is no packed text");
        if (kind === 0) { held = have = 0; const n = data[pos] | data[pos + 1] << 8; pos += 4; if (pos + n > data.length) throw new Error("the packed text ends too early"); for (let i = 0; i < n; i++) out.push(data[pos++]); continue; }
        let [text, ways] = FIXED;
        if (kind === 2) {
            const nText = bits(5) + 257, nWays = bits(5) + 1, n = bits(4) + 4, small = Array(19).fill(0), sizes = []; for (let i = 0; i < n; i++) small[ORDER[i]] = bits(3); const t = tree(small);
            while (sizes.length < nText + nWays) { const s = symbol(t); if (s < 16) sizes.push(s); else { const v = s === 16 ? sizes[sizes.length - 1] : 0; for (let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); k; k--) sizes.push(v); } }
            text = tree(sizes.slice(0, nText)); ways = tree(sizes.slice(nText));
        }
        for (let s; (s = symbol(text)) !== 256;) { if (s < 256) { out.push(s); continue; } const [a, more] = LENGTHS[s - 257], n = a + bits(more), [b, far] = WAYS[symbol(ways)], from = out.length - b - bits(far); if (from < 0) throw new Error("this is no packed text"); for (let i = 0; i < n; i++) out.push(out[from + i]); }
    }
    return Uint8Array.from(out);
}
