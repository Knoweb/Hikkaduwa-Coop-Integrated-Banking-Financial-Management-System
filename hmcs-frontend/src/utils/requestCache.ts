interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const dataCache = new Map<string, CacheEntry<any>>();
const inFlight = new Map<string, Promise<any>>();

/**
 * Caches successful GET responses in memory for `ttlMs` and deduplicates
 * concurrent in-flight requests sharing the same cache key.
 */
export function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = 180000
): Promise<T> {
  const existing = dataCache.get(key);
  if (existing && existing.expiresAt > Date.now()) {
    return Promise.resolve(existing.data as T);
  }

  const pending = inFlight.get(key);
  if (pending) {
    return pending as Promise<T>;
  }

  const promise = fetcher()
    .then((data) => {
      dataCache.set(key, { data, expiresAt: Date.now() + ttlMs });
      inFlight.delete(key);
      return data;
    })
    .catch((err) => {
      inFlight.delete(key);
      throw err;
    });

  inFlight.set(key, promise);
  return promise;
}

/**
 * Clears cached entries matching `prefix`, or clears the entire cache if omitted.
 */
export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    dataCache.clear();
    inFlight.clear();
    return;
  }
  for (const key of Array.from(dataCache.keys())) {
    if (key.startsWith(prefix)) {
      dataCache.delete(key);
    }
  }
  for (const key of Array.from(inFlight.keys())) {
    if (key.startsWith(prefix)) {
      inFlight.delete(key);
    }
  }
}

/**
 * Returns a cache-safe branch scope identifier reflecting any active admin branch override.
 */
export function getActiveBranchCacheKey(): string {
  try {
    const userStr = localStorage.getItem('user');
    const overrideBranchId = localStorage.getItem('overrideBranchId');
    let tenantOverride: string | number | null = null;
    try {
      const savedTenant = sessionStorage.getItem('sa_activeTenant');
      if (savedTenant) tenantOverride = JSON.parse(savedTenant)?.organizationId ?? null;
    } catch {
      // ignore storage errors
    }
    if (userStr) {
      const user = JSON.parse(userStr);
      const tenant = tenantOverride ?? user.tenantId ?? 't';
      if (overrideBranchId && (user.role === 'ORGANIZATION_ADMIN' || user.role === 'AUDITOR' || user.role === 'FED_ADMIN' || user.role === 'PLATFORM_ADMIN')) {
        const bId = overrideBranchId.includes(':')
          ? overrideBranchId.split(':').pop()
          : overrideBranchId;
        return `${tenant}:${bId || '1'}`;
      }
      return `${tenant}:${user.branchId || '1'}`;
    }
  } catch {
    // ignore storage errors
  }
  return 'default';
}
