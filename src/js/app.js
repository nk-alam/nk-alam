// Standalone Portfolio Controller — Zero External API Blocking
import { el, copyToClipboard, announce, closeTopLayer, wireDialogClose } from './utils.js';
import { initAmbientCanvas } from './components/ambient-canvas.js';
import { initPortfolioAnimations, refreshScrollAnimations } from './animations.js';

const PROJECTS = [
  {
    id: 'inputy',
    category: 'Open Source',
    badge: 'npm Package',
    title: 'Inputy — Accessible React Inputs',
    summary: 'Lightweight, zero-bloat React input component with built-in formatters, strict TypeScript types, and WCAG-conscious UX.',
    stack: ['TypeScript', 'React', 'Accessibility', 'npm'],
    highlights: [
      'Built-in formatters for currency, phone, card, and custom masks.',
      'Full keyboard & screen-reader accessibility with zero external runtime deps.',
      'Published and maintained on npm with strict TypeScript definitions.',
    ],
    liveUrl: 'https://www.npmjs.com/package/inputy',
    liveLabel: 'View on npm',
    sourceUrl: 'https://github.com/nk-alam/Inputy',
  },
  {
    id: 'waste-suite',
    category: 'Web & SaaS',
    badge: 'Full-Stack Suite',
    title: 'Smart Waste Management Platform',
    summary: 'End-to-end environmental operations suite spanning a Next.js dashboard, Node.js REST API, and dedicated documentation portal.',
    stack: ['TypeScript', 'Next.js', 'Node.js', 'REST API'],
    highlights: [
      'Modular multi-service architecture separating web UI, API, and docs.',
      'Real-time collection tracking, route status, and operational analytics.',
      'Deployed across edge-ready Vercel environments for instant global access.',
    ],
    liveUrl: 'https://waste-bwu.vercel.app',
    liveLabel: 'Open Live App',
    sourceUrl: 'https://github.com/nk-alam/waste',
  },
  {
    id: 'advanced-portfolio',
    category: 'Web & SaaS',
    badge: 'Web Experience',
    title: 'Interactive Developer Portfolio',
    summary: 'Modern personal showcase engineered with TypeScript and Next.js for Core Web Vitals, smooth motion, and responsive storytelling.',
    stack: ['TypeScript', 'Next.js', 'Tailwind CSS', 'Motion'],
    highlights: [
      'Fluid responsive typography and hardware-accelerated micro-interactions.',
      'Optimized asset loading and semantic HTML5 landmarks.',
      'Clean modular component system tailored for high conversion.',
    ],
    liveUrl: 'https://nkalam.vercel.app',
    liveLabel: 'Visit Live Site',
    sourceUrl: 'https://github.com/nk-alam/advanced-portfolio',
  },
  {
    id: 'nanimade-suite',
    category: 'Commerce',
    badge: 'E-Commerce',
    title: 'Nanimade WooCommerce Suite',
    summary: 'Complete custom commerce suite featuring bespoke Elementor addons, mobile bottom navigation plugin, and child theme architecture.',
    stack: ['PHP', 'WooCommerce', 'Elementor', 'Mobile UX'],
    highlights: [
      'Custom-built Elementor widgets tailored for conversion-focused product grids.',
      'App-like mobile bottom navigation bar improving thumb-zone reachability.',
      'Clean child-theme overrides ensuring safe upstream updates.',
    ],
    liveUrl: null,
    liveLabel: null,
    sourceUrl: 'https://github.com/nk-alam/nanimade-complete-suite',
  },
  {
    id: 'qbrain-v3',
    category: 'Web & SaaS',
    badge: 'Architecture',
    title: 'QBrain v3 Application Core',
    summary: 'Modular TypeScript application core designed for scalable state management and rapid feature composition.',
    stack: ['TypeScript', 'Modular Core', 'State'],
    highlights: [
      'Strongly-typed domain modules with clean separation of concerns.',
      'Built for extensibility across web and API consumers.',
    ],
    liveUrl: null,
    liveLabel: null,
    sourceUrl: 'https://github.com/nk-alam/QBrain-v3',
  },
  {
    id: 'installer',
    category: 'Mobile & Native',
    badge: 'Kotlin',
    title: 'Native Kotlin Installer Utility',
    summary: 'Streamlined native Kotlin installer application engineered for reliable package setup and clean Android workflows.',
    stack: ['Kotlin', 'Android', 'Native UI'],
    highlights: [
      'Clean Kotlin coroutines-friendly workflow with predictable state.',
      'Lightweight footprint focused on speed and reliability.',
    ],
    liveUrl: null,
    liveLabel: null,
    sourceUrl: 'https://github.com/nk-alam/Installer',
  },
];

const TECH_STACK = [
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
  { name: 'GSAP / Lenis', cat: 'Frontend' },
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
  'Full-Stack Systems & Product Engineering',
  'Next.js · TypeScript · Node.js · FastAPI',
  'React Native · Flutter · Kotlin Android',
  'Docker · Kubernetes · AWS · PostgreSQL',
];

let activeWorkCategory = 'All';
let activeStackCategory = 'All';

/* Theme Controller */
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

