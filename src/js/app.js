// Main Portfolio & Live GitHub Explorer Controller
import {
  fetchUserProfile,
  fetchUserSocialAccounts,
  fetchUserRepos,
  fetchUserEvents,
  fetchProfileReadme,
  fetchRepoCommits,
  fetchContributions,
  rateLimitState,
  onRateLimitChange,
} from './github-api.js';
import {
  el,
  svgIcon,
  ICONS,
  getLangColor,
  formatRelativeTime,
  renderMarkdownInto,
  copyToClipboard,
  showToast,
  announce,
} from './utils.js';
import { createHeatmapSection } from './components/heatmap.js';
import { createRepoModal } from './components/repo-modal.js';
import { createConnectionsModal, createSettingsModal } from './components/profile-modal.js';
import { createCommandPalette } from './components/command-palette.js';
import { initAmbientCanvas } from './components/ambient-canvas.js';
import { initPortfolioAnimations, refreshScrollAnimations, scrollToSection } from './animations.js';

const DEFAULT_USER = 'nk-alam';

const CASE_STUDIES = [
  {
    repo: 'Inputy',
    badge: 'npm Package',
    title: 'Inputy — Accessible React Inputs',
    summary: 'Lightweight, zero-bloat React input component with built-in formatters, strict TypeScript types, and WCAG-conscious UX.',
    liveUrl: 'https://www.npmjs.com/package/inputy',
    liveLabel: 'View on npm',
  },
  {
    repo: 'waste',
    badge: 'Full-Stack Suite',
    title: 'Smart Waste Management Platform',
    summary: 'End-to-end environmental operations suite spanning a Next.js dashboard, Node.js REST API (waste-api), and docs portal.',
    liveUrl: 'https://waste-bwu.vercel.app',
    liveLabel: 'Live App',
  },
  {
    repo: 'advanced-portfolio',
    badge: 'Web Experience',
    title: 'Advanced Developer Portfolio',
    summary: 'Interactive personal showcase engineered with TypeScript and Next.js for Core Web Vitals and responsive storytelling.',
    liveUrl: 'https://nkalam.vercel.app',
    liveLabel: 'Visit Live',
  },
  {
    repo: 'nanimade-complete-suite',
    badge: 'E-Commerce',
    title: 'Nanimade WooCommerce Suite',
    summary: 'Custom commerce suite featuring bespoke Elementor addons, mobile bottom navigation plugin, and child theme architecture.',
    liveUrl: null,
    liveLabel: null,
  },
];

const NK_ALAM_TECH_STACK = [
  { name: 'TypeScript', cat: 'Languages' },
  { name: 'JavaScript', cat: 'Languages' },
  { name: 'Python', cat: 'Languages' },
  { name: 'Kotlin', cat: 'Languages' },
  { name: 'Java', cat: 'Languages' },
  { name: 'PHP', cat: 'Languages' },
  { name: 'C', cat: 'Languages' },
  { name: 'React', cat: 'Frontend' },
  { name: 'Next.js', cat: 'Frontend' },
  { name: 'Vue.js', cat: 'Frontend' },
  { name: 'Tailwind CSS', cat: 'Frontend' },
  { name: 'Sass', cat: 'Frontend' },
  { name: 'HTML5 / CSS3', cat: 'Frontend' },
  { name: 'Node.js', cat: 'Backend' },
  { name: 'Express.js', cat: 'Backend' },
  { name: 'FastAPI', cat: 'Backend' },
  { name: 'Nginx', cat: 'Backend' },
  { name: 'React Native', cat: 'Mobile' },
  { name: 'Flutter', cat: 'Mobile' },
  { name: 'Kotlin Android', cat: 'Mobile' },
  { name: 'PostgreSQL', cat: 'Databases' },
  { name: 'MongoDB', cat: 'Databases' },
  { name: 'Redis', cat: 'Databases' },
  { name: 'MySQL', cat: 'Databases' },
  { name: 'Firebase', cat: 'Databases' },
  { name: 'GraphQL', cat: 'Databases' },
  { name: 'Docker', cat: 'Cloud & DevOps' },
  { name: 'Kubernetes', cat: 'Cloud & DevOps' },
  { name: 'AWS', cat: 'Cloud & DevOps' },
  { name: 'GCP', cat: 'Cloud & DevOps' },
  { name: 'Azure', cat: 'Cloud & DevOps' },
  { name: 'Vercel', cat: 'Cloud & DevOps' },
  { name: 'Linux / Bash', cat: 'Tools' },
  { name: 'Git', cat: 'Tools' },
  { name: 'Figma', cat: 'Tools' },
];

