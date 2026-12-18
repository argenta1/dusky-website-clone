// Debug: measure shader canvas pixels in clone vs expectations
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  const info = await page.evaluate(() => {
    const out = {};
    const shaders = Array.from(document.querySelectorAll('[data-framer-component-type="Shader"]'));
    out.count = shaders.length;
    const el = shaders[0];
    const canvas = el.querySelector('canvas');
    out.canvasSize = canvas ? [canvas.width, canvas.height] : null;
    // sample canvas pixels via 2d readback
    if (canvas) {
      const c2 = document.createElement('canvas');
      c2.width = canvas.width; c2.height = canvas.height;
      const ctx = c2.getContext('2d');
      ctx.drawImage(canvas, 0, 0);
      const samples = [];
      for (const [fx, fy] of [[0.2,0.2],[0.5,0.5],[0.8,0.8],[0.5,0.15]]) {
        const d = ctx.getImageData(Math.floor(canvas.width*fx), Math.floor(canvas.height*fy), 1, 1).data;
        samples.push([d[0], d[1], d[2]]);
      }
      out.canvasSamples = samples;
    }
    // container computed style
    const container = el.parentElement; // framer-...-container Glow
    const cs = getComputedStyle(container);
    out.containerStyle = { opacity: cs.opacity, mask: cs.mask || cs.webkitMask, position: cs.position };
    const shaderDiv = el;
    const cs2 = getComputedStyle(shaderDiv);
    out.shaderDivStyle = { opacity: cs2.opacity, overflow: cs2.overflow };
    // parent screen background
    const screen = container.closest('[data-framer-name="Screen — Insights"]');
    if (screen) out.screenBg = getComputedStyle(screen).backgroundColor;
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  // pixel-diff the hero band
  const { execSync } = require('child_process');

  await browser.close();
})();