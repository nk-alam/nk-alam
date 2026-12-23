// Generates assets/github-stats.svg and assets/featured-work.svg from live GitHub APIs
// Run daily by .github/workflows/update-stats.yml
import fs from 'node:fs/promises';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'nk-alam';
const TOKEN = process.env.GITHUB_TOKEN || '';

const LANG_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Rust: '#dea584',
  Kotlin: '#a78bfa',
  PHP: '#6c7bbf',
  Python: '#3572a5',
  HTML: '#e34c26',
  CSS: '#563d7c',
  C: '#94a3b8',
  Java: '#b07219',
  Dart: '#00b4ab',
  Shell: '#34d399',
};

const FEATURED_SPECS = [
  {
    name: 'ktool',
    tag: 'Rust · v2.0.1',
    accent: '#38bdf8',
    icon: 'wrench',
    summary: 'Open-source cross-platform iOS IPA installer, signer & dynamic Apps Store with CLI.',
  },
  {
    name: 'Inputy',
    tag: 'TypeScript · npm',
    accent: '#818cf8',
    icon: 'code',
    summary: 'Lightweight, accessible React input component with built-in formatters & strict types.',
  },
  {
    name: 'Installer',
    tag: 'Kotlin · Android',
    accent: '#a78bfa',
    icon: 'download',
    summary: 'Native Android package installer utility engineered for fast on-device workflows.',
  },
  {
    name: 'waste',
    tag: 'Full-Stack',
    accent: '#34d399',
    icon: 'globe',
    summary: 'Smart waste management platform with Next.js dashboard, REST API & documentation.',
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
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'nk-alam-profile-stats',
  };
  if (TOKEN && url.includes('api.github.com')) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

function wrapTwoLines(text, maxLen = 48) {
  const words = text.split(/\s+/);
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    if ((line1 + ' ' + w).trim().length <= maxLen && !line2) {
      line1 = (line1 + ' ' + w).trim();
    } else {
      line2 = (line2 + ' ' + w).trim();
    }
  }
  return [line1, line2];
}

function animatedProjectIcon(kind, color) {
  if (kind === 'wrench') {
    return `<g class="iconSpin" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2L3 7v10l9 5 9-5V7l-9-5z"/>
        <path d="M3 7l9 5 9-5M12 12v10"/>
      </g>`;
  }
  if (kind === 'code') {
    return `<g stroke="${color}" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="8 7 3 12 8 17"/>
        <polyline points="16 7 21 12 16 17"/>
        <line class="iconBlink" x1="14" y1="5" x2="10" y2="19"/>
      </g>`;
  }
  if (kind === 'download') {
    return `<g stroke="${color}" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <g class="iconBounce"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/></g>
        <path d="M4 19h16"/>
      </g>`;
  }
  return `<g stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9"/>
      <ellipse class="iconPulse" cx="12" cy="12" rx="4" ry="9"/>
      <line x1="3" y1="12" x2="21" y2="12"/>
    </g>`;
}

