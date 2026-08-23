import { describe, expect, it } from "vitest";
import { shouldAutoApprove, normalizeVendorKey } from "./confidence";

describe("shouldAutoApprove", () => {
  it("approves at or above the threshold", () => {
    expect(shouldAutoApprove(0.85)).toBe(true);
    expect(shouldAutoApprove(0.99)).toBe(true);
  });

  it("routes to review below the threshold", () => {
    expect(shouldAutoApprove(0.84)).toBe(false);
    expect(shouldAutoApprove(0)).toBe(false);
  });
});

describe("normalizeVendorKey", () => {
  it("lowercases and strips punctuation for dedupe matching", () => {
    expect(normalizeVendorKey("Acme Supplies, Inc.")).toBe("acme-supplies-inc");
    expect(normalizeVendorKey("  Foo & Bar  ")).toBe("foo-bar");
  });

  it("treats visually different vendor names as the same key when equivalent", () => {
    expect(normalizeVendorKey("Acme Supplies Inc")).toBe(normalizeVendorKey("ACME SUPPLIES, INC."));
  });
});
