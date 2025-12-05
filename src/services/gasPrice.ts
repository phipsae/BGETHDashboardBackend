import { publicClient } from '../config/client.js';
import { formatGwei } from 'viem';

export interface GasPriceData {
  gasPrice: string;
  gasPriceGwei: number;
  maxFeePerGas?: string;
  maxFeePerGasGwei?: number;
  maxPriorityFeePerGas?: string;
  maxPriorityFeePerGasGwei?: number;
  baseFeePerGas?: string;
  baseFeePerGasGwei?: number;
  timestamp: number;
}

export async function getGasPrice(): Promise<GasPriceData> {
  // Get legacy gas price
  const gasPrice = await publicClient.getGasPrice();

  // Get EIP-1559 fee data
  const block = await publicClient.getBlock();
  const baseFeePerGas = block.baseFeePerGas;

  // Estimate max priority fee (tip)
  let maxPriorityFeePerGas: bigint | undefined;
  try {
    maxPriorityFeePerGas = await publicClient.estimateMaxPriorityFeePerGas();
  } catch {
    // Some nodes don't support this, fallback to a reasonable default
    maxPriorityFeePerGas = 1500000000n; // 1.5 Gwei
  }

  // Calculate max fee per gas (base fee + priority fee with buffer)
  const maxFeePerGas = baseFeePerGas
    ? baseFeePerGas * 2n + (maxPriorityFeePerGas || 0n)
    : undefined;

  return {
    gasPrice: gasPrice.toString(),
    gasPriceGwei: Number(formatGwei(gasPrice)),
    ...(maxFeePerGas && {
      maxFeePerGas: maxFeePerGas.toString(),
      maxFeePerGasGwei: Number(formatGwei(maxFeePerGas)),
    }),
    ...(maxPriorityFeePerGas && {
      maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
      maxPriorityFeePerGasGwei: Number(formatGwei(maxPriorityFeePerGas)),
    }),
    ...(baseFeePerGas && {
      baseFeePerGas: baseFeePerGas.toString(),
      baseFeePerGasGwei: Number(formatGwei(baseFeePerGas)),
    }),
    timestamp: Date.now(),
  };
}