function buildStatsSvg({
  user,
  nonForks,
  totalStars,
  contribLastYear,
  sortedLangs,
  totalLangRepos,
  contribList,
}) {
  const barWidth = 510;
  let offsetX = 0;
  const barSegments = sortedLangs
    .map(([lang, count], idx) => {
      const w =
        idx === sortedLangs.length - 1
          ? Math.max(8, barWidth - offsetX)
          : Math.max(12, Math.round((count / totalLangRepos) * barWidth));
      const color = LANG_COLORS[lang] || '#94a3b8';
      const rect = `<rect x="${offsetX}" y="0" width="${Math.max(4, w - 2)}" height="12" rx="4" fill="${color}"/>`;
      offsetX += w;
      return rect;
    })
    .join('\n      ');

  const langRows = sortedLangs
    .map(([lang, count], idx) => {
      const pct = ((count / totalLangRepos) * 100).toFixed(1);
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = col * 174;
      const y = row * 40;
      const color = LANG_COLORS[lang] || '#94a3b8';
      return `
      <g transform="translate(${x}, ${y})">
        <circle cx="6" cy="10" r="5" fill="${color}"/>
        <text x="18" y="14" fill="#f1f5f9" font-size="13.5" font-weight="600">${esc(lang)}</text>
        <text x="18" y="29" fill="#94a3b8" font-size="11.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${pct}% · ${count} repo${count === 1 ? '' : 's'}</text>
      </g>`;
    })
    .join('');

  // 30-week commit velocity bars
  const recentDays = (contribList || []).slice(-210);
  const weeklyTotals = [];
  for (let i = 0; i < recentDays.length; i += 7) {
    const sum = recentDays.slice(i, i + 7).reduce((acc, d) => acc + (d.count || 0), 0);
    weeklyTotals.push(sum);
  }
  while (weeklyTotals.length < 30) weeklyTotals.unshift(0);
  const maxWeek = Math.max(1, ...weeklyTotals);
  const sparkBars = weeklyTotals
    .slice(-30)
    .map((val, idx) => {
      const h = Math.max(4, Math.round((val / maxWeek) * 34));
      const x = idx * 17;
      const y = 34 - h;
      const color =
        val === 0
          ? '#1e293b'
          : val > maxWeek * 0.65
            ? '#34d399'
            : val > maxWeek * 0.3
              ? '#38bdf8'
              : '#2563eb';
      const delay = (idx * 0.08).toFixed(2);
      return `<rect class="${val > 0 ? 'spark' : ''}" style="animation-delay:${delay}s" x="${x}" y="${y}" width="11" height="${h}" rx="3" fill="${color}"/>`;
    })
    .join('');

  const updatedDate = new Date().toISOString().slice(0, 10);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300" width="1200" height="300" role="img" aria-label="Live GitHub engineering statistics for ${esc(USERNAME)}">
  <defs>
    <linearGradient id="gsBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070c18"/>
      <stop offset="100%" stop-color="#0d1527"/>
    </linearGradient>
    <linearGradient id="gsSweep" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#2563eb" stop-opacity="0"/>
      <stop offset="50%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#34d399" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="gsClip"><rect width="1200" height="300" rx="18"/></clipPath>
    <style>
      .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif; }
      .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
      @keyframes pulseDot { 0%, 100% { opacity: 0.45; } 50% { opacity: 1; } }
      @keyframes sparkGlow { 0%, 100% { opacity: 0.72; } 50% { opacity: 1; } }
      .live { animation: pulseDot 2.2s ease-in-out infinite; }
      .spark { animation: sparkGlow 3.2s ease-in-out infinite; }
    </style>
  </defs>

  <g clip-path="url(#gsClip)">
    <rect width="1200" height="300" rx="18" fill="url(#gsBg)"/>
    <rect x="-360" y="0" width="360" height="3" fill="url(#gsSweep)">
      <animate attributeName="x" from="-360" to="1220" dur="6.4s" repeatCount="indefinite"/>
    </rect>

    <!-- Left Panel: KPI Telemetry -->
    <g transform="translate(34, 28)">
      <circle class="live" cx="6" cy="9" r="4.2" fill="#34d399"/>
      <text class="mono" x="18" y="13" fill="#34d399" font-size="11.5" font-weight="600" letter-spacing="1.2">LIVE ENGINEERING TELEMETRY</text>
      <text class="sans" x="0" y="38" fill="#f8fafc" font-size="19" font-weight="700">@${esc(user.login)} · Snapshot</text>
      <text class="mono" x="0" y="56" fill="#64748b" font-size="11">Synced automatically · ${updatedDate}</text>

      <g transform="translate(0, 76)">
        <!-- Card 1: Public Repos -->
        <rect x="0" y="0" width="256" height="84" rx="14" fill="#0f182c" stroke="#1e3a8a"/>
        <rect x="16" y="16" width="34" height="34" rx="9" fill="#172554"/>
        <g transform="translate(24, 24) scale(0.75)" stroke="#60a5fa" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        </g>
        <text class="mono" x="62" y="29" fill="#94a3b8" font-size="11" font-weight="600">PUBLIC REPOS</text>
        <text class="sans" x="62" y="61" fill="#f8fafc" font-size="28" font-weight="800">${user.public_repos}</text>

        <!-- Card 2: 12M Contributions -->
        <rect x="272" y="0" width="256" height="84" rx="14" fill="#0f182c" stroke="#065f46"/>
        <rect x="288" y="16" width="34" height="34" rx="9" fill="#064e3b"/>
        <g transform="translate(296, 24) scale(0.75)" stroke="#34d399" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <polyline class="live" points="22 12 18 12 15 21 9 3 6 12 2 12"/>
        </g>
        <text class="mono" x="334" y="29" fill="#94a3b8" font-size="11" font-weight="600">CONTRIBUTIONS (12M)</text>
        <text class="sans" x="334" y="61" fill="#34d399" font-size="28" font-weight="800">${contribLastYear}</text>

        <!-- Card 3: Source Projects -->
        <rect x="0" y="98" width="256" height="84" rx="14" fill="#0f182c" stroke="#3730a3"/>
        <rect x="16" y="114" width="34" height="34" rx="9" fill="#1e1b4b"/>
        <g transform="translate(24, 122) scale(0.75)" stroke="#a78bfa" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
        </g>
        <text class="mono" x="62" y="127" fill="#94a3b8" font-size="11" font-weight="600">ORIGINAL REPOS</text>
        <text class="sans" x="62" y="159" fill="#c4b5fd" font-size="28" font-weight="800">${nonForks.length}</text>

        <!-- Card 4: Stars / Followers -->
        <rect x="272" y="98" width="256" height="84" rx="14" fill="#0f182c" stroke="#0c4a6e"/>
        <rect x="288" y="114" width="34" height="34" rx="9" fill="#082f49"/>
        <g transform="translate(296, 122) scale(0.75)" stroke="#38bdf8" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </g>
        <text class="mono" x="334" y="127" fill="#94a3b8" font-size="11" font-weight="600">STARS / FOLLOWERS</text>
        <text class="sans" x="334" y="159" fill="#7dd3fc" font-size="28" font-weight="800">${totalStars} / ${user.followers}</text>
      </g>
    </g>

    <!-- Vertical Divider -->
    <line x1="600" y1="30" x2="600" y2="270" stroke="#1e293b" stroke-width="1.2"/>

    <!-- Right Panel: Top Languages + 30-week Velocity -->
    <g transform="translate(636, 28)">
      <text class="mono" x="0" y="13" fill="#38bdf8" font-size="11.5" font-weight="600" letter-spacing="1.2">TOP LANGUAGES (SOURCE REPOS)</text>
      <text class="sans" x="0" y="38" fill="#f8fafc" font-size="19" font-weight="700">Primary Language Mix</text>
      <text class="mono" x="0" y="56" fill="#64748b" font-size="11">Across ${nonForks.length} non-fork repositories</text>

      <g transform="translate(0, 76)">
        ${barSegments}
      </g>

      <g transform="translate(0, 108)">
        ${langRows}
      </g>

      <text class="mono" x="0" y="206" fill="#94a3b8" font-size="11" font-weight="600" letter-spacing="0.8">30-WEEK COMMIT VELOCITY</text>
      <g transform="translate(0, 214)">
        ${sparkBars}
      </g>
    </g>
  </g>
  <rect x="0.6" y="0.6" width="1198.8" height="298.8" rx="17.4" fill="none" stroke="#1e293b" stroke-width="1.2"/>
