import "server-only";

import { timingSafeEqual } from "node:crypto";

export function isWebsiteIntegrationConfigured() {
  return Boolean(process.env.WEBSITE_SHARED_SECRET);
}

export function isAuthorizedWebsiteRequest(authorization: string | null) {
  const expectedSecret = process.env.WEBSITE_SHARED_SECRET;
  if (!expectedSecret || !authorization?.startsWith("Bearer ")) return false;

  const provided = Buffer.from(authorization.slice("Bearer ".length));
  const expected = Buffer.from(expectedSecret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
