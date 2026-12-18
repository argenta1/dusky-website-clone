// Download all assets: content images, favicons, shader fallbacks, fonts. Rewrite font-face URLs to local.
const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, 'site', 'assets');

function fetch(url, dest) {
  return new Promise((resolve, reject) => {
    const get = (u, redirects) => {
      https.get(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/141.0.0.0', 'Accept': '*/*' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          if (redirects > 5) return reject(new Error('too many redirects ' + u));
          return get(res.headers.location, redirects + 1);
        }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error(res.statusCode + ' ' + u)); }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => { fs.writeFileSync(dest, Buffer.concat(chunks)); resolve(Buffer.concat(chunks).length); });
      }).on('error', reject);
    };
    get(url, 0);
  });
}

async function main() {
  fs.mkdirSync(path.join(ASSETS, 'img'), { recursive: true });
  fs.mkdirSync(path.join(ASSETS, 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(ASSETS, 'shaders'), { recursive: true });

  const shaderMap = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'shader-fallbacks.json'), 'utf8'));
  const jobs = []; // [url, dest]

  // Shader fallback images (base + overrides)
  for (const [name, m] of Object.entries(shaderMap)) {
    if (m.base) jobs.push([m.base, path.join(ASSETS, 'shaders', `${name}-base.png`)]);
    for (const [k, u] of Object.entries(m.overrides || {})) jobs.push([u, path.join(ASSETS, 'shaders', `${name}-${k}.png`)]);
  }

  // Content images + favicons + og
  const fixed = [
    ['https://framerusercontent.com/images/ybqoSEZw9YwqZyx6ze3LKUaCXc.png?width=1504&height=704', 'content-ybqo.png'],
    ['https://framerusercontent.com/images/MqtL7zJLzPxk32VdEYyTpKY5w.png?width=256&height=192', 'content-mqtL.png'],
    ['https://framerusercontent.com/images/RFKBk9wkYjicW9Acs9hZGDp6XQ.svg', 'favicon-light.svg'],
    ['https://framerusercontent.com/images/UciEP4fl0nmrpGzFKdgEpcpf4.svg', 'favicon-dark.svg'],
    ['https://framerusercontent.com/images/zOQancbqEOIr4PUPQpiAnuB6j4.jpg', 'apple-touch-icon.jpg'],
    ['https://framerusercontent.com/images/kLpY7HfNqJUqC9fjxPaA0WH9NY.jpg', 'og-image.jpg'],
  ];
  for (const [u, f] of fixed) jobs.push([u, path.join(ASSETS, 'img', f)]);

  // Fonts: parse @font-face rules, download each woff2
  const ff = fs.readFileSync(path.join(ROOT, 'capture', 'fontfaces.txt'), 'utf8');
  const urlRe = /src:\s*url\("([^"]+)"\)/g;
  const seen = new Map();
  let m2;
  while ((m2 = urlRe.exec(ff))) {
    const u = m2[1];
    if (seen.has(u)) continue;
    const fname = u.split('/').pop();
    seen.set(u, fname);
    jobs.push([u, path.join(ASSETS, 'fonts', fname)]);
  }

  let ok = 0, fail = 0;
  for (const [u, dest] of jobs) {
    try {
      const n = await fetch(u, dest);
      ok++;
      if (ok % 10 === 0) console.log(ok, 'downloaded');
    } catch (e) {
      fail++;
      console.log('FAIL', u.slice(0, 100), e.message);
    }
  }
  console.log(`done: ${ok} ok, ${fail} fail, ${jobs.length} total`);

  // Write rewritten font-face CSS with local paths
  let css = ff;
  for (const [u, fname] of seen) css = css.split(u).join(`assets/fonts/${fname}`);
  fs.writeFileSync(path.join(ROOT, 'site', 'fonts.css'), css);
  console.log('fonts.css written with', seen.size, 'local font refs');
}

main().catch((e) => { console.error(e); process.exit(1); });