/* Accessible Hero Role Ticker */
(function initTicker() {
  const textEl = document.getElementById('hero-ticker');
  const toggleBtn = document.getElementById('ticker-toggle');
  if (!textEl || !toggleBtn) return;

  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let phraseIdx = 0;
  let charIdx = HERO_PHRASES[0].length;
  let deleting = false;
  let timer = null;

  const updateLabel = () => {
    toggleBtn.textContent = paused ? 'Play' : 'Pause';
    toggleBtn.setAttribute('aria-label', paused ? 'Play role ticker' : 'Pause role ticker');
  };
  updateLabel();

  toggleBtn.addEventListener('click', () => {
    paused = !paused;
    updateLabel();
    if (!paused) tick();
    else if (timer) clearTimeout(timer);
  });

  function tick() {
    if (paused) return;
    const current = HERO_PHRASES[phraseIdx];
    if (!deleting) {
      if (charIdx < current.length) {
        charIdx += 1;
        textEl.textContent = current.slice(0, charIdx);
        timer = setTimeout(tick, 34);
      } else {
        deleting = true;
        timer = setTimeout(tick, 2400);
      }
    } else if (charIdx > 0) {
      charIdx -= 1;
      textEl.textContent = current.slice(0, charIdx);
      timer = setTimeout(tick, 18);
    } else {
      deleting = false;
      phraseIdx = (phraseIdx + 1) % HERO_PHRASES.length;
      timer = setTimeout(tick, 350);
    }
  }

  if (!paused) {
    timer = setTimeout(() => {
      deleting = true;
      tick();
    }, 2600);
  }
})();

/* Case Study Modal */
const caseDialog = document.getElementById('case-modal');
const caseTitle = document.getElementById('case-modal-title');
const caseBody = document.getElementById('case-modal-body');
document.getElementById('case-modal-close')?.addEventListener('click', () => closeTopLayer(caseDialog));
wireDialogClose(caseDialog);

function openCaseModal(project) {
  caseTitle.textContent = project.title;
  caseBody.replaceChildren(
    el('span', { class: 'case-badge', style: 'inline-size: fit-content;' }, project.badge),
    el('p', { class: 'case-desc' }, project.summary),
    el('div', {}, [
      el('strong', { style: 'font-size: var(--text-sm); display: block; margin-block-end: 0.45rem;' }, 'Key Highlights'),
      el('ul', { class: 'case-highlights' }, project.highlights.map((h) => el('li', {}, h))),
    ]),
    el('div', { class: 'cap-pills' }, project.stack.map((s) => el('span', { class: 'cap-pill' }, s))),
    el('div', { class: 'hero-cta-row', style: 'padding-block-start: 0.5rem;' }, [
      project.liveUrl
        ? el('a', { class: 'btn btn-primary btn-sm', href: project.liveUrl, target: '_blank', rel: 'noopener noreferrer' }, project.liveLabel || 'Live Demo')
        : null,
      project.sourceUrl
        ? el('a', { class: 'btn btn-sm', href: project.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, 'View Source')
        : null,
    ]),
  );
  caseDialog.showModal();
}

/* Filterable Work Grid */
function renderWork() {
  const filtersEl = document.getElementById('work-filters');
  const gridEl = document.getElementById('work-grid');
  const categories = ['All', ...new Set(PROJECTS.map((p) => p.category))];

  filtersEl.replaceChildren(
    ...categories.map((cat) =>
      el(
        'button',
        {
          type: 'button',
          class: 'chip-btn btn-sm',
          'aria-pressed': String(activeWorkCategory === cat),
          onClick: () => {
            activeWorkCategory = cat;
            renderWork();
            refreshScrollAnimations();
          },
        },
        cat,
      ),
    ),
  );

  const visible = activeWorkCategory === 'All' ? PROJECTS : PROJECTS.filter((p) => p.category === activeWorkCategory);

  gridEl.replaceChildren(
    ...visible.map((p) =>
      el('article', { class: 'bento-card case-card' }, [
        el('div', { class: 'case-top' }, [
          el('span', { class: 'case-badge' }, p.badge),
          el('span', { class: 'card-subtitle' }, p.category),
        ]),
        el('h3', { class: 'case-title' }, p.title),
        el('p', { class: 'case-desc' }, p.summary),
        el('div', { class: 'cap-pills' }, p.stack.map((s) => el('span', { class: 'cap-pill' }, s))),
        el('div', { class: 'case-actions' }, [
          el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => openCaseModal(p) }, 'Case Details'),
          p.liveUrl
            ? el('a', { class: 'btn btn-sm', href: p.liveUrl, target: '_blank', rel: 'noopener noreferrer' }, p.liveLabel || 'Live')
            : null,
          p.sourceUrl
            ? el('a', { class: 'btn btn-sm', href: p.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Source')
            : null,
        ]),
      ]),
    ),
  );
}

/* Filterable Stack Grid */
function renderStack() {
  const container = document.getElementById('stack-container');
  const categories = ['All', ...new Set(TECH_STACK.map((t) => t.cat))];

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
            'aria-pressed': String(activeStackCategory === cat),
            onClick: () => {
              activeStackCategory = cat;
              update();
            },
          },
          cat,
        ),
      ),
    );
    const filtered = activeStackCategory === 'All' ? TECH_STACK : TECH_STACK.filter((t) => t.cat === activeStackCategory);
    gridEl.replaceChildren(
      ...filtered.map((item) =>
        el('span', { class: 'tech-pill' }, [
          item.name,
          activeStackCategory === 'All' ? el('span', { class: 'tech-cat-tag' }, `· ${item.cat}`) : null,
        ]),
      ),
    );
  }
  update();
  container.replaceChildren(tabsEl, gridEl);
}

/* Copy Email */
document.getElementById('copy-email-btn')?.addEventListener('click', () => {
  copyToClipboard('nkalam.ind@gmail.com', 'Copied nkalam.ind@gmail.com');
});

/* Boot */
renderWork();
renderStack();
initAmbientCanvas(document.getElementById('ambient-canvas'));
initPortfolioAnimations();
