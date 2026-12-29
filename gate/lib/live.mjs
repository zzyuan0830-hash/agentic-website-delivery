// Opt-in live probes. Records robots policy, origin HTTP headers, and simulated UA results separately.
import { AI_CRAWLERS, BROWSER_UA, parseRobots, summarizePolicies } from './robots.mjs';

const HEADER_ALLOWLIST = [
  'content-type',
  'content-language',
  'cache-control',
  'server',
  'via',
  'x-cache',
  'x-robots-tag',
  'cf-ray',
  'cf-mitigated',
  'location',
  'retry-after',
];

function pickHeaders(headers) {
  const out = {};
  for (const name of HEADER_ALLOWLIST) {
    const value = headers.get(name);
    if (value) out[name] = value;
  }
  return out;
}

function looksChallenged(status, headers, body) {
  if (headers['cf-mitigated']) return true;
  if (status === 403 || status === 503) {
    return /challenge-platform|cf-chl|just a moment|captcha/i.test(body);
  }
  return /challenge-platform|cf-chl|just a moment/i.test(body);
}

async function readResponse(response) {
  const buffer = Buffer.from(await response.arrayBuffer());
  const body = buffer.toString('utf8');
  return { bytes: buffer.length, body, headers: pickHeaders(response.headers), status: response.status };
}

export async function fetchUrl(url, { ua, timeoutMs, fetchImpl }) {
  const response = await fetchImpl(url, {
    method: 'GET',
    redirect: 'manual',
    headers: { 'user-agent': ua, accept: '*/*' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  return readResponse(response);
}

function joinUrl(base, pathname) {
  return new URL(pathname, base.endsWith('/') ? base : base + '/').toString();
}

export async function runLiveProbe({ baseUrl, timeoutMs = 15000, fetchImpl = fetch, paths = ['/'] }) {
  const origin = String(baseUrl).replace(/\/+$/, '');
  const robotsUrl = joinUrl(origin, '/robots.txt');
  const report = {
    baseUrl: origin,
    robotsPolicy: { url: robotsUrl, fetched: false, status: null, sitemaps: [], crawlers: [] },
    http: { pages: [] },
    uaProbes: [],
    distinctions: [],
    notes: [
      'robots.txt is a published policy. HTTP status codes are origin or CDN behavior.',
      'Simulated User-Agent probes are not evidence that a vendor crawler fetched the site.',
    ],
    errors: [],
  };

  let parsed = { groups: [], sitemaps: [] };
  try {
    const robots = await fetchUrl(robotsUrl, { ua: BROWSER_UA, timeoutMs, fetchImpl });
    report.robotsPolicy.fetched = true;
    report.robotsPolicy.status = robots.status;
    report.robotsPolicy.headers = robots.headers;
    if (robots.status >= 200 && robots.status < 300) {
      parsed = parseRobots(robots.body);
      report.robotsPolicy.sitemaps = parsed.sitemaps;
      report.robotsPolicy.crawlers = summarizePolicies(parsed, '/');
    } else {
      report.errors.push(`robots.txt returned HTTP ${robots.status}`);
    }
  } catch (error) {
    report.errors.push(`robots.txt fetch failed: ${error.message}`);
  }

  for (const pathname of paths) {
    const url = joinUrl(origin, pathname);
    try {
      const page = await fetchUrl(url, { ua: BROWSER_UA, timeoutMs, fetchImpl });
      report.http.pages.push({
        url,
        ua: 'browser',
        status: page.status,
        bytes: page.bytes,
        headers: page.headers,
        challenged: looksChallenged(page.status, page.headers, page.body),
      });
    } catch (error) {
      report.errors.push(`browser fetch failed for ${url}: ${error.message}`);
    }
  }

  const probePath = paths[0] || '/';
  const probeUrl = joinUrl(origin, probePath);
  for (const crawler of AI_CRAWLERS) {
    const policy = report.robotsPolicy.crawlers.find(item => item.crawler === crawler.name) || {
      crawler: crawler.name,
      allowed: null,
      matchedGroup: null,
    };
    try {
      const probe = await fetchUrl(probeUrl, { ua: crawler.ua, timeoutMs, fetchImpl });
      const result = {
        crawler: crawler.name,
        url: probeUrl,
        status: probe.status,
        bytes: probe.bytes,
        headers: probe.headers,
        challenged: looksChallenged(probe.status, probe.headers, probe.body),
      };
      report.uaProbes.push(result);
      const httpAllows = probe.status >= 200 && probe.status < 400 && !result.challenged;
      if (policy.allowed === false && httpAllows) {
        report.distinctions.push({
          crawler: crawler.name,
          policy: 'disallow',
          http: `status ${probe.status}`,
          note: 'robots.txt disallows this crawler, but the simulated request still received a successful HTTP response.',
        });
      } else if (policy.allowed === true && !httpAllows) {
        report.distinctions.push({
          crawler: crawler.name,
          policy: 'allow',
          http: `status ${probe.status}${result.challenged ? ' challenge' : ''}`,
          note: 'robots.txt allows this crawler, but the origin or CDN did not return a normal successful response.',
        });
      }
    } catch (error) {
      report.errors.push(`${crawler.name} probe failed: ${error.message}`);
      report.uaProbes.push({ crawler: crawler.name, url: probeUrl, error: error.message });
    }
  }

  return report;
}