const HERO_PHRASES = [
  'Full-Stack Engineer @ ProCody Studios',
  'TypeScript · Next.js · Node.js · FastAPI',
  'React Native · Flutter · Kotlin Android',
  'Docker · Kubernetes · AWS · PostgreSQL',
];

const state = {
  username: new URLSearchParams(location.search).get('user') || DEFAULT_USER,
  user: null,
  repos: [],
  events: [],
  contribTotal: null,
  readmeText: '',
  activeTab: 'overview',
  repoFilters: {
    query: '',
    type: 'all',
    language: 'all',
    sort: 'updated',
    showAll: false,
  },
  stackFilter: 'All',
  readmeRawMode: false,
};

/* Theme Override Controller */
const themeMeta = document.querySelector('meta[name="color-scheme"]');
const themeBtn = document.getElementById('theme-toggle');
const systemDarkMql = window.matchMedia('(prefers-color-scheme: dark)');

function getResolvedScheme() {
  const stored = localStorage.getItem('color-scheme');
  if (stored === 'light' || stored === 'dark') return stored;
  return systemDarkMql.matches ? 'dark' : 'light';
}

function syncThemeButton() {
  if (!themeBtn) return;
  const resolved = getResolvedScheme();
  const next = resolved === 'dark' ? 'light' : 'dark';
  themeBtn.setAttribute('aria-label', `Switch to ${next} theme`);
  themeBtn.querySelector('[data-theme-label]').textContent = resolved === 'dark' ? 'Dark' : 'Light';
}

function toggleColorScheme() {
  const current = getResolvedScheme();
  const target = current === 'dark' ? 'light' : 'dark';
  const systemPref = systemDarkMql.matches ? 'dark' : 'light';
  try {
    if (target === systemPref) {
      localStorage.removeItem('color-scheme');
      themeMeta.content = 'light dark';
    } else {
      localStorage.setItem('color-scheme', target);
      themeMeta.content = target;
    }
  } catch {
    themeMeta.content = target;
  }
  syncThemeButton();
  announce(`Switched to ${target} theme`);
}

window.addEventListener('storage', (e) => {
  if (e.key === 'color-scheme') {
    themeMeta.content = e.newValue ?? 'light dark';
    syncThemeButton();
  }
});
systemDarkMql.addEventListener('change', syncThemeButton);
themeBtn?.addEventListener('click', toggleColorScheme);
syncThemeButton();

/* Accessible Tablist Controller */
const tablist = document.getElementById('profile-tablist');
const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));

function activateTab(tabId, { focusTab = false } = {}) {
  state.activeTab = tabId;
  for (const tab of tabs) {
    const selected = tab.dataset.tab === tabId;
    tab.setAttribute('aria-selected', String(selected));
    tab.setAttribute('tabindex', selected ? '0' : '-1');
    if (selected) {
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
      if (focusTab) tab.focus();
    }
  }
  for (const panel of panels) {
    const match = panel.id === `panel-${tabId}`;
    if (match) {
      panel.removeAttribute('hidden');
      panel.setAttribute('tabindex', '0');
    } else {
      panel.setAttribute('hidden', 'until-found');
      panel.removeAttribute('tabindex');
    }
  }
  refreshScrollAnimations();
}

tablist.addEventListener('click', (e) => {
  const btn = e.target.closest('[role="tab"]');
  if (btn) activateTab(btn.dataset.tab);
});

tablist.addEventListener('keydown', (e) => {
  const currentIdx = tabs.indexOf(document.activeElement);
  if (currentIdx === -1) return;
  let nextIdx = null;
  if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = tabs.length - 1;
  if (nextIdx !== null) {
    e.preventDefault();
    activateTab(tabs[nextIdx].dataset.tab, { focusTab: true });
  }
});

for (const panel of panels) {
  panel.addEventListener('beforematch', () => activateTab(panel.id.replace('panel-', '')));
}

if (!CSS.supports('animation-timeline', 'scroll()')) {
  const firstTab = tabs[0];
  const lastTab = tabs[tabs.length - 1];
  if (firstTab && lastTab) {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          tablist.classList.toggle(
            entry.target === firstTab ? 'more-start' : 'more-end',
            entry.intersectionRatio < 1,
          );
        }
      },
      { root: tablist, threshold: 1, rootMargin: '1px' },
    );
    obs.observe(firstTab);
    obs.observe(lastTab);
  }
}

