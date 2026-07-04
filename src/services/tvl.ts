import { fetchJson } from '../utils/http.js';

export interface TvlData {
  tvlUsd: number;
  change24hPct: number;
  change7dPct: number;
  timestamp: number;
}

interface TvlPoint {
  date: number; // unix seconds
  tvl: number;
}

export async function getTvlData(): Promise<TvlData> {
  const series = await fetchJson<TvlPoint[]>(
    'https://api.llama.fi/v2/historicalChainTvl/Ethereum'
  );
  if (!Array.isArray(series) || series.length < 2) {
    throw new Error('DefiLlama TVL series too short');
  }

  const current = series[series.length - 1].tvl;
  const dayAgo = series[series.length - 2].tvl;
  const weekAgo = series[Math.max(0, series.length - 8)].tvl;

  return {
    tvlUsd: Math.round(current),
    change24hPct: Math.round(((current - dayAgo) / dayAgo) * 10000) / 100,
    change7dPct: Math.round(((current - weekAgo) / weekAgo) * 10000) / 100,
    timestamp: Date.now(),
  };
}
