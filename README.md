# Dusky Website Clone

Pixel-by-pixel local clone of **https://dusky.framer.media/** (Framer site, "Dusky — The calm
way to own your day"). Cloned 2026-12-17 from the hydrated live DOM + raw SSR markup.

## Run it

```bash
cd site
python -m http.server 8765 --bind 127.0.0.1
```

Then open **http://127.0.0.1:8765** in a browser.

(Serving over HTTP rather than file:// is required — the WebGL shaders and assets rely on it.)

## Parity results (verified)

| Breakpoint | Page height (live = clone) | Mean pixel diff | JS errors |
|---|---|---|---|
| Desktop 1440px | 6550px | 0.47 | 0 |
| Tablet 1024px  | 8215px | 0.36 | 0 |
| Mobile 390px   | 8798px | 0.54 | 0 |

Residual ~1% differing pixels are the animated WebGL shader glows (phase differs between the
two capture runs) and text antialiasing.

## Folder contents

- `site/` — **the clone itself**. `index.html` (self-contained, inline CSS), `shader.js`
  (WebGL2 Wave Gradient port, 15 Glow instances), `faq.js` (accordion replica),
  `assets/` (images, fonts, shader fallback PNGs).
- `capture/` — live vs clone full-page screenshots at all 3 breakpoints (`live-*-full.png`,
  `clone-*-full.png`), comparison crops (`cmp*.png`), debug shots, and captured site
  references (`ssr-raw.html`, `page.html`, `dom-*.html`).
- `tools/` — capture/debug/verification scripts (Playwright):
  - `shot-clone.cjs <url> <prefix>` — screenshots the clone at 3 breakpoints + error count
  - `capture-breakpoints.cjs` — captures the live site's DOM at 3 breakpoints
  - `build-clone.cjs` — rebuilds `site/index.html` from captured SSR markup
  - `test-faq.cjs <url>` — clicks the first FAQ item and dumps open/close state
  - `debug-shader*.cjs`, `probe-*.cjs` — shader diagnostics
- `build/`, `node_modules/`, `package.json` — tooling dependencies (playwright-core).

## Key technical notes

- Framer "Shader" (Glow) components are WebGL2 canvases. The clone replicates Framer's
  progressive mounting: canvas renders only while the element intersects the viewport;
  off-screen, the shader div is empty (flat tile background shows through) — matching the
  live hydrated DOM exactly.
- Chrome kills WebGL contexts beyond ~16/page; the SSR markup has 24 shader divs
  (responsive duplicates), so hidden-variant shaders are skipped at init and
  context-lost/restored events are handled.
- The FAQ accordion toggles Framer variant classes (`framer-v-53nd30` closed ↔
  `framer-v-17qmyvw` open), swaps the Answer opacity, and swaps the plus/minus icon —
  verified behaviorally identical to the live site.
- The "Made in Framer" badge is runtime-injected on the live site; it is statically
  injected here (markup + resolved CSS) for parity.