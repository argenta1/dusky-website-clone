// Check: is the canvas actually drawing? Force a render and read back with correct uniform keys
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Leo/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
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
      out.ok = s.ok;
      out.progOk = gl.getProgramParameter(s.prog, gl.LINK_STATUS);
      out.uKeys = Object.keys(s.u || {});
      out.uTimeLoc = s.u.u_time;
      // force render now
      s.render(1.0);
      const px = new Uint8Array(4);
      const samples = [];
      for (const [fx, fy] of [[0.2,0.2],[0.5,0.5],[0.8,0.8],[0.5,0.15]]) {
        gl.readPixels(Math.floor(s.canvas.width*fx), Math.floor(s.canvas.height*fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        samples.push([px[0], px[1], px[2]]);
      }
      out.samplesAfterManualRender = samples;
      const gu = (loc) => { try { const v = gl.getUniform(s.prog, loc); return v === null ? 'NULL' : (v.length !== undefined ? Array.from(v).slice(0,4) : v); } catch(e) { return 'ERR:'+e.message; } };
      out.uniformValues = {
        seed: gu(s.u.u_seed),
        colors0: gu(s.u.u_colors),
        resolution: gu(s.u.u_resolution),
        time: gu(s.u.u_time),
      };
      out.locTypes = Object.fromEntries(Object.entries(s.u).map(([k,v]) => [k, v === null ? 'null' : typeof v]));
      out.glError = gl.getError();
    }
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();