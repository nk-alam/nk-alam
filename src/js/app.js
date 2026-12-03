// Main Application Controller — Real GitHub Profile Explorer for nk-alam
import {
  fetchUserProfile,
  fetchUserSocialAccounts,
  fetchUserRepos,
  fetchUserEvents,
  fetchProfileReadme,
  fetchRepoCommits,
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

const DEFAULT_USER = 'nk-alam';

const NK_ALAM_PINNED = ['advanced-portfolio', 'Inputy', 'nk-alam', 'waste', 'QBrain-v3', 'Installer'];

const NK_ALAM_TECH_STACK = [
  { name: 'TypeScript', cat: 'Languages' },
  { name: 'JavaScript', cat: 'Languages' },
  { name: 'Python', cat: 'Languages' },
  { name: 'Kotlin', cat: 'Languages' },
  { name: 'Java', cat: 'Languages' },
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

const NK_ALAM_LINKS = [
  { label: 'Portfolio', url: 'https://nkalam.vercel.app' },
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/nk-alam/' },
  { label: 'Stack Overflow', url: 'https://stackoverflow.com/users/28482885/nk-alam' },
  { label: 'HackerRank', url: 'https://www.hackerrank.com/palanceroot' },
  { label: 'Instagram', url: 'https://www.instagram.com/itz.rahul.d3v' },
  { label: 'YouTube', url: 'https://www.youtube.com/@nk_alam' },
  { label: 'Email', url: 'mailto:nkalam.ind@gmail.com' },
];

const HERO_PHRASES = [
  'Full-Stack Developer @ ProCody Studios',
  'Microservices with Node.js, TypeScript & Docker',
  'Cross-Platform Mobile Builder (React Native, Flutter, Kotlin)',
  'Cloud-Native Infrastructure with Kubernetes & AWS',
];

/* Application State */
const state = {
  username: new URLSearchParams(location.search).get('user') || DEFAULT_USER,
  user: null,
  socials: [],
  repos: [],
  events: [],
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

/* Theme Override Controller (per modern-web-guidance dark-mode-toggle) */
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

/* Accessible Tablist Controller (single row + scroll fade fallback + beforematch) */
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
}

tablist.addEventListener('click', (e) => {
  const btn = e.target.closest('[role="tab"]');
  if (!btn) return;
  activateTab(btn.dataset.tab);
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
  panel.addEventListener('beforematch', () => {
    const tabId = panel.id.replace('panel-', '');
    activateTab(tabId);
  });
}

// Fallback scroll fade hints when scroll-driven animations are unavailable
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

/* Initialize Modals, Heatmap & Canvas */
const repoModal = createRepoModal();
const connectionsModal = createConnectionsModal({
  onInspectUser: (username) => loadProfile(username),
});
const settingsModal = createSettingsModal({
  onReloadData: (force) => loadProfile(state.username, { forceRefresh: force }),
});
const commandPalette = createCommandPalette({
  getRepos: () => state.repos,
  onSelectTab: (tabId) => activateTab(tabId),
  onOpenRepo: (repo) => repoModal.open(state.username, repo.name, repo),
  onInspectUser: (username) => loadProfile(username),
  onToggleTheme: toggleColorScheme,
  onOpenSettings: () => settingsModal.open(),
});

const heatmapSection = createHeatmapSection();
initAmbientCanvas(document.getElementById('ambient-canvas'));

/* Global Keyboard Shortcuts (Ctrl+K / Cmd+K) */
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

/* Rate-limit status badge */
const quotaPill = document.getElementById('quota-pill');
onRateLimitChange((rl) => {
  if (!quotaPill) return;
  if (rl.remaining !== null) {
    quotaPill.textContent = `API ${rl.remaining}/${rl.limit}`;
    quotaPill.title = rl.fromCache ? 'Served from cache · Click for API settings' : 'Live GitHub API quota';
  }
});

/* Sidebar Renderer */
function renderSidebar() {
  const sidebar = document.getElementById('profile-sidebar');
  const u = state.user;
  if (!u) return;

  const isDefault = u.login.toLowerCase() === DEFAULT_USER;
  const joinedYear = new Date(u.created_at).getFullYear();

  const socialButtons = [];
  const seenUrls = new Set();

  for (const s of state.socials || []) {
    if (s.url && !seenUrls.has(s.url)) {
      seenUrls.add(s.url);
      socialButtons.push(
        el(
          'a',
          { class: 'social-chip', href: s.url, target: '_blank', rel: 'noopener noreferrer' },
          s.provider ? s.provider.charAt(0).toUpperCase() + s.provider.slice(1) : 'Link',
        ),
      );
    }
  }

  if (isDefault) {
    for (const link of NK_ALAM_LINKS) {
      if (!seenUrls.has(link.url)) {
        seenUrls.add(link.url);
        const isMail = link.url.startsWith('mailto:');
        socialButtons.push(
          el(
            'a',
            {
              class: 'social-chip',
              href: link.url,
              target: isMail ? null : '_blank',
              rel: isMail ? null : 'noopener noreferrer',
            },
            link.label,
          ),
        );
      }
    }
  }

  const blogHref = u.blog ? (u.blog.startsWith('http') ? u.blog : `https://${u.blog}`) : null;

  sidebar.replaceChildren(
    el('div', { class: 'card profile-card' }, [
      el('div', { class: 'profile-identity' }, [
        el('div', { class: 'avatar-wrap' }, [
          el('img', {
            class: 'avatar-img',
            src: u.avatar_url,
            alt: `${u.name || u.login} GitHub avatar`,
            width: '260',
            height: '260',
          }),
        ]),
        el('div', { class: 'profile-names' }, [
          el('h1', { class: 'profile-name' }, u.name || u.login),
          el('span', { class: 'profile-login' }, `@${u.login}`),
          u.hireable ? el('span', { class: 'status-pill', style: 'margin-block-start: 0.4rem;' }, 'Open to collaborate') : null,
        ]),
      ]),
      el('p', { class: 'profile-bio' }, u.bio || 'Building modern full-stack, mobile, and cloud-native software.'),
      el('div', { class: 'profile-actions' }, [
        el(
          'a',
          {
            class: 'btn btn-primary',
            href: u.html_url,
            target: '_blank',
            rel: 'noopener noreferrer',
          },
          [svgIcon(ICONS.external), 'GitHub Profile'],
        ),
        !isDefault
          ? el(
              'button',
              {
                type: 'button',
                class: 'btn',
                onClick: () => loadProfile(DEFAULT_USER),
              },
              'Back to @nk-alam',
            )
          : el(
              'button',
              {
                type: 'button',
                class: 'btn',
                onClick: () => commandPalette.open(),
              },
              'Inspect User',
            ),
      ]),
      el('div', { class: 'follow-row' }, [
        svgIcon(ICONS.people),
        el(
          'button',
          {
            type: 'button',
            class: 'follow-btn',
            onClick: () => connectionsModal.open(u.login, 'followers'),
          },
          [el('strong', {}, String(u.followers)), ' followers'],
        ),
        el('span', { 'aria-hidden': 'true' }, '·'),
        el(
          'button',
          {
            type: 'button',
            class: 'follow-btn',
            onClick: () => connectionsModal.open(u.login, 'following'),
          },
          [el('strong', {}, String(u.following)), ' following'],
        ),
      ]),
      el('ul', { class: 'meta-list' }, [
        u.company ? el('li', { class: 'meta-item' }, [svgIcon(ICONS.building), el('span', {}, u.company)]) : null,
        u.location ? el('li', { class: 'meta-item' }, [svgIcon(ICONS.location), el('span', {}, u.location)]) : null,
        blogHref
          ? el('li', { class: 'meta-item' }, [
              svgIcon(ICONS.link),
              el('a', { href: blogHref, target: '_blank', rel: 'noopener noreferrer' }, u.blog),
            ])
          : null,
        el('li', { class: 'meta-item' }, [
          svgIcon(ICONS.clock),
          el('span', {}, `Joined GitHub in ${joinedYear}`),
        ]),
      ]),
      socialButtons.length > 0 ? el('div', { class: 'social-grid' }, socialButtons) : null,
    ]),
  );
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
    Array.isArray(repo.topics) && repo.topics.length > 0
      ? el(
          'div',
          { class: 'repo-topics' },
          repo.topics.slice(0, 4).map((t) => el('span', { class: 'topic-pill' }, t)),
        )
      : null,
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
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-sm',
          onClick: () => repoModal.open(state.username, repo.name, repo),
        },
        'Inspect Repo',
      ),
      liveUrl
        ? el(
            'a',
            {
              class: 'btn btn-sm',
              href: liveUrl,
              target: '_blank',
              rel: 'noopener noreferrer',
            },
            [svgIcon(ICONS.external), 'Live Demo'],
          )
        : null,
      el(
        'a',
        {
          class: 'btn btn-sm',
          href: repo.html_url,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        'GitHub',
      ),
    ]),
  ]);
}

