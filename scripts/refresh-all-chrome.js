'use strict';

const fs = require('fs');
const path = require('path');
const { refreshInlinedChrome } = require('./lib/inline-chrome');

const ROOT = path.resolve(__dirname, '..');
const SKIP = new Set(['node_modules', '.git', 'partials', 'scripts', 'css', 'js', 'images', 'assets']);

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP.has(ent.name)) continue;
      walk(full, acc);
    } else if (ent.name.endsWith('.html')) acc.push(full);
  }
  return acc;
}

const files = walk(ROOT, []);
let n = 0;
for (const file of files) {
  const before = fs.readFileSync(file, 'utf8');
  if (!/id="partial-header"/.test(before)) continue;
  const after = refreshInlinedChrome(before);
  if (after !== before) {
    fs.writeFileSync(file, after, 'utf8');
    n++;
  }
}
console.log('Refreshed chrome in', n, 'of', files.length, 'HTML files');