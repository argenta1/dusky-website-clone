// Inject preserveDrawingBuffer into clone's shader.js, then read back my canvas pixels
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // intercept shader.js and add preserveDrawingBuffer
  await page.route('**/shader.js', async route => {
    const res = await route.fetch();
    let body = await res.text();
    body = body.replace('preserveDrawingBuffer: false', 'preserveDrawingBuffer: true');
    route.fulfill({ response: res, body, headers: { ...res.headers(), 'content-type': 'application/javascript' } });
  });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  const info = await page.evaluate(() => {
    const insts = window.__duskyShaders || [];
    const out = { instCount: insts.length };
    if (insts.length) {
      const s = insts[0];
      const gl = s.gl;
      const px = new Uint8Array(4);
      const samples = [];
      for (const [fx, fy] of [[0.2,0.2],[0.5,0.5],[0.8,0.8],[0.5,0.15]]) {
        gl.readPixels(Math.floor(s.canvas.width*fx), Math.floor(s.canvas.height*fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        samples.push([px[0], px[1], px[2]]);
      }
      out.samples = samples;
      out.canvasWH = [s.canvas.width, s.canvas.height];
      out.uniforms = {
        time: s.u.time ? gl.getUniform(s.prog, s.u.time) : null,
        seed: s.u.seed ? gl.getUniform(s.prog, s.u.seed) : null,
        resolution: s.u.resolution ? Array.from(gl.getUniform(s.prog, s.u.resolution)) : null,
        colors: s.u.colors ? Array.from(gl.getUniform(s.prog, s.u.colors)).slice(0, 8) : null,
        colorsLength: s.u.colorsLength ? gl.getUniform(s.prog, s.u.colorsLength) : null,
        waveSpeed: s.u.waveSpeed ? gl.getUniform(s.prog, s.u.waveSpeed) : null,
      };
      out.intersecting = s.intersecting;
    }
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();