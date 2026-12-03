// Native <dialog> Command Palette (Ctrl+K / Cmd+K) for Repositories, Tabs, Theme & Live User Lookup
import { el, svgIcon, ICONS, closeTopLayer, wireDialogClose } from '../utils.js';

export function createCommandPalette({ getRepos, onSelectTab, onOpenRepo, onInspectUser, onToggleTheme, onOpenSettings }) {
  const inputEl = el('input', {
    id: 'cmd-search-input',
    type: 'search',
    class: 'input',
    autocomplete: 'off',
    placeholder: 'Search repos, switch tabs, or type @username to inspect any GitHub profile…',
  });
  const listEl = el('ul', { class: 'cmd-results', 'aria-label': 'Command results' });

  const closeBtn = el(
    'button',
    {
      type: 'button',
      class: 'icon-btn',
      'aria-label': 'Close command palette',
      onClick: () => closeTopLayer(dialog),
    },
    svgIcon(ICONS.close),
  );

  const dialog = el(
    'dialog',
    { id: 'command-palette', class: 'app-dialog dialog-sm', 'aria-labelledby': 'cmd-title' },
    [
      el('div', { class: 'dialog-head' }, [
        el('h2', { id: 'cmd-title', class: 'card-title' }, 'Quick Command Palette'),
        closeBtn,
      ]),
      el('div', { class: 'dialog-body' }, [
        el('label', { for: 'cmd-search-input', class: 'visually-hidden' }, 'Search repositories or GitHub usernames'),
        inputEl,
        listEl,
      ]),
    ],
  );

  wireDialogClose(dialog);
  document.body.appendChild(dialog);

  function renderResults(rawQuery = '') {
    const q = rawQuery.trim();
    const ql = q.toLowerCase();
    const items = [];

    // Live GitHub user lookup option
    const cleanUser = q.replace(/^@/, '').trim();
    if (cleanUser && /^[a-zA-Z0-9-]{1,39}$/.test(cleanUser)) {
      items.push({
        label: `Inspect GitHub profile: @${cleanUser}`,
        hint: 'Live API',
        action: () => {
          closeTopLayer(dialog);
          onInspectUser(cleanUser);
        },
      });
    }

    // Tabs
    const tabs = [
      { id: 'overview', label: 'Go to Overview tab' },
      { id: 'repositories', label: 'Go to Repositories tab' },
      { id: 'activity', label: 'Go to Activity tab' },
      { id: 'readme', label: 'Go to README.md tab' },
    ];
    for (const t of tabs) {
      if (!ql || t.label.toLowerCase().includes(ql)) {
        items.push({
          label: t.label,
          hint: 'Tab',
          action: () => {
            closeTopLayer(dialog);
            onSelectTab(t.id);
          },
        });
      }
    }

    // Actions
    const actions = [
      {
        label: 'Toggle color theme (Light / Dark)',
        hint: 'Theme',
        action: () => {
          closeTopLayer(dialog);
          onToggleTheme();
        },
      },
      {
        label: 'Open GitHub API & Token Settings',
        hint: 'Settings',
        action: () => {
          closeTopLayer(dialog);
          onOpenSettings();
        },
      },
      {
        label: 'Reset to @nk-alam profile',
        hint: 'Default',
        action: () => {
          closeTopLayer(dialog);
          onInspectUser('nk-alam');
        },
      },
    ];

    for (const a of actions) {
      if (!ql || a.label.toLowerCase().includes(ql)) {
        items.push(a);
      }
    }

    // Matching repos
    const repos = getRepos() || [];
    const matchedRepos = repos
      .filter((r) => {
        if (!ql) return true;
        return (
          r.name.toLowerCase().includes(ql) ||
          (r.description || '').toLowerCase().includes(ql) ||
          (r.language || '').toLowerCase().includes(ql)
        );
      })
      .slice(0, 8);

    for (const r of matchedRepos) {
      items.push({
        label: `Inspect repo: ${r.name}`,
        hint: r.language || 'Repo',
        action: () => {
          closeTopLayer(dialog);
          onOpenRepo(r);
        },
      });
    }

    if (items.length === 0) {
      listEl.replaceChildren(el('li', { class: 'card-subtitle' }, 'No matching commands or repositories.'));
      return;
    }

    listEl.replaceChildren(
      ...items.map((item) =>
        el('li', {}, [
          el('button', { type: 'button', class: 'cmd-item-btn', onClick: item.action }, [
            el('span', {}, item.label),
            el('span', { class: 'kbd' }, item.hint),
          ]),
        ]),
      ),
    );
  }

  inputEl.addEventListener('input', () => renderResults(inputEl.value));

  function open() {
    inputEl.value = '';
    renderResults('');
    dialog.showModal();
    inputEl.focus();
  }

  return { open };
}
