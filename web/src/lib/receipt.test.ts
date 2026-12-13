import { describe, expect, it } from "vitest";
import { txFailure } from "./receipt";

// Shapes read from real Studio Dev (61997) transactions on 2026-11-28, trimmed to the used fields.
const leader = (execution_result: string, result: unknown) => ({
  statusName: "FINALIZED",
  consensus_data: { leader_receipt: [{ execution_result, result }] },
});

describe("txFailure", () => {
  it("is empty for a call that ran", () => {
    expect(txFailure(leader("SUCCESS", { status: "return", payload: { readable: '"{}"' } }))).toBe("");
  });

  it("carries the UserError of a refused call", () => {
    const refused = leader("ERROR", { status: "rollback", payload: "the sponsor cannot submit a post" });
    expect(txFailure(refused)).toBe("The contract refused the call: the sponsor cannot submit a post");
  });

  it("accepts a leader receipt that is not wrapped in a list", () => {
    const one = { statusName: "ACCEPTED", consensus_data: { leader_receipt: { execution_result: "ERROR", result: { payload: "no" } } } };
    expect(txFailure(one)).toBe("The contract refused the call: no");
  });

  it("reports a transaction the validators never agreed on", () => {
    expect(txFailure({ statusName: "UNDETERMINED" })).toContain("did not reach agreement");
    expect(txFailure({ status_name: "CANCELED" })).toContain("CANCELED");
  });

  it("does not invent a failure from a shape it does not know", () => {
    expect(txFailure(undefined)).toBe("");
    expect(txFailure({ statusName: "ACCEPTED" })).toBe("");
  });
});
