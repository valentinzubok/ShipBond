import { describe, expect, it } from "vitest";
import { connectErrorText, wrongChainText } from "./walletText";

describe("wallet messages", () => {
  it("says what happened when the person rejects or a request is already open", () => {
    expect(connectErrorText({ code: 4001 })).toContain("you rejected");
    expect(connectErrorText({ code: -32002 })).toContain("already open");
    expect(connectErrorText(new Error("boom"))).toBe("MetaMask did not connect: boom");
    expect(connectErrorText(undefined)).toContain("did not answer");
  });

  it("warns only when the wallet is on another chain", () => {
    expect(wrongChainText("0xf22d", 61997)).toBe("");
    expect(wrongChainText("0xF22D", 61997)).toBe("");
    expect(wrongChainText("0x1", 61997)).toContain("chain 61997");
  });
});
