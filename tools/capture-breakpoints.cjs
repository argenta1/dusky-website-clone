// Capture DOM + computed styles per breakpoint; verify hidden-* rules; dump mobile nav.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const EXE = 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const OUT = path.join(__dirname, '..', 'capture');

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });

  for (const [name, w, h] of [['desktop', 1440, 900], ['tablet', 1024, 768], ['mobile', 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto('https://dusky.framer.media/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    // scroll through to trigger lazy
    await page.evaluate(async () => {
      const H = document.body.scrollHeight;
      for (let y = 0; y < H; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(800);

    const html = await page.content();
    fs.writeFileSync(path.join(OUT, `dom-${name}.html`), html);

    // Check hidden-* rules in live stylesheets
    const rules = await page.evaluate(() => {
      const found = [];
      for (const sheet of document.styleSheets) {
        try {
          const walk = (rl) => { for (const r of rl) { if (r.cssRules) walk(r.cssRules); const sel = r.selectorText || ''; if (/hidden-(me93wp|13ckfo4|1n57yfb|1wd45no|1uh675d|72rtr7)/.test(sel)) found.push(r.cssText.slice(0, 140)); } };
          walk(sheet.cssRules);
        } catch (e) {}
      }
      return found;
    });
    console.log(`[${name}] ${w}px html=${html.length}B hiddenRules=${rules.length}`);
    if (rules.length) console.log('   samples:', rules.slice(0, 6));

    // nav inventory
    const navs = await page.evaluate(() => Array.from(document.querySelectorAll('nav')).map(n => ({ cls: n.className.slice(0, 70), name: n.getAttribute('data-framer-name'), display: getComputedStyle(n).display })));
    console.log(`[${name}] navs:`, JSON.stringify(navs));
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });