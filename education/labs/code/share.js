/* A program in the address of the page, so that a link carries it. It stands behind the #, and a browser never sends that part. */

const to64 = b => btoa(String.fromCharCode(...b)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", ""), from64 = s => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** The program as it is, at once. */
export const plain = text => "0" + to64(new TextEncoder().encode(text));
/** The program made short, a moment later. */
export async function pack(text) {
    try { return "1" + to64(await through(new TextEncoder().encode(text), new CompressionStream("deflate-raw"))); } catch { return plain(text); }
}
export async function unpack(s) {
    try { const b = from64(s.slice(1)); return new TextDecoder().decode(s[0] !== "1" ? b : globalThis.DecompressionStream ? await through(b, new DecompressionStream("deflate-raw")) : (await import("./inflate.js")).inflate(b)); } catch { return null; }
}
