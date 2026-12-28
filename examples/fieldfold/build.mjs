// Render the two offline pages from one template. Run with --check to verify without writing.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n');
const { siteOrigin: origin } = JSON.parse(read('qa.config.json'));
const verify = process.argv.includes('--check');
const colours = ['fern', 'tide', 'ember'];
const picker = read('src/cover.js').trim();
assert.ok(!/<\/script/i.test(picker), 'The inline picker must not close its script element');
const mark = 'M1 7L14 2V31L1 36ZM16 2L28 8V37L16 31ZM30 8L43 2V31L30 37Z';
const pages = [
  { id: 'en', lang: 'en', route: '/', label: 'EN' },
  { id: 'zh', lang: 'zh-CN', route: '/zh/', label: '中文' },
];
const alternates = [...pages, { lang: 'x-default', route: '/' }];
assert.equal(origin, 'https://fieldfold.example', 'Use the reserved offline origin');

function emit(relative, content) {
  const file = join(root, 'site', relative);
  const expected = content.trimEnd() + '\n';
  if (verify) {
    assert.ok(read('site/' + relative) === expected, `Stale site/${relative}. Run build.mjs.`);
  } else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, expected);
  }
}

function escape(value) {
  assert.equal(typeof value, 'string', 'Expected a translation string');
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function alternateLinks(tag) {
  return alternates.map(p =>
    `<${tag} rel="alternate" hreflang="${p.lang}" href="${origin}${p.route}"/>`
  ).join('\n');
}

for (const page of pages) {
  const { id, lang, route } = page;
  const t = JSON.parse(read('i18n/' + id + '.json'));
  const prefix = id === 'en' ? '' : '../';
  const url = origin + route;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebPage', name: t.title,
    inLanguage: lang, description: t.desc, url,
  }).replaceAll('<', '\\u003c');
  const nav = pages.map(p => {
    const href = p === page ? 'index.html' : (id === 'en' ? 'zh/index.html' : '../index.html');
    const current = p === page ? ' aria-current="page"' : '';
    return `<a href="${href}" lang="${p.lang}" hreflang="${p.lang}"${current}>${p.label}</a>`;
  }).join('<i aria-hidden="true"></i>');
  const swatches = colours.map((colour, i) => {
    const name = escape(t.colours[i + 1]);
    return `<button type="button" data-option="${colour}" title="${name}" aria-label="${name}" aria-pressed="${i === 0}"><span></span></button>`;
  }).join('\n');
  const details = [1, 2, 3, 4].map(i =>
    `<div><dt>${escape(t.specs[i])}</dt><dd>${escape(t.data[i])}</dd></div>`
  ).join('\n');
  const description = escape(t.alt + ' ' + t.colourAlt);
  const art = read('src/notebook.svg').trim().replace(
    '<title id="art-label">{{description}}</title>',
    () => `<title id="art-label" data-description="${description}">${description.replace('{colour}', () => escape(t.colours[1]))}</title>`
  );

  emit(id === 'en' ? 'index.html' : 'zh/index.html', `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(t.title)}</title>
<meta name="description" content="${escape(t.desc)}">
<meta property="og:title" content="${escape(t.title)}">
<meta property="og:description" content="${escape(t.desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<link rel="canonical" href="${url}">
${alternateLinks('link')}
<link rel="stylesheet" href="${prefix}assets/paper.css">
<link rel="icon" href="${prefix}assets/mark.svg" type="image/svg+xml">
<script type="application/ld+json">${jsonLd}</script>
</head>
<body data-colour="0">
<script>document.body.dataset.colour = Math.max(0, ${JSON.stringify(colours)}.indexOf(location.hash.slice(1)));</script>
<div class="shell">
<header>
  <div class="mark"><svg aria-hidden="true" viewBox="0 0 44 40"><path fill="currentColor" d="${mark}"/></svg>Fieldfold</div>
  <div class="series">${escape(t.edition)}<span></span><b>01</b></div>
  <nav aria-label="${escape(t.langs)}">${nav}</nav>
</header>
<main>
  <section class="product">
    <div class="intro">
      <div class="eyebrow"><b>01</b> ${escape(t.category)}</div>
      <h1>${escape(t.line1)}<br><em>${escape(t.line2)}</em></h1>
      <p>${escape(t.copy)}</p>
      <noscript>${escape(t.noscript)}</noscript>
    </div>
    <figure>
${art}
      <figcaption>${escape(t.view)} <span id="index">01 / 03</span></figcaption>
    </figure>
    <div class="selection">
      <div class="picked">${escape(t.colour)}<span id="chosen" aria-live="polite">${escape(t.colours[1])}</span></div>
      <div class="chooser" role="group" aria-label="${escape(t.hint)}">
${swatches}
      </div>
    </div>
  </section>
  <dl aria-label="${escape(t.label)}">
${details}
  </dl>
</main>
<footer><span>${escape(t.foot)}</span><span>FIELDFOLD &nbsp; / &nbsp; 01</span></footer>
</div>
<script>
${picker}
</script>
</body>
</html>`);
}

// Every line in this stylesheet is a complete rule or a media block boundary.
emit('assets/paper.css', read('src/paper.css').split('\n').map(line => line.trim()).join(''));
emit('assets/mark.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 40"><path fill="#1c352d" d="${mark}"/></svg>`);
emit('robots.txt', `User-agent: *\nDisallow: /\nSitemap: ${origin}/sitemap.xml`);
const entries = pages.map(p => `<url>
<loc>${origin}${p.route}</loc>
${alternateLinks('xhtml:link')}
</url>`);
emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>`);
console.log(verify ? 'Fieldfold sources and built files agree.' : 'Built both Fieldfold pages.');
