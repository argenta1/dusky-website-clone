// Capture the fully-rendered Dusky Framer page: HTML, CSS, asset URLs, screenshots.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const EXEC = 'C:\\Users\\Leo\\AppData\\Local\\ms-playwright\\chromium-1234\\chrome-win64\\chrome.exe';
const OUT = path.join(__dirname, '..', 'capture');
const URL = process.argv[2] || 'https://dusky.framer.media/';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();

  const assetUrls = new Set();
  page.on('response', (res) => {
    const ct = (res.headers()['content-type'] || '');
    const u = res.url();
    if (/image|font|video|audio|css|svg|webp|png|jpe?g|woff/i.test(ct) || /\.(png|jpe?g|webp|svg|woff2?|ttf|otf|mp4|webm|avif|gif|ico)(\?|$)/i.test(u)) {
      assetUrls.add(u);
    }
  });

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(2500);

  // Scroll through the whole page to trigger lazy loading + appear animations
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    const step = window.innerHeight * 0.75;
    for (let y = 0; y <= h + step; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 260));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 800));
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 500));
  });
  await page.waitForTimeout(1500);

  // Collect metadata from the live DOM
  const meta = await page.evaluate(() => {
    const abs = (u) => { try { return new URL(u, location.href).href; } catch { return u; } };
    const styles = [];
    for (const el of document.querySelectorAll('style')) styles.push({ kind: 'inline', text: el.textContent });
    const links = [];
    for (const el of document.querySelectorAll('link[rel="stylesheet"]')) links.push(abs(el.href));
    const imgs = [];
    for (const el of document.querySelectorAll('img')) {
      imgs.push({ src: el.currentSrc || el.src || '', srcset: el.srcset || '', alt: el.alt || '', cls: el.className || '' });
    }
    const bgImgs = [];
    for (const el of document.querySelectorAll('*')) {
      const bg = getComputedStyle(el).backgroundImage;
      if (bg && bg !== 'none' && bg.includes('url(')) bgImgs.push({ cls: (el.className && el.className.toString ? el.className.toString() : '') || el.tagName, bg });
    }
    const videos = [];
    for (const el of document.querySelectorAll('video, source')) {
      videos.push({ tag: el.tagName, src: el.src || el.currentSrc || '', poster: el.poster || '' });
    }
    const fonts = [];
    for (const el of document.querySelectorAll('link[as="font"], link[rel="preload"][href*="font"], link[href*="font"]')) fonts.push(abs(el.href));
    return {
      title: document.title,
      lang: document.documentElement.lang || '',
      html: document.documentElement.outerHTML,
      styles, links, imgs, bgImgs, videos, fonts,
      viewport: { w: innerWidth, h: innerHeight },
      pageHeight: document.documentElement.scrollHeight,
      bodyClasses: document.body.className,
      htmlClasses: document.documentElement.className,
      headExtras: Array.from(document.head.querySelectorAll('meta, link')).map((e) => e.outerHTML),
    };
  });

  fs.writeFileSync(path.join(OUT, 'page.html'), meta.html);
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ ...meta, html: undefined }, null, 1));
  fs.writeFileSync(path.join(OUT, 'asset-urls.txt'), Array.from(assetUrls).join('\n'));

  // Screenshots for QA comparison
  await page.screenshot({ path: path.join(OUT, 'shot-desktop-full.png'), fullPage: true });
  await page.screenshot({ path: path.join(OUT, 'shot-desktop-hero.png') });

  await ctx.close();
  await browser.close();
  console.log('captured', meta.pageHeight, 'px tall;', meta.imgs.length, 'imgs;', meta.links.length, 'css links;', assetUrls.size, 'asset urls');
})().catch((e) => { console.error(e); process.exit(1); });