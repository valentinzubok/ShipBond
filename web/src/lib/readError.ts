/**
 * A read the RPC never answered (rate limit, network, gateway) is not the same as "there is
 * nothing there". Swallowing it made the console say a proof was missing when it existed.
 */
export function isTransportError(e: unknown): boolean {
  const message = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /rate limit|-32429|too many requests|status:? ?429|failed to fetch|fetch failed|networkerror|network request failed|timed? ?out|HTTP request failed|status:? ?5\d\d|server (is )?busy|bad gateway|service unavailable|gateway time-?out|ECONNRESET|socket hang up/i.test(message);
}

/** For a getter's catch: answer `empty` only when the contract answered; otherwise rethrow. */
export function emptyUnlessTransport<T>(e: unknown, empty: T): T {
  if (isTransportError(e)) throw e;
  return empty;
}
