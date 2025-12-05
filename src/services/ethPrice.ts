import { publicClient } from "../config/client.js";
import { type Address } from "viem";

// Uniswap V3 ETH/USDC Pool (0.05% fee tier) - most liquid
const UNISWAP_V3_ETH_USDC_POOL =
  "0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640" as const;

// Uniswap V3 Pool ABI (only what we need)
const UNISWAP_V3_POOL_ABI = [
  {
    inputs: [],
    name: "slot0",
    outputs: [
      { internalType: "uint160", name: "sqrtPriceX96", type: "uint160" },
      { internalType: "int24", name: "tick", type: "int24" },
      { internalType: "uint16", name: "observationIndex", type: "uint16" },
      {
        internalType: "uint16",
        name: "observationCardinality",
        type: "uint16",
      },
      {
        internalType: "uint16",
        name: "observationCardinalityNext",
        type: "uint16",
      },
      { internalType: "uint8", name: "feeProtocol", type: "uint8" },
      { internalType: "bool", name: "unlocked", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "token0",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "token1",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "liquidity",
    outputs: [{ internalType: "uint128", name: "", type: "uint128" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

export interface EthPriceData {
  priceUSD: number;
  sqrtPriceX96: string;
  tick: number;
  liquidity: string;
  token0: string;
  token1: string;
  pool: string;
  poolVersion: string;
  timestamp: number;
}

export async function getEthPriceFromUniswapV3(): Promise<EthPriceData> {
  // Get slot0 which contains current price info
  const slot0 = await publicClient.readContract({
    address: UNISWAP_V3_ETH_USDC_POOL,
    abi: UNISWAP_V3_POOL_ABI,
    functionName: "slot0",
  });

  // Get liquidity
  const liquidity = await publicClient.readContract({
    address: UNISWAP_V3_ETH_USDC_POOL,
    abi: UNISWAP_V3_POOL_ABI,
    functionName: "liquidity",
  });

  // Get token addresses
  const token0 = await publicClient.readContract({
    address: UNISWAP_V3_ETH_USDC_POOL,
    abi: UNISWAP_V3_POOL_ABI,
    functionName: "token0",
  });

  const token1 = await publicClient.readContract({
    address: UNISWAP_V3_ETH_USDC_POOL,
    abi: UNISWAP_V3_POOL_ABI,
    functionName: "token1",
  });

  const [sqrtPriceX96, tick] = slot0;

  // In ETH/USDC V3 pool:
  // token0 = USDC (0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48) - 6 decimals
  // token1 = WETH (0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2) - 18 decimals
  //
  // sqrtPriceX96 represents sqrt(token1/token0) * 2^96
  // We need ETH price in USD, which is token0/token1 (USDC per ETH)

  // Calculate price from sqrtPriceX96
  // price = (sqrtPriceX96 / 2^96)^2
  // This gives us token1/token0 = ETH/USDC
  // We want USDC/ETH, so we need to invert

  const Q96 = 2n ** 96n;
  const sqrtPrice = sqrtPriceX96;

  // price = (sqrtPriceX96)^2 / (2^96)^2
  // Adjust for decimal difference: USDC has 6 decimals, ETH has 18
  // So we multiply by 10^(18-6) = 10^12

  const priceX192 = sqrtPrice * sqrtPrice;
  const Q192 = Q96 * Q96;

  // This gives price as token1/token0 with their native decimals
  // token1 (ETH) / token0 (USDC) with decimals = ETH/USDC * 10^(6-18) = ETH/USDC * 10^-12
  // We want USDC/ETH, so invert: 1 / (priceX192/Q192 * 10^-12) = Q192 * 10^12 / priceX192

  const DECIMAL_ADJUSTMENT = 10n ** 12n;
  const priceUSD = Number((Q192 * DECIMAL_ADJUSTMENT) / priceX192);

  return {
    priceUSD: Math.round(priceUSD * 100) / 100, // Round to 2 decimals
    sqrtPriceX96: sqrtPriceX96.toString(),
    tick: Number(tick),
    liquidity: liquidity.toString(),
    token0: (token0 as Address).toLowerCase(),
    token1: (token1 as Address).toLowerCase(),
    pool: UNISWAP_V3_ETH_USDC_POOL.toLowerCase(),
    poolVersion: "v3",
    timestamp: Date.now(),
  };
}

// Export with consistent name for the index.ts
export const getEthPriceFromUniswapV2 = getEthPriceFromUniswapV3;
