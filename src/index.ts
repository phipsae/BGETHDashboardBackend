import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { getEthPriceFromUniswapV2 } from './services/ethPrice.js';
import { getGasPrice } from './services/gasPrice.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Simple in-memory cache
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache: {
  ethPrice?: CacheEntry<Awaited<ReturnType<typeof getEthPriceFromUniswapV2>>>;
  gasPrice?: CacheEntry<Awaited<ReturnType<typeof getGasPrice>>>;
} = {};

const CACHE_TTL = 10_000; // 10 seconds cache

function isCacheValid<T>(entry: CacheEntry<T> | undefined): entry is CacheEntry<T> {
  return entry !== undefined && Date.now() - entry.timestamp < CACHE_TTL;
}

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// ETH Price endpoint
app.get('/api/eth-price', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (isCacheValid(cache.ethPrice)) {
      return res.json({
        ...cache.ethPrice.data,
        cached: true,
      });
    }

    const priceData = await getEthPriceFromUniswapV2();
    cache.ethPrice = { data: priceData, timestamp: Date.now() };

    return res.json({
      ...priceData,
      cached: false,
    });
  } catch (error) {
    next(error);
  }
});

// Gas Price endpoint
app.get('/api/gas-price', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (isCacheValid(cache.gasPrice)) {
      return res.json({
        ...cache.gasPrice.data,
        cached: true,
      });
    }

    const gasData = await getGasPrice();
    cache.gasPrice = { data: gasData, timestamp: Date.now() };

    return res.json({
      ...gasData,
      cached: false,
    });
  } catch (error) {
    next(error);
  }
});

// Combined endpoint for all ETH data
app.get('/api/eth-data', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [ethPrice, gasPrice] = await Promise.all([
      isCacheValid(cache.ethPrice)
        ? Promise.resolve(cache.ethPrice.data)
        : getEthPriceFromUniswapV2().then((data) => {
            cache.ethPrice = { data, timestamp: Date.now() };
            return data;
          }),
      isCacheValid(cache.gasPrice)
        ? Promise.resolve(cache.gasPrice.data)
        : getGasPrice().then((data) => {
            cache.gasPrice = { data, timestamp: Date.now() };
            return data;
          }),
    ]);

    return res.json({
      ethPrice,
      gasPrice,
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
    availableEndpoints: ['/health', '/api/eth-price', '/api/gas-price', '/api/eth-data'],
  });
});

app.listen(PORT, () => {
  console.log(`🚀 BGETH Dashboard Backend running on port ${PORT}`);
  console.log(`📊 Endpoints:`);
  console.log(`   GET /health        - Health check`);
  console.log(`   GET /api/eth-price - ETH price from Uniswap V2 ETH/DAI`);
  console.log(`   GET /api/gas-price - Current gas prices`);
  console.log(`   GET /api/eth-data  - Combined ETH price and gas data`);
});
