const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('https://dusky.framer.media/', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.evaluate(async () => {
    const H = document.body.scrollHeight;
    for (let y = 0; y <= H; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const out = { total: 0, withCanvas: 0, canvasVisible: 0 };
    document.querySelectorAll('[data-framer-component-type="Shader"]').forEach(el => {
      out.total++;
      const cv = el.querySelector('canvas');
      if (cv) {
        out.withCanvas++;
        const cs = getComputedStyle(cv);
        const r = cv.getBoundingClientRect();
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.01) out.canvasVisible++;
      }
    });
    return out;
  });
  console.log('LIVE after scroll cycle:', JSON.stringify(info));
  await browser.close();
})();
