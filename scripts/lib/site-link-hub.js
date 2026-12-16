'use strict';

/** @typedef {{ phrase: string, href: string, title?: string }} HubLink */

const MONEY_PAGE_LINKS = [
  { phrase: 'PH646 slots', href: '/slots/', title: 'PH646 slots lobby' },
  { phrase: 'PH646 live casino', href: '/live-casino/', title: 'PH646 live dealer tables' },
  { phrase: 'PH646 sports', href: '/sports-betting/', title: 'PH646 sportsbook' },
  { phrase: 'sports betting', href: '/sports-betting/', title: 'PH646 sports betting' },
  { phrase: 'table games', href: '/table-games/', title: 'PH646 RNG table games' },
  { phrase: 'welcome bonus', href: '/promotions/', title: 'PH646 150% welcome bonus' },
  { phrase: '150% up to ₱800', href: '/promotions/', title: 'PH646 welcome offer' },
  { phrase: 'GCash', href: '/news/deposit-methods-australia-casino/', title: 'PH646 GCash deposits' },
  { phrase: 'Maya', href: '/news/deposit-methods-australia-casino/', title: 'PH646 Maya deposits' },
  { phrase: 'help center', href: '/help-center/', title: 'PH646 login & cashier help' },
  { phrase: 'PH646 login', href: '/help-center/', title: 'PH646 login help' },
  { phrase: 'responsible gambling', href: '/responsible-gambling/', title: 'Safer play resources' },
  { phrase: 'Jonathan Beh', href: '/about-us/', title: 'About the reviewer' },
  { phrase: 'ph646main.com', href: '/', title: 'PH646 affiliate guide home' },
];

const INTERNAL_HUB_NAV = [
  { href: '/', label: 'Home' },
  { href: '/slots/', label: 'Slots' },
  { href: '/live-casino/', label: 'Live casino' },
  { href: '/sports-betting/', label: 'Sports' },
  { href: '/promotions/', label: 'Promotions' },
  { href: '/news/deposit-methods-australia-casino/', label: 'Payments' },
  { href: '/news/mobile-casino-australia-guide/', label: 'Mobile app' },
  { href: '/help-center/', label: 'FAQ & login' },
  { href: '/blog/', label: 'Blog' },
  { href: '/news/', label: 'Guides' },
  { href: '/about-us/', label: 'About' },
  { href: '/responsible-gambling/', label: 'Responsible play' },
];

const EXTERNAL_TRUST_LINKS = [
  {
    href: 'https://anjouangaming.com/public-register/verify-a-licence/',
    label: 'Verify Anjouan ALSI-202504032-FI2',
  },
  {
    href: 'https://www.pagcor.ph/regulatory/responsible-gaming.php',
    label: 'PAGCOR responsible gaming',
  },
  { href: 'https://doh.gov.ph/', label: 'Department of Health (PH)' },
  { href: 'https://www.gamblingtherapy.org', label: 'Gambling Therapy' },
];

function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function postHref(post) {
  if (!post || !post.slug) return '/';
  if (post.article_path === 'blog') return `/blog/${encodeURIComponent(post.slug)}/`;
  return `/news/${encodeURIComponent(post.slug)}/`;
}

function buildRelatedPostsHtml(relatedSlugs, blogsBySlug, currentSlug) {
  const items = (relatedSlugs || [])
    .filter((s) => s && s !== currentSlug)
    .map((s) => blogsBySlug[s])
    .filter(Boolean)
    .slice(0, 6);

  if (!items.length) {
    return `<p class="blog-related-placeholder">More guides: <a href="/blog/">PH646 blog</a> · <a href="/news/">News hub</a> · <a href="/help-center/">Help center</a>.</p>`;
  }

  const lis = items
    .map((p) => {
      const href = postHref(p);
      const title = escapeHtml(p.title || p.slug);
      const cat = escapeHtml(p.category || 'Guide');
      return `<li class="blog-related-item"><a class="blog-related-item__link" href="${href}"><span class="blog-related-item__title">${title}</span><span class="blog-related-item__meta">${cat}</span></a></li>`;
    })
    .join('\n            ');

  return `<ul class="blog-related-list">\n            ${lis}\n          </ul>`;
}

function buildEeatNavHtml() {
  const internal = INTERNAL_HUB_NAV.map(
    (l) => `<a href="${l.href}">${escapeHtml(l.label)}</a>`
  ).join('\n        ');
  const external = EXTERNAL_TRUST_LINKS.map(
    (l) =>
      `<a href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`
  ).join('\n        ');

  return `
          <nav class="article-trust-nav" aria-labelledby="article-trust-nav-heading">
            <h2 id="article-trust-nav-heading" class="article-trust-nav__title">On this site &amp; trusted resources</h2>
            <p class="article-trust-nav__intro">Independent PH646 affiliate guide · Reviewed by <a href="/about-us/">Jonathan Beh</a> · Questions: <a href="mailto:editorial@php646main.com">editorial@php646main.com</a></p>
            <div class="article-trust-nav__group">
              <h3 class="article-trust-nav__label">PH646 guides</h3>
              <div class="seo-hub__quick-links article-trust-nav__links">${internal}</div>
            </div>
            <div class="article-trust-nav__group">
              <h3 class="article-trust-nav__label">Licensing &amp; player safety</h3>
              <div class="seo-hub__quick-links article-trust-nav__links article-trust-nav__links--external">${external}</div>
            </div>
          </nav>`;
}

function buildContentHubSectionHtml() {
  const internal = INTERNAL_HUB_NAV.map(
    (l) => `<a href="${l.href}">${escapeHtml(l.label)}</a>`
  ).join('\n                ');
  const external = EXTERNAL_TRUST_LINKS.map(
    (l) =>
      `<a href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`
  ).join('\n                ');

  return `
    <section class="block block--alt content-hub" aria-labelledby="content-hub-heading">
        <div class="container">
            <h2 class="block__title" id="content-hub-heading">PH646 site map &amp; player safety</h2>
            <p class="block__sub">Internal guides for Filipino players plus official licensing and responsible-gambling resources.</p>
            <nav class="seo-hub__quick-links" aria-label="PH646 money pages and guides">
                ${internal}
            </nav>
            <nav class="seo-hub__quick-links content-hub__external" aria-label="Licensing and responsible gambling resources">
                ${external}
            </nav>
            <p class="content-hub__contact">Editorial: <a href="mailto:editorial@php646main.com">editorial@php646main.com</a> · <a href="/about-us/">About this affiliate guide</a></p>
        </div>
    </section>`;
}

module.exports = {
  MONEY_PAGE_LINKS,
  INTERNAL_HUB_NAV,
  EXTERNAL_TRUST_LINKS,
  postHref,
  buildRelatedPostsHtml,
  buildEeatNavHtml,
  buildContentHubSectionHtml,
  escapeHtml,
};