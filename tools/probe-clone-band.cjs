const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  // scroll cycle like shot-clone
  await page.evaluate(async () => {
    const H = document.body.scrollHeight;
    for (let y = 0; y <= H; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const out = { shaders: [] };
    document.querySelectorAll('[data-framer-component-type="Shader"]').forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const absTop = Math.round(r.top + window.scrollY);
      if (absTop > 2300 && absTop < 3100) {
        const cv = el.querySelector('canvas');
        const fbDiv = Array.from(el.children).find(ch => ch.tagName === 'DIV' && (ch.getAttribute('style')||'').includes('background-image'));
        out.shaders.push({
          i, absTop, h: Math.round(r.height), w: Math.round(r.width),
          canvasOpacity: cv ? getComputedStyle(cv).opacity : 'none',
          canvasDisplay: cv ? getComputedStyle(cv).display : 'none',
          fbOpacity: fbDiv ? getComputedStyle(fbDiv).opacity : 'none',
          fbBg: fbDiv ? (fbDiv.style.backgroundImage || '').slice(0, 80) : 'none',
          parentDisplay: getComputedStyle(el.parentElement).display,
          elDisplay: getComputedStyle(el).display,
        });
      }
    });
    // also: any element with a purple-ish radial gradient background near that band?
    out.glowEls = [];
    document.querySelectorAll('div').forEach(el => {
      const st = el.getAttribute('style') || '';
      if (st.includes('radial-gradient') || st.includes('radial-gradient')) {
        const r = el.getBoundingClientRect();
        const absTop = r.top + window.scrollY;
        if (absTop > 2300 && absTop < 3100 && r.height > 50) {
          out.glowEls.push({ absTop: Math.round(absTop), h: Math.round(r.height), style: st.slice(0, 150) });
        }
      }
    });
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();
