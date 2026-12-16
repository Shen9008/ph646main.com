'use strict';

const fs = require('fs');
const path = require('path');
const { injectInternalLinks } = require('./lib/inject-internal-links.js');
const {
  buildContentHubSectionHtml,
  buildEeatNavHtml,
  buildRelatedPostsHtml,
  injectTrustCitations,
} = require('./lib/site-link-hub.js');

const ROOT = path.resolve(__dirname, '..');
const BLOGS_JSON = path.join(ROOT, 'assets/data/blogs.json');

const MONEY_PAGES = [
  'slots',
  'live-casino',
  'sports-betting',
  'promotions',
  'table-games',
  'help-center',
  'about-us',
  'responsible-gambling',
  'terms-conditions',
];

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'partials',
  'scripts',
  'css',
  'js',
  'images',
  'assets',
]);

const EEAT_MARKER = 'article-trust-nav';
const CONTENT_HUB_MARKER = 'content-hub';
const STRIP_BLOG_LINKS_RE = /<a href="\/(?:blog|news)\/[^"]+\/"[^>]*>([^<]+)<\/a>/g;
const STRIP_MONEY_INLINE_RE = /<a href="\/(?:slots|live-casino|sports-betting|promotions|table-games|help-center|responsible-gambling|about-us|news\/deposit-methods-australia-casino|)\/"[^>]*title="[^"]*"[^>]*>([^<]+)<\/a>/g;

function walkHtml(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      walkHtml(full, acc);
    } else if (ent.name.endsWith('.html')) acc.push(full);
  }
  return acc;
}

function loadBlogs() {
  return JSON.parse(fs.readFileSync(BLOGS_JSON, 'utf8'));
}

function blogsBySlug(blogs) {
  const map = {};
  for (const b of blogs) map[b.slug] = b;
  return map;
}

function stripAutoLinks(html) {
  return html.replace(STRIP_BLOG_LINKS_RE, '$1').replace(STRIP_MONEY_INLINE_RE, '$1');
}

function patchBlogArticle(filePath, blogs, blogsMap, force) {
  let html = fs.readFileSync(filePath, 'utf8');
  const slug = path.basename(path.dirname(filePath));
  const entry = blogsMap[slug];
  if (!entry) return { status: 'skip', reason: 'no blogs.json entry' };

  const proseRe =
    /<div class="article-prose(?: [^"]*)?">\s*([\s\S]*?)\s*<\/div>\s*\n\s*(?:<nav class="article-trust-nav"|<section class="blog-post-page__cta)/m;
  const match = html.match(proseRe);
  if (!match) return { status: 'skip', reason: 'no article-prose' };

  let inner = match[1];
  if (force) inner = stripAutoLinks(inner);
  inner = injectTrustCitations(inner);
  const linked = injectInternalLinks(inner, blogs, slug, {
    relatedSlugs: new Set(entry.related_posts || []),
    maxPostLinks: 10,
    maxMoneyLinks: 5,
  });
  if (match[1] !== linked) {
    html = html.replace(match[1], linked);
  }

  if (!html.includes(EEAT_MARKER)) {
    const eeat = buildEeatNavHtml();
    html = html.replace(
      /<\/div>\s*\n\s*<section class="blog-post-page__cta\b/,
      `</div>\n\n${eeat}\n\n          <section class="blog-post-page__cta`
    );
  } else {
    html = html.replace(
      /<nav class="article-trust-nav"[\s\S]*?<\/nav>/,
      buildEeatNavHtml().trim()
    );
  }

  const relatedHtml = buildRelatedPostsHtml(
    entry.related_posts || [],
    blogsMap,
    slug
  );
  html = html.replace(
    /<section class="blog-related[\s\S]*?<\/section>/,
    `<section class="blog-related blog-post-page__related" id="related-posts" aria-labelledby="related-heading">
            <h2 id="related-heading" class="section__title blog-related__title">Related guides</h2>
            ${relatedHtml}
          </section>`
  );

  fs.writeFileSync(filePath, html, 'utf8');
  return { status: 'updated' };
}

