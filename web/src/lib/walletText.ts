/** What the console says when the wallet does not do what was asked. Pure, so it is tested. */
export function connectErrorText(e: unknown): string {
  const { code, message } = (e ?? {}) as { code?: number; message?: string };
  if (code === 4001) return "MetaMask did not connect: you rejected the request.";
  if (code === -32002) return "MetaMask did not connect: a request is already open in the wallet. Finish it there.";
  return `MetaMask did not connect: ${message || "the wallet did not answer"}`;
}

/** "" while the wallet is on the console's chain, otherwise the warning to show. */
export function wrongChainText(walletChain: unknown, chainId: number): string {
  if (Number(walletChain) === chainId) return "";
  return `Your wallet left GenLayer Studio Dev (chain ${chainId}). Switch back before sending.`;
}
