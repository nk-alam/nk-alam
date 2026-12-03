// Followers / Following Modal + GitHub API Settings Modal
import {
  fetchUserFollowers,
  rateLimitState,
  getStoredToken,
  setStoredToken,
  clearApiCache,
} from '../github-api.js';
import { el, svgIcon, ICONS, closeTopLayer, wireDialogClose, showToast } from '../utils.js';

export function createConnectionsModal({ onInspectUser }) {
  const titleEl = el('h2', { id: 'conn-modal-title', class: 'card-title' }, 'Connections');
  const bodyEl = el('div', { class: 'dialog-body' });
  const closeBtn = el(
    'button',
    {
      type: 'button',
      class: 'icon-btn',
      'aria-label': 'Close connections modal',
      onClick: () => closeTopLayer(dialog),
    },
    svgIcon(ICONS.close),
  );

  const dialog = el(
    'dialog',
    { id: 'connections-modal', class: 'app-dialog dialog-sm', 'aria-labelledby': 'conn-modal-title' },
    [
      el('div', { class: 'dialog-head' }, [titleEl, closeBtn]),
      bodyEl,
    ],
  );

  wireDialogClose(dialog);
  document.body.appendChild(dialog);

  async function open(username, kind = 'followers') {
    titleEl.textContent = `${username} · ${kind === 'following' ? 'Following' : 'Followers'}`;
    bodyEl.replaceChildren(el('div', { class: 'skeleton', style: 'height: 6rem' }));
    dialog.showModal();

    try {
      const users = await fetchUserFollowers(username, kind);
      if (!Array.isArray(users) || users.length === 0) {
        bodyEl.replaceChildren(el('div', { class: 'empty-state' }, `No ${kind} found.`));
        return;
      }
      bodyEl.replaceChildren(
        el(
          'ul',
          { class: 'user-list' },
          users.map((u) =>
            el('li', { class: 'user-row' }, [
              el('div', { class: 'user-row-left' }, [
                el('img', {
                  class: 'user-row-avatar',
                  src: u.avatar_url,
                  alt: `${u.login} avatar`,
                  loading: 'lazy',
                }),
                el('div', {}, [
                  el('strong', {}, `@${u.login}`),
                  el('div', { class: 'card-subtitle' }, u.type || 'User'),
                ]),
              ]),
              el('div', { style: 'display: flex; gap: 0.4rem;' }, [
                el(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-sm',
                    onClick: () => {
                      closeTopLayer(dialog);
                      onInspectUser(u.login);
                    },
                  },
                  'Inspect',
                ),
                el(
                  'a',
                  {
                    class: 'btn btn-sm',
                    href: u.html_url,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                  },
                  'GitHub',
                ),
              ]),
            ]),
          ),
        ),
      );
    } catch (err) {
      bodyEl.replaceChildren(el('div', { class: 'empty-state' }, `Error: ${err.message}`));
    }
  }

  return { open };
}

export function createSettingsModal({ onReloadData }) {
  const titleEl = el('h2', { id: 'settings-modal-title', class: 'card-title' }, 'GitHub API & Cache Settings');
  const bodyEl = el('div', { class: 'dialog-body' });
  const closeBtn = el(
    'button',
    {
      type: 'button',
      class: 'icon-btn',
      'aria-label': 'Close API settings',
      onClick: () => closeTopLayer(dialog),
    },
    svgIcon(ICONS.close),
  );

  const dialog = el(
    'dialog',
    { id: 'settings-modal', class: 'app-dialog dialog-sm', 'aria-labelledby': 'settings-modal-title' },
    [
      el('div', { class: 'dialog-head' }, [titleEl, closeBtn]),
      bodyEl,
    ],
  );

  wireDialogClose(dialog);
  document.body.appendChild(dialog);

  function open() {
    const resetTime = rateLimitState.reset
      ? new Date(rateLimitState.reset * 1000).toLocaleTimeString()
      : '—';

    const tokenInput = el('input', {
      id: 'pat-input',
      type: 'password',
      class: 'input',
      autocomplete: 'off',
      placeholder: 'ghp_... (optional, stored locally in browser)',
      value: getStoredToken(),
    });

    const form = el(
      'form',
      {
        style: 'display: grid; gap: 0.85rem;',
        onSubmit: (e) => {
          e.preventDefault();
          setStoredToken(tokenInput.value);
          clearApiCache();
          showToast(tokenInput.value.trim() ? 'Token saved locally & cache cleared' : 'Token cleared');
          closeTopLayer(dialog);
          onReloadData(true);
        },
      },
      [
        el('div', { class: 'card', style: 'display: grid; gap: 0.35rem;' }, [
          el('strong', { style: 'font-size: var(--text-sm);' }, 'Live GitHub REST Quota'),
          el(
            'p',
            { class: 'card-subtitle' },
            `Remaining: ${rateLimitState.remaining ?? '—'} / ${rateLimitState.limit} requests · Resets at ${resetTime}`,
          ),
        ]),
        el('div', { style: 'display: grid; gap: 0.35rem;' }, [
          el('label', { for: 'pat-input', style: 'font-size: var(--text-sm); font-weight: 600;' }, 'Optional GitHub Personal Access Token'),
          el(
            'span',
            { id: 'pat-hint', class: 'card-subtitle' },
            'Raises API limit from 60 to 5,000 req/hr. Never sent anywhere except api.github.com.',
          ),
          tokenInput,
        ]),
        el('div', { style: 'display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: flex-end;' }, [
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm',
              onClick: () => {
                clearApiCache();
                showToast('API cache cleared');
                closeTopLayer(dialog);
                onReloadData(true);
              },
            },
            'Clear Cache & Refresh',
          ),
          el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Save & Refresh'),
        ]),
      ],
    );

    tokenInput.setAttribute('aria-describedby', 'pat-hint');
    bodyEl.replaceChildren(form);
    dialog.showModal();
  }

  return { open };
}
