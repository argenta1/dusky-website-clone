const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(process.argv[2] || 'http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const info = await page.evaluate((y) => {
    const out = { bandY: y, shaders: [], glowContainers: [] };
    document.querySelectorAll('[data-framer-component-type="Shader"]').forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const absTop = r.top + window.scrollY;
      const absBot = absTop + r.height;
      if (absBot > y - 120 && absTop < y + 120) {
        const gl = el.closest('[data-framer-name="Glow"]');
        const gr = gl ? gl.getBoundingClientRect() : null;
        out.shaders.push({
          i, absTop: Math.round(absTop), absBot: Math.round(absBot),
          w: Math.round(r.width), h: Math.round(r.height),
          glowTop: gr ? Math.round(gr.top + window.scrollY) : null,
          glowH: gr ? Math.round(gr.height) : null,
          hasCanvas: !!el.querySelector('canvas'),
          canvasOpacity: el.querySelector('canvas') ? getComputedStyle(el.querySelector('canvas')).opacity : null,
        });
      }
    });
    return out;
  }, parseInt(process.argv[3] || '2580', 10));
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();
