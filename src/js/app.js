// Clean Editorial Portfolio Controller — Native Scroll, Zero Bloat
import { el, copyToClipboard, announce, closeTopLayer, wireDialogClose } from './utils.js';

const PROJECTS = [
  {
    id: 'inputy',
    category: 'Open Source',
    title: 'Inputy',
    summary: 'Lightweight, accessible React input component library with built-in formatters and strict TypeScript types.',
    stack: 'TypeScript · React · npm',
    highlights: [
      'Built-in formatters for currency, phone, card, and custom input masks.',
      'Full keyboard and screen-reader accessibility with zero runtime bloat.',
      'Published and maintained on npm.',
    ],
    liveUrl: 'https://www.npmjs.com/package/inputy',
    liveLabel: 'npm ↗',
    sourceUrl: 'https://github.com/nk-alam/Inputy',
  },
  {
    id: 'waste-suite',
    category: 'Web',
    title: 'Smart Waste Management Suite',
    summary: 'Full-stack environmental operations platform spanning a Next.js dashboard, Node.js REST API, and docs portal.',
    stack: 'TypeScript · Next.js · Node.js',
    highlights: [
      'Modular multi-service architecture separating web UI, REST API, and documentation.',
      'Real-time collection tracking and operational status workflows.',
      'Deployed across Vercel for fast global delivery.',
    ],
    liveUrl: 'https://waste-bwu.vercel.app',
    liveLabel: 'Live ↗',
    sourceUrl: 'https://github.com/nk-alam/waste',
  },
  {
    id: 'advanced-portfolio',
    category: 'Web',
    title: 'Interactive Developer Portfolio',
    summary: 'Personal engineering showcase built with Next.js and TypeScript for speed and responsive storytelling.',
    stack: 'TypeScript · Next.js',
    highlights: [
      'Fluid responsive layout optimized for Core Web Vitals.',
      'Clean modular architecture with strong semantic HTML.',
    ],
    liveUrl: 'https://nkalam.vercel.app',
    liveLabel: 'Live ↗',
    sourceUrl: 'https://github.com/nk-alam/advanced-portfolio',
  },
  {
    id: 'nanimade-suite',
    category: 'Commerce',
    title: 'Nanimade E-Commerce Suite',
    summary: 'Custom WooCommerce & Elementor addon suite with app-like mobile bottom navigation and child theme.',
    stack: 'PHP · WooCommerce · Elementor',
    highlights: [
      'Bespoke Elementor widgets tailored for conversion-focused product grids.',
      'Mobile bottom navigation plugin improving thumb-zone reachability.',
    ],
    liveUrl: null,
    liveLabel: null,
    sourceUrl: 'https://github.com/nk-alam/nanimade-complete-suite',
  },
  {
    id: 'qbrain-v3',
    category: 'Web',
    title: 'QBrain v3 Core',
    summary: 'Modular TypeScript application core designed for scalable state management and clean domain boundaries.',
    stack: 'TypeScript · Architecture',
    highlights: [
      'Strongly typed domain modules for predictable scaling.',
      'Built for reuse across web and API consumers.',
    ],
    liveUrl: null,
    liveLabel: null,
    sourceUrl: 'https://github.com/nk-alam/QBrain-v3',
  },
  {
    id: 'installer',
    category: 'Mobile',
    title: 'Kotlin Installer Utility',
    summary: 'Streamlined native Kotlin application engineered for reliable package setup and clean Android workflows.',
    stack: 'Kotlin · Android',
    highlights: [
      'Clean Kotlin workflow with predictable state handling.',
      'Lightweight native footprint focused on speed.',
    ],
    liveUrl: null,
    liveLabel: null,
    sourceUrl: 'https://github.com/nk-alam/Installer',
  },
];

let activeCategory = 'All';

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

/* Project Modal */
const dialog = document.getElementById('project-dialog');
const dialogMeta = document.getElementById('dialog-meta');
const dialogTitle = document.getElementById('dialog-title');
const dialogBody = document.getElementById('dialog-body');
document.getElementById('dialog-close')?.addEventListener('click', () => closeTopLayer(dialog));
wireDialogClose(dialog);

function openProject(project) {
  dialogMeta.textContent = `${project.category} · ${project.stack}`;
  dialogTitle.textContent = project.title;
  dialogBody.replaceChildren(
    el('p', {}, project.summary),
    el('ul', { class: 'dialog-list' }, project.highlights.map((h) => el('li', {}, h))),
    el('div', { class: 'hero-actions' }, [
      project.liveUrl
        ? el('a', { class: 'btn-solid', href: project.liveUrl, target: '_blank', rel: 'noopener noreferrer' }, project.liveLabel || 'Live ↗')
        : null,
      project.sourceUrl
        ? el('a', { class: 'btn-ghost', href: project.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Source ↗')
        : null,
    ]),
  );
  dialog.showModal();
}

/* Render Work List */
function renderWork() {
  const filtersEl = document.getElementById('work-filters');
  const listEl = document.getElementById('work-list');
  const categories = ['All', ...new Set(PROJECTS.map((p) => p.category))];

  filtersEl.replaceChildren(
    ...categories.map((cat) =>
      el(
        'button',
        {
          type: 'button',
          class: 'filter-tab',
          'aria-pressed': String(activeCategory === cat),
          onClick: () => {
            activeCategory = cat;
            renderWork();
          },
        },
        cat,
      ),
    ),
  );

  const visible = activeCategory === 'All' ? PROJECTS : PROJECTS.filter((p) => p.category === activeCategory);

  listEl.replaceChildren(
    ...visible.map((p, idx) =>
      el('li', { class: 'work-row' }, [
        el('span', { class: 'work-index' }, String(idx + 1).padStart(2, '0')),
        el('div', { class: 'work-main' }, [
          el('button', { type: 'button', class: 'work-title-btn', onClick: () => openProject(p) }, p.title),
          el('p', { class: 'work-summary' }, p.summary),
        ]),
        el('span', { class: 'work-stack' }, p.stack),
        el('div', { class: 'work-links' }, [
          p.liveUrl
            ? el('a', { href: p.liveUrl, target: '_blank', rel: 'noopener noreferrer' }, p.liveLabel || 'Live ↗')
            : null,
          p.sourceUrl
            ? el('a', { href: p.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Source ↗')
            : null,
          el('button', { type: 'button', onClick: () => openProject(p) }, 'Details'),
        ]),
      ]),
    ),
  );
}

document.getElementById('copy-email-btn')?.addEventListener('click', () => {
  copyToClipboard('nkalam.ind@gmail.com', 'Copied nkalam.ind@gmail.com');
});

renderWork();