/* Typewriter controller with accessible Pause/Play button */
let typewriterTimer = null;
function startHeroTypewriter(textEl, toggleBtn) {
  if (typewriterTimer) clearTimeout(typewriterTimer);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = reducedMotion;
  let phraseIdx = 0;
  let charIdx = HERO_PHRASES[0].length;
  let deleting = false;

  textEl.textContent = HERO_PHRASES[0];

  function updateToggleText() {
    toggleBtn.textContent = paused ? 'Play' : 'Pause';
    toggleBtn.setAttribute('aria-label', paused ? 'Play status ticker' : 'Pause status ticker');
  }
  updateToggleText();

  toggleBtn.onclick = () => {
    paused = !paused;
    updateToggleText();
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

/* Overview Tab Renderer */
function renderOverview() {
  const panelInner = document.getElementById('overview-content');
  const u = state.user;
  const repos = state.repos;
  const isDefault = u.login.toLowerCase() === DEFAULT_USER;

  const nonForks = repos.filter((r) => !r.fork);
  const totalStars = repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const totalForks = repos.reduce((s, r) => s + (r.forks_count || 0), 0);
  const liveDemos = repos.filter((r) => Boolean(r.homepage && r.homepage.startsWith('http'))).length;

  // Language counts across non-fork repos
  const langCounts = {};
  for (const r of nonForks) {
    if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
  }
  const sortedLangs = Object.entries(langCounts).sort((a, b) => b[1] - a[1]);
  const totalLangRepos = sortedLangs.reduce((s, [, c]) => s + c, 0) || 1;
  const topLang = sortedLangs[0]?.[0] || 'Multi-stack';

  // Featured / Pinned selection
  let featured = [];
  if (isDefault) {
    for (const name of NK_ALAM_PINNED) {
      const found = repos.find((r) => r.name.toLowerCase() === name.toLowerCase());
      if (found) featured.push(found);
    }
  }
  if (featured.length < 6) {
    const rest = nonForks
      .filter((r) => !featured.includes(r))
      .sort((a, b) => b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at));
    featured = [...featured, ...rest].slice(0, 6);
  }

  // Hero Banner
  const tickerText = el('span', {}, isDefault ? HERO_PHRASES[0] : u.bio || `${u.public_repos} public repositories on GitHub`);
  const pauseBtn = el('button', { type: 'button', class: 'btn btn-sm', style: 'margin-inline-start: auto;' }, 'Pause');

  const hero = el('section', { class: 'hero-banner' }, [
    el('div', { style: 'display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem;' }, [
      el('span', { class: 'hero-eyebrow' }, `~/github/${u.login}`),
      isDefault ? pauseBtn : null,
    ]),
    el('h2', { class: 'hero-headline' }, isDefault ? "Hey there, I'm Nk Alam" : `${u.name || u.login} on GitHub`),
    el('div', { class: 'hero-typing' }, [
      tickerText,
      isDefault ? el('span', { class: 'typing-cursor', 'aria-hidden': 'true' }) : null,
    ]),
    el('div', { class: 'hero-tags' }, [
      el('span', { class: 'hero-tag' }, `${u.public_repos} Public Repos`),
      el('span', { class: 'hero-tag' }, `Primary: ${topLang}`),
      liveDemos > 0 ? el('span', { class: 'hero-tag' }, `${liveDemos} Live Deployments`) : null,
      u.location ? el('span', { class: 'hero-tag' }, u.location) : null,
    ]),
  ]);

  if (isDefault) startHeroTypewriter(tickerText, pauseBtn);

  // KPI Grid
  const kpis = el('div', { class: 'kpi-grid' }, [
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Repositories', svgIcon(ICONS.repo)]),
      el('strong', { class: 'kpi-value' }, String(u.public_repos)),
      el('span', { class: 'kpi-sub' }, `${nonForks.length} source · ${repos.length - nonForks.length} forks`),
    ]),
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Stars & Forks', svgIcon(ICONS.star)]),
      el('strong', { class: 'kpi-value' }, String(totalStars)),
      el('span', { class: 'kpi-sub' }, `${totalForks} total forks`),
    ]),
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Live Demos', svgIcon(ICONS.external)]),
      el('strong', { class: 'kpi-value' }, String(liveDemos)),
      el('span', { class: 'kpi-sub' }, 'Deployed homepages'),
    ]),
    el('div', { class: 'kpi-card' }, [
      el('span', { class: 'kpi-label' }, ['Top Language', svgIcon(ICONS.commit)]),
      el('strong', { class: 'kpi-value' }, topLang),
      el('span', { class: 'kpi-sub' }, `${sortedLangs.length} languages detected`),
    ]),
  ]);

  // Language Distribution Card
  const langCard = el('section', { class: 'card' }, [
    el('div', { class: 'card-header' }, [
      el('h2', { class: 'card-title' }, 'Language Distribution'),
      el('span', { class: 'card-subtitle' }, 'Click any language to filter repos'),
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

  // Interactive Tech Stack Card
  const stackItems = isDefault
    ? NK_ALAM_TECH_STACK
    : [
        ...sortedLangs.map(([name]) => ({ name, cat: 'Languages' })),
        ...Array.from(new Set(repos.flatMap((r) => r.topics || []))).map((name) => ({ name, cat: 'Topics' })),
      ];
  const categories = ['All', ...new Set(stackItems.map((s) => s.cat))];
  if (!categories.includes(state.stackFilter)) state.stackFilter = 'All';

  const stackGridEl = el('div', { class: 'stack-grid' });
  const stackTabsEl = el('div', { class: 'stack-tabs', role: 'group', 'aria-label': 'Filter technology stack' });

  function updateStackView() {
    stackTabsEl.replaceChildren(
      ...categories.map((cat) =>
        el(
          'button',
          {
            type: 'button',
            class: 'chip-btn btn-sm',
            'aria-pressed': String(state.stackFilter === cat),
            onClick: () => {
              state.stackFilter = cat;
              updateStackView();
            },
          },
          cat,
        ),
      ),
    );
    const filtered = state.stackFilter === 'All' ? stackItems : stackItems.filter((s) => s.cat === state.stackFilter);
    stackGridEl.replaceChildren(
      ...filtered.map((item) =>
        el('span', { class: 'tech-pill' }, [
          item.name,
          state.stackFilter === 'All' ? el('span', { class: 'tech-cat-tag' }, `· ${item.cat}`) : null,
        ]),
      ),
    );
  }
  updateStackView();

  const stackCard = el('section', { class: 'card' }, [
    el('div', { class: 'card-header' }, [
      el('h2', { class: 'card-title' }, isDefault ? 'Tech Stack & Engineering Focus' : 'Languages & Topics'),
      el('span', { class: 'card-subtitle' }, `${stackItems.length} skills`),
    ]),
    stackTabsEl,
    stackGridEl,
  ]);

  // Featured Repositories Card
  const featuredSection = el('section', { class: 'card' }, [
    el('div', { class: 'card-header' }, [
      el('h2', { class: 'card-title' }, isDefault ? 'Pinned & Featured Repositories' : 'Top Repositories'),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-sm',
          onClick: () => activateTab('repositories'),
        },
        `View all (${repos.length})`,
      ),
    ]),
    el('div', { class: 'repo-grid' }, featured.map(createRepoCard)),
  ]);

  panelInner.replaceChildren(
    hero,
    kpis,
    featuredSection,
    heatmapSection.element,
    el('div', { class: 'two-col-split' }, [langCard, stackCard]),
  );
}

/* Repositories Tab Renderer (Live Search, Type, Language, Sort, Pagination) */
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

  const typeSelect = el(
    'select',
    { id: 'repo-type-select', class: 'select', 'aria-label': 'Filter by repository type' },
    [
      el('option', { value: 'all', selected: state.repoFilters.type === 'all' }, 'Type: All'),
      el('option', { value: 'sources', selected: state.repoFilters.type === 'sources' }, 'Type: Sources'),
      el('option', { value: 'forks', selected: state.repoFilters.type === 'forks' }, 'Type: Forks'),
      el('option', { value: 'demo', selected: state.repoFilters.type === 'demo' }, 'Has Live Demo'),
    ],
  );

  const langSelect = el(
    'select',
    { id: 'repo-lang-select', class: 'select', 'aria-label': 'Filter by programming language' },
    [
      el('option', { value: 'all', selected: state.repoFilters.language === 'all' }, 'Language: All'),
      ...languages.map((l) => el('option', { value: l, selected: state.repoFilters.language === l }, l)),
    ],
  );

  const sortSelect = el(
    'select',
    { id: 'repo-sort-select', class: 'select', 'aria-label': 'Sort repositories' },
    [
      el('option', { value: 'updated', selected: state.repoFilters.sort === 'updated' }, 'Sort: Last updated'),
      el('option', { value: 'stars', selected: state.repoFilters.sort === 'stars' }, 'Sort: Most stars'),
      el('option', { value: 'forks', selected: state.repoFilters.sort === 'forks' }, 'Sort: Most forks'),
      el('option', { value: 'name', selected: state.repoFilters.sort === 'name' }, 'Sort: Name (A–Z)'),
    ],
  );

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
    const visible = filtered.slice(0, limit);
    resultsGrid.replaceChildren(...visible.map(createRepoCard));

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
  typeSelect.addEventListener('change', () => {
    state.repoFilters.type = typeSelect.value;
    applyFilter();
  });
  langSelect.addEventListener('change', () => {
    state.repoFilters.language = langSelect.value;
    applyFilter();
  });
  sortSelect.addEventListener('change', () => {
    state.repoFilters.sort = sortSelect.value;
    applyFilter();
  });

  container.replaceChildren(
    el('section', { class: 'card' }, [
      el('div', { class: 'card-header' }, [
        el('h2', { class: 'card-title' }, 'Public Repositories'),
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

/* Activity Tab Renderer (Real Events + Real Repo Commit Fallback when 90d event window is empty) */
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
        } else if (ev.type === 'PullRequestEvent') {
          summary = `${ev.payload?.action || 'Updated'} PR #${ev.payload?.number || ''} in ${repoName}`;
          detail = ev.payload?.pull_request?.title || '';
        } else if (ev.type === 'IssuesEvent') {
          summary = `${ev.payload?.action || 'Updated'} issue #${ev.payload?.issue?.number || ''} in ${repoName}`;
          detail = ev.payload?.issue?.title || '';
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
        el('div', { class: 'card-header' }, [
          el('h2', { class: 'card-title' }, 'Live Public GitHub Events'),
          el('span', { class: 'card-subtitle' }, `${events.length} recent events`),
        ]),
        list,
      ]),
    );
    return;
  }

  // GitHub /events/public only retains trailing 90 days; load real recent commits from top pushed repos
  container.replaceChildren(
    el('div', { class: 'card' }, [
      el('div', { class: 'skeleton', style: 'height: 6rem' }),
    ]),
  );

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
    el('div', { class: 'notice-banner' }, [
      el(
        'span',
        {},
        'GitHub’s /events/public stream retains only the trailing 90 days. Showing live commit history directly from the most recently pushed repositories.',
      ),
    ]),
    el('section', { class: 'card' }, [
      el('div', { class: 'card-header' }, [
        el('h2', { class: 'card-title' }, 'Recent Repository Commits'),
        el('span', { class: 'card-subtitle' }, `Across ${recentRepos.length} recently updated repos`),
      ]),
      timelineItems.length > 0
        ? el(
            'ol',
            { class: 'timeline' },
            timelineItems.map((item) =>
              el('li', { class: 'timeline-item' }, [
                el('div', { class: 'timeline-icon', 'aria-hidden': 'true' }, svgIcon(ICONS.commit)),
                el('div', { class: 'timeline-body' }, [
                  el('div', { style: 'display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem;' }, [
                    el(
                      'button',
                      {
                        type: 'button',
                        class: 'repo-title-btn',
                        style: 'font-size: var(--text-sm);',
                        onClick: () => repoModal.open(state.username, item.repo.name, item.repo),
                      },
                      item.repo.name,
                    ),
                    el(
                      'a',
                      {
                        class: 'commit-sha',
                        href: item.url,
                        target: '_blank',
                        rel: 'noopener noreferrer',
                      },
                      item.sha.slice(0, 7),
                    ),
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

/* README Tab Renderer */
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
    {
      type: 'button',
      class: 'btn btn-sm',
      onClick: () => copyToClipboard(mdText || '', 'Copied README.md'),
    },
    [svgIcon(ICONS.copy), 'Copy'],
  );

  const body = el('div', { class: 'markdown-body' });

  container.replaceChildren(
    el('section', { class: 'card' }, [
      el('div', { class: 'card-header' }, [
        el('h2', { class: 'card-title' }, `${state.username} / README.md`),
        el('div', { style: 'display: flex; gap: 0.4rem;' }, [toggleBtn, copyBtn]),
      ]),
      body,
    ]),
  );

  if (!mdText) {
    body.replaceChildren(el('p', { class: 'card-subtitle' }, 'No profile README.md found for this user.'));
    return;
  }

  if (state.readmeRawMode) {
    body.replaceChildren(
      el(
        'pre',
        {},
        el('code', {}, mdText),
      ),
    );
  } else {
    await renderMarkdownInto(body, mdText);
  }
}

/* Main Data Loader */
async function loadProfile(username, { forceRefresh = false } = {}) {
  state.username = username.trim() || DEFAULT_USER;
  document.title = `${state.username} · GitHub Profile Explorer`;

  const url = new URL(location.href);
  if (state.username.toLowerCase() === DEFAULT_USER) url.searchParams.delete('user');
  else url.searchParams.set('user', state.username);
  history.replaceState(null, '', url);

  document.getElementById('brand-handle').textContent = state.username;

  try {
    const [user, socials, repos, events, readme] = await Promise.all([
      fetchUserProfile(state.username, { forceRefresh }),
      fetchUserSocialAccounts(state.username, { forceRefresh }),
      fetchUserRepos(state.username, { forceRefresh }),
      fetchUserEvents(state.username, { forceRefresh }).catch(() => []),
      fetchProfileReadme(state.username, { forceRefresh }).catch(() => ''),
    ]);

    state.user = user;
    state.socials = socials;
    state.repos = Array.isArray(repos) ? repos : [];
    state.events = Array.isArray(events) ? events : [];
    state.readmeText = readme;

    document.getElementById('repo-tab-count').textContent = String(state.repos.length);
    document.getElementById('activity-tab-count').textContent = String(state.events.length || state.repos.filter((r) => !r.fork).length);

    renderSidebar();
    renderOverview();
    renderRepositories();
    renderActivity();
    renderReadmeTab();

    const createdYear = new Date(user.created_at).getFullYear();
    heatmapSection.load(state.username, 'last', { createdYear, forceRefresh });
  } catch (err) {
    const overview = document.getElementById('overview-content');
    overview.replaceChildren(
      el('div', { class: 'empty-state' }, [
        el('h2', {}, 'Could not fetch GitHub profile'),
        el('p', {}, err.message),
        el('div', { style: 'display: flex; gap: 0.5rem; margin-block-start: 0.5rem;' }, [
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => settingsModal.open() }, 'Open API Settings'),
          el('button', { type: 'button', class: 'btn btn-sm', onClick: () => loadProfile(DEFAULT_USER) }, 'Load @nk-alam'),
        ]),
      ]),
    );
  }
}

loadProfile(state.username);
