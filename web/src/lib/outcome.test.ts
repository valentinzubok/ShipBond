import { describe, expect, it } from "vitest";
import { actionsFor, creditOutcome, expireOutcome, fmtGen, openOutcome, payeeOf, payoutOutcome, settleOutcome, span, utc } from "./outcome";

const GEN = BigInt(10) ** BigInt(18);
const ME = "0xAaAaAaaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa";
const OTHER = "0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB";

describe("openOutcome", () => {
  it("a credit that grew by the value sent is a refusal, never a success", () => {
    const o = openOutcome(null, null, ME, BigInt(0), GEN, GEN);
    expect(o.verdict).toBe("refused");
    expect(o.title).toMatch(/NOT opened/);
    expect(o.credit).toBe(GEN.toString());
  });
  it("an id that existed before the call is never shown as opened, even when it is mine", () => {
    const mine = { team: ME, amount: GEN.toString() };
    expect(openOutcome(mine, mine, ME, BigInt(0), BigInt(0), GEN).verdict).toBe("refused");
    expect(openOutcome(mine, mine, ME, BigInt(0), GEN, GEN).title).toMatch(/NOT opened/);
  });
  it("a new bond under my address is opened", () => {
    const o = openOutcome(null, { team: ME.toLowerCase(), amount: (BigInt(2) * GEN).toString() }, ME, BigInt(0), BigInt(0), BigInt(2) * GEN);
    expect(o.verdict).toBe("done");
    expect(o.detail).toMatch(/2 GEN is escrowed/);
  });
  it("a bond opened by someone else first is a refusal", () => {
    expect(openOutcome(null, { team: OTHER, amount: "1" }, ME, BigInt(0), BigInt(0), GEN).verdict).toBe("refused");
  });
  it("nothing visible yet is pending", () => {
    expect(openOutcome(null, null, ME, BigInt(0), BigInt(0), GEN).verdict).toBe("pending");
  });
});

describe("settleOutcome", () => {
  const r = (o: Partial<NonNullable<Parameters<typeof settleOutcome>[1]>>) => ({ attempt: 1, finding: "judged", outcome: "final_shipped", reason: "", status: "shipped", ...o });
  it("no new attempt is pending, not success", () => {
    expect(settleOutcome(1, r({ attempt: 1 })).verdict).toBe("pending");
    expect(settleOutcome(0, null).verdict).toBe("pending");
  });
  it("an undated release (recorded as timing_unknown, no vote) is never shown as shipped", () => {
    const o = settleOutcome(1, r({ attempt: 2, finding: "untimed", outcome: "timing_unknown", status: "open" }));
    expect(o.verdict).toBe("refused");
    expect(o.title).not.toMatch(/^SHIPPED/);
    expect(o.detail).toMatch(/stored snapshot/);
  });
  it("the freeze is reported as a stored snapshot that decides nothing", () => {
    const o = settleOutcome(0, r({ finding: "frozen", outcome: "snapshot_frozen", status: "open" }));
    expect(o.title).toBe("Page frozen");
    expect(o.detail).toMatch(/never the live page/);
  });
  it("final outcomes are named", () => {
    expect(settleOutcome(0, r({})).title).toBe("SHIPPED");
    expect(settleOutcome(0, r({ outcome: "final_not_shipped" })).title).toBe("NOT shipped");
    expect(settleOutcome(0, r({ outcome: "final_not_shipped", finding: "code" })).detail).toMatch(/bond code/);
  });
  it("an unreachable page at the first settle fails closed to the beneficiary", () => {
    const o = settleOutcome(0, r({ finding: "unreachable", outcome: "final_not_shipped", status: "not_shipped" }));
    expect(o.title).toBe("NOT shipped");
    expect(o.detail).toMatch(/fails closed/);
    expect(o.detail).toMatch(/never read/);
  });
  it("an unclear answer or a partial negative decides nothing", () => {
    expect(settleOutcome(0, r({ finding: "unclear", outcome: "no_vote" })).detail).toMatch(/counts for nothing/);
    expect(settleOutcome(0, r({ outcome: "partial_page_no_vote" })).detail).toMatch(/part of a page/);
  });
  it("a counted vote that is not yet a majority says so", () => {
    expect(settleOutcome(0, r({ outcome: "vote_shipped", status: "open" })).title).toBe("Reading counted");
  });
});

describe("actionsFor", () => {
  const base = { deadline: 100, settle_end: 200, status: "open", next_reading_at: 100, can_payout: false };
  it("never offers settle and expire at the same second", () => {
    for (let now = 0; now < 260; now++) {
      const a = actionsFor({ ...base, now });
      expect(a.settle && a.expire).toBe(false);
      expect(a.settle).toBe(now >= 100 && now < 200);
      expect(a.expire).toBe(now >= 200);
    }
  });
  it("nobody can settle before the deadline, nor before the next reading", () => {
    expect(actionsFor({ ...base, now: 99 }).settle).toBe(false);
    expect(actionsFor({ ...base, now: 150, next_reading_at: 160 }).settle).toBe(false);
  });
  it("a decided bond offers only the payout", () => {
    const a = actionsFor({ ...base, now: 150, status: "shipped", can_payout: true });
    expect(a).toEqual({ settle: false, expire: false, payout: true });
  });
});

describe("money words", () => {
  it("payee follows the outcome", () => {
    expect(payeeOf("shipped", ME, OTHER)).toBe(ME);
    expect(payeeOf("not_shipped", ME, OTHER)).toBe(OTHER);
    expect(payeeOf("expired", ME, OTHER)).toBe(OTHER);
    expect(payeeOf("open", ME, OTHER)).toBe("");
  });
  it("payout, expire and credit outcomes come from state", () => {
    expect(payoutOutcome(false, "", "0").verdict).toBe("pending");
    expect(payoutOutcome(true, OTHER, GEN.toString()).detail).toMatch(/1 GEN/);
    expect(expireOutcome("open").verdict).toBe("pending");
    expect(expireOutcome("expired").verdict).toBe("done");
    expect(creditOutcome(GEN, GEN).verdict).toBe("pending");
    expect(creditOutcome(GEN, BigInt(0)).verdict).toBe("done");
  });
  it("formats", () => {
    expect(fmtGen(GEN + GEN / BigInt(2))).toBe("1.5");
    expect(span(90)).toBe("1m 30s");
    expect(span(90000)).toBe("1d 1h");
    expect(utc(0)).toBe("1970-01-01 00:00:00 UTC");
  });
});
