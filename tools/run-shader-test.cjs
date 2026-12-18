const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 400, height: 700 } });
  page.on('console', m => console.log('CONSOLE:', m.text().slice(0, 300)));
  await page.goto('file:///C:/Users/Leo/repos/dusky-clone/tools/shader-test.html');
  await page.waitForTimeout(1500);
  const s = await page.evaluate(() => window.__samples);
  console.log('SAMPLES:', JSON.stringify(s));
  await page.screenshot({ path: 'capture/dbg-shader-test.png' });
  await browser.close();
})();
