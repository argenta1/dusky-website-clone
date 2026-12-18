// Inspect live site responsive behavior at mobile width
const { chromium } = require('playwright-core');
const EXE = 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('https://dusky.framer.media/', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2500);

  const info = await page.evaluate(() => {
    const out = {};
    const navs = Array.from(document.querySelectorAll('nav'));
    out.navCount = navs.length;
    out.navs = navs.map(n => {
      const cs = getComputedStyle(n);
      const r = n.getBoundingClientRect();
      return { cls: n.className.slice(0, 90), display: cs.display, vis: cs.visibility, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], name: n.getAttribute('data-framer-name') };
    });
    // any element containing "Download" text near top
    const els = Array.from(document.querySelectorAll('a,button')).filter(e => {
      const r = e.getBoundingClientRect();
      return r.top < 200 && r.height > 0 && /download/i.test(e.textContent || '');
    }).map(e => ({ tag: e.tagName, text: e.textContent.trim().slice(0, 30), cls: (e.className || '').slice(0, 80), rect: (() => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })() }));
    out.downloadEls = els;
    // headers
    out.headers = Array.from(document.querySelectorAll('header')).map(h => ({ cls: h.className.slice(0, 90), name: h.getAttribute('data-framer-name'), display: getComputedStyle(h).display }));
    // check for rules mentioning hidden-me93wp in any stylesheet (including injected)
    let ruleCount = 0; const samples = [];
    for (const sheet of document.styleSheets) {
      try {
        const walk = (rules) => { for (const r of rules) { if (r.cssRules) walk(r.cssRules); if ((r.selectorText || '').includes('hidden-me93wp')) { ruleCount++; if (samples.length < 5) samples.push(r.cssText.slice(0, 160)); } } };
        walk(sheet.cssRules);
      } catch (e) {}
    }
    out.hiddenRules = { ruleCount, samples };
    return out;
  });
  console.log(JSON.stringify(info, null, 1));

  // screenshot the top of the mobile page
  await page.screenshot({ path: 'capture/live-mobile-top.png', clip: { x: 0, y: 0, width: 390, height: 500 } });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });