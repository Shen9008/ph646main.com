'use strict';

const { MONEY_PAGE_LINKS, postHref } = require('./site-link-hub.js');

const EXCLUDED_PHRASES = new Set([
  'mansion88',
  'casino',
  'slots',
  'online casino',
  'live casino',
]);

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isInsideAnchor(textBeforeMatch) {
  const lastOpen = Math.max(
    textBeforeMatch.lastIndexOf('<a '),
    textBeforeMatch.lastIndexOf('<a>')
  );
  const lastClose = textBeforeMatch.lastIndexOf('</a>');
  if (lastOpen === -1) return false;
  return lastClose === -1 || lastOpen > lastClose;
}

function isInsideHeading(textBeforeMatch) {
  const tags = ['<h1', '<h2', '<h3', '<h4', '<h5', '<h6'];
  const closeTags = ['</h1>', '</h2>', '</h3>', '</h4>', '</h5>', '</h6>'];
  const lastOpen = Math.max(...tags.map((t) => textBeforeMatch.lastIndexOf(t)));
  const lastClose = Math.max(...closeTags.map((t) => textBeforeMatch.lastIndexOf(t)));
  if (lastOpen === -1) return false;
  return lastClose === -1 || lastOpen > lastClose;
}

function countExistingLinks(html) {
  const bySlug = {};
  const byMoney = {};
  let total = 0;
  const postRe = /href="\/(?:blog|news)\/([^/"]+)\//g;
  let m;
  while ((m = postRe.exec(html)) !== null) {
    bySlug[m[1]] = 1;
    total++;
  }
  for (const item of MONEY_PAGE_LINKS) {
    const re = new RegExp(`href="${escapeRegex(item.href)}"`, 'g');
    const c = (html.match(re) || []).length;
    if (c) {
      byMoney[item.href] = c;
      total += c;
    }
  }
  return { total, bySlug, byMoney };
}

function injectFromEntries(html, entries, limits) {
  let result = html;
  const { maxTotal, maxPerSlug, bySlug, byMoney } = limits;
  let total = limits.total;

  for (const entry of entries) {
    if (total >= maxTotal) break;
    const { phrase, href, slug, title } = entry;
    if (slug && (bySlug[slug] || 0) >= maxPerSlug) continue;
    if (!slug && href && (byMoney[href] || 0) >= 1) continue;

    const re = new RegExp(escapeRegex(phrase), 'gi');
    let replaced = false;
    result = result.replace(re, (match, offset, full) => {
      if (replaced) return match;
      const before = full.substring(0, offset);
      if (isInsideAnchor(before) || isInsideHeading(before)) return match;
      if (total >= maxTotal) return match;
      if (slug && (bySlug[slug] || 0) >= maxPerSlug) return match;
      if (!slug && href && (byMoney[href] || 0) >= 1) return match;

      replaced = true;
      total++;
      if (slug) bySlug[slug] = (bySlug[slug] || 0) + 1;
      else if (href) byMoney[href] = (byMoney[href] || 0) + 1;
      const t = title || phrase;
      return `<a href="${href}" title="${t}">${match}</a>`;
    });
  }

  limits.total = total;
  return result;
}

/**
 * Injects internal links into article body HTML.
 */
function injectInternalLinks(html, blogs, currentSlug, opts = {}) {
  const maxPostLinks = opts.maxPostLinks ?? 10;
  const maxMoneyLinks = opts.maxMoneyLinks ?? 5;
  const maxPerSlug = opts.maxPerSlug ?? 1;
  const relatedSlugs =
    opts.relatedSlugs instanceof Set
      ? opts.relatedSlugs
      : new Set(opts.relatedSlugs || []);
  const excluded = new Set([
    ...EXCLUDED_PHRASES,
    ...(opts.excludePhrases || []).map((p) => p.toLowerCase()),
  ]);

  if (!html || typeof html !== 'string') return html;

  const existing = countExistingLinks(html);
  const limits = {
    total: existing.total,
    maxTotal: existing.total + maxPostLinks + maxMoneyLinks,
    maxPerSlug,
    bySlug: { ...existing.bySlug },
    byMoney: { ...existing.byMoney },
  };

  const postEntries = [];
  for (const b of blogs || []) {
    if (b.slug === currentSlug) continue;
    const href = postHref(b);
    const add = (phrase) => {
      const p = phrase.trim();
      if (p.length < 5 || p.split(/\s+/).length < 2) return;
      if (excluded.has(p.toLowerCase())) return;
      postEntries.push({
        phrase: p,
        slug: b.slug,
        href,
        related: relatedSlugs.has(b.slug),
        len: p.length,
      });
    };
    if (b.focus_keyword) add(b.focus_keyword);
    if (b.title) {
      const short = b.title.split(/\s+/).slice(0, 5).join(' ').trim();
      if (short !== (b.focus_keyword || '').trim()) add(short);
    }
    if (Array.isArray(b.keywords)) {
      for (const kw of b.keywords) add(String(kw));
    }
  }

  const seen = new Set();
  const sortedPosts = postEntries
    .filter((e) => {
      const k = e.phrase.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => {
      if (b.related !== a.related) return (b.related ? 1 : 0) - (a.related ? 1 : 0);
      return b.len - a.len;
    });

  const moneyEntries = MONEY_PAGE_LINKS.map((m) => ({
    phrase: m.phrase,
    href: m.href,
    title: m.title,
    len: m.phrase.length,
  })).sort((a, b) => b.len - a.len);

  const moneyCap = limits.total + maxMoneyLinks;
  const moneyLimits = { ...limits, maxTotal: moneyCap };
  let result = injectFromEntries(html, moneyEntries, moneyLimits);

  const postLimits = {
    ...moneyLimits,
    total: moneyLimits.total,
    maxTotal: moneyLimits.total + maxPostLinks,
    bySlug: moneyLimits.bySlug,
    byMoney: moneyLimits.byMoney,
  };
  result = injectFromEntries(result, sortedPosts, postLimits);

  return result;
}

module.exports = { injectInternalLinks };