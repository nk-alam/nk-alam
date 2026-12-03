// Native <dialog> Live Repository Inspector (Languages, Commits, File Tree, README/File Preview)
import {
  fetchRepoDetails,
  fetchRepoLanguages,
  fetchRepoCommits,
  fetchRepoContents,
  fetchRepoReadme,
  fetchRawFile,
} from '../github-api.js';
import {
  el,
  svgIcon,
  ICONS,
  getLangColor,
  formatRelativeTime,
  formatBytes,
  renderMarkdownInto,
  closeTopLayer,
  wireDialogClose,
  copyToClipboard,
} from '../utils.js';

export function createRepoModal() {
  const titleEl = el('h2', { id: 'repo-modal-title', class: 'card-title' }, 'Repository');
  const closeBtn = el(
    'button',
    {
      type: 'button',
      class: 'icon-btn',
      'aria-label': 'Close repository inspector',
      onClick: () => closeTopLayer(dialog),
    },
    svgIcon(ICONS.close),
  );

  const bodyEl = el('div', { class: 'dialog-body' });

  const dialog = el(
    'dialog',
    { id: 'repo-modal', class: 'app-dialog', 'aria-labelledby': 'repo-modal-title' },
    [
      el('div', { class: 'dialog-head' }, [titleEl, closeBtn]),
      bodyEl,
    ],
  );

  wireDialogClose(dialog);
  document.body.appendChild(dialog);

  async function open(owner, repoName, initialRepo = null) {
    titleEl.textContent = `${owner} / ${repoName}`;
    bodyEl.replaceChildren(
      el('div', { class: 'skeleton', style: 'height: 3.5rem' }),
      el('div', { class: 'skeleton', style: 'height: 8rem' }),
      el('div', { class: 'skeleton', style: 'height: 10rem' }),
    );
    dialog.showModal();

    try {
      const [repo, languages, commits, rootContents] = await Promise.all([
        initialRepo ? Promise.resolve(initialRepo) : fetchRepoDetails(owner, repoName),
        fetchRepoLanguages(owner, repoName).catch(() => ({})),
        fetchRepoCommits(owner, repoName).catch(() => []),
        fetchRepoContents(owner, repoName, '').catch(() => []),
      ]);

      const sections = [];

      // Header summary & actions
      const metaBadges = el('div', { class: 'repo-meta' }, [
        el('span', { class: 'repo-meta-item' }, [svgIcon(ICONS.star), `${repo.stargazers_count} stars`]),
        el('span', { class: 'repo-meta-item' }, [svgIcon(ICONS.fork), `${repo.forks_count} forks`]),
        repo.license?.spdx_id ? el('span', { class: 'repo-meta-item' }, repo.license.spdx_id) : null,
        el('span', { class: 'repo-meta-item' }, `Default: ${repo.default_branch || 'main'}`),
        el('span', { class: 'repo-meta-item' }, `Updated ${formatRelativeTime(repo.pushed_at || repo.updated_at)}`),
      ]);

      const actionBar = el('div', { class: 'profile-actions' }, [
        el(
          'a',
          {
            class: 'btn btn-primary btn-sm',
            href: repo.html_url,
            target: '_blank',
            rel: 'noopener noreferrer',
          },
          [svgIcon(ICONS.external), 'Open on GitHub'],
        ),
        repo.homepage
          ? el(
              'a',
              {
                class: 'btn btn-sm',
                href: repo.homepage.startsWith('http') ? repo.homepage : `https://${repo.homepage}`,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
              [svgIcon(ICONS.link), 'Live Demo'],
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn-sm',
            onClick: () => copyToClipboard(`git clone ${repo.clone_url}`, 'Copied git clone command'),
          },
          [svgIcon(ICONS.copy), 'Copy Clone URL'],
        ),
      ]);

      sections.push(
        el('div', { style: 'display: grid; gap: 0.65rem;' }, [
          el('p', { class: 'profile-bio' }, repo.description || 'No description provided on GitHub.'),
          metaBadges,
          actionBar,
        ]),
      );

      // Language breakdown bar
      const langEntries = Object.entries(languages);
      if (langEntries.length > 0) {
        const totalBytes = langEntries.reduce((acc, [, v]) => acc + v, 0);
        const bar = el(
          'div',
          { class: 'lang-bar', role: 'img', 'aria-label': 'Repository language distribution' },
          langEntries.map(([name, bytes]) => {
            const pct = ((bytes / totalBytes) * 100).toFixed(1);
            return el('span', {
              class: 'lang-segment',
              style: `width: ${pct}%; background: ${getLangColor(name)}`,
              title: `${name}: ${pct}%`,
            });
          }),
        );
        const list = el(
          'ul',
          { class: 'lang-list' },
          langEntries.slice(0, 8).map(([name, bytes]) => {
            const pct = ((bytes / totalBytes) * 100).toFixed(1);
            return el('li', { class: 'lang-chip' }, [
              el('span', { class: 'lang-name' }, [
                el('span', { class: 'lang-dot', style: `background: ${getLangColor(name)}` }),
                name,
              ]),
              el('span', { class: 'lang-pct' }, `${pct}%`),
            ]);
          }),
        );
        sections.push(
          el('section', { class: 'card' }, [
            el('h3', { class: 'card-title', style: 'margin-block-end: 0.65rem;' }, 'Languages'),
            bar,
            list,
          ]),
        );
      }

      // Interactive File Tree + File Preview
      const fileSection = el('section', { class: 'card' });
      const pathDisplay = el('span', { class: 'card-subtitle', style: 'font-family: var(--font-mono);' }, '/');
      const fileListEl = el('ul', { class: 'file-list' });
      const filePreviewEl = el('div', { style: 'margin-block-start: 0.75rem;' });

      async function loadDir(path) {
        pathDisplay.textContent = path ? `/${path}` : '/';
        fileListEl.replaceChildren(el('li', { class: 'file-row' }, 'Loading directory…'));
        try {
          const items = await fetchRepoContents(owner, repoName, path);
          if (!Array.isArray(items)) return;
          const sorted = [...items].sort((a, b) => {
            if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
            return a.name.localeCompare(b.name);
          });
          const rows = [];
          if (path) {
            const parent = path.split('/').slice(0, -1).join('/');
            rows.push(
              el('li', { class: 'file-row' }, [
                el('button', { type: 'button', class: 'file-btn', onClick: () => loadDir(parent) }, [
                  svgIcon(ICONS.folder),
                  '.. (up one level)',
                ]),
              ]),
            );
          }
          for (const item of sorted) {
            rows.push(
              el('li', { class: 'file-row' }, [
                el(
                  'button',
                  {
                    type: 'button',
                    class: 'file-btn',
                    onClick: () => {
                      if (item.type === 'dir') loadDir(item.path);
                      else previewFile(item);
                    },
                  },
                  [svgIcon(item.type === 'dir' ? ICONS.folder : ICONS.file), item.name],
                ),
                el('span', { class: 'card-subtitle' }, item.type === 'dir' ? 'dir' : formatBytes(item.size)),
              ]),
            );
          }
          fileListEl.replaceChildren(...rows);
        } catch (err) {
          fileListEl.replaceChildren(el('li', { class: 'file-row' }, `Unable to list files: ${err.message}`));
        }
      }

      async function previewFile(item) {
        if (item.size > 150000) {
          filePreviewEl.replaceChildren(
            el('p', { class: 'card-subtitle' }, `File is ${formatBytes(item.size)} — open on GitHub to view.`),
          );
          return;
        }
        filePreviewEl.replaceChildren(el('p', { class: 'card-subtitle' }, `Loading ${item.name}…`));
        try {
          const text = await fetchRawFile(owner, repoName, item.path);
          const header = el('div', { class: 'card-header', style: 'margin-block-end: 0.5rem;' }, [
            el('strong', { style: 'font-family: var(--font-mono); font-size: var(--text-xs);' }, item.path),
            el(
              'button',
              {
                type: 'button',
                class: 'btn btn-sm',
                onClick: () => copyToClipboard(text, `Copied ${item.name}`),
              },
              'Copy',
            ),
          ]);
          if (/\.md$/i.test(item.name)) {
            const mdBox = el('div', { class: 'markdown-body' });
            await renderMarkdownInto(mdBox, text);
            filePreviewEl.replaceChildren(header, mdBox);
          } else {
            const pre = el(
              'pre',
              {
                style:
                  'padding: 0.75rem; border-radius: var(--radius-md); background: var(--bg-surface-inset); border: 1px solid var(--border-default); overflow-x: auto; font-size: 0.78rem; max-block-size: 20rem;',
              },
              el('code', {}, text),
            );
            filePreviewEl.replaceChildren(header, pre);
          }
        } catch (err) {
          filePreviewEl.replaceChildren(el('p', { class: 'card-subtitle' }, `Preview failed: ${err.message}`));
        }
      }

      fileSection.append(
        el('div', { class: 'card-header' }, [
          el('h3', { class: 'card-title' }, 'Files'),
          pathDisplay,
        ]),
        fileListEl,
        filePreviewEl,
      );
      sections.push(fileSection);

      // Populate initial root listing
      if (Array.isArray(rootContents) && rootContents.length > 0) {
        const sorted = [...rootContents].sort((a, b) => (a.type !== b.type ? (a.type === 'dir' ? -1 : 1) : a.name.localeCompare(b.name)));
        fileListEl.replaceChildren(
          ...sorted.map((item) =>
            el('li', { class: 'file-row' }, [
              el(
                'button',
                {
                  type: 'button',
                  class: 'file-btn',
                  onClick: () => (item.type === 'dir' ? loadDir(item.path) : previewFile(item)),
                },
                [svgIcon(item.type === 'dir' ? ICONS.folder : ICONS.file), item.name],
              ),
              el('span', { class: 'card-subtitle' }, item.type === 'dir' ? 'dir' : formatBytes(item.size)),
            ]),
          ),
        );
      } else {
        fileListEl.replaceChildren(el('li', { class: 'file-row' }, 'Empty repository or contents unavailable.'));
      }

      // Recent commits
      if (Array.isArray(commits) && commits.length > 0) {
        sections.push(
          el('section', { class: 'card' }, [
            el('h3', { class: 'card-title', style: 'margin-block-end: 0.75rem;' }, [
              svgIcon(ICONS.commit),
              'Recent Commits',
            ]),
            el(
              'ul',
              { class: 'commit-list' },
              commits.slice(0, 6).map((c) => {
                const msg = (c.commit?.message || '').split('\n')[0];
                const author = c.commit?.author?.name || c.author?.login || owner;
                const date = c.commit?.author?.date;
                return el('li', { class: 'commit-row' }, [
                  el('span', { style: 'overflow-wrap: anywhere; font-weight: 500;' }, msg),
                  el('span', { style: 'display: inline-flex; align-items: center; gap: 0.45rem;' }, [
                    el('span', { class: 'card-subtitle' }, `${author} · ${formatRelativeTime(date)}`),
                    el(
                      'a',
                      {
                        class: 'commit-sha',
                        href: c.html_url,
                        target: '_blank',
                        rel: 'noopener noreferrer',
                      },
                      c.sha.slice(0, 7),
                    ),
                  ]),
                ]);
              }),
            ),
          ]),
        );
      }

      // README preview if available
      const readmeBody = el('div', { class: 'markdown-body' });
      try {
        const md = await fetchRepoReadme(owner, repoName);
        await renderMarkdownInto(readmeBody, md);
        sections.push(
          el('section', { class: 'card' }, [
            el('h3', { class: 'card-title', style: 'margin-block-end: 0.75rem;' }, 'README.md'),
            readmeBody,
          ]),
        );
      } catch {
        // Repo has no README; skip silently
      }

      bodyEl.replaceChildren(...sections);
    } catch (err) {
      bodyEl.replaceChildren(
        el('div', { class: 'empty-state' }, [
          el('p', {}, `Could not load repository details: ${err.message}`),
        ]),
      );
    }
  }

  return { open };
}
