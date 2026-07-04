import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { getEthPriceFromUniswapV2 } from './services/ethPrice.js';
import { getGasPrice } from './services/gasPrice.js';
import { getStakingData } from './services/staking.js';
import { getTvlData } from './services/tvl.js';
import { getPriceHistory } from './services/priceHistory.js';
import { CacheEntry, getOrFetch } from './utils/cache.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory cache, one store per data source
const ethPriceCache: { entry?: CacheEntry<Awaited<ReturnType<typeof getEthPriceFromUniswapV2>>> } = {};
const gasPriceCache: { entry?: CacheEntry<Awaited<ReturnType<typeof getGasPrice>>> } = {};
const stakingCache: { entry?: CacheEntry<Awaited<ReturnType<typeof getStakingData>>> } = {};
const tvlCache: { entry?: CacheEntry<Awaited<ReturnType<typeof getTvlData>>> } = {};
const priceHistoryCache: { entry?: CacheEntry<Awaited<ReturnType<typeof getPriceHistory>>> } = {};

const CACHE_TTL_PRICE = 10_000; // 10 seconds
const CACHE_TTL_HISTORY = 600_000; // 10 minutes
const CACHE_TTL_TVL = 1_800_000; // 30 minutes
const CACHE_TTL_STAKING = 3_600_000; // 1 hour

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// ETH Price endpoint
app.get('/api/eth-price', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, cached } = await getOrFetch(ethPriceCache, CACHE_TTL_PRICE, getEthPriceFromUniswapV2);
    return res.json({ ...data, cached });
  } catch (error) {
    next(error);
  }
});

// Gas Price endpoint
app.get('/api/gas-price', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, cached } = await getOrFetch(gasPriceCache, CACHE_TTL_PRICE, getGasPrice);
    return res.json({ ...data, cached });
  } catch (error) {
    next(error);
  }
});

// Staking stats endpoint
app.get('/api/staking', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, cached } = await getOrFetch(stakingCache, CACHE_TTL_STAKING, getStakingData);
    return res.json({ ...data, cached });
  } catch (error) {
    next(error);
  }
});

// DeFi TVL endpoint
app.get('/api/tvl', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, cached } = await getOrFetch(tvlCache, CACHE_TTL_TVL, getTvlData);
    return res.json({ ...data, cached });
  } catch (error) {
    next(error);
  }
});

// 24h price history / sparkline endpoint
app.get('/api/price-history', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, cached } = await getOrFetch(priceHistoryCache, CACHE_TTL_HISTORY, getPriceHistory);
    return res.json({ ...data, cached });
  } catch (error) {
    next(error);
  }
});

// Combined endpoint for all ETH data (legacy, kept for old app versions)
app.get('/api/eth-data', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [ethPrice, gasPrice] = await Promise.all([
      getOrFetch(ethPriceCache, CACHE_TTL_PRICE, getEthPriceFromUniswapV2),
      getOrFetch(gasPriceCache, CACHE_TTL_PRICE, getGasPrice),
    ]);

    return res.json({
      ethPrice: ethPrice.data,
      gasPrice: gasPrice.data,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

// Combined dashboard endpoint - single request for the widget/app.
// Sections are null when their upstream fails, so clients degrade gracefully.
app.get('/api/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [ethPrice, gasPrice, priceHistory, staking, tvl] = await Promise.allSettled([
      getOrFetch(ethPriceCache, CACHE_TTL_PRICE, getEthPriceFromUniswapV2),
      getOrFetch(gasPriceCache, CACHE_TTL_PRICE, getGasPrice),
      getOrFetch(priceHistoryCache, CACHE_TTL_HISTORY, getPriceHistory),
      getOrFetch(stakingCache, CACHE_TTL_STAKING, getStakingData),
      getOrFetch(tvlCache, CACHE_TTL_TVL, getTvlData),
    ]);

    const price =
      ethPrice.status === 'fulfilled'
        ? {
            usd: ethPrice.value.data.priceUSD,
            change24hPct:
              priceHistory.status === 'fulfilled' ? priceHistory.value.data.change24hPct : null,
            sparkline:
              priceHistory.status === 'fulfilled' ? priceHistory.value.data.sparkline : null,
          }
        : null;

    const gas =
      gasPrice.status === 'fulfilled'
        ? {
            gasPriceGwei: gasPrice.value.data.gasPriceGwei,
            baseFeePerGasGwei: gasPrice.value.data.baseFeePerGasGwei ?? null,
            priorityFeeGwei: gasPrice.value.data.maxPriorityFeePerGasGwei ?? null,
          }
        : null;

    const stakingSection =
      staking.status === 'fulfilled'
        ? {
            totalStakedEth: staking.value.data.totalStakedEth,
            stakedPercent: staking.value.data.stakedPercent,
            aprPercent: staking.value.data.aprPercent,
          }
        : null;

    const tvlSection =
      tvl.status === 'fulfilled'
        ? {
            tvlUsd: tvl.value.data.tvlUsd,
            change24hPct: tvl.value.data.change24hPct,
          }
        : null;

    return res.json({
      price,
      gas,
      staking: stakingSection,
      tvl: tvlSection,
      timestamp: Date.now(),
    });
  } catch (error) {
    next(error);
  }
});

// Error handling middleware
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Error:', err.message);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
    timestamp: Date.now(),
  });
});

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not found',
    availableEndpoints: [
      '/health',
      '/api/eth-price',
      '/api/gas-price',
      '/api/eth-data',
      '/api/staking',
      '/api/tvl',
      '/api/price-history',
      '/api/dashboard',
    ],
  });
});

app.listen(PORT, () => {
  console.log(`🚀 BGETH Dashboard Backend running on port ${PORT}`);
  console.log(`📊 Endpoints:`);
  console.log(`   GET /health            - Health check`);
  console.log(`   GET /api/eth-price     - ETH price from Uniswap V3 ETH/USDC`);
  console.log(`   GET /api/gas-price     - Current gas prices`);
  console.log(`   GET /api/eth-data      - Combined ETH price and gas data (legacy)`);
  console.log(`   GET /api/staking       - ETH staking stats (ultrasound.money)`);
  console.log(`   GET /api/tvl           - Ethereum DeFi TVL (DefiLlama)`);
  console.log(`   GET /api/price-history - 24h price change + sparkline (DefiLlama)`);
  console.log(`   GET /api/dashboard     - Combined dashboard payload for the widget`);
});
