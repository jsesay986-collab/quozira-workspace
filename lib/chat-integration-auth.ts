import "server-only";

import { timingSafeEqual } from "node:crypto";

export function isWebsiteIntegrationConfigured() {
  return Boolean(process.env.WEBSITE_SHARED_SECRET);
}

export function isAuthorizedWebsiteRequest(authorization: string | null) {
  const expectedSecret = process.env.WEBSITE_SHARED_SECRET;
  const match = authorization?.match(/^Bearer ([^\s]+)$/);
  if (!expectedSecret || !match) return false;

  const provided = Buffer.from(match[1]);
  const expected = Buffer.from(expectedSecret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
