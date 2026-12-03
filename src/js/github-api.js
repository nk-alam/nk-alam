// Real GitHub REST API v3 + Contributions API client with caching and rate-limit tracking

const GH_API = 'https://api.github.com';
const CONTRIB_API = 'https://github-contributions-api.jogruber.de/v4';
const CACHE_PREFIX = 'gh_profile_cache_v1:';
const CACHE_TTL_MS = 15 * 60 * 1000;
const TOKEN_STORAGE_KEY = 'gh_pat_token';

export const rateLimitState = {
  limit: 60,
  remaining: null,
  reset: null,
  fromCache: false,
  lastError: null,
};

const rateListeners = new Set();
export function onRateLimitChange(fn) {
  rateListeners.add(fn);
  return () => rateListeners.delete(fn);
}

function notifyRateLimit() {
  rateListeners.forEach((fn) => fn({ ...rateLimitState }));
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    const clean = token.trim();
    if (clean) localStorage.setItem(TOKEN_STORAGE_KEY, clean);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
}

function readCache(key, ignoreExpiry = false) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!ignoreExpiry && Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // ignore quota exceeded
  }
}

export function clearApiCache() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

async function ghFetch(path, { forceRefresh = false, accept = 'application/vnd.github+json' } = {}) {
  const cacheKey = `${accept}:${path}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached !== null) {
      rateLimitState.fromCache = true;
      notifyRateLimit();
      return cached;
    }
  }

  const headers = { Accept: accept };
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${GH_API}${path}`, { headers });
  const limit = res.headers.get('X-RateLimit-Limit');
  const remaining = res.headers.get('X-RateLimit-Remaining');
  const reset = res.headers.get('X-RateLimit-Reset');
  if (limit) rateLimitState.limit = Number(limit);
  if (remaining !== null) rateLimitState.remaining = Number(remaining);
  if (reset) rateLimitState.reset = Number(reset);
  rateLimitState.fromCache = false;

  if (!res.ok) {
    const stale = readCache(cacheKey, true);
    if (stale !== null && res.status === 403) {
      rateLimitState.lastError = 'GitHub API rate limit reached — showing last cached response.';
      notifyRateLimit();
      return stale;
    }
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody.message || `GitHub API error (${res.status})`;
    rateLimitState.lastError = msg;
    notifyRateLimit();
    throw new Error(msg);
  }

  rateLimitState.lastError = null;
  const data = accept.includes('raw') ? await res.text() : await res.json();
  writeCache(cacheKey, data);
  notifyRateLimit();
  return data;
}

export async function fetchUserProfile(username, opts = {}) {
  return ghFetch(`/users/${encodeURIComponent(username)}`, opts);
}

export async function fetchUserSocialAccounts(username, opts = {}) {
  try {
    return await ghFetch(`/users/${encodeURIComponent(username)}/social_accounts`, opts);
  } catch {
    return [];
  }
}

export async function fetchUserRepos(username, opts = {}) {
  return ghFetch(`/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`, opts);
}

export async function fetchUserEvents(username, opts = {}) {
  return ghFetch(`/users/${encodeURIComponent(username)}/events/public?per_page=50`, opts);
}

export async function fetchUserFollowers(username, kind = 'followers', opts = {}) {
  const endpoint = kind === 'following' ? 'following' : 'followers';
  return ghFetch(`/users/${encodeURIComponent(username)}/${endpoint}?per_page=60`, opts);
}

export async function fetchProfileReadme(username, opts = {}) {
  try {
    return await ghFetch(
      `/repos/${encodeURIComponent(username)}/${encodeURIComponent(username)}/readme`,
      { ...opts, accept: 'application/vnd.github.raw+json' },
    );
  } catch (err) {
    if (username.toLowerCase() === 'nk-alam') {
      const localRes = await fetch('./README.md');
      if (localRes.ok) return localRes.text();
    }
    throw err;
  }
}

export async function fetchContributions(username, year = 'last', forceRefresh = false) {
  const cacheKey = `contrib:${username}:${year}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached !== null) return cached;
  }
  const res = await fetch(`${CONTRIB_API}/${encodeURIComponent(username)}?y=${encodeURIComponent(year)}`);
  if (!res.ok) {
    const stale = readCache(cacheKey, true);
    if (stale !== null) return stale;
    throw new Error(`Contributions API error (${res.status})`);
  }
  const data = await res.json();
  writeCache(cacheKey, data);
  return data;
}

export async function fetchRepoDetails(owner, repo, opts = {}) {
  return ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, opts);
}

export async function fetchRepoLanguages(owner, repo, opts = {}) {
  return ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`, opts);
}

export async function fetchRepoCommits(owner, repo, opts = {}) {
  return ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=10`, opts);
}

export async function fetchRepoContents(owner, repo, path = '', opts = {}) {
  const cleanPath = path ? `/${path.split('/').map(encodeURIComponent).join('/')}` : '';
  return ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${cleanPath}`, opts);
}

export async function fetchRepoReadme(owner, repo, opts = {}) {
  return ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`, {
    ...opts,
    accept: 'application/vnd.github.raw+json',
  });
}

export async function fetchRawFile(owner, repo, path, opts = {}) {
  const cleanPath = path.split('/').map(encodeURIComponent).join('/');
  return ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}`, {
    ...opts,
    accept: 'application/vnd.github.raw+json',
  });
}
