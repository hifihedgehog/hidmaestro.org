/* HIDMaestro site: the seam. It draws a controller in two pictures that lie
   exactly on each other, one in lines of light and one solid, and the hot
   edge where the first becomes the second. A second seam in front of it
   brings the lines of the next controller over the one before.

   From left to right: the controller before, solid | b1 | this one in light
   | b2 | this one solid. A seam outside the picture is not drawn.

   HM.edge(canvas) gives null where WebGL2 is missing, and the page keeps its
   still pictures. */
(function () {
    "use strict";

    var VERTEX = "#version 300 es\n" +
        "in vec2 p; out vec2 uv;\n" +
        "void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }";

    var FRAGMENT = "#version 300 es\n" +
        "precision highp float;\n" +
        "in vec2 uv; out vec4 color;\n" +
        "uniform sampler2D before, light, solid, bodyBefore, body;\n" +
        "uniform vec4 seam;\n" +          /* b1, b2, and the heat of each */
        "uniform float t, px;\n" +        /* seconds, one pixel in widths of the picture */

        "float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }\n" +
        "float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(i), hash(i + 1.), f); }\n" +
        "vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }\n" +
        "vec3 screenly(vec3 c) { c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(.4166667)) - .055, step(.0031308, c)); }\n" +

        /* A seam is ragged by a pixel or two and never quite still. */
        "float ragged(float y, float k) { return (noise(y * 34. + k + t * .5) - .5) * .0028 + (noise(y * 128. - k - t * .75) - .5) * .0014; }\n" +

        /* d is positive on the solid side. Streaks of heat run into the solid. */
        "vec3 heat(float d, float y, float k, float solidThere, float anyThere) {\n" +
        "  float s = .62 * noise(y * 165. + k + t * .22) + .66 * noise(y * 47. - k - t * .35);\n" +
        "  float g = d > 0. ? exp(-d / (.0022 + .0175 * s * s)) : 0.;\n" +
        "  vec3 c = (vec3(1., .235, .035) * 1.15 * g + vec3(1., .50, .15) * 1.25 * pow(g, 3.5)) * solidThere;\n" +
        "  float line = exp(-pow(d / max(.00078, px * .8), 2.)) * (.42 + 1.05 * noise(y * 58. + k + t * .6));\n" +
        "  c += vec3(1., .70, .36) * 1.5 * line * anyThere;\n" +
        "  c += vec3(1., .30, .06) * .030 * exp(-abs(d) / .016) * anyThere;\n" +
        "  return c;\n" +
        "}\n" +

        /* The lines of light turn to ember on their last way to the seam. */
        "vec3 turned(vec3 c, float away) {\n" +
        "  float l = max(c.r, max(c.g, c.b)), h = exp(-pow(max(away, 0.) / .052, 1.5));\n" +
        "  return mix(c, l * vec3(1.55, .70, .235), h * smoothstep(.012, .05, l));\n" +
        "}\n" +

        "void main() {\n" +
        "  float d1 = seam.x + ragged(uv.y, 0.) - uv.x, d2 = uv.x - seam.y - ragged(uv.y, 19.);\n" +
        "  vec3 l = linear(texture(light, uv, -.6).rgb);\n" +
        "  l = mix(l, turned(l, min(-d2, 9.)), step(-1., seam.y) * seam.w);\n" +
        "  l = mix(l, turned(l, min(-d1, 9.)), step(0., seam.x) * seam.z);\n" +
        "  float m = texture(body, uv).r, was = texture(bodyBefore, uv).r;\n" +
        "  vec3 c = mix(l, linear(texture(solid, uv, -.4).rgb), smoothstep(-px, px, d2));\n" +
        "  c = mix(c, linear(texture(before, uv, -.4).rgb), smoothstep(-px, px, d1));\n" +
        "  vec3 e = vec3(0.);\n" +
        "  if (seam.w > 0.) e += seam.w * heat(d2, uv.y, 19., m, m) * step(d1, 0.);\n" +
        "  if (seam.z > 0.) e += seam.z * heat(d1, uv.y, 0., was, max(m, was));\n" +
        "  e = min(e, 1.);\n" +
        "  color = vec4(screenly(c + e - c * e), 1.);\n" +
        "}";

    var SPARK_VERTEX = "#version 300 es\n" +
        "in vec4 s; out float life; void main() { life = s.w; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); gl_PointSize = s.z; }";
    var SPARK_FRAGMENT = "#version 300 es\n" +
        "precision mediump float; in float life; out vec4 color;\n" +
        "void main() { float r = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - r); a *= a; color = vec4(vec3(1., .40 + .42 * life, .10 + .42 * life * life) * a * min(1., life * 1.7), 0.); }";

    var NEAR = 0.085;          // how far from a seam anything moves, in widths of the picture

    function program(gl, vs, fs) {
        var p = gl.createProgram();
        [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (d) {
            var s = gl.createShader(d[0]);
            gl.shaderSource(s, d[1]);
            gl.compileShader(s);
            gl.attachShader(p, s);
        });
        gl.linkProgram(p);
        return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    }

    function edge(canvas) {
        var gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
        if (!gl) return null;
        var main = program(gl, VERTEX, FRAGMENT), dots = program(gl, SPARK_VERTEX, SPARK_FRAGMENT);
        if (!main || !dots) return null;
        var at = {}, names = ["before", "light", "solid", "bodyBefore", "body", "seam", "t", "px"];
        names.forEach(function (n) { at[n] = gl.getUniformLocation(main, n); });
        var quad = gl.createBuffer(), points = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.useProgram(main);
        ["before", "light", "solid", "bodyBefore", "body"].forEach(function (n, i) { gl.uniform1i(at[n], i); });

        /* The place where nothing stands: the page's ground, and no body. */
        function dot(rgb) {
            var x = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, x);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgb.concat(255)));
            return x;
        }
        var ground = dot([10, 14, 21]), nobody = dot([0, 0, 0]);
        var none = { light: ground, solid: ground, body: nobody, rows: null };

        function texture(img) {
            var x = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, x);
            gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            return x;
        }
        /* The body's rows in 96 columns, so that a spark starts on the body. */
        function rowsOf(img) {
            var c = document.createElement("canvas"), q, d, out = [], x, y, on;
            c.width = 96;
            c.height = 54;
            q = c.getContext("2d", { willReadFrequently: true });
            q.drawImage(img, 0, 0, 96, 54);
            d = q.getImageData(0, 0, 96, 54).data;
            for (x = 0; x < 96; x++) { for (on = [], y = 0; y < 54; y++) if (d[(y * 96 + x) * 4] > 140) on.push(y / 54); out.push(on); }
            return out;
        }
        function load(src) {
            return new Promise(function (yes, no) {
                var i = new Image();
                i.decoding = "async";
                i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(function () { yes(i); }, function () { yes(i); }); };
                i.onerror = no;
                i.src = src;
            });
        }

        /* Pictures are kept for the three controllers used last. */
        var pads = {}, order = [];
        function pad(name, width) {
            if (!name) return Promise.resolve(none);
            var key = name + "-" + width, k = order.indexOf(key);
            if (k >= 0) order.splice(k, 1);
            order.push(key);
            if (!pads[key]) {
                var base = "/assets/hero/" + name;
                pads[key] = Promise.all([load(base + "-light-" + width + ".avif"), load(base + "-real-" + width + ".avif"), load(base + "-cover.png")]).then(function (i) {
                    return { light: texture(i[0]), solid: texture(i[1]), body: texture(i[2]), rows: rowsOf(i[2]) };
                });
                pads[key].catch(function () { delete pads[key]; });
            }
            while (order.length > 3) {
                var old = order.shift();
                if (pads[old]) pads[old].then(function (o) { [o.light, o.solid, o.body].forEach(function (x) { gl.deleteTexture(x); }); }, function () {});
                delete pads[old];
            }
            return pads[key];
        }

        /* ── Sparks ─────────────────────────────────────────────── */
        var bits = [], owed = 0;
        function throwSparks(x, rows, dt, speed) {
            if (!rows || x < 0.02 || x > 0.98) return;
            var on = rows[Math.min(95, Math.floor(x * 96))];
            owed += on.length ? dt * (5 + 330 * Math.min(0.9, Math.abs(speed))) * on.length / 30 : 0;
            for (; owed >= 1 && bits.length < 150; owed--) {
                bits.push({ x: x, y: on[Math.floor(Math.random() * on.length)] + Math.random() / 54, vx: (Math.random() - 0.5) * 0.10 - speed * 0.05, vy: -0.02 - Math.random() * 0.10,
                            life: 0, full: 0.35 + Math.random() * 0.75, r: 0.9 + Math.random() * 1.7 });
            }
            owed = Math.min(owed, 2);
        }
        var packed = new Float32Array(600);

        var last = null, size = [0, 0], lost = false;
        canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; });

        /* One picture. was, now: what pad() gave. b1, b2: the seams. */
        function draw(was, now, b1, b2, time, dt) {
            if (lost) return false;
            var scale = Math.min(2, devicePixelRatio || 1), w = Math.min(2400, Math.round(canvas.clientWidth * scale)), h = Math.round(w * 9 / 16);
            if (w < 2) return true;
            var whole = !last || size[0] !== w || last.was !== was || last.now !== now;
            if (size[0] !== w) { canvas.width = w; canvas.height = h; size = [w, h]; }
            var on1 = b1 > 0 && b1 < 1, on2 = b2 > 0 && b2 < 1;
            var v1 = last && dt ? (b1 - last.b1) / dt : 0, v2 = last && dt ? (b2 - last.b2) / dt : 0;
            /* Only the strip around the seams changes from one picture to the next. */
            var from = 1, to = 0;
            [[b1, on1], [b2, on2], last && [last.b1, last.on1], last && [last.b2, last.on2]].forEach(function (s) { if (s && s[1]) { from = Math.min(from, s[0] - NEAR); to = Math.max(to, s[0] + NEAR); } });
            if (last && (on1 !== last.on1 || on2 !== last.on2)) whole = true;
            bits.forEach(function (b) { from = Math.min(from, b.x - 0.01); to = Math.max(to, b.x + 0.01); });
            last = { was: was, now: now, b1: b1, b2: b2, on1: on1, on2: on2 };
            if (!whole && to <= from) return true;

            gl.viewport(0, 0, w, h);
            gl.enable(gl.SCISSOR_TEST);
            var x0 = whole ? 0 : Math.max(0, Math.floor(from * w)), x1 = whole ? w : Math.min(w, Math.ceil(to * w));
            gl.scissor(x0, 0, Math.max(0, x1 - x0), h);
            gl.disable(gl.BLEND);
            gl.useProgram(main);
            [was.solid, now.light, now.solid, was.body, now.body].forEach(function (x, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
            gl.uniform4f(at.seam, b1, b2, on1 ? Math.min(1, (b1 - 0.02) * 14, (0.98 - b1) * 14) : 0, on2 ? 1 : 0);
            gl.uniform1f(at.t, time % 4096);
            gl.uniform1f(at.px, 1 / w);
            gl.bindBuffer(gl.ARRAY_BUFFER, quad);
            var a = gl.getAttribLocation(main, "p");
            gl.enableVertexAttribArray(a);
            gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);

            if (dt) {
                if (on1) throwSparks(b1, now.rows, dt, v1);
                if (on2) throwSparks(b2, now.rows, dt, v2);
            }
            if (bits.length) {
                var n = 0;
                bits = bits.filter(function (b) {
                    b.life += dt;
                    b.vy += 0.10 * dt;
                    b.vx *= 1 - 0.9 * dt;
                    b.x += b.vx * dt;
                    b.y += b.vy * dt;
                    var k = 1 - b.life / b.full;
                    if (k <= 0) return false;
                    packed[n++] = b.x; packed[n++] = b.y; packed[n++] = Math.max(2, b.r * (0.5 + k) * 1.9 * w / 1100); packed[n++] = k;
                    return true;
                });
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.ONE, gl.ONE);
                gl.useProgram(dots);
                gl.bindBuffer(gl.ARRAY_BUFFER, points);
                gl.bufferData(gl.ARRAY_BUFFER, packed.subarray(0, n), gl.DYNAMIC_DRAW);
                a = gl.getAttribLocation(dots, "s");
                gl.enableVertexAttribArray(a);
                gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 0, 0);
                gl.drawArrays(gl.POINTS, 0, n / 4);
            }
            return true;
        }

        return {
            pad: pad,
            none: none,
            draw: draw,
            /* The width of the picture files that this canvas needs. */
            width: function () { var w = canvas.clientWidth * Math.min(2, devicePixelRatio || 1); return w > 1750 ? 2400 : w > 1080 ? 1600 : 1000; },
            quiet: function () { return !bits.length; }
        };
    }

    window.HM = window.HM || {};
    window.HM.edge = edge;
})();
