// Debug v2: screenshot the first phone screen region + dump WebGL state
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  const info = await page.evaluate(() => {
    const shaders = Array.from(document.querySelectorAll('[data-framer-component-type="Shader"]'));
    const el = shaders[0];
    const canvas = el.querySelector('canvas');
    const gl = canvas.getContext('webgl2');
    const out = {
      canvasRect: canvas.getBoundingClientRect(),
      canvasWH: [canvas.width, canvas.height],
      glError: gl ? gl.getError() : 'no-gl',
      visible: getComputedStyle(canvas).opacity,
      fallbackOpacity: el.querySelector('div') ? getComputedStyle(el.querySelector('div')).opacity : null,
    };
    const insts = window.__duskyShaders || [];
    out.instCount = insts.length;
    if (insts.length) {
      const s = insts[0];
      out.inst = { ok: s.ok, hasGl: !!s.gl, intersecting: s.intersecting, canvasWH: [s.canvas.width, s.canvas.height], elWH: [s.el.clientWidth, s.el.clientHeight], hasProg: !!s.prog };
    }
    out.elWH = [el.clientWidth, el.clientHeight];
    out.elRect = el.getBoundingClientRect();
    out.elStyle = el.getAttribute('style');
    out.parentWH = [el.parentElement.clientWidth, el.parentElement.clientHeight];
    // try manual resize via dispatching ResizeObserver check
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  console.log("errors:", errors.slice(0, 5));

  // screenshot just the left phone area
  await page.screenshot({ path: 'capture/dbg-phone.png', clip: { x: 430, y: 520, width: 420, height: 420 } });
  await browser.close();
})();