// Build the static clone: transform captured SSR HTML into site/index.html
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ssr = fs.readFileSync(path.join(ROOT, 'capture', 'ssr-raw.html'), 'utf8');

// ---------- 1. Extract inline scripts ----------
const scriptRe = /<script([^>]*)>([\s\S]*?)<\/script>/g;
const scripts = [];
let m;
while ((m = scriptRe.exec(ssr)) !== null) {
  scripts.push({ attrs: m[1], body: m[2], full: m[0], start: m.index, end: m.index + m[0].length });
}
console.log('inline scripts found:', scripts.length);

const keepBodies = [];   // script bodies to re-emit (in order)
const keepAttrs = [];

for (const s of scripts) {
  const attrs = s.attrs;
  const body = s.body.trim();
  if (!body) {
    // external script tag (no body) — drop all of them (network-dependent)
    continue;
  }
  if (/data-framer-hydrate-v2/.test(attrs)) { continue; }          // hydration payload (React needs it)
  if (/src=/.test(attrs)) { continue; }                            // external modules
  if (/data-framer-page-optimized-at/.test(attrs)) { continue; }   // perf timing script
  if (body.includes('__framer__appearAnimationsContent')) {        // appear content JSON
    keepBodies.push(body); keepAttrs.push(attrs);
  } else if (body.includes('getActiveVariantHash') || body.includes('__framer__breakpoints')) {
    keepBodies.push(body); keepAttrs.push(attrs);                  // breakpoints/animator glue
  } else if (body.includes('var animator=') || (body.includes('animator') && body.length > 5000)) {
    keepBodies.push(body); keepAttrs.push(attrs);                  // the animator IIFE
  } else if (body.includes('animation.run') || body.includes('appear')) {
    keepBodies.push(body); keepAttrs.push(attrs);                  // appear runner
  } else if (body.length < 1500 && (body.includes('dataset.hydrated') || body.includes('framer_variant') || body.includes('process'))) {
    keepBodies.push(body); keepAttrs.push(attrs);                  // small self-contained helpers
  } else {
    console.log('  dropping script:', attrs.slice(0, 80), 'len', body.length);
  }
}
console.log('keeping scripts:', keepBodies.length);

// ---------- 2. Rewrite URLs ----------
let html = ssr;

// images -> local assets/img/<name>
const IMG_MAP = {
  ybqoSEZw9YwqZyx6ze3LKUaCXc: 'content-ybqo.png',
  MqtL7zJLzPxk32VdEYyTpKY5w: 'content-mqtL.png',
  RFKBk9wkYjicW9Acs9hZGDp6XQ: 'favicon-light.svg',
  UciEP4fl0nmrpGzFKdgEpcpf4: 'favicon-dark.svg',
  zOQancbqEOIr4PUPQpiAnuB6j4: 'apple-touch-icon.jpg',
  kLpY7HfNqJUqC9fjxPaA0WH9NY: 'og-image.jpg',
};
html = html.replace(/https:\/\/framerusercontent\.com\/images\/([A-Za-z0-9]+)\.(?:png|jpe?g|webp|svg|gif)(?:\?[^"'\s)`]*)?/g,
  (full, name) => IMG_MAP[name] ? `assets/img/${IMG_MAP[name]}` : full);

// fonts: gstatic + framerusercontent/assets -> assets/fonts/<basename>
html = html.replace(/url\("https:\/\/fonts\.gstatic\.com\/[^"]*?\/([^/"']+\.woff2?)"\)/g, 'url("assets/fonts/$1")');
html = html.replace(/url\("https:\/\/framerusercontent\.com\/assets\/([^/"']+\.woff2?)"\)/g, 'url("assets/fonts/$1")');

// events.framer.com script -> drop
html = html.replace(/<script[^>]*events\.framer\.com[^>]*><\/script>/g, '');
// script_main.mjs + modulepreload -> drop
html = html.replace(/<script[^>]*script_main[^>]*><\/script>/g, '');
html = html.replace(/<link[^>]*script_main[^>]*>/g, '');

// ---------- 3. Make appear-animated elements visible without JS ----------
// SSR emits style="will-change:transform;opacity:0;transform:translateY(24px)" etc.
// Replace the hidden initial state with the final visible state.
// FAQ answers must STAY hidden (faq.js toggles them) -> protect them first.
// framer-1nowjfc (14x12 blurred decorative icon) stays hidden on the live site too -> protect.
const ANSWER_OPEN = '/*__ANSWER_HIDDEN__*/';
const PROTECT_OPEN = '/*__PROTECTED__*/';
let answerCount = 0;
html = html.replace(/(<div[^>]*data-framer-name="Answer"[^>]*style=")([^"]*)"/g, (full, pre, style) => {
  answerCount++;
  return pre + style + ANSWER_OPEN + '"';
});
console.log('FAQ answers protected:', answerCount);
html = html.replace(/(<div class="framer-1nowjfc" style=")([^"]*)"/g, (full, pre, style) => {
  return pre + style + PROTECT_OPEN + '"';
});
// "Get template" badge text stays blur(3px)+opacity:0 on the live site (hover-reveal) -> protect
html = html.replace(/(<div class="framer-99nbuv" data-framer-component-type="RichTextContainer" style=")([^"]*)"/g, (full, pre, style) => {
  return pre + style + PROTECT_OPEN + '"';
});

