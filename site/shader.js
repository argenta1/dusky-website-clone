// Dusky clone — WebGL "Wave Gradient" shader port (Framer component, GLSL ES 3.0)
// Renders each [data-framer-component-type="Shader"] as an animated canvas.
(() => {
  'use strict';

  const VERT = `#version 300 es
precision highp float;
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_uv;
void main() {
  v_uv = a_texCoord;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

  // Uniform declarations injected before the fragment body (matches Framer's compiler output)
  const PRELUDE = `#version 300 es
precision highp float;
uniform float u_time;
uniform float u_seed;
uniform vec4 u_colors[4];
uniform int u_colors_length;
uniform vec2 u_resolution;
uniform float u_waveSpeed;
uniform float u_waveFreqX;
uniform float u_waveFreqY;
uniform float u_waveAngle;
uniform float u_waveAmplitude;
uniform float u_maskSoftness;
uniform float u_blendAmount;
in vec2 v_uv;
out vec4 fragColor;
`;

  const BODY = `
#define S(a,b,t) smoothstep(a,b,t)

mat2 Rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
}

vec2 hash(vec2 p) {
    float s = u_seed;
    vec2 k1 = vec2(2127.1 + s * 13.37, 81.17 + s * 7.31);
    vec2 k2 = vec2(1269.5 + s * 11.13, 283.37 + s * 5.79);
    p = vec2(dot(p, k1), dot(p, k2));
    return fract(sin(p) * (43758.5453 + s * 1.618));
}

float noise(in vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float n = mix(
        mix(dot(-1.0 + 2.0 * hash(i), f),
            dot(-1.0 + 2.0 * hash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
        mix(dot(-1.0 + 2.0 * hash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
            dot(-1.0 + 2.0 * hash(i + vec2(1.0, 1.0)), f - vec2(0.0, 1.0)), u.x),
        u.y
    );
    return 0.5 + 0.5 * n;
}

vec3 getColor(int idx) {
    if (u_colors_length < 1) return vec3(0.0);
    int safeIdx = clamp(idx, 0, u_colors_length - 1);
    return u_colors[safeIdx].rgb;
}

float seedF(float base) {
    return base * (1.0 + 0.5 * sin(u_seed * 3.17 + base));
}

vec2 warpUV(vec2 uv) {
    float t = u_time * u_waveSpeed;

    float angleOffset = sin(u_seed * 2.73) * 30.0;
    mat2 dirRot = Rot(radians(u_waveAngle + angleOffset));
    vec2 ruv = dirRot * uv;

    float fxMod = seedF(u_waveFreqX);
    float fyMod = seedF(u_waveFreqY);

    float phaseX = fract(sin(u_seed * 7.19) * 437.58) * 6.2832;
    float phaseY = fract(cos(u_seed * 3.41) * 291.37) * 6.2832;

    float harmonic = sin(u_seed * 1.23) * 0.5;
    float a = fyMod * ruv.y - sin(ruv.x * fxMod + ruv.y - t + phaseX);
    a += harmonic * sin(ruv.x * fxMod * 2.0 + ruv.y * 0.5 + t * 0.7 + phaseY);

    a = smoothstep(
        cos(a) * u_maskSoftness,
        sin(a) * u_maskSoftness + 3.,
        cos(a - fyMod * ruv.y) - sin(a - fxMod * ruv.x)
    );

    a *= u_waveAmplitude;

    uv = cos(a) * uv + sin(a) * vec2(-uv.y, uv.x);
    return uv;
}

void main() {
    vec2 fragCoord = v_uv * u_resolution;
    vec2 uv = fragCoord / u_resolution.xy;
    float ratio = u_resolution.x / u_resolution.y;
    float t = u_time * u_waveSpeed;

    vec2 tuv = uv - 0.5;

    vec2 seedShift = vec2(sin(u_seed * 4.37), cos(u_seed * 5.91)) * 100.0;
    float degree = noise(vec2(t * 0.1, tuv.x * tuv.y) + seedShift);
    tuv.y *= 1.0 / ratio;
    tuv *= Rot(radians((degree - 0.5) * 720.0 + 180.0));
    tuv.y *= ratio;

    vec2 uv2 = (fragCoord * 2.0 - u_resolution.xy) / (u_resolution.x + u_resolution.y) * 2.0;
    float preRotAngle = fract(sin(u_seed * 5.63) * 173.29) * 6.2832;
    uv2 *= Rot(preRotAngle);
    vec2 warped = warpUV(uv2) * 0.5 + 0.5;

    vec2 blendUV = mix(tuv, warped - 0.5, u_blendAmount);

    float layerRot1 = -5.0 + sin(u_seed * 1.83) * 20.0;
    float layerRot2 = 10.0 + cos(u_seed * 2.47) * 20.0;

    vec3 c0 = getColor(0);
    vec3 c1 = getColor(1);
    vec3 c2 = getColor(2);
    vec3 c3 = getColor(3);

    vec3 layer1 = mix(c0, c2, S(-0.3, 0.3, (blendUV * Rot(radians(layerRot1))).x));
    vec3 layer2 = mix(c3, c1, S(0.3, -0.3, (blendUV * Rot(radians(layerRot2))).x));
    vec3 col = mix(layer1, layer2, S(0.3, -0.3, blendUV.y));

    col = mix(col, col * col + 0.5 * sqrt(col), 0.3);

    fragColor = vec4(col, 1.0);
}
`;

  // Per-instance configs, in DOM order of [data-framer-component-type="Shader"].
  // Colors parsed from the page chunk's uniforms; seeds/speeds extracted per instance.
  const BLUE = ['rgb(11, 27, 46)', 'rgb(47, 98, 153)', 'rgb(20, 20, 20)', 'rgb(11, 27, 46)'];
  const INDIGO = ['rgb(20, 28, 58)', 'rgb(62, 84, 168)', 'rgb(20, 20, 20)', 'rgb(20, 28, 58)'];
  const TEAL = ['rgb(15, 58, 69)', 'rgb(37, 116, 136)', 'rgb(20, 20, 20)', 'rgb(15, 58, 69)'];
  const SLATE = ['rgb(27, 42, 64)', 'rgb(69, 100, 138)', 'rgb(20, 20, 20)', 'rgb(27, 42, 64)'];
  const VIOLET = ['rgb(36, 30, 79)', 'rgb(80, 73, 160)', 'rgb(20, 20, 20)', 'rgb(36, 30, 79)'];

  // Order matches DOM order of the 15 Shader components.
  // Colors/seeds/speeds extracted per-instance from page_chunk.mjs uniforms.
  const CONFIGS = [
    { colors: BLUE, seed: 22, speed: 0.15 },   // #1 Screen — Insights (hero)
    { colors: INDIGO, seed: 40, speed: 0.15 }, // #2 Screen — Session (hero)
    { colors: TEAL, seed: 12, speed: 0.15 },   // #3 Screen — Today (hero)
    { colors: BLUE, seed: 12, speed: 0.15 },   // #4 Tile — Plan
    { colors: SLATE, seed: 40, speed: 0.15 },  // #5 Tile — Focus
    { colors: TEAL, seed: 70, speed: 0.15 },   // #6 Tile — Habits
    { colors: SLATE, seed: 22, speed: 0.15 },  // #7 Tile — Shield
    { colors: INDIGO, seed: 55, speed: 0.15 }, // #8 Tile — Sleep
    { colors: INDIGO, seed: 40, speed: 0.15 }, // #9 Row — Visual
    { colors: VIOLET, seed: 55, speed: 0.15 }, // #10 Title — Visual
    { colors: VIOLET, seed: 44, speed: 0.12 }, // #11 Plan — Free
    { colors: SLATE, seed: 18, speed: 0.12 },  // #12 Plan — Pro
    { colors: BLUE, seed: 44, speed: 0.12 },   // #13 Plan — Lifetime
    { colors: BLUE, seed: 78, speed: 0.15 },   // #14 CTA — Card
    { colors: BLUE, seed: 12, speed: 0.15 },   // #15 CTA — Phone (Screen — Today)
  ];

  // Framer only renders the canvas while the element intersects the viewport;
  // otherwise it shows the pre-rendered fallbackImage (assets/shaders/<name>-base.png).
  const FALLBACKS = [
    'insights-phone', 'session-phone', 'today-phone-hero', 'tile-plan', 'tile-focus',
    'tile-habits', 'tile-shield', 'tile-sleep', 'row-visual', 'title-visual',
    'plan-free', 'plan-pro', 'plan-lifetime', 'cta-card', 'cta-phone',
  ];

  const COMMON = {
    waveFreqX: 0.9,
    waveFreqY: 6,
    waveAngle: 105,
    waveAmplitude: 2.1,
    maskSoftness: 1.2,
    blendAmount: 0.7,
  };

  function parseRGB(str) {
    const m = str.match(/rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)/);
    if (!m) return [0, 0, 0, 1];
    return [parseInt(m[1]) / 255, parseInt(m[2]) / 255, parseInt(m[3]) / 255, 1];
  }

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  class WaveShader {
    constructor(container, cfg, fallbackName) {
      this.el = container;
      this.cfg = cfg;
      this.intersecting = false;
      this.start = performance.now();
      this.raf = 0;

      // No fallback layer: Framer's hydrated DOM shows an EMPTY shader div when the
      // element is off-screen (the tile's flat background shows through). The official
      // fallbackImage PNGs only appear pre-hydration; matching the hydrated state means
      // canvas-while-intersecting, nothing-otherwise.
      this.fallback = null;
      this.canvas = document.createElement('canvas');
      // Start hidden until this shader scrolls into view
      this.canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;opacity:0;';
      container.appendChild(this.canvas);
      this.gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
      this.ok = false;
      this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
      this.canvas.addEventListener('webglcontextrestored', () => { this.init(); this.resize(); });
      if (this.gl) {
        this.init();
        this.resize();
        this.ro = new ResizeObserver(() => this.resize());
        this.ro.observe(container);
      }

      // IntersectionObserver gating: canvas renders only while on-screen (threshold 0, no margin —
      // same as Framer's useInView { threshold: 0, rootMargin: '0px 0px 0px 0px' }).
      this.io = new IntersectionObserver((entries) => {
        for (const e of entries) this.setVisible(e.isIntersecting);
      }, { threshold: 0 });
      this.io.observe(container);
    }

    setVisible(v) {
      if (v === this.intersecting) return;
      this.intersecting = v;
      if (v) {
        this.canvas.style.opacity = '1';
        this.resize();
        this.start = performance.now(); // restart the clock so each view begins at t=0
        if (!this.raf) {
          const loop = (now) => {
            if (!this.intersecting) { this.raf = 0; return; }
            this.raf = requestAnimationFrame(loop);
            this.render((now - this.start) / 1000);
          };
          this.raf = requestAnimationFrame(loop);
        }
      } else {
        this.canvas.style.opacity = '0';
        if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      }
    }

    init() {
      const gl = this.gl;
      const vs = compile(gl, gl.VERTEX_SHADER, VERT);
      const fs = compile(gl, gl.FRAGMENT_SHADER, PRELUDE + BODY);
      if (!vs || !fs) { this.ok = false; return; }
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error('Program link error:', gl.getProgramInfoLog(prog));
        return;
      }
      this.prog = prog;
      gl.useProgram(prog);

      // full-screen quad
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const pos = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pos);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'a_position');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      const tex = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tex);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const aTex = gl.getAttribLocation(prog, 'a_texCoord');
      gl.enableVertexAttribArray(aTex);
      gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 0, 0);

      this.u = {};
      for (const name of ['u_time', 'u_seed', 'u_colors', 'u_colors_length', 'u_resolution',
        'u_waveSpeed', 'u_waveFreqX', 'u_waveFreqY', 'u_waveAngle', 'u_waveAmplitude',
        'u_maskSoftness', 'u_blendAmount']) {
        this.u[name] = gl.getUniformLocation(prog, name);
      }

      // static uniforms
      const cfg = this.cfg;
      gl.uniform1f(this.u.u_seed, cfg.seed);
      gl.uniform1f(this.u.u_waveSpeed, cfg.speed);
      gl.uniform1f(this.u.u_waveFreqX, COMMON.waveFreqX);
      gl.uniform1f(this.u.u_waveFreqY, COMMON.waveFreqY);
      gl.uniform1f(this.u.u_waveAngle, COMMON.waveAngle);
      gl.uniform1f(this.u.u_waveAmplitude, COMMON.waveAmplitude);
      gl.uniform1f(this.u.u_maskSoftness, COMMON.maskSoftness);
      gl.uniform1f(this.u.u_blendAmount, COMMON.blendAmount);
      const colors = new Float32Array(16);
      cfg.colors.forEach((c, i) => colors.set(parseRGB(c), i * 4));
      gl.uniform4fv(this.u.u_colors, colors);
      gl.uniform1i(this.u.u_colors_length, cfg.colors.length);

      this.ok = true;
    }

    resize() {
      if (!this.ok) return;
      const gl = this.gl;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(this.el.clientWidth * dpr));
      const h = Math.max(1, Math.round(this.el.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(this.u.u_resolution, w, h);
      }
    }

    render(t) {
      if (!this.ok || this.gl.isContextLost()) return;
      const gl = this.gl;
      gl.uniform1f(this.u.u_time, t);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  // hidden-* classes (Framer responsive visibility). A hidden shader's container has
  // display:none at the current breakpoint, so clientWidth/Height are 0 — skip it.
  function isHidden(el) {
    const container = el.closest('[data-framer-name="Glow"]') || el;
    return container.clientWidth === 0 || container.clientHeight === 0;
  }

  function initAll() {
    const shaders = Array.from(document.querySelectorAll('[data-framer-component-type="Shader"]'));
    let vi = 0;
    shaders.forEach((el) => {
      if (el.dataset.duskyShader) return;
      el.dataset.duskyShader = '1';
      if (isHidden(el)) return; // leave SSR fallback image visible
      const cfg = CONFIGS[vi] || CONFIGS[0];
      const fb = FALLBACKS[vi] || FALLBACKS[0];
      vi++;
      try { const s = new WaveShader(el, cfg, fb); window.__duskyShaders = window.__duskyShaders || []; window.__duskyShaders.push(s); } catch (e) { console.error('shader init failed', e); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();