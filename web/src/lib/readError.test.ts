import { describe, expect, it } from "vitest";
import { emptyUnlessTransport, isTransportError } from "./readError";

describe("a failed read", () => {
  it("is not mistaken for an empty record when the RPC limit or the network is to blame", () => {
    for (const text of ["Rate limit exceeded: 30 requests per minute", "HTTP request failed. Status: 429", "Failed to fetch", "The request timed out", "Server is busy", "502 Bad Gateway", "socket hang up"]) {
      expect(isTransportError(new Error(text))).toBe(true);
      expect(() => emptyUnlessTransport(new Error(text), null)).toThrow(text);
    }
  });

  it("is empty when the contract itself said there is nothing", () => {
    expect(emptyUnlessTransport(new Error("execution reverted: unknown pot"), null)).toBeNull();
  });
});
