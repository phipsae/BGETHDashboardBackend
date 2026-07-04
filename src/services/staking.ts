import { fetchJson } from '../utils/http.js';

export interface StakingData {
  totalStakedEth: number;
  totalSupplyEth: number;
  stakedPercent: number;
  aprPercent: number;
  timestamp: number;
}

interface SupplyParts {
  beaconBalancesSum: number | string;
  beaconDepositsSum: number | string;
  executionBalancesSum: number | string;
  slot: number;
}

interface IssuanceEstimate {
  issuance_per_slot_gwei: number;
  slot: number;
  timestamp: string;
}

const SLOTS_PER_YEAR = 2_629_800; // 365.25 days * 7200 slots/day

export async function getStakingData(): Promise<StakingData> {
  const [supplyParts, issuance] = await Promise.all([
    fetchJson<SupplyParts>('https://ultrasound.money/api/v2/fees/supply-parts'),
    fetchJson<IssuanceEstimate>('https://ultrasound.money/api/v2/fees/issuance-estimate'),
  ]);

  // beacon sums are denominated in gwei, execution balances in wei
  const totalStakedEth = Number(supplyParts.beaconBalancesSum) / 1e9;
  const totalSupplyEth =
    Number(supplyParts.executionBalancesSum) / 1e18 -
    Number(supplyParts.beaconDepositsSum) / 1e9 +
    totalStakedEth;

  // Consensus-layer issuance APR; EL tips/MEV add roughly 0.5-1% on top
  const issuancePerSlotEth = issuance.issuance_per_slot_gwei / 1e9;
  const aprPercent = ((issuancePerSlotEth * SLOTS_PER_YEAR) / totalStakedEth) * 100;

  return {
    totalStakedEth: Math.round(totalStakedEth),
    totalSupplyEth: Math.round(totalSupplyEth),
    stakedPercent: Math.round((totalStakedEth / totalSupplyEth) * 1000) / 10,
    aprPercent: Math.round(aprPercent * 100) / 100,
    timestamp: Date.now(),
  };
}
