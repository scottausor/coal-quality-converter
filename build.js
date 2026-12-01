/* Builds two self-contained pages from the sources:
     index.html  the converter (analysis on any basis -> ARB/ADB/DB spec sheet)
     spec.html   the spec builder (your own product specification, typed in)
   If a logo file sits next to this script (logo.png, logo.jpg or logo.jpeg),
   it is embedded in both as the default header logo.
   Usage:  node build.js                                                     */
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
// strip the CommonJS export tails -- they throw in a browser
const strip = src => src.replace(/if \(typeof module !== 'undefined'\) \{[\s\S]*?\n\}/g, '')
  .replace(/if \(typeof module !== 'undefined'\) module\.exports = .*\n/g, '');

const logoFile = ['logo.png', 'logo.jpg', 'logo.jpeg'].find(f => fs.existsSync(path.join(dir, f)));
const mime = logoFile && (logoFile.endsWith('.png') ? 'image/png' : 'image/jpeg');
const logo = logoFile ? `data:${mime};base64,${fs.readFileSync(path.join(dir, logoFile)).toString('base64')}` : '';

function page(template, files, out) {
  let html = read(template);
  files.forEach(f => {
    const marker = `/*<!--INJECT:${f}-->*/`;
    if (!html.includes(marker)) throw new Error(`${template}: missing marker for ${f}`);
    html = html.replace(marker, () => '\n' + strip(read(f)) + '\n');
  });
  if (html.includes('<!--METHODOLOGY-->')) html = html.replace('<!--METHODOLOGY-->', () => read('methodology.html'));
  html = html.replace('/*<!--DEFAULT_LOGO-->*/', () => `const DEFAULT_LOGO = ${logo ? JSON.stringify(logo) : 'null'};`);
  const leftover = html.match(/<!--INJECT:[^>]+-->|<!--METHODOLOGY-->|<!--DEFAULT_LOGO-->/g);
  if (leftover) { console.error(`${out} UNSUBSTITUTED: ` + leftover.join(', ')); process.exit(1); }
  if (/module\.exports/.test(html)) { console.error(`${out}: module.exports leaked into bundle`); process.exit(1); }
  fs.writeFileSync(path.join(dir, out), html, 'utf8');
  console.log(`built ${out.padEnd(11)} ${(html.length / 1024).toFixed(1)} KB`);
}

page('template.html', ['style.css', 'params.js', 'specs.js', 'engine.js', 'pdf.js', 'logo.js', 'report.js', 'ui.js'], 'index.html');
page('spec-template.html', ['style.css', 'pdf.js', 'logo.js', 'engine.js', 'report.js', 'fullspec.js', 'specreport.js', 'builder.js'], 'spec.html');
console.log(logoFile ? 'default logo: ' + logoFile : 'no default logo');
