import { fetchJson } from '../utils/http.js';

export interface PriceHistoryData {
  change24hUsd: number;
  change24hPct: number;
  sparkline: number[]; // ~25 hourly USD prices, oldest first
  sparklineIntervalHours: number;
  sparklineEndTimestamp: number;
  timestamp: number;
}

interface LlamaChartResponse {
  coins: {
    [key: string]: {
      prices: { timestamp: number; price: number }[];
    };
  };
}

const CHART_URL =
  'https://coins.llama.fi/chart/coingecko:ethereum?span=25&period=1h';

export async function getPriceHistory(): Promise<PriceHistoryData> {
  const response = await fetchJson<LlamaChartResponse>(CHART_URL);
  const points = response.coins['coingecko:ethereum']?.prices;
  if (!points || points.length < 2) {
    throw new Error('DefiLlama price chart returned too few points');
  }

  const sorted = [...points].sort((a, b) => a.timestamp - b.timestamp);
  const first = sorted[0].price;
  const last = sorted[sorted.length - 1].price;

  return {
    change24hUsd: Math.round((last - first) * 100) / 100,
    change24hPct: Math.round(((last - first) / first) * 10000) / 100,
    sparkline: sorted.map((p) => Math.round(p.price * 100) / 100),
    sparklineIntervalHours: 1,
    sparklineEndTimestamp: sorted[sorted.length - 1].timestamp * 1000,
    timestamp: Date.now(),
  };
}
