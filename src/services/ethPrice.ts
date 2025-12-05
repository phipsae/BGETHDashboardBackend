import { publicClient } from '../config/client.js';
import { formatUnits, type Address } from 'viem';

// Uniswap V2 ETH/DAI Pool address on mainnet
const UNISWAP_V2_ETH_DAI_POOL = '0xA478c2975Ab1Ea89e8196811F51A7B7Ade33eB11' as const;

// Uniswap V2 Pair ABI (only what we need)
const UNISWAP_V2_PAIR_ABI = [
  {
    inputs: [],
    name: 'getReserves',
    outputs: [
      { internalType: 'uint112', name: '_reserve0', type: 'uint112' },
      { internalType: 'uint112', name: '_reserve1', type: 'uint112' },
      { internalType: 'uint32', name: '_blockTimestampLast', type: 'uint32' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'token0',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'token1',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export interface EthPriceData {
  priceUSD: number;
  reserve0: string;
  reserve1: string;
  token0: string;
  token1: string;
  pool: string;
  timestamp: number;
}

export async function getEthPriceFromUniswapV2(): Promise<EthPriceData> {
  // Get reserves from the pool
  const reserves = await publicClient.readContract({
    address: UNISWAP_V2_ETH_DAI_POOL,
    abi: UNISWAP_V2_PAIR_ABI,
    functionName: 'getReserves',
  });

  // Get token addresses to determine order
  const token0 = await publicClient.readContract({
    address: UNISWAP_V2_ETH_DAI_POOL,
    abi: UNISWAP_V2_PAIR_ABI,
    functionName: 'token0',
  });

  const token1 = await publicClient.readContract({
    address: UNISWAP_V2_ETH_DAI_POOL,
    abi: UNISWAP_V2_PAIR_ABI,
    functionName: 'token1',
  });

  const [reserve0, reserve1] = reserves;

  // In the ETH/DAI pool:
  // DAI is token0 (0x6B175474E89094C44Da98b954EedeAC495271d0F)
  // WETH is token1 (0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2)
  // Price = DAI reserve / ETH reserve

  // DAI has 18 decimals, WETH has 18 decimals
  const daiReserve = Number(formatUnits(reserve0, 18));
  const ethReserve = Number(formatUnits(reserve1, 18));

  // ETH price in DAI (USD equivalent since DAI ≈ $1)
  const priceUSD = daiReserve / ethReserve;

  return {
    priceUSD: Math.round(priceUSD * 100) / 100, // Round to 2 decimals
    reserve0: reserve0.toString(),
    reserve1: reserve1.toString(),
    token0: (token0 as Address).toLowerCase(),
    token1: (token1 as Address).toLowerCase(),
    pool: UNISWAP_V2_ETH_DAI_POOL.toLowerCase(),
    timestamp: Date.now(),
  };
}
