import { afterEach, describe, expect, it } from "vitest";
import { assertPublicWebhookUrl, isPrivateAddress, parseWebhookUrl } from "./url";

describe("isPrivateAddress", () => {
  it("blocks loopback, private ranges and cloud metadata", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
  });

  it("blocks private IPv6, including IPv4-mapped addresses", () => {
    for (const ip of ["::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
  });

  it("allows public addresses", () => {
    for (const ip of ["8.8.8.8", "172.32.0.1", "1.1.1.1", "2606:4700:4700::1111"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });
});

describe("parseWebhookUrl / assertPublicWebhookUrl", () => {
  afterEach(() => {
    delete process.env.ALLOW_PRIVATE_WEBHOOKS;
  });

  it("requires https and no embedded credentials", () => {
    expect(() => parseWebhookUrl("http://example.com/hook")).toThrow(/https/);
    expect(() => parseWebhookUrl("https://user:pw@example.com/hook")).toThrow(/credentials/);
    expect(() => parseWebhookUrl("not a url")).toThrow();
    expect(parseWebhookUrl("https://example.com/hook").hostname).toBe("example.com");
  });

  it("rejects literal private IPs and localhost without a DNS lookup", async () => {
    await expect(assertPublicWebhookUrl("https://169.254.169.254/latest/meta-data")).rejects.toThrow(/public/);
    await expect(assertPublicWebhookUrl("https://localhost:6379")).rejects.toThrow(/public/);
    await expect(assertPublicWebhookUrl("https://[::1]/hook")).rejects.toThrow(/public/);
  });

  it("allows local targets when explicitly enabled for development", async () => {
    process.env.ALLOW_PRIVATE_WEBHOOKS = "true";
    await expect(assertPublicWebhookUrl("http://localhost:4000/hook")).resolves.toBeInstanceOf(URL);
  });
});
