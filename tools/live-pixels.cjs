// Dump canvas pixels from LIVE page hero shader (with preserveDrawingBuffer instrumentation)
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('https://dusky.framer.media/', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(4000);

  const info = await page.evaluate(() => {
    const shaders = Array.from(document.querySelectorAll('[data-framer-component-type="Shader"]'));
    const out = { count: shaders.length };
    const el = shaders[0];
    const cv = el.querySelector('canvas');
    out.canvasWH = cv ? [cv.width, cv.height] : null;
    out.canvasStyle = cv ? cv.getAttribute('style') : null;
    // readback via 2d (works if preserveDrawingBuffer OR same-frame; try anyway)
    if (cv) {
      const c2 = document.createElement('canvas');
      c2.width = cv.width; c2.height = cv.height;
      const ctx = c2.getContext('2d');
      ctx.drawImage(cv, 0, 0);
      const samples = [];
      for (const [fx, fy] of [[0.2,0.2],[0.5,0.5],[0.8,0.8],[0.5,0.15],[0.3,0.7]]) {
        const d = ctx.getImageData(Math.floor(cv.width*fx), Math.floor(cv.height*fy), 1, 1).data;
        samples.push([d[0], d[1], d[2], d[3]]);
      }
      out.samples = samples;
    }
    // container style
    const cont = el.closest('[data-framer-name="Glow"]') || el.parentElement;
    const cs = getComputedStyle(cont);
    out.contOpacity = cs.opacity;
    out.contMask = (cs.mask || cs.webkitMask || '').slice(0, 120);
    // is there a blur wrapper?
    let p = el.parentElement; const chain = [];
    while (p && chain.length < 6) {
      const pcs = getComputedStyle(p);
      chain.push({ cls: (p.className || '').toString().slice(0, 40), filter: pcs.filter, opacity: pcs.opacity, mixBlend: pcs.mixBlendMode });
      p = p.parentElement;
    }
    out.chain = chain;
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();