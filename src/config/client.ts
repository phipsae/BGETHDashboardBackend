import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";

const rpcUrl = process.env.ETH_RPC_URL || "https://mainnet.rpc.buidlguidl.com";
//   ||
//   "https://eth.llamarpc.com";

export const publicClient = createPublicClient({
  chain: mainnet,
  transport: http(rpcUrl),
});
