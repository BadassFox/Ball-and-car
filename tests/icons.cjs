const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => { const { ball, car } = await import('../docs/js/art.js'); const b = await chromium.launch(); const p = await b.newPage();
for (const [f, s, k] of [['icon-192', 192, 0.86], ['icon-512', 512, 0.86], ['icon-maskable', 512, 0.66]]) { await p.setViewportSize({ width: s, height: s });
await p.setContent(`<body style="margin:0;height:100vh;background:linear-gradient(#7fd3ff 68%,#5b657c 68%);display:grid;place-items:center"><div style="position:relative;width:${k * 100}vw"><div style="width:42%;margin:0 auto -9%">${ball('red')}</div>${car('blue')}</div>`);
await p.screenshot({ path: `docs/icons/${f}.png` }); } await b.close(); })();
