import { describe, expect, it } from "vitest";
import { toWei } from "./amount";

describe("toWei", () => {
  it("reads a point or a short comma as the decimal mark", () => {
    expect(toWei("2.5")).toBe("2500000000000000000");
    expect(toWei(" 2,5 ")).toBe("2500000000000000000");
    expect(toWei("3")).toBe("3000000000000000000");
  });

  it("refuses what could mean two different amounts, and what is not a number", () => {
    for (const text of ["1,000", "1,000.5", "", "-1", "abc", "1."]) expect(toWei(text)).toBe("");
  });
});
