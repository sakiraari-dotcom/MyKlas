// Jana ikon aplikasi (PNG) daripada logo SVG.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
(async () => {
  const svg = fs.readFileSync(path.join(__dirname, '..', 'src/renderer/assets/logo-dark.svg'), 'utf8');
  const b = await chromium.launch();
  for (const [name, size, bg, pad] of [['icon.png', 512, '#141414', 0.14], ['tray.png', 32, 'transparent', 0.02]]) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const inner = Math.round(size * (1 - pad * 2));
    await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;background:${bg};border-radius:${bg === 'transparent' ? 0 : size * 0.2}px;display:flex;align-items:center;justify-content:center">${svg.replace('width="120" height="100"', `width="${inner}" height="${Math.round(inner * 100 / 120)}"`)}</div></body></html>`);
    await p.screenshot({ path: path.join(__dirname, '..', 'build', name), omitBackground: true });
  }
  await b.close();
})();
