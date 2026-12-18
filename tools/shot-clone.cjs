// Screenshot the local clone for pixel comparison
const { chromium } = require('playwright-core');
const path = require('path');

const EXE = 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const URL_BASE = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const PREFIX = process.argv[3] || 'clone';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu'] });

  const shots = [
    { name: `${PREFIX}-desktop`, w: 1440, h: 900 },
    { name: `${PREFIX}-tablet`, w: 1024, h: 768 },
    { name: `${PREFIX}-mobile`, w: 390, h: 844 },
  ];

  for (const s of shots) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text().slice(0, 200)); });
    await page.goto(URL_BASE, { waitUntil: 'networkidle', timeout: 30000 }).catch((e) => errors.push('GOTO: ' + e.message));
    await page.waitForTimeout(2500);
    // scroll through to trigger any lazy behavior + let shaders render
    await page.evaluate(async () => {
      const h = document.body.scrollHeight;
      for (let y = 0; y <= h; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1500);
    const height = await page.evaluate(() => document.body.scrollHeight);
    await page.screenshot({ path: path.join(__dirname, '..', 'capture', `${s.name}-full.png`), fullPage: true });
    console.log(`${s.name}: height=${height} errors=${errors.length}`);
    errors.slice(0, 10).forEach((e) => console.log('   ', e));
    await ctx.close();
  }

  await browser.close();
})();