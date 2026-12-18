// Isolate: screenshot phone region with (a) fallback hidden, (b) canvas hidden
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  // (a) hide all fallback layers -> only canvas
  await page.evaluate(() => {
    document.querySelectorAll('[data-framer-component-type="Shader"]').forEach(el => {
      const fb = el.firstElementChild;
      if (fb && fb.tagName === 'DIV' && fb.style.backgroundImage) fb.style.display = 'none';
      // hide SSR canvas wrapper (first child div that is NOT my fallback)
      Array.from(el.children).forEach(ch => {
        if (ch !== fb && ch.tagName === 'DIV') ch.style.display = 'none';
      });
    });
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'capture/dbg-canvas-only.png', clip: { x: 380, y: 560, width: 560, height: 340 } });

  // (b) show fallback, hide canvas
  await page.evaluate(() => {
    document.querySelectorAll('[data-framer-component-type="Shader"]').forEach(el => {
      const fb = el.firstElementChild;
      if (fb && fb.tagName === 'DIV' && fb.style.backgroundImage) fb.style.display = '';
      Array.from(el.children).forEach(ch => {
        if (ch !== fb && ch.tagName === 'DIV') ch.style.display = '';
      });
      const cv = el.querySelector('canvas');
      if (cv) cv.style.display = 'none';
    });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'capture/dbg-fallback-only.png', clip: { x: 380, y: 560, width: 560, height: 340 } });

  await browser.close();
  console.log('done');
})();