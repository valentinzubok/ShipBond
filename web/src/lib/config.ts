/** Live ShipBond deploy on GenLayer Studio Dev (chain 61997). Override via env. */
export const CONTRACT_ADDRESS = (process.env.NEXT_PUBLIC_SHIPBOND_ADDRESS ||
  "0xb9cC67E94100E61Ce1fC733AC890511a4710c198") as `0x${string}`;

/** Studio Dev / Studio Next — chain ID 61997. */
export const CHAIN_ID = 61997;
export const RPC_URL =
  process.env.NEXT_PUBLIC_GENLAYER_RPC || "https://studio-dev.genlayer.com/api";
export const EXPLORER_BASE =
  process.env.NEXT_PUBLIC_GENLAYER_EXPLORER || "https://explorer-studio-dev.genlayer.com";
export const EXPLORER = `${EXPLORER_BASE}/address/${CONTRACT_ADDRESS}`;
export const txUrl = (hash: string) => `${EXPLORER_BASE}/tx/${hash}`;

export const GITHUB = "https://github.com/valentinzubok/ShipBond";

/** The bonds the on-chain demo ran (see STUDIO_DEV_DEPLOY.md). */
export const DEMO_BONDS = ["sb-dark-mode", "sb-csv-export", "sb-no-code", "sb-release-page", "sb-undated", "sb-late", "sb-edited", "sb-down"];

/** Bonds per page in the list; the contract serves at most 50. */
export const PAGE_SIZE = 10;