</svg>
`;
}

function buildFeaturedSvg(repos) {
  const cards = FEATURED_SPECS.map((spec, idx) => {
    const repo = repos.find((r) => r.name.toLowerCase() === spec.name.toLowerCase());
    const lang = repo?.language || 'TypeScript';
    const color = LANG_COLORS[lang] || '#38bdf8';
    const stars = repo?.stargazers_count ?? 0;
    const forks = repo?.forks_count ?? 0;

    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 34 + col * 576;
    const y = 76 + row * 124;
    const delay = (idx * 0.9).toFixed(2);
    const [line1, line2] = wrapTwoLines(spec.summary, 48);

    return `
  <g transform="translate(${x}, ${y})">
    <rect width="556" height="108" rx="14" fill="#0f182c" stroke="#1e293b" stroke-width="1.2"/>
    <rect class="topLit" style="animation-delay:${delay}s" x="22" y="0" width="512" height="2.8" rx="1.4" fill="${spec.accent}"/>
    <rect x="18" y="22" width="44" height="44" rx="11" fill="#0b1324" stroke="${spec.accent}" stroke-opacity="0.45"/>
    <g transform="translate(28, 32)">
      ${animatedProjectIcon(spec.icon, spec.accent)}
    </g>
    <text class="sans" x="78" y="39" fill="#f8fafc" font-size="18" font-weight="700">${esc(spec.name)}</text>
    <rect x="412" y="22" width="126" height="24" rx="12" fill="#0b1324" stroke="${spec.accent}" stroke-opacity="0.48"/>
    <text class="mono" x="475" y="38" text-anchor="middle" fill="${spec.accent}" font-size="10.5" font-weight="600">${esc(spec.tag)}</text>
    <text class="sans" x="78" y="61" fill="#94a3b8" font-size="12.8">${esc(line1)}</text>
    <text class="sans" x="78" y="79" fill="#94a3b8" font-size="12.8">${esc(line2)}</text>
    <circle cx="84" cy="95" r="4.5" fill="${color}"/>
    <text class="sans" x="95" y="99" fill="#cbd5e1" font-size="11.5" font-weight="600">${esc(lang)}</text>
    <text class="mono" x="198" y="99" fill="#64748b" font-size="11.5">★ ${stars}   ⑂ ${forks}</text>
  </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 336" width="1200" height="336" role="img" aria-label="Featured Open-Source Projects for ${esc(USERNAME)}">
  <defs>
    <linearGradient id="fwBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070c18"/>
      <stop offset="100%" stop-color="#0c1426"/>
    </linearGradient>
    <style>
      .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif; }
      .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
      @keyframes topSweep { 0%, 25%, 100% { opacity: 0.25; } 10% { opacity: 1; } }
      @keyframes softPulse { 0%, 100% { opacity: 0.65; } 50% { opacity: 1; } }
      @keyframes softBounce { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(2.5px); } }
      @keyframes slowWobble { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
      .topLit { animation: topSweep 4.8s ease-in-out infinite; }
      .iconBlink { animation: softPulse 1.6s ease-in-out infinite; }
      .iconPulse { animation: softPulse 2.6s ease-in-out infinite; }
      .iconBounce { animation: softBounce 1.8s ease-in-out infinite; }
      .iconSpin { transform-origin: 12px 12px; animation: slowWobble 3.6s ease-in-out infinite; }
    </style>
  </defs>

  <rect width="1200" height="336" rx="18" fill="url(#fwBg)" stroke="#1e293b" stroke-width="1.2"/>
  <text class="mono" x="34" y="34" fill="#38bdf8" font-size="11" font-weight="600" letter-spacing="1.4">FEATURED OPEN-SOURCE WORK</text>
  <text class="sans" x="34" y="57" fill="#f8fafc" font-size="19" font-weight="700">Selected Systems, Web &amp; Mobile Projects</text>
  ${cards}
</svg>
`;
}

const FALLBACK_USER = { login: 'nk-alam', public_repos: 21, followers: 2 };
const FALLBACK_REPOS = [
  { name: 'ktool', language: 'Rust', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'Inputy', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'Installer', language: 'Kotlin', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'waste', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'waste-doc', language: 'HTML', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'waste_management', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'smart-waste', language: 'JavaScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'QBrain-v3', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'nanimade-complete-suite', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'custom-woo-elementor-addon', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'mobile-bottom-menu-pro', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'nanimade-gp-child-theme', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'e-commerce', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'advanced-portfolio', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'portfolio', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'pickbazar-admin', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'pickbazar-frontend', language: 'TypeScript', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'pickbazar-api', language: 'PHP', fork: false, stargazers_count: 0, forks_count: 0 },
  { name: 'nk-alam', language: 'JavaScript', fork: false, stargazers_count: 0, forks_count: 0 },
];

async function main() {
  const [user, repos, contrib] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`).catch(() => FALLBACK_USER),
    fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`).catch(() => FALLBACK_REPOS),
    fetchJson(`https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`).catch(() => null),
  ]);

  const nonForks = repos.filter((r) => !r.fork);
  const totalStars = repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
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
    contribLastYear,
    sortedLangs,
    totalLangRepos,
    contribList: contrib?.contributions ?? [],
  });
  const featuredSvg = buildFeaturedSvg(repos);

  await fs.mkdir(path.resolve('assets'), { recursive: true });
  await fs.writeFile(path.resolve('assets/github-stats.svg'), statsSvg, 'utf8');
  await fs.writeFile(path.resolve('assets/featured-work.svg'), featuredSvg, 'utf8');
  console.log(`Generated assets/github-stats.svg & assets/featured-work.svg (${nonForks.length} source repos, ${contribLastYear} contribs)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
