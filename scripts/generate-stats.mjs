// Generates assets/github-stats.svg and assets/featured-work.svg from live GitHub APIs
import fs from 'node:fs/promises';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'nk-alam';
const TOKEN = process.env.GITHUB_TOKEN || '';

const LANG_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Kotlin: '#A97BFF',
  PHP: '#4F5D95',
  Python: '#3572A5',
  HTML: '#e34c26',
  CSS: '#563d7c',
  C: '#555555',
  Java: '#b07219',
  Dart: '#00B4AB',
  Shell: '#89e051',
};

const FEATURED_SPECS = [
  {
    name: 'Inputy',
    tag: 'npm package',
    summary: 'Lightweight, accessible React input component with built-in formatters & strict TS types.',
  },
  {
    name: 'waste',
    tag: 'Full-Stack Suite',
    summary: 'Smart waste management platform with Next.js dashboard, REST API & docs portal.',
  },
  {
    name: 'advanced-portfolio',
    tag: 'Live on Vercel',
    summary: 'Modern interactive engineering portfolio built for Core Web Vitals & responsive UX.',
  },
  {
    name: 'nanimade-complete-suite',
    tag: 'E-Commerce',
    summary: 'Custom WooCommerce & Elementor addon suite with mobile navigation architecture.',
  },
];

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function fetchJson(url) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'nk-alam-profile-stats' };
  if (TOKEN && url.includes('api.github.com')) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

