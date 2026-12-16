'use strict';

const fs = require('fs');
const path = require('path');
const { refreshInlinedChrome, decorateCardImages } = require('./lib/inline-chrome');

const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.cursor',
  '.github',
  'partials',
  'scripts',
  'css',
  'js',
  'images',
  'assets',
]);

const AFFILIATE_HOST = 'reffpa.com';
const EDITORIAL = 'editorial@php646main.com';

function walkHtml(dir, acc) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      walkHtml(full, acc);
    } else if (ent.name.endsWith('.html')) {
      acc.push(full);
    }
  }
  return acc;
}

function patchAffiliateRel(html) {
  return html.replace(
    /<a\b([^>]*href=["']https?:\/\/[^"']*reffpa\.com[^"']*["'][^>]*)>/gi,
    (tag, attrs) => {
      if (/\brel\s*=/i.test(attrs)) {
        if (/\bsponsored\b/i.test(attrs)) return tag;
        return tag.replace(/\brel\s*=\s*["']([^"']*)["']/i, (_, rel) => {
          const parts = rel.split(/\s+/).filter(Boolean);
          if (!parts.includes('sponsored')) parts.unshift('sponsored');
          return `rel="${parts.join(' ')}"`;
        });
      }
      return `<a${attrs} rel="sponsored noopener noreferrer">`;
    }
  );
}

function patchEditorialEmail(html) {
  return html
    .replace(/sparta4444@protonmail\.com/gi, EDITORIAL)
    .replace(/mailto:sparta4444@protonmail\.com/gi, `mailto:${EDITORIAL}`);
}

function fixTileImagePriority(html, isHome) {
  if (!isHome) return html;
  let n = 0;
  return html.replace(/<img\b([^>]*class="[^"]*")?([^>]*)>/gi, (full, cls, rest) => {
    const chunk = (cls || '') + rest;
    if (!/tile__img|game-card__image/i.test(full) && !/images\/(game-thumbs|live-casino)/i.test(full)) {
      return full;
    }
    let attrs = full.slice(4, -1);
    if (n === 0) {
      attrs = attrs.replace(/\sloading\s*=\s*["']lazy["']/gi, '');
      if (!/\bfetchpriority\s*=/i.test(attrs)) attrs += ' fetchpriority="high"';
      if (!/\bloading\s*=/i.test(attrs)) attrs += ' loading="eager"';
    } else {
      attrs = attrs.replace(/\sfetchpriority\s*=\s*["']high["']/gi, '');
      if (!/\bloading\s*=/i.test(attrs)) attrs += ' loading="lazy"';
    }
    n += 1;
    return `<img${attrs}>`;
  });
}

function ensureSitemapBlogHub() {
  const p = path.join(ROOT, 'sitemap.xml');
  let xml = fs.readFileSync(p, 'utf8');
  if (!xml.includes('https://ph646main.com/blog/')) {
    const block = `
    <url>
        <loc>https://ph646main.com/blog/</loc>
        <lastmod>2026-12-13</lastmod>
        <changefreq>daily</changefreq>
        <priority>0.7</priority>
    </url>`;
    xml = xml.replace(/<url>\s*<loc>https:\/\/ph646main\.com\/news\//, block + '\n    <url>\n        <loc>https://ph646main.com/news/');
  }
  xml = xml.replace(
    /<loc>https:\/\/ph646main\.com\/<\/loc>\s*<lastmod>[^<]*<\/lastmod>/,
    '<loc>https://ph646main.com/</loc>\n        <lastmod>2026-12-13</lastmod>'
  );
  fs.writeFileSync(p, xml, 'utf8');
  console.log('Updated sitemap.xml (homepage lastmod + blog hub if missing)');
}

function main() {
  const files = walkHtml(ROOT, []);
  let changed = 0;
  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    let html = fs.readFileSync(file, 'utf8');
    let next = html;
    next = patchEditorialEmail(next);
    next = patchAffiliateRel(next);
    if (/id="partial-header"/.test(next)) {
      next = refreshInlinedChrome(next);
    }
    next = decorateCardImages(next);
    if (rel === 'index.html') {
      next = fixTileImagePriority(next, true);
    }
    if (next !== html) {
      fs.writeFileSync(file, next, 'utf8');
      changed += 1;
    }
  }
  ensureSitemapBlogHub();
  console.log('seo-trust-audit: updated', changed, 'HTML file(s); scanned', files.length);
}

main();