/* Modals, Heatmap & Canvas */
const repoModal = createRepoModal();
const connectionsModal = createConnectionsModal({
  onInspectUser: (username) => loadProfile(username),
});
const settingsModal = createSettingsModal({
  onReloadData: (force) => loadProfile(state.username, { forceRefresh: force }),
});
const commandPalette = createCommandPalette({
  getRepos: () => state.repos,
  onSelectTab: (tabId) => {
    activateTab(tabId);
    scrollToSection('#github-live');
  },
  onOpenRepo: (repo) => repoModal.open(state.username, repo.name, repo),
  onInspectUser: (username) => loadProfile(username),
  onToggleTheme: toggleColorScheme,
  onOpenSettings: () => settingsModal.open(),
});

const heatmapSection = createHeatmapSection();
initAmbientCanvas(document.getElementById('ambient-canvas'));

/* Global Shortcuts & Header Buttons */
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    commandPalette.open();
  }
});
document.getElementById('cmd-trigger')?.addEventListener('click', () => commandPalette.open());
document.getElementById('settings-btn')?.addEventListener('click', () => settingsModal.open());
document.getElementById('refresh-btn')?.addEventListener('click', () => {
  showToast(`Refreshing @${state.username} from GitHub…`);
  loadProfile(state.username, { forceRefresh: true });
});
document.getElementById('copy-email-btn')?.addEventListener('click', () => {
  copyToClipboard('nkalam.ind@gmail.com', 'Copied nkalam.ind@gmail.com');
});

const quotaPill = document.getElementById('quota-pill');
onRateLimitChange((rl) => {
  if (!quotaPill || rl.remaining === null) return;
  quotaPill.textContent = `API ${rl.remaining}/${rl.limit}`;
});

/* Typewriter Ticker with WCAG Pause Control */
let typewriterTimer = null;
function startHeroTypewriter(textEl, toggleBtn) {
  if (typewriterTimer) clearTimeout(typewriterTimer);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = reducedMotion;
  let phraseIdx = 0;
  let charIdx = HERO_PHRASES[0].length;
  let deleting = false;

  textEl.textContent = HERO_PHRASES[0];
  const updateLabel = () => {
    toggleBtn.textContent = paused ? 'Play' : 'Pause';
    toggleBtn.setAttribute('aria-label', paused ? 'Play role ticker' : 'Pause role ticker');
  };
  updateLabel();

  toggleBtn.onclick = () => {
    paused = !paused;
    updateLabel();
    if (!paused) tick();
    else if (typewriterTimer) clearTimeout(typewriterTimer);
  };

  function tick() {
    if (paused) return;
    const current = HERO_PHRASES[phraseIdx];
    if (!deleting) {
      if (charIdx < current.length) {
        charIdx += 1;
        textEl.textContent = current.slice(0, charIdx);
        typewriterTimer = setTimeout(tick, 34);
      } else {
        deleting = true;
        typewriterTimer = setTimeout(tick, 2400);
      }
    } else if (charIdx > 0) {
      charIdx -= 1;
      textEl.textContent = current.slice(0, charIdx);
      typewriterTimer = setTimeout(tick, 18);
    } else {
      deleting = false;
      phraseIdx = (phraseIdx + 1) % HERO_PHRASES.length;
      typewriterTimer = setTimeout(tick, 350);
    }
  }

  if (!paused) {
    typewriterTimer = setTimeout(() => {
      deleting = true;
      tick();
    }, 2600);
  }
}