function buildStatsSvg({ user, nonForks, totalStars, liveDemos, contribLastYear, sortedLangs, totalLangRepos, contribList }) {
  const barWidth = 326;
  let offsetX = 0;
  const barSegments = sortedLangs
    .map(([lang, count], idx) => {
      const w =
        idx === sortedLangs.length - 1
          ? Math.max(4, barWidth - offsetX)
          : Math.max(6, Math.round((count / totalLangRepos) * barWidth));
      const color = LANG_COLORS[lang] || '#8b949e';
      const rect = `<rect x="${offsetX}" y="0" width="${w}" height="10" fill="${color}"/>`;
      offsetX += w;
      return rect;
    })
    .join('\n      ');

  const langRows = sortedLangs
    .map(([lang, count], idx) => {
      const pct = ((count / totalLangRepos) * 100).toFixed(1);
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col * 168;
      const y = row * 34;
      const color = LANG_COLORS[lang] || '#8b949e';
      return `
      <g transform="translate(${x}, ${y})">
        <circle cx="5" cy="7" r="5" fill="${color}"/>
        <text x="16" y="11" fill="#e6edf3" font-size="13" font-weight="600">${esc(lang)}</text>
        <text x="16" y="25" fill="#9198a1" font-size="11">${pct}% (${count} repo${count === 1 ? '' : 's'})</text>
      </g>`;
    })
    .join('');

  // Build 26-week (182 days) mini activity spark-bars from real contributions
  const recentDays = (contribList || []).slice(-182);
  const weeklyTotals = [];
  for (let i = 0; i < recentDays.length; i += 7) {
    const sum = recentDays.slice(i, i + 7).reduce((acc, d) => acc + (d.count || 0), 0);
    weeklyTotals.push(sum);
  }
  const maxWeek = Math.max(1, ...weeklyTotals);
  const sparkBars = weeklyTotals
    .map((val, idx) => {
      const h = Math.max(3, Math.round((val / maxWeek) * 28));
      const x = idx * 12;
      const y = 28 - h;
      const color = val === 0 ? '#21262d' : val > maxWeek * 0.6 ? '#39d353' : '#26a641';
      return `<rect x="${x}" y="${y}" width="8" height="${h}" rx="2" fill="${color}"/>`;
    })
    .join('');

  const updatedDate = new Date().toISOString().slice(0, 10);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 280" width="840" height="280" role="img" aria-label="Live GitHub engineering statistics for ${esc(USERNAME)}">
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1117"/>
      <stop offset="100%" stop-color="#131922"/>
    </linearGradient>
    <clipPath id="barClip">
      <rect x="0" y="0" width="${barWidth}" height="10" rx="5"/>
    </clipPath>
  </defs>

  <rect width="840" height="280" rx="16" fill="url(#cardBg)" stroke="#30363d" stroke-width="1.2"/>

  <!-- Left Panel: Engineering Snapshot -->
  <g transform="translate(28, 26)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
    <text x="0" y="16" fill="#39d353" font-size="13.5" font-weight="700" letter-spacing="0.5">LIVE ENGINEERING SNAPSHOT</text>
    <text x="0" y="34" fill="#7d8590" font-size="11.5">@${esc(user.login)} · Synced ${updatedDate}</text>

    <g transform="translate(0, 52)">
      <rect x="0" y="0" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="14" y="23" fill="#9198a1" font-size="11" font-weight="600">PUBLIC REPOS</text>
      <text x="14" y="50" fill="#f0f6fc" font-size="24" font-weight="800">${user.public_repos}</text>

      <rect x="184" y="0" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="198" y="23" fill="#9198a1" font-size="11" font-weight="600">CONTRIBUTIONS (12M)</text>
      <text x="198" y="50" fill="#39d353" font-size="24" font-weight="800">${contribLastYear}</text>

      <rect x="0" y="78" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="14" y="101" fill="#9198a1" font-size="11" font-weight="600">LIVE DEPLOYMENTS</text>
      <text x="14" y="128" fill="#58a6ff" font-size="24" font-weight="800">${liveDemos}</text>

      <rect x="184" y="78" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="198" y="101" fill="#9198a1" font-size="11" font-weight="600">STARS / FOLLOWERS</text>
      <text x="198" y="128" fill="#f0f6fc" font-size="24" font-weight="800">${totalStars} / ${user.followers}</text>
    </g>
  </g>

  <!-- Divider -->
  <line x1="420" y1="26" x2="420" y2="254" stroke="#21262d" stroke-width="1.2"/>

  <!-- Right Panel: Top Languages + 26w Velocity -->
  <g transform="translate(454, 26)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
    <text x="0" y="16" fill="#58a6ff" font-size="13.5" font-weight="700" letter-spacing="0.5">TOP LANGUAGES (SOURCE REPOS)</text>
    <text x="0" y="34" fill="#7d8590" font-size="11.5">Computed across ${nonForks.length} non-fork repositories</text>

    <g transform="translate(0, 54)" clip-path="url(#barClip)">
      ${barSegments}
    </g>

    <g transform="translate(0, 82)">
      ${langRows}
    </g>

    <text x="0" y="198" fill="#7d8590" font-size="11" font-weight="600">26-WEEK COMMIT VELOCITY</text>
    <g transform="translate(0, 206)">
      ${sparkBars}
    </g>
  </g>
</svg>
`;
}

function buildFeaturedSvg(repos) {
  const cards = FEATURED_SPECS.map((spec, idx) => {
    const repo = repos.find((r) => r.name.toLowerCase() === spec.name.toLowerCase());
    const lang = repo?.language || 'TypeScript';
    const color = LANG_COLORS[lang] || '#58a6ff';
    const stars = repo?.stargazers_count ?? 0;
    const forks = repo?.forks_count ?? 0;

    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = col * 612;
    const y = row * 144;

    const line1 = spec.summary.slice(0, 56);
    const line2 = spec.summary.slice(56).trim();

    return `
  <g transform="translate(${x}, ${y})">
    <rect width="588" height="128" rx="14" fill="#0d1117" stroke="#30363d" stroke-width="1.2"/>
    <text x="22" y="34" fill="#58a6ff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="18" font-weight="700">${esc(spec.name)}</text>
    <rect x="444" y="17" width="122" height="24" rx="12" fill="#161b22" stroke="#30363d"/>
    <text x="505" y="33" text-anchor="middle" fill="#7ee787" font-family="ui-monospace, monospace" font-size="11" font-weight="600">${esc(spec.tag)}</text>
    <text x="22" y="62" fill="#9198a1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="13.5">${esc(line1)}</text>
    <text x="22" y="81" fill="#9198a1" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="13.5">${esc(line2)}</text>
    <circle cx="28" cy="106" r="5" fill="${color}"/>
    <text x="40" y="110" fill="#e6edf3" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="12.5" font-weight="600">${esc(lang)}</text>
    <text x="148" y="110" fill="#7d8590" font-family="ui-monospace, monospace" font-size="12">★ ${stars}   ⑂ ${forks}</text>
  </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 276" width="1200" height="276" role="img" aria-label="Featured Production Repositories for ${esc(USERNAME)}">
  ${cards}
</svg>
`;
}

const FALLBACK_USER = { login: 'nk-alam', public_repos: 22, followers: 2 };
const FALLBACK_REPOS = [
  { name: 'nk-alam', language: 'JavaScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://nkalam.vercel.app' },
  { name: 'Installer', language: 'Kotlin', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'waste', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://waste-bwu.vercel.app' },
  { name: 'waste-doc', language: 'HTML', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://waste-doc.vercel.app' },
  { name: 'waste_management', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://waste-management-beige.vercel.app' },
  { name: 'waste-api', language: 'JavaScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://waste-api-ashen.vercel.app' },
  { name: 'smart-waste', language: 'JavaScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'QBrain-v3', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'nanimade-complete-suite', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'custom-woo-elementor-addon', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'mobile-bottom-menu-pro', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'nanimade-gp-child-theme', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'e-commerce', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'advanced-portfolio', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://nkalam.vercel.app' },
  { name: 'portfolio', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://nkalam.vercel.app' },
  { name: 'pickbazar-admin', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'pickbazar-frontend', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'pickbazar-api', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0, homepage: null },
  { name: 'Inputy', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0, homepage: 'https://www.npmjs.com/package/inputy' },
];

async function main() {
  const [user, repos, contrib] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`).catch(() => FALLBACK_USER),
    fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`).catch(() => FALLBACK_REPOS),
    fetchJson(`https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`).catch(() => null),
  ]);

  const nonForks = repos.filter((r) => !r.fork);
  const totalStars = repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const liveDemos = repos.filter((r) => r.homepage && r.homepage.startsWith('http')).length;
  const contribLastYear = contrib?.total?.lastYear ?? 0;

  const langCounts = {};
  for (const r of nonForks) {
    if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
  }
  const sortedLangs = Object.entries(langCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const totalLangRepos = sortedLangs.reduce((s, [, c]) => s + c, 0) || 1;

  const statsSvg = buildStatsSvg({
    user,
    nonForks,
    totalStars,
    liveDemos,
    contribLastYear,
    sortedLangs,
    totalLangRepos,
    contribList: contrib?.contributions || [],
  });
  const featuredSvg = buildFeaturedSvg(repos);

  await fs.writeFile(path.resolve('assets/github-stats.svg'), statsSvg, 'utf8');
  await fs.writeFile(path.resolve('assets/featured-work.svg'), featuredSvg, 'utf8');
  console.log(`Generated stats + featured SVGs (${user.public_repos} repos, ${contribLastYear} contributions)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
