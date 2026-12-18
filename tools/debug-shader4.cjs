// Clean isolate test: hide SSR wrapper + SSR canvas properly by identifying children
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  const struct = await page.evaluate(() => {
    const el = document.querySelector('[data-framer-component-type="Shader"]');
    return Array.from(el.children).map(ch => ({
      tag: ch.tagName,
      style: (ch.getAttribute('style') || '').slice(0, 120),
      hasCanvas: !!ch.querySelector('canvas'),
      bg: ch.style.backgroundImage ? 'yes' : 'no',
      cls: ch.className,
    }));
  });
  console.log(JSON.stringify(struct, null, 1));

  // (a) canvas only: hide SSR wrapper (div with inset:0 style, no bg image) and fallback
  await page.evaluate(() => {
    document.querySelectorAll('[data-framer-component-type="Shader"]').forEach(el => {
      Array.from(el.children).forEach(ch => {
        if (ch.tagName === 'DIV') {
          const st = ch.getAttribute('style') || '';
          if (st.includes('background-image')) ch.style.display = 'none';       // my fallback
          else if (st.includes('inset')) ch.style.display = 'none';              // SSR wrapper
        }
      });
    });
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'capture/dbg2-canvas-only.png', clip: { x: 380, y: 560, width: 560, height: 340 } });

  // (b) fallback only: show fallback, hide my canvas + SSR wrapper
  await page.evaluate(() => {
    document.querySelectorAll('[data-framer-component-type="Shader"]').forEach(el => {
      Array.from(el.children).forEach(ch => {
        if (ch.tagName === 'DIV') {
          const st = ch.getAttribute('style') || '';
          if (st.includes('background-image')) ch.style.display = '';
          else if (st.includes('inset')) ch.style.display = 'none';
        }
      });
      // hide MY canvas (the one with dusky inline style display:block)
      el.querySelectorAll('canvas').forEach(cv => {
        if ((cv.getAttribute('style') || '').includes('position:absolute')) cv.style.display = 'none';
        else cv.style.display = 'none'; // hide all canvases for fallback-only
      });
    });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'capture/dbg2-fallback-only.png', clip: { x: 380, y: 560, width: 560, height: 340 } });

  await browser.close();
  console.log('done');
})();