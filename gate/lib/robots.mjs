// robots.txt parser for crawler policy. Distinguishes published rules from HTTP behavior.

export const AI_CRAWLERS = [
  {
    name: 'GPTBot',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
  },
  {
    name: 'OAI-SearchBot',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)',
  },
  {
    name: 'ChatGPT-User',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
  },
  {
    name: 'ClaudeBot',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +https://www.anthropic.com)',
  },
  {
    name: 'Claude-SearchBot',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)',
  },
  {
    name: 'PerplexityBot',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  },
  {
    name: 'Google-Extended',
    ua: 'Mozilla/5.0 (compatible; Google-Extended)',
  },
  {
    name: 'Googlebot',
    ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
  {
    name: 'Bingbot',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  },
  {
    name: 'Applebot',
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)',
  },
  {
    name: 'CCBot',
    ua: 'CCBot/2.0 (https://commoncrawl.org/faq/)',
  },
];

export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function parseRobots(text) {
  const groups = [];
  let current = null;
  const sitemaps = [];
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === 'sitemap') {
      sitemaps.push(value);
      continue;
    }
    if (field === 'user-agent') {
      if (!current || current.startedRules) {
        current = { agents: [], rules: [], startedRules: false };
        groups.push(current);
      }
      current.agents.push(value);
      continue;
    }
    if (!current) continue;
    if (field === 'allow' || field === 'disallow' || field === 'crawl-delay') {
      current.startedRules = true;
      current.rules.push({ field, value });
    }
  }
  return {
    groups: groups.map(({ agents, rules }) => ({ agents, rules })),
    sitemaps,
  };
}

function normalizeAgentToken(token) {
  return token.trim().toLowerCase().replace(/\/.*$/, '').replace(/\*+$/, '');
}

function agentMatches(token, crawlerName) {
  const agent = normalizeAgentToken(token);
  if (!agent || agent === '*') return agent === '*';
  const name = crawlerName.toLowerCase();
  // A crawler matches a token only when its own name equals or extends that token.
  // Distinct longer tokens such as Googlebot-Image must not apply to Googlebot.
  return name === agent || name.startsWith(agent);
}

function isWildcardGroup(group) {
  return group.agents.some(agent => agent.trim() === '*');
}

function combineGroups(groups) {
  return {
    agents: groups.flatMap(group => group.agents),
    rules: groups.flatMap(group => group.rules),
  };
}

export function groupForCrawler(parsed, crawlerName) {
  const matchingTokens = [];
  for (const group of parsed.groups) {
    for (const agent of group.agents) {
      if (agent.trim() === '*') continue;
      if (agentMatches(agent, crawlerName)) matchingTokens.push(normalizeAgentToken(agent));
    }
  }
  if (matchingTokens.length) {
    const winningLength = Math.max(...matchingTokens.map(token => token.length));
    const winning = new Set(matchingTokens.filter(token => token.length === winningLength));
    const specific = parsed.groups.filter(group =>
      group.agents.some(agent => winning.has(normalizeAgentToken(agent))),
    );
    return {
      group: combineGroups(specific),
      matched: [...new Set(specific.flatMap(group =>
        group.agents.filter(agent => winning.has(normalizeAgentToken(agent))),
      ))],
    };
  }
  const wildcard = parsed.groups.filter(isWildcardGroup);
  if (wildcard.length) return { group: combineGroups(wildcard), matched: ['*'] };
  return { group: null, matched: [] };
}

function escapeRegex(value) {
  return value.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}

// RFC 9309 §2.2.3: '*' matches any sequence, trailing '$' anchors the end of the path.
export function robotsPatternMatches(pattern, pathname) {
  const path = pathname || '/';
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  let source = '^';
  for (const ch of body) {
    source += ch === '*' ? '.*' : escapeRegex(ch);
  }
  if (anchored) source += '$';
  return new RegExp(source).test(path);
}

// Google ignores a trailing unanchored '*' when comparing rule specificity,
// so '/*' is equivalent to '/' and equal-length Allow beats Disallow.
export function robotsRuleSpecificity(pattern) {
  if (!pattern) return 0;
  if (pattern.endsWith('$')) return pattern.length;
  return pattern.replace(/\*+$/, '').length;
}

function pathAllowed(rules, pathname) {
  const path = pathname || '/';
  let winner = { field: 'allow', value: '', length: -1 };
  for (const rule of rules) {
    if (rule.field !== 'allow' && rule.field !== 'disallow') continue;
    const pattern = rule.value || '';
    if (rule.field === 'disallow' && pattern === '') continue;
    const matches = pattern === '' || robotsPatternMatches(pattern, path);
    if (!matches) continue;
    const length = robotsRuleSpecificity(pattern);
    if (length > winner.length || (length === winner.length && rule.field === 'allow')) {
      winner = { field: rule.field, value: pattern, length };
    }
  }
  if (winner.length < 0) return { allowed: true, rule: null };
  return { allowed: winner.field !== 'disallow', rule: winner };
}

export function policyForCrawler(parsed, crawlerName, pathname = '/') {
  const { group, matched } = groupForCrawler(parsed, crawlerName);
  if (!group) {
    return {
      crawler: crawlerName,
      matchedGroup: null,
      allowed: true,
      rule: null,
      note: 'No matching robots.txt group; treated as allowed by default.',
    };
  }
  const decision = pathAllowed(group.rules, pathname);
  return {
    crawler: crawlerName,
    matchedGroup: matched.join(', '),
    allowed: decision.allowed,
    rule: decision.rule,
    crawlDelay: (group.rules.find(rule => rule.field === 'crawl-delay') || {}).value || null,
  };
}

export function summarizePolicies(parsed, pathname = '/') {
  return AI_CRAWLERS.map(crawler => policyForCrawler(parsed, crawler.name, pathname));
}