let visCount = 0;
html = html.replace(/style="([^"]*opacity:\s*0(?:\.\d+)?\s*;[^"]*)"/g, (full, style) => {
  if (style.includes(ANSWER_OPEN) || style.includes(PROTECT_OPEN)) return full;
  visCount++;
  return `style="${style.replace(/opacity:\s*0(?:\.\d+)?\s*;?/g, 'opacity:1;').replace(/transform:\s*translateY\([^)]*\)\s*;?/g, 'transform:none;').replace(/filter:\s*blur\(\d+px\)\s*;?/g, '').replace(/-webkit-filter:\s*blur\(\d+px\)\s*;?/g, '')}"`;
});
console.log('appear-style elements normalized:', visCount);

// The hero appear-animation container starts at opacity:0.001 + translateY(10px);
// the animator re-applies its own start values when JS runs, so safe to show statically.
html = html.replace(
  /(<div class="framer-44lcu2-container" data-framer-appear-id="44lcu2" style=")opacity:0\.001;transform:translateY\(10px\)(")/,
  '$1opacity:1;transform:none$2');

// ---------- 3b. Odometer counters: SSR renders all tracks at -0% (showing "0").
// Apply the final values captured from the hydrated DOM (in document order).
const FINAL_TRACK_TRANSFORMS = ['-55%', '-60%', '-70%', '-95%', '-55%', '-90%'];
let trackIdx = 0;
let nTracks = 0;
html = html.replace(
  /<span style="display:flex;flex-direction:column;transform:translateY\(-0%\);transition:transform 1\.2s cubic-bezier\(0\.22, 1, 0\.36, 1\)(?: 0(?:\.18)?s)?">/g,
  (full) => {
    const final = FINAL_TRACK_TRANSFORMS[trackIdx++];
    nTracks++;
    return final ? full.replace('translateY(-0%)', `translateY(${final})`) : full;
  });
console.log('odometer tracks finalized:', nTracks);

// strip the placeholder markers (keep the styles as-is)
html = html.split(ANSWER_OPEN).join('').split(PROTECT_OPEN).join('');

// ---------- 4. Remove network-dependent modulepreloads ----------
html = html.replace(/<link[^>]*rel="modulepreload"[^>]*>/g, '');
html = html.replace(/<link[^>]*rel="preload"[^>]*searchIndex[^>]*>/g, '');
// preconnects to dead hosts are harmless; keep fonts.gstatic preconnect (fonts are local now, drop it too)
html = html.replace(/<link[^>]*preconnect[^>]*>/g, '');

// ---------- 5. Add clone JS (kept inline scripts remain in their original positions) ----------
// ---------- 5a. Framer "Made in Framer" badge (injected at runtime by the live site) ----------
const badgeCss = fs.readFileSync(path.join(ROOT, 'tools', 'badge-css-final.txt'), 'utf8');
const badgeMarkup = fs.readFileSync(path.join(ROOT, 'tools', 'badge-markup.html'), 'utf8');
const badgeInject = `<style>\n${badgeCss}\n</style>\n${badgeMarkup}\n`;
html = html.replace(/<\/body>/, badgeInject + '<script src="shader.js"><\/script>\n<script src="faq.js"><\/script>' + '\n</body>');

fs.mkdirSync(path.join(ROOT, 'site'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'site', 'index.html'), html);
console.log('site/index.html written, size', html.length);