// Pass 2: capture shader canvas contents, check animation, extract @font-face, grab mobile/tablet shots.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const EXEC = 'C:\\Users\\Leo\\AppData\\Local\\ms-playwright\\chromium-1234\\chrome-win64\\chrome.exe';
const OUT = path.join(__dirname, '..', 'capture');
const URL = 'https://dusky.framer.media/';

(async () => {
  fs.mkdirSync(path.join(OUT, 'shaders'), { recursive: true });
  const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });

  // ---- Desktop pass ----
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(2000);
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    for (let y = 0; y <= h; y += innerHeight * 0.75) { scrollTo(0, y); await new Promise(r => setTimeout(r, 200)); }
    scrollTo(0, 0); await new Promise(r => setTimeout(r, 400));
  });
  await page.waitForTimeout(1000);

  // Shader canvases: locate + capture each as PNG (twice, to detect animation)
  const shaderInfo = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('[data-framer-component-type="Shader"]'));
    return els.map((el, i) => {
      const r = el.getBoundingClientRect();
      const canv = el.querySelector('canvas');
      return {
        i, w: Math.round(r.width), h: Math.round(r.height),
        canvas: canv ? { cw: canv.width, ch: canv.height } : null,
        name: (el.closest('[data-framer-name]') || {}).getAttribute ? el.closest('[data-framer-name]').getAttribute('data-framer-name') : '',
      };
    });
  });
  console.log('shader elements:', JSON.stringify(shaderInfo));

  for (const s of shaderInfo) {
    const handle = await page.evaluateHandle((i) =>
      document.querySelectorAll('[data-framer-component-type="Shader"]')[i], s.i);
    const el = handle.asElement();
    if (!el) continue;
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    const f1 = path.join(OUT, 'shaders', `shader-${String(s.i).padStart(2, '0')}-a.png`);
    await el.screenshot({ path: f1 });
    await page.waitForTimeout(1200);
    const f2 = path.join(OUT, 'shaders', `shader-${String(s.i).padStart(2, '0')}-b.png`);
    await el.screenshot({ path: f2 });
  }

  // @font-face rules from all stylesheets (incl. constructed)
  const fontFaces = await page.evaluate(() => {
    const out = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSFontFaceRule) out.push(rule.cssText);
        }
      } catch (e) { out.push('ERR:' + (sheet.href || 'inline')); }
    }
    return out;
  });
  fs.writeFileSync(path.join(OUT, 'fontfaces.txt'), fontFaces.join('\n\n'));
  console.log('font-face rules:', fontFaces.length);

  // Font family usage on body/headings
  const fontUse = await page.evaluate(() => {
    const pick = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).fontFamily : null; };
    return { body: pick('body'), h1: pick('h1'), p: pick('p'), a: pick('a') };
  });
  console.log('font usage:', JSON.stringify(fontUse));

  await ctx.close();

  // ---- Mobile pass ----
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mpage = await mctx.newPage();
  await mpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mpage.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
  await mpage.waitForTimeout(2500);
  await mpage.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    for (let y = 0; y <= h; y += innerHeight * 0.75) { scrollTo(0, y); await new Promise(r => setTimeout(r, 200)); }
    scrollTo(0, 0); await new Promise(r => setTimeout(r, 400));
  });
  await mpage.waitForTimeout(800);
  await mpage.screenshot({ path: path.join(OUT, 'shot-mobile-full.png'), fullPage: true });
  const mHeight = await mpage.evaluate(() => document.documentElement.scrollHeight);
  console.log('mobile page height:', mHeight);
  await mctx.close();

  // ---- Tablet pass ----
  const tctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tpage = await tctx.newPage();
  await tpage.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await tpage.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
  await tpage.waitForTimeout(2000);
  await tpage.screenshot({ path: path.join(OUT, 'shot-tablet-full.png'), fullPage: true });
  await tctx.close();

  await browser.close();
  console.log('done');
})().catch((e) => { console.error(e); process.exit(1); });