/* Render Hero KPIs & Telemetry Card */
function renderHero() {
  const u = state.user;
  const repos = state.repos;
  if (!u) return;

  const nonForks = repos.filter((r) => !r.fork);
  const liveDemos = repos.filter((r) => Boolean(r.homepage && r.homepage.startsWith('http'))).length;
  const isDefault = u.login.toLowerCase() === DEFAULT_USER;

  document.getElementById('hero-kpis').replaceChildren(
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Public Repos', svgIcon(ICONS.repo)]),
      el('strong', { class: 'kpi-value' }, String(u.public_repos)),
      el('span', { class: 'kpi-sub' }, `${nonForks.length} source repos`),
    ]),
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Contributions', svgIcon(ICONS.commit)]),
      el('strong', { class: 'kpi-value' }, state.contribTotal !== null ? String(state.contribTotal) : '…'),
      el('span', { class: 'kpi-sub' }, 'Past 12 months'),
    ]),
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Deployments', svgIcon(ICONS.external)]),
      el('strong', { class: 'kpi-value' }, String(liveDemos)),
      el('span', { class: 'kpi-sub' }, 'Live web & npm'),
    ]),
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Network', svgIcon(ICONS.people)]),
      el('strong', { class: 'kpi-value' }, String(u.followers)),
      el(
        'button',
        {
          type: 'button',
          class: 'follow-btn',
          style: 'padding: 0; font-size: 0.72rem; justify-content: flex-start;',
          onClick: () => connectionsModal.open(u.login, 'followers'),
        },
        `${u.followers} followers · ${u.following} following`,
      ),
    ]),
  );

  const tickerText = el('span', {}, isDefault ? HERO_PHRASES[0] : u.bio || `@${u.login}`);
  const pauseBtn = el('button', { type: 'button', class: 'btn btn-sm', style: 'margin-inline-start: auto;' }, 'Pause');

  const codeBlock = [
    `export const engineer = {`,
    `  name: "${u.name || u.login}",`,
    `  handle: "@${u.login}",`,
    `  studio: "${u.company || 'Independent'}",`,
    `  location: "${u.location || 'Remote'}",`,
    `  repos: ${u.public_repos},`,
    `};`,
  ].join('\n');

  document.getElementById('hero-telemetry').replaceChildren(
    el('div', { class: 'telemetry-top' }, [
      el('img', {
        class: 'avatar-img',
        src: u.avatar_url,
        alt: `${u.name || u.login} avatar`,
        width: '68',
        height: '68',
      }),
      el('div', { style: 'min-inline-size: 0; display: grid; gap: 0.15rem;' }, [
        el('strong', { style: 'font-size: var(--text-lg);' }, u.name || u.login),
        el('span', { style: 'font-family: var(--font-mono); font-size: var(--text-xs); color: var(--text-secondary);' }, `@${u.login} · ${u.company || 'GitHub'}`),
      ]),
      isDefault ? pauseBtn : null,
    ]),
    el('div', { class: 'hero-typing' }, [
      tickerText,
      isDefault ? el('span', { class: 'typing-cursor', 'aria-hidden': 'true' }) : null,
    ]),
    el('pre', { class: 'telemetry-code' }, el('code', {}, codeBlock)),
    el('div', { class: 'follow-row' }, [
      el('a', { class: 'btn btn-sm', href: u.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub'),
      el('a', { class: 'btn btn-sm', href: 'https://www.linkedin.com/in/nk-alam/', target: '_blank', rel: 'noopener noreferrer' }, 'LinkedIn'),
      el('button', { type: 'button', class: 'btn btn-sm', onClick: () => commandPalette.open() }, 'Inspect Another @user'),
    ]),
  );

  if (isDefault) startHeroTypewriter(tickerText, pauseBtn);
}

/* Render Selected Case Studies */
function renderFeaturedWork() {
  const grid = document.getElementById('featured-work-grid');
  const repos = state.repos;
  const isDefault = state.user?.login?.toLowerCase() === DEFAULT_USER;

  const cards = (isDefault
    ? CASE_STUDIES.map((cs) => ({
        ...cs,
        repoObj: repos.find((r) => r.name.toLowerCase() === cs.repo.toLowerCase()) || null,
      }))
    : repos
        .filter((r) => !r.fork)
        .slice(0, 4)
        .map((r) => ({
          repo: r.name,
          badge: r.language || 'Repository',
          title: r.name,
          summary: r.description || 'Public repository on GitHub.',
          liveUrl: r.homepage && r.homepage.startsWith('http') ? r.homepage : null,
          liveLabel: 'Live Demo',
          repoObj: r,
        }))
  ).map((item) => {
    const r = item.repoObj;
    const lang = r?.language || 'TypeScript';
    const stars = r?.stargazers_count ?? 0;
    const forks = r?.forks_count ?? 0;

    return el('article', { class: 'bento-card case-card' }, [
      el('div', { class: 'case-top' }, [
        el('span', { class: 'case-badge' }, item.badge),
        el('span', { class: 'repo-meta-item', style: 'font-size: var(--text-xs); color: var(--text-secondary);' }, [
          el('span', { class: 'lang-dot', style: `background: ${getLangColor(lang)}` }),
          lang,
        ]),
      ]),
      el('h3', { class: 'case-title' }, item.title),
      el('p', { class: 'case-desc' }, item.summary),
      el('div', { class: 'repo-meta' }, [
        el('span', { class: 'repo-meta-item' }, [svgIcon(ICONS.star), `${stars} stars`]),
        el('span', { class: 'repo-meta-item' }, [svgIcon(ICONS.fork), `${forks} forks`]),
        r?.pushed_at ? el('span', { class: 'repo-meta-item' }, `Updated ${formatRelativeTime(r.pushed_at)}`) : null,
      ]),
      el('div', { class: 'case-actions' }, [
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            onClick: () => repoModal.open(state.username, item.repo, r),
          },
          'Inspect Source',
        ),
        item.liveUrl
          ? el(
              'a',
              {
                class: 'btn btn-sm',
                href: item.liveUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
              [svgIcon(ICONS.external), item.liveLabel || 'Live'],
            )
          : null,
        r?.html_url
          ? el(
              'a',
              {
                class: 'btn btn-sm',
                href: r.html_url,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
              'GitHub',
            )
          : null,
      ]),
    ]);
  });

  grid.replaceChildren(...cards);
}

/* Repository Card Factory */
function createRepoCard(repo) {
  const liveUrl = repo.homepage
    ? repo.homepage.startsWith('http')
      ? repo.homepage
      : `https://${repo.homepage}`
    : null;

  return el('article', { class: 'repo-card' }, [
    el('div', { class: 'repo-card-top' }, [
      el(
        'button',
        {
          type: 'button',
          class: 'repo-title-btn',
          onClick: () => repoModal.open(state.username, repo.name, repo),
        },
        [svgIcon(ICONS.repo), repo.name],
      ),
      el('span', { class: 'repo-visibility' }, repo.fork ? 'Fork' : 'Public'),
    ]),
    el('p', { class: 'repo-desc' }, repo.description || 'Repository source & live project files on GitHub.'),
    el('div', { class: 'repo-meta' }, [
      repo.language
        ? el('span', { class: 'repo-meta-item' }, [
            el('span', { class: 'lang-dot', style: `background: ${getLangColor(repo.language)}` }),
            repo.language,
          ])
        : null,
      el('span', { class: 'repo-meta-item' }, [svgIcon(ICONS.star), String(repo.stargazers_count)]),
      el('span', { class: 'repo-meta-item' }, [svgIcon(ICONS.fork), String(repo.forks_count)]),
      el('span', { class: 'repo-meta-item' }, `Updated ${formatRelativeTime(repo.pushed_at || repo.updated_at)}`),
    ]),
    el('div', { class: 'repo-card-actions' }, [
      el('button', { type: 'button', class: 'btn btn-sm', onClick: () => repoModal.open(state.username, repo.name, repo) }, 'Inspect Repo'),
      liveUrl
        ? el('a', { class: 'btn btn-sm', href: liveUrl, target: '_blank', rel: 'noopener noreferrer' }, [svgIcon(ICONS.external), 'Live Demo'])
        : null,
      el('a', { class: 'btn btn-sm', href: repo.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub'),
    ]),
  ]);
}

/* Overview Tab (Heatmap + Language Distribution) */
function renderOverview() {
  const panelInner = document.getElementById('overview-content');
  const nonForks = state.repos.filter((r) => !r.fork);
  const langCounts = {};
  for (const r of nonForks) {
    if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
  }
  const sortedLangs = Object.entries(langCounts).sort((a, b) => b[1] - a[1]);
  const totalLangRepos = sortedLangs.reduce((s, [, c]) => s + c, 0) || 1;

  const langCard = el('section', { class: 'card' }, [
    el('div', { class: 'card-header' }, [
      el('h3', { class: 'card-title' }, 'Language Distribution'),
      el('span', { class: 'card-subtitle' }, 'Click any language to filter repositories'),
    ]),
    sortedLangs.length > 0
      ? el(
          'div',
          { class: 'lang-bar', role: 'img', 'aria-label': 'Languages across public repositories' },
          sortedLangs.map(([lang, count]) =>
            el('span', {
              class: 'lang-segment',
              style: `width: ${((count / totalLangRepos) * 100).toFixed(1)}%; background: ${getLangColor(lang)}`,
              title: `${lang}: ${count} repos`,
            }),
          ),
        )
      : el('p', { class: 'card-subtitle' }, 'No primary language metadata yet.'),
    el(
      'ul',
      { class: 'lang-list' },
      sortedLangs.map(([lang, count]) =>
        el('li', {}, [
          el(
            'button',
            {
              type: 'button',
              class: 'lang-chip',
              onClick: () => {
                state.repoFilters.language = lang;
                activateTab('repositories');
                renderRepositories();
              },
            },
            [
              el('span', { class: 'lang-name' }, [
                el('span', { class: 'lang-dot', style: `background: ${getLangColor(lang)}` }),
                lang,
              ]),
              el('span', { class: 'lang-pct' }, `${Math.round((count / totalLangRepos) * 100)}% (${count})`),
            ],
          ),
        ]),
      ),
    ),
  ]);

  panelInner.replaceChildren(heatmapSection.element, langCard);
}

/* Repositories Tab */
function renderRepositories() {
  const container = document.getElementById('repositories-content');
  const repos = state.repos;
  const languages = Array.from(new Set(repos.map((r) => r.language).filter(Boolean))).sort();

  const searchInput = el('input', {
    id: 'repo-search-input',
    type: 'search',
    class: 'input',
    placeholder: 'Find a repository by name, description, or topic…',
    value: state.repoFilters.query,
  });

  const typeSelect = el('select', { id: 'repo-type-select', class: 'select', 'aria-label': 'Filter by repository type' }, [
    el('option', { value: 'all', selected: state.repoFilters.type === 'all' }, 'Type: All'),
    el('option', { value: 'sources', selected: state.repoFilters.type === 'sources' }, 'Type: Sources'),
    el('option', { value: 'forks', selected: state.repoFilters.type === 'forks' }, 'Type: Forks'),
    el('option', { value: 'demo', selected: state.repoFilters.type === 'demo' }, 'Has Live Demo'),
  ]);

  const langSelect = el('select', { id: 'repo-lang-select', class: 'select', 'aria-label': 'Filter by language' }, [
    el('option', { value: 'all', selected: state.repoFilters.language === 'all' }, 'Language: All'),
    ...languages.map((l) => el('option', { value: l, selected: state.repoFilters.language === l }, l)),
  ]);

  const sortSelect = el('select', { id: 'repo-sort-select', class: 'select', 'aria-label': 'Sort repositories' }, [
    el('option', { value: 'updated', selected: state.repoFilters.sort === 'updated' }, 'Sort: Last updated'),
    el('option', { value: 'stars', selected: state.repoFilters.sort === 'stars' }, 'Sort: Most stars'),
    el('option', { value: 'forks', selected: state.repoFilters.sort === 'forks' }, 'Sort: Most forks'),
    el('option', { value: 'name', selected: state.repoFilters.sort === 'name' }, 'Sort: Name (A–Z)'),
  ]);

  const countLabel = el('span', { class: 'card-subtitle', 'aria-live': 'polite' });
  const resultsGrid = el('div', { class: 'repo-grid' });
  const footerWrap = el('div', { style: 'display: flex; justify-content: center;' });

  function applyFilter() {
    const q = state.repoFilters.query.trim().toLowerCase();
    const filtered = repos.filter((r) => {
      if (state.repoFilters.type === 'sources' && r.fork) return false;
      if (state.repoFilters.type === 'forks' && !r.fork) return false;
      if (state.repoFilters.type === 'demo' && !(r.homepage && r.homepage.startsWith('http'))) return false;
      if (state.repoFilters.language !== 'all' && r.language !== state.repoFilters.language) return false;
      if (q) {
        const hay = `${r.name} ${r.description || ''} ${r.language || ''} ${(r.topics || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.repoFilters.sort === 'stars') return b.stargazers_count - a.stargazers_count;
      if (state.repoFilters.sort === 'forks') return b.forks_count - a.forks_count;
      if (state.repoFilters.sort === 'name') return a.name.localeCompare(b.name);
      return new Date(b.pushed_at || b.updated_at) - new Date(a.pushed_at || a.updated_at);
    });

    countLabel.textContent = `Showing ${filtered.length} of ${repos.length} repositories`;

    if (filtered.length === 0) {
      resultsGrid.replaceChildren(
        el('div', { class: 'empty-state', style: 'grid-column: 1 / -1;' }, [
          el('p', {}, 'No repositories match your current filters.'),
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm',
              onClick: () => {
                state.repoFilters = { query: '', type: 'all', language: 'all', sort: 'updated', showAll: false };
                renderRepositories();
              },
            },
            'Reset Filters',
          ),
        ]),
      );
      footerWrap.replaceChildren();
      return;
    }

    const limit = state.repoFilters.showAll ? filtered.length : 12;
    resultsGrid.replaceChildren(...filtered.slice(0, limit).map(createRepoCard));

    if (filtered.length > 12) {
      footerWrap.replaceChildren(
        el(
          'button',
          {
            type: 'button',
            class: 'btn',
            onClick: () => {
              state.repoFilters.showAll = !state.repoFilters.showAll;
              applyFilter();
            },
          },
          state.repoFilters.showAll ? 'Show fewer' : `Show all ${filtered.length} repositories`,
        ),
      );
    } else {
      footerWrap.replaceChildren();
    }
  }

  let debounceId;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceId);
    debounceId = setTimeout(() => {
      state.repoFilters.query = searchInput.value;
      applyFilter();
    }, 120);
  });
  typeSelect.addEventListener('change', () => { state.repoFilters.type = typeSelect.value; applyFilter(); });
  langSelect.addEventListener('change', () => { state.repoFilters.language = langSelect.value; applyFilter(); });
  sortSelect.addEventListener('change', () => { state.repoFilters.sort = sortSelect.value; applyFilter(); });

  container.replaceChildren(
    el('section', { class: 'card' }, [
      el('div', { class: 'card-header' }, [
        el('h3', { class: 'card-title' }, 'Public Repositories'),
        countLabel,
      ]),
      el('div', { class: 'repo-toolbar' }, [
        el('div', {}, [
          el('label', { for: 'repo-search-input', class: 'visually-hidden' }, 'Search repositories'),
          searchInput,
        ]),
        typeSelect,
        langSelect,
        sortSelect,
      ]),
    ]),
    resultsGrid,
    footerWrap,
  );
  applyFilter();
}

/* Activity Tab */
async function renderActivity() {
  const container = document.getElementById('activity-content');
  const events = state.events;

  if (Array.isArray(events) && events.length > 0) {
    const list = el(
      'ol',
      { class: 'timeline' },
      events.slice(0, 25).map((ev) => {
        const repoName = ev.repo?.name || '';
        let summary = `${ev.type} on ${repoName}`;
        let detail = '';
        if (ev.type === 'PushEvent') {
          const count = ev.payload?.size || ev.payload?.commits?.length || 1;
          summary = `Pushed ${count} commit${count === 1 ? '' : 's'} to ${repoName}`;
          detail = ev.payload?.commits?.[0]?.message || '';
        } else if (ev.type === 'CreateEvent') {
          summary = `Created ${ev.payload?.ref_type || 'resource'} ${ev.payload?.ref || ''} in ${repoName}`;
        } else if (ev.type === 'WatchEvent') {
          summary = `Starred ${repoName}`;
        } else if (ev.type === 'ForkEvent') {
          summary = `Forked ${repoName}`;
        }
        return el('li', { class: 'timeline-item' }, [
          el('div', { class: 'timeline-icon', 'aria-hidden': 'true' }, svgIcon(ICONS.commit)),
          el('div', { class: 'timeline-body' }, [
            el('span', { class: 'timeline-title' }, summary),
            detail ? el('div', { class: 'timeline-detail' }, detail) : null,
            el('span', { class: 'timeline-time' }, formatRelativeTime(ev.created_at)),
          ]),
        ]);
      }),
    );
    container.replaceChildren(
      el('section', { class: 'card' }, [
        el('div', { class: 'card-header' }, [el('h3', { class: 'card-title' }, 'Live Public GitHub Events')]),
        list,
      ]),
    );
    return;
  }

  const recentRepos = [...state.repos]
    .filter((r) => !r.fork)
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
    .slice(0, 6);

  const commitResults = await Promise.all(
    recentRepos.map(async (r) => {
      try {
        const commits = await fetchRepoCommits(state.username, r.name);
        return { repo: r, commits: Array.isArray(commits) ? commits.slice(0, 2) : [] };
      } catch {
        return { repo: r, commits: [] };
      }
    }),
  );

  const timelineItems = [];
  for (const { repo, commits } of commitResults) {
    for (const c of commits) {
      timelineItems.push({
        repo,
        sha: c.sha,
        url: c.html_url,
        message: (c.commit?.message || '').split('\n')[0],
        date: c.commit?.author?.date || repo.pushed_at,
      });
    }
  }
  timelineItems.sort((a, b) => new Date(b.date) - new Date(a.date));

  container.replaceChildren(
    el('div', { class: 'notice-banner' }, 'GitHub’s /events/public stream retains only the trailing 90 days. Showing live commit history from the most recently pushed repositories.'),
    el('section', { class: 'card' }, [
      el('div', { class: 'card-header' }, [el('h3', { class: 'card-title' }, 'Recent Repository Commits')]),
      timelineItems.length > 0
        ? el(
            'ol',
            { class: 'timeline' },
            timelineItems.map((item) =>
              el('li', { class: 'timeline-item' }, [
                el('div', { class: 'timeline-icon', 'aria-hidden': 'true' }, svgIcon(ICONS.commit)),
                el('div', { class: 'timeline-body' }, [
                  el('div', { style: 'display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem;' }, [
                    el('button', { type: 'button', class: 'repo-title-btn', style: 'font-size: var(--text-sm);', onClick: () => repoModal.open(state.username, item.repo.name, item.repo) }, item.repo.name),
                    el('a', { class: 'commit-sha', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, item.sha.slice(0, 7)),
                  ]),
                  el('div', { class: 'timeline-detail' }, item.message),
                  el('span', { class: 'timeline-time' }, formatRelativeTime(item.date)),
                ]),
              ]),
            ),
          )
        : el('div', { class: 'empty-state' }, 'No recent public commits returned.'),
    ]),
  );
}

/* README Tab */
async function renderReadmeTab() {
  const container = document.getElementById('readme-content');
  const mdText = state.readmeText;

  const toggleBtn = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-sm',
      onClick: () => {
        state.readmeRawMode = !state.readmeRawMode;
        renderReadmeTab();
      },
    },
    state.readmeRawMode ? 'Rendered View' : 'Raw Markdown',
  );

  const copyBtn = el(
    'button',
    { type: 'button', class: 'btn btn-sm', onClick: () => copyToClipboard(mdText || '', 'Copied README.md') },
    [svgIcon(ICONS.copy), 'Copy'],
  );

  const body = el('div', { class: 'markdown-body' });
  container.replaceChildren(
    el('section', { class: 'card' }, [
      el('div', { class: 'card-header' }, [
        el('h3', { class: 'card-title' }, `${state.username} / README.md`),
        el('div', { style: 'display: flex; gap: 0.4rem;' }, [toggleBtn, copyBtn]),
      ]),
      body,
    ]),
  );

  if (!mdText) {
    body.replaceChildren(el('p', { class: 'card-subtitle' }, 'No profile README.md found.'));
    return;
  }
  if (state.readmeRawMode) body.replaceChildren(el('pre', {}, el('code', {}, mdText)));
  else await renderMarkdownInto(body, mdText);
}

/* Tech Stack Section */
function renderStackSection() {
  const container = document.getElementById('stack-container');
  const isDefault = state.user?.login?.toLowerCase() === DEFAULT_USER;
  const items = isDefault
    ? NK_ALAM_TECH_STACK
    : Array.from(new Set(state.repos.map((r) => r.language).filter(Boolean))).map((name) => ({ name, cat: 'Languages' }));

  const categories = ['All', ...new Set(items.map((i) => i.cat))];
  if (!categories.includes(state.stackFilter)) state.stackFilter = 'All';

  const tabsEl = el('div', { class: 'stack-tabs', role: 'group', 'aria-label': 'Filter technology stack' });
  const gridEl = el('div', { class: 'stack-grid' });

  function update() {
    tabsEl.replaceChildren(
      ...categories.map((cat) =>
        el(
          'button',
          {
            type: 'button',
            class: 'chip-btn btn-sm',
            'aria-pressed': String(state.stackFilter === cat),
            onClick: () => {
              state.stackFilter = cat;
              update();
            },
          },
          cat,
        ),
      ),
    );
    const filtered = state.stackFilter === 'All' ? items : items.filter((i) => i.cat === state.stackFilter);
    gridEl.replaceChildren(
      ...filtered.map((item) =>
        el('span', { class: 'tech-pill' }, [
          item.name,
          state.stackFilter === 'All' ? el('span', { class: 'tech-cat-tag' }, `· ${item.cat}`) : null,
        ]),
      ),
    );
  }
  update();
  container.replaceChildren(tabsEl, gridEl);
}

/* Main Loader */
async function loadProfile(username, { forceRefresh = false } = {}) {
  state.username = username.trim() || DEFAULT_USER;
  document.title = `${state.username} — Full-Stack, Mobile & Cloud Systems Engineer`;

  const url = new URL(location.href);
  if (state.username.toLowerCase() === DEFAULT_USER) url.searchParams.delete('user');
  else url.searchParams.set('user', state.username);
  history.replaceState(null, '', url);

  try {
    const [user, , repos, events, readme, contrib] = await Promise.all([
      fetchUserProfile(state.username, { forceRefresh }),
      fetchUserSocialAccounts(state.username, { forceRefresh }),
      fetchUserRepos(state.username, { forceRefresh }),
      fetchUserEvents(state.username, { forceRefresh }).catch(() => []),
      fetchProfileReadme(state.username, { forceRefresh }).catch(() => ''),
      fetchContributions(state.username, 'last', forceRefresh).catch(() => null),
    ]);

    state.user = user;
    state.repos = Array.isArray(repos) ? repos : [];
    state.events = Array.isArray(events) ? events : [];
    state.readmeText = readme;
    state.contribTotal = contrib?.total?.lastYear ?? null;

    document.getElementById('brand-handle').textContent = user.name || user.login;
    document.getElementById('repo-tab-count').textContent = String(state.repos.length);
    document.getElementById('activity-tab-count').textContent = String(state.events.length || state.repos.filter((r) => !r.fork).length);

    renderHero();
    renderFeaturedWork();
    renderOverview();
    renderRepositories();
    renderActivity();
    renderReadmeTab();
    renderStackSection();

    const createdYear = new Date(user.created_at).getFullYear();
    await heatmapSection.load(state.username, 'last', { createdYear, forceRefresh });
    refreshScrollAnimations();
  } catch (err) {
    document.getElementById('hero-telemetry').replaceChildren(
      el('div', { class: 'empty-state' }, [
        el('strong', {}, 'Could not load GitHub profile'),
        el('p', { class: 'card-subtitle' }, err.message),
        el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => settingsModal.open() }, 'Open API Settings'),
      ]),
    );
  }
}

initPortfolioAnimations();
loadProfile(state.username);
