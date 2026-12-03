// Generates assets/github-stats.svg from live GitHub REST API + Contributions API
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

async function main() {
  const [user, repos, contrib] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`),
    fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`),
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

  // Build stacked language bar segments (width 326px)
  const barWidth = 326;
  let offsetX = 0;
  const barSegments = sortedLangs
    .map(([lang, count], idx) => {
      const w = idx === sortedLangs.length - 1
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

  const updatedDate = new Date().toISOString().slice(0, 10);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 250" width="840" height="250" role="img" aria-label="Live GitHub engineering statistics for ${esc(USERNAME)}">
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1117"/>
      <stop offset="100%" stop-color="#131922"/>
    </linearGradient>
    <clipPath id="barClip">
      <rect x="0" y="0" width="${barWidth}" height="10" rx="5"/>
    </clipPath>
  </defs>

  <rect width="840" height="250" rx="14" fill="url(#cardBg)" stroke="#30363d" stroke-width="1.2"/>

  <!-- Left Panel: Engineering Snapshot -->
  <g transform="translate(28, 26)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
    <text x="0" y="16" fill="#39d353" font-size="14" font-weight="700" letter-spacing="0.4">LIVE ENGINEERING SNAPSHOT</text>
    <text x="0" y="34" fill="#7d8590" font-size="11.5">@${esc(user.login)} · Synced ${updatedDate}</text>

    <g transform="translate(0, 54)">
      <rect x="0" y="0" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="14" y="23" fill="#9198a1" font-size="11.5" font-weight="600">PUBLIC REPOS</text>
      <text x="14" y="50" fill="#f0f6fc" font-size="24" font-weight="800">${user.public_repos}</text>

      <rect x="184" y="0" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="198" y="23" fill="#9198a1" font-size="11.5" font-weight="600">CONTRIBUTIONS (12M)</text>
      <text x="198" y="50" fill="#39d353" font-size="24" font-weight="800">${contribLastYear}</text>

      <rect x="0" y="78" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="14" y="101" fill="#9198a1" font-size="11.5" font-weight="600">LIVE DEPLOYMENTS</text>
      <text x="14" y="128" fill="#58a6ff" font-size="24" font-weight="800">${liveDemos}</text>

      <rect x="184" y="78" width="172" height="66" rx="10" fill="#161b22" stroke="#21262d"/>
      <text x="198" y="101" fill="#9198a1" font-size="11.5" font-weight="600">STARS / FOLLOWERS</text>
      <text x="198" y="128" fill="#f0f6fc" font-size="24" font-weight="800">${totalStars} / ${user.followers}</text>
    </g>
  </g>

  <!-- Divider -->
  <line x1="420" y1="26" x2="420" y2="224" stroke="#21262d" stroke-width="1.2"/>

  <!-- Right Panel: Top Languages -->
  <g transform="translate(454, 26)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
    <text x="0" y="16" fill="#58a6ff" font-size="14" font-weight="700" letter-spacing="0.4">TOP LANGUAGES (SOURCE REPOS)</text>
    <text x="0" y="34" fill="#7d8590" font-size="11.5">Computed across ${nonForks.length} non-fork repositories</text>

    <g transform="translate(0, 56)" clip-path="url(#barClip)">
      ${barSegments}
    </g>

    <g transform="translate(0, 86)">
      ${langRows}
    </g>
  </g>
</svg>
`;

  const outPath = path.resolve('assets/github-stats.svg');
  await fs.writeFile(outPath, svg, 'utf8');
  console.log(`Generated ${outPath} (${user.public_repos} repos, ${contribLastYear} contributions)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
