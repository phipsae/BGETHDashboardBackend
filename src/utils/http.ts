const USER_AGENT = 'BGEthDashboard-Backend/1.0 (https://github.com/phipsae)';

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Upstream ${url} responded ${response.status}`);
  }
  return (await response.json()) as T;
}
