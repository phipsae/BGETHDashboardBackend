export interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

export function isCacheValid<T>(
  entry: CacheEntry<T> | undefined,
  ttl: number
): entry is CacheEntry<T> {
  return entry !== undefined && Date.now() - entry.timestamp < ttl;
}

/**
 * Returns cached data if fresh; otherwise fetches and stores.
 * If the fetch throws and a stale entry exists, serves the stale entry
 * instead of failing (third-party upstreams are flaky).
 */
export async function getOrFetch<T>(
  store: { entry?: CacheEntry<T> },
  ttl: number,
  fetcher: () => Promise<T>
): Promise<{ data: T; cached: boolean }> {
  if (isCacheValid(store.entry, ttl)) {
    return { data: store.entry.data, cached: true };
  }
  try {
    const data = await fetcher();
    store.entry = { data, timestamp: Date.now() };
    return { data, cached: false };
  } catch (error) {
    if (store.entry) {
      console.warn(
        `Fetch failed, serving stale cache (${Math.round((Date.now() - store.entry.timestamp) / 1000)}s old):`,
        (error as Error).message
      );
      return { data: store.entry.data, cached: true };
    }
    throw error;
  }
}
