// Real 52-week GitHub Contribution Heatmap + Streak Calculator
import { fetchContributions } from '../github-api.js';
import { el } from '../utils.js';

function computeStreakStats(contributions = []) {
  let total = 0;
  let longestStreak = 0;
  let running = 0;
  let bestDay = { date: '', count: 0 };

  for (const day of contributions) {
    const c = Number(day.count || 0);
    total += c;
    if (c > bestDay.count) {
      bestDay = { date: day.date, count: c };
    }
    if (c > 0) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  // Current streak: count backwards from last recorded day (allowing today=0 if yesterday>0)
  let currentStreak = 0;
  if (contributions.length > 0) {
    let idx = contributions.length - 1;
    if (contributions[idx].count === 0 && idx > 0) {
      idx -= 1;
    }
    while (idx >= 0 && contributions[idx].count > 0) {
      currentStreak += 1;
      idx -= 1;
    }
  }

  const weeks = Math.max(1, Math.round(contributions.length / 7));
  const avgPerWeek = (total / weeks).toFixed(1);

  return { total, longestStreak, currentStreak, bestDay, avgPerWeek };
}

export function createHeatmapSection() {
  let currentUsername = 'nk-alam';
  let currentYear = 'last';
  let minYear = 2021;

  const titleEl = el('h2', { class: 'card-title' }, 'Contribution Activity');
  const subtitleEl = el('span', { class: 'card-subtitle' }, 'Loading real contributions…');
  const yearControls = el('div', { class: 'heatmap-controls', role: 'group', 'aria-label': 'Contribution year' });
  const readoutEl = el('span', { 'aria-live': 'polite' }, 'Hover or focus a day square to inspect count.');
  const gridEl = el('div', { class: 'heatmap-grid', role: 'grid', 'aria-label': 'Contribution calendar' });
  const streakStrip = el('div', { class: 'streak-strip' });

  const legend = el('div', { class: 'heatmap-legend', 'aria-label': 'Contribution intensity legend' }, [
    el('span', {}, 'Less'),
    ...[0, 1, 2, 3, 4].map((lvl) =>
      el('span', {
        class: 'legend-swatch',
        style: `background: var(--heat-${lvl})`,
        'aria-hidden': 'true',
      }),
    ),
    el('span', {}, 'More'),
  ]);

  const card = el('section', { class: 'card' }, [
    el('div', { class: 'card-header' }, [
      el('div', {}, [titleEl, el('div', {}, subtitleEl)]),
      yearControls,
    ]),
    el('div', { class: 'heatmap-scroller', tabindex: '0', 'aria-label': 'Scrollable contribution heatmap' }, gridEl),
    el('div', { class: 'heatmap-footer' }, [readoutEl, legend]),
    streakStrip,
  ]);

  function renderYears() {
    const nowYear = new Date().getFullYear();
    const years = ['last'];
    for (let y = nowYear; y >= Math.max(minYear, nowYear - 5); y--) {
      years.push(String(y));
    }
    yearControls.replaceChildren(
      ...years.map((y) =>
        el(
          'button',
          {
            type: 'button',
            class: 'year-btn',
            'aria-pressed': String(currentYear === y),
            onClick: () => {
              if (currentYear === y) return;
              currentYear = y;
              load(currentUsername, currentYear);
            },
          },
          y === 'last' ? 'Last 12m' : y,
        ),
      ),
    );
  }

  async function load(username, year = 'last', { createdYear, forceRefresh = false } = {}) {
    currentUsername = username;
    currentYear = year;
    if (createdYear) minYear = createdYear;
    renderYears();

    gridEl.replaceChildren(el('div', { class: 'skeleton', style: 'width: 100%; height: 95px; grid-column: 1 / -1;' }));

    try {
      const data = await fetchContributions(username, year, forceRefresh);
      const list = Array.isArray(data?.contributions) ? data.contributions : [];
      const stats = computeStreakStats(list);
      const totalFromApi = data?.total?.[year] ?? data?.total?.lastYear ?? stats.total;

      subtitleEl.textContent = `${totalFromApi.toLocaleString()} contributions (${year === 'last' ? 'past 12 months' : year})`;

      if (list.length === 0) {
        gridEl.replaceChildren(el('p', { class: 'card-subtitle' }, 'No contribution records returned for this range.'));
        streakStrip.replaceChildren();
        return;
      }

      // Pad leading days so weekday rows align cleanly (Sun=0..Sat=6)
      const firstDate = new Date(list[0].date + 'T00:00:00');
      const leadPad = firstDate.getDay();
      const cells = [];

      for (let i = 0; i < leadPad; i++) {
        cells.push(el('span', { class: 'heat-cell', style: 'visibility: hidden', 'aria-hidden': 'true' }));
      }

      const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      for (const day of list) {
        const d = new Date(day.date + 'T00:00:00');
        const label = `${day.count} contribution${day.count === 1 ? '' : 's'} on ${fmt.format(d)}`;
        const showDetail = () => {
          readoutEl.textContent = label;
        };
        cells.push(
          el('button', {
            type: 'button',
            class: 'heat-cell',
            dataset: { level: String(day.level ?? 0) },
            'aria-label': label,
            onMouseenter: showDetail,
            onFocus: showDetail,
          }),
        );
      }

      gridEl.replaceChildren(...cells);

      const bestDateLabel = stats.bestDay.date
        ? fmt.format(new Date(stats.bestDay.date + 'T00:00:00'))
        : '—';

      streakStrip.replaceChildren(
        el('div', { class: 'streak-stat' }, [
          el('strong', {}, `${totalFromApi.toLocaleString()}`),
          el('span', {}, 'Total Contributions'),
        ]),
        el('div', { class: 'streak-stat' }, [
          el('strong', {}, `${stats.currentStreak} day${stats.currentStreak === 1 ? '' : 's'}`),
          el('span', {}, 'Current Streak'),
        ]),
        el('div', { class: 'streak-stat' }, [
          el('strong', {}, `${stats.longestStreak} day${stats.longestStreak === 1 ? '' : 's'}`),
          el('span', {}, 'Longest Streak'),
        ]),
        el('div', { class: 'streak-stat' }, [
          el('strong', {}, `${stats.bestDay.count} (${bestDateLabel})`),
          el('span', {}, 'Peak Day'),
        ]),
        el('div', { class: 'streak-stat' }, [
          el('strong', {}, `${stats.avgPerWeek} / wk`),
          el('span', {}, 'Weekly Average'),
        ]),
      );
    } catch (err) {
      subtitleEl.textContent = `Could not load contribution graph (${err.message})`;
      gridEl.replaceChildren();
      streakStrip.replaceChildren();
    }
  }

  return { element: card, load };
}
