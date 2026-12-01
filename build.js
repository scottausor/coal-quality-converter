/* Inlines the sources and methodology into one shareable HTML file.
   If a logo file sits next to this script (logo.png, logo.jpg or logo.jpeg),
   it is embedded as the default spec sheet logo.
   Usage:  node build.js                                                     */
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
// strip the CommonJS export tails -- they throw in a browser
const strip = src => src.replace(/if \(typeof module !== 'undefined'\) \{[\s\S]*?\n\}/g, '')
  .replace(/if \(typeof module !== 'undefined'\) module\.exports = .*\n/g, '');

let html = read('template.html');
['style.css', 'params.js', 'specs.js', 'engine.js', 'pdf.js', 'report.js', 'ui.js'].forEach(f => {
  const marker = `/*<!--INJECT:${f}-->*/`;
  if (!html.includes(marker)) throw new Error('missing marker for ' + f);
  html = html.replace(marker, () => '\n' + strip(read(f)) + '\n');
});
html = html.replace('<!--METHODOLOGY-->', () => read('methodology.html'));

const logoFile = ['logo.png', 'logo.jpg', 'logo.jpeg'].find(f => fs.existsSync(path.join(dir, f)));
const mime = logoFile && (logoFile.endsWith('.png') ? 'image/png' : 'image/jpeg');
const logo = logoFile ? `data:${mime};base64,${fs.readFileSync(path.join(dir, logoFile)).toString('base64')}` : '';
html = html.replace('/*<!--DEFAULT_LOGO-->*/', () => `const DEFAULT_LOGO = ${logo ? JSON.stringify(logo) : 'null'};`);

const leftover = html.match(/<!--INJECT:[^>]+-->|<!--METHODOLOGY-->|<!--DEFAULT_LOGO-->/g);
if (leftover) { console.error('UNSUBSTITUTED: ' + leftover.join(', ')); process.exit(1); }
if (/module\.exports/.test(html)) { console.error('module.exports leaked into bundle'); process.exit(1); }
fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
console.log('built index.html  (' + (html.length / 1024).toFixed(1) + ' KB)' + (logoFile ? '  default logo: ' + logoFile : '  no default logo'));