function patchNewsArticle(filePath, blogs, blogsMap, force) {
  let html = fs.readFileSync(filePath, 'utf8');
  if (!html.includes('blog-article__content')) {
    return { status: 'skip', reason: 'not news article layout' };
  }
  const slug = path.basename(path.dirname(filePath));
  const entry = blogsMap[slug] || blogs.find((b) => b.slug === slug);

  const proseRe = /<div class="blog-article__content">\s*([\s\S]*?)\s*<\/div>/;
  const match = html.match(proseRe);
  if (!match) return { status: 'skip', reason: 'no content' };

  let inner = match[1];
  if (force) inner = stripAutoLinks(inner);
  inner = injectTrustCitations(inner);
  const relatedSlugs = new Set(entry?.related_posts || []);
  const linked = injectInternalLinks(inner, blogs, slug, {
    relatedSlugs,
    maxPostLinks: 10,
    maxMoneyLinks: 5,
  });
  if (match[1] !== linked) html = html.replace(match[1], linked);

  if (!html.includes(EEAT_MARKER)) {
    const eeat = buildEeatNavHtml();
    html = html.replace(
      /(<div class="blog-article__content">[\s\S]*?<\/div>)/,
      `$1\n                    ${eeat.trim()}`
    );
  } else {
    html = html.replace(
      /<nav class="article-trust-nav"[\s\S]*?<\/nav>/,
      buildEeatNavHtml().trim()
    );
  }

  if (entry && !html.includes('news-related')) {
    const related = buildRelatedPostsHtml(entry.related_posts, blogsMap, slug);
    const block = `
                <section class="blog-related news-related" aria-labelledby="news-related-heading">
                    <h2 id="news-related-heading" class="section__title">Related PH646 guides</h2>
                    ${related}
                </section>`;
    html = html.replace(
      /<\/article>(\s*<\/div>\s*<div id="partial-sidebar">)/,
      `${block}\n                </article>$1`
    );
  }

  fs.writeFileSync(filePath, html, 'utf8');
  return { status: 'updated' };
}

function patchMoneyPage(filePath) {
  let html = fs.readFileSync(filePath, 'utf8');
  if (!html.includes('<main')) {
    return { status: 'skip', reason: 'no main' };
  }
  if (html.includes('seo-hub')) {
    return { status: 'skip', reason: 'homepage seo-hub' };
  }
  const hub = buildContentHubSectionHtml();
  if (html.includes(CONTENT_HUB_MARKER)) {
    html = html.replace(
      /<section class="block block--alt content-hub"[\s\S]*?<\/section>/,
      hub.trim()
    );
  } else {
    html = html.replace(/\s*<\/main>/i, `\n${hub}\n    </main>`);
  }
  fs.writeFileSync(filePath, html, 'utf8');
  return { status: 'updated' };
}

function enhanceBlogPostBySlug(slug, blogs) {
  const filePath = path.join(ROOT, 'blog', slug, 'index.html');
  if (!fs.existsSync(filePath)) return;
  const map = blogsBySlug(blogs);
  patchBlogArticle(filePath, blogs, map, false);
}

function main() {
  const force = process.argv.includes('--force');
  const blogs = loadBlogs();
  const map = blogsBySlug(blogs);
  let stats = { blog: 0, news: 0, money: 0, skip: 0 };

  const blogDir = path.join(ROOT, 'blog');
  for (const ent of fs.readdirSync(blogDir, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const file = path.join(blogDir, ent.name, 'index.html');
    if (!fs.existsSync(file)) continue;
    const r = patchBlogArticle(file, blogs, map, force);
    if (r.status === 'updated') stats.blog++;
    else stats.skip++;
  }

  const newsDir = path.join(ROOT, 'news');
  for (const ent of fs.readdirSync(newsDir, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const file = path.join(newsDir, ent.name, 'index.html');
    if (!fs.existsSync(file)) continue;
    const r = patchNewsArticle(file, blogs, map, force);
    if (r.status === 'updated') stats.news++;
    else stats.skip++;
  }

  for (const slug of MONEY_PAGES) {
    const file = path.join(ROOT, slug, 'index.html');
    if (!fs.existsSync(file)) continue;
    const r = patchMoneyPage(file);
    if (r.status === 'updated') stats.money++;
    else stats.skip++;
  }

  for (const hub of ['news/index.html', 'blog/index.html']) {
    const file = path.join(ROOT, hub);
    if (!fs.existsSync(file)) continue;
    const r = patchMoneyPage(file);
    if (r.status === 'updated') stats.money++;
    else stats.skip++;
  }

  console.log(
    `enhance-site-links: blog ${stats.blog}, news ${stats.news}, money pages ${stats.money}, skipped ${stats.skip}${force ? ' (--force)' : ''}`
  );
}

if (require.main === module) {
  main();
}

module.exports = {
  enhanceBlogPostBySlug,
  patchBlogArticle,
  patchNewsArticle,
  loadBlogs,
};