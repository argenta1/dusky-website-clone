const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  const url = process.argv[2] || 'http://127.0.0.1:8765/index.html';
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);

  const state = async () => page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('[data-framer-name="FAQ Item"]'));
    return items.slice(0, 3).map(el => {
      const root = el.querySelector('[name="FAQ Item"]');
      const ans = el.querySelector('[data-framer-name="Answer"]');
      return {
        variant: root ? root.className.split(' ').filter(c => c.startsWith('framer-v-')).join(',') : '?',
        rootName: root ? root.getAttribute('data-framer-name') : '?',
        rootH: root ? Math.round(root.getBoundingClientRect().height) : -1,
        ansOpacity: ans ? getComputedStyle(ans).opacity : '?',
        iconHref: (el.querySelector('svg use') || {}).getAttribute ? el.querySelector('svg use').getAttribute('href') : '?',
      };
    });
  });

  console.log('BEFORE:', JSON.stringify(await state()));
  // click the first FAQ question
  const clicked = await page.evaluate(() => {
    const q = Array.from(document.querySelectorAll('h3, [data-framer-name*="Question"], p, div'))
      .find(el => el.textContent.trim() === 'Is Dusky really free to start?');
    if (!q) return 'not-found';
    const target = q.closest('[class*="framer-ucjsgo"]') || q;
    target.scrollIntoView({ block: 'center' });
    return 'found';
  });
  console.log('click target:', clicked);
  await page.waitForTimeout(400);
  // click at its center
  const box = await page.evaluate(() => {
    const q = Array.from(document.querySelectorAll('h3, p, div'))
      .find(el => el.textContent.trim() === 'Is Dusky really free to start?');
    if (!q) return null;
    const r = q.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  if (box) await page.mouse.click(box.x, box.y);
  await page.waitForTimeout(800);
  console.log('AFTER CLICK:', JSON.stringify(await state()));
  // check answer visibility
  const ans = await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('[data-framer-name="Answer"]'));
    return a.slice(0, 3).map(el => ({ op: getComputedStyle(el).opacity, h: el.getBoundingClientRect().height }));
  });
  console.log('answers:', JSON.stringify(ans));
  console.log('errors:', errs.length, errs.slice(0, 3));
  await browser.close();
})();
