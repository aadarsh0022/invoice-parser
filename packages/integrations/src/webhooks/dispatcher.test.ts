import { describe, expect, it } from "vitest";
import { verifyWebhookSignature } from "./dispatcher";
import { createHmac } from "crypto";

describe("verifyWebhookSignature", () => {
  const secret = "test-secret";
  const body = JSON.stringify({ event: "invoice.approved", data: { invoiceId: "inv_1" } });

  it("accepts a correctly signed payload", () => {
    const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
    expect(verifyWebhookSignature(secret, body, signature)).toBe(true);
  });

  it("rejects a payload signed with the wrong secret", () => {
    const signature = `sha256=${createHmac("sha256", "wrong-secret").update(body).digest("hex")}`;
    expect(verifyWebhookSignature(secret, body, signature)).toBe(false);
  });

  it("rejects a tampered body", () => {
    const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
    const tamperedBody = body.replace("approved", "rejected");
    expect(verifyWebhookSignature(secret, tamperedBody, signature)).toBe(false);
  });
});
