import { lookup } from "dns/promises";
import { isIP } from "net";

/**
 * Webhook URLs are user-supplied and fetched by our servers, so without a
 * check anyone could aim them at internal services (Redis, Postgres, the
 * cloud metadata endpoint at 169.254.169.254...). Every resolved address
 * must be public. Set ALLOW_PRIVATE_WEBHOOKS=true for local development.
 */

export class UnsafeWebhookUrlError extends Error {}

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

const PRIVATE_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // link-local, incl. cloud metadata
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast
];

export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const n = ipv4ToInt(ip);
    return PRIVATE_V4.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (ipv4ToInt(base) & mask);
    });
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    return (
      lower === "::" ||
      lower === "::1" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") || // unique local
      /^fe[89ab]/.test(lower) || // link-local
      lower.startsWith("ff") // multicast
    );
  }
  return true; // not an IP at all: treat as unsafe
}

function allowPrivate(): boolean {
  return process.env.ALLOW_PRIVATE_WEBHOOKS === "true";
}

/** Validates the URL's shape: http(s) only, no credentials, sane length. */
export function parseWebhookUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeWebhookUrlError("Enter a valid URL");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && allowPrivate())) {
    throw new UnsafeWebhookUrlError("Webhook URLs must use https");
  }
  if (url.username || url.password) {
    throw new UnsafeWebhookUrlError("Webhook URLs can't contain credentials");
  }
  if (raw.length > 2048) {
    throw new UnsafeWebhookUrlError("Webhook URL is too long");
  }
  return url;
}

/** Resolves the host and refuses private/internal destinations. */
export async function assertPublicWebhookUrl(raw: string): Promise<URL> {
  const url = parseWebhookUrl(raw);
  if (allowPrivate()) return url;

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new UnsafeWebhookUrlError("Webhook URLs must point to a public address");
  }

  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true })).map((a) => a.address);
    } catch {
      throw new UnsafeWebhookUrlError("Webhook host could not be resolved");
    }
  }
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new UnsafeWebhookUrlError("Webhook URLs must point to a public address");
  }
  return url;
}
