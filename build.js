/* Inlines style/params/engine/pdf/report/ui + methodology into one shareable HTML file.
   Usage:  node build.js                                                     */
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
// strip the CommonJS export tails -- they throw in a browser
const strip = src => src.replace(/if \(typeof module !== 'undefined'\) \{[\s\S]*?\n\}/g, '')
  .replace(/if \(typeof module !== 'undefined'\) module\.exports = .*\n/g, '');

let html = read('template.html');
['style.css', 'params.js', 'engine.js', 'pdf.js', 'report.js', 'ui.js'].forEach(f => {
  const marker = `/*<!--INJECT:${f}-->*/`;
  if (!html.includes(marker)) throw new Error('missing marker for ' + f);
  html = html.replace(marker, () => '\n' + strip(read(f)) + '\n');
});
html = html.replace('<!--METHODOLOGY-->', () => read('methodology.html'));

const leftover = html.match(/<!--INJECT:[^>]+-->|<!--METHODOLOGY-->/g);
if (leftover) { console.error('UNSUBSTITUTED: ' + leftover.join(', ')); process.exit(1); }
if (/module\.exports/.test(html)) { console.error('module.exports leaked into bundle'); process.exit(1); }
fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
console.log('built index.html  (' + (html.length / 1024).toFixed(1) + ' KB)');
