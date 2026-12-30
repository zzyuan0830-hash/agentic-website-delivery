// Lightweight HTML/XML helpers for the release gate. Standard library only.
import { attr, decode } from '../../qa/lib/qa-config.mjs';

export { attr, decode };

function namedMetaContent(head, metaName) {
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    if (attr(tag, 'name').toLowerCase() === metaName.toLowerCase()) {
      return decode(attr(tag, 'content'));
    }
  }
  return '';
}

export function parseHead(html) {
  const headEnd = html.search(/<\/head>/i);
  const head = headEnd >= 0 ? html.slice(0, headEnd) : html;
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]);
  const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
  return {
    htmlLang: (html.match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i) || [])[1] || '',
    title: decode(title),
    description: namedMetaContent(head, 'description'),
    robots: namedMetaContent(head, 'robots'),
    canonical: links.filter(t => /\brel\s*=\s*["']canonical["']/i.test(t)).map(t => decode(attr(t, 'href'))),
    alternates: links
      .filter(t => /\brel\s*=\s*["']alternate["']/i.test(t) && /\bhreflang\s*=/i.test(t))
      .map(t => ({ lang: attr(t, 'hreflang'), href: decode(attr(t, 'href')) })),
    jsonLd: [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
      .filter(([, attrs]) => /\btype\s*=\s*["']application\/ld\+json["']/i.test(attrs))
      .map(([, , body]) => body),
  };
}

export function visibleText(html) {
  const withoutNoise = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ');
  const main = withoutNoise.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const source = main ? main[1] : withoutNoise;
  return decode(source.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

export function distinctivePhrases(text, minLength = 24) {
  return text
    .split(/[.!?。！？\n]+/)
    .map(part => part.replace(/\s+/g, ' ').trim())
    .filter(part => part.length >= minLength);
}

export function parseSitemap(xml) {
  const entries = [];
  for (const match of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)) {
    const body = match[1];
    const loc = decode(((body.match(/<loc>\s*([^<\s]+)\s*<\/loc>/i) || [])[1] || '').trim());
    const alternates = [...body.matchAll(/<xhtml:link\b[^>]*>/gi)].map(([tag]) => ({
      lang: attr(tag, 'hreflang'),
      href: decode(attr(tag, 'href')),
      rel: attr(tag, 'rel'),
    }));
    entries.push({ loc, alternates, body });
  }
  return entries;
}

export function jsonLdNodes(doc) {
  if (Array.isArray(doc)) return doc.flatMap(jsonLdNodes);
  if (doc && typeof doc === 'object' && Array.isArray(doc['@graph'])) return doc['@graph'].flatMap(jsonLdNodes);
  return [doc];
}
