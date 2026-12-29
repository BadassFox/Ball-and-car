// Bundles the app or the speed check into one HTML file, for a private preview. Usage: node tools/preview.mjs app|speed out.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const [, , what, out] = process.argv;
const js = async (entry) => (await build({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', write: false, legalComments: 'inline', target: 'es2022' })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = readFileSync('docs/style.css', 'utf8');
const page = (title, about, body, code, extra = '') => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="claude:search" content="${about}"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><style>${css}${extra}</style></head><body>${body}<script type="module">${code}</script></body></html>`;
writeFileSync(out, what === 'speed'
  ? page('Ball speed check', 'Pours colored 3D balls for about a minute and reports how many the device can draw smoothly.', '<main id="app"></main><div id="card"><p id="msg">This pours balls for about a minute to see how many this device can handle. Keep this page open until it finishes.</p><button id="go">Start</button></div>', await js('tools/speed.js'), '#card{position:fixed;left:16px;right:16px;top:16px;padding:16px;border-radius:16px;background:#fffffff0;box-shadow:0 2px 12px #0002;text-align:center;font-size:18px}#card p{margin:0}#go{margin-top:12px;font:700 20px system-ui;padding:14px 40px;border:0;border-radius:14px;background:#1f7cf2;color:#fff}#go[hidden]{display:none}')
  : page('Ball and Car', 'A tap-and-learn 3D game for toddlers with balls, vehicles, bowling animals and a number train, in English and Korean.', readFileSync('docs/index.html', 'utf8').match(/<body>([\s\S]*?)<script/)[1], await js('docs/js/main.js')));
