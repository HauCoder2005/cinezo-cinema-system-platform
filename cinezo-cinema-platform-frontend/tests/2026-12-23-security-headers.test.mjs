import assert from "node:assert/strict";
import test from "node:test";
import config from "../next.config.mjs";

test("security headers cover every path without activating CSP", async () => {
  const [rule] = await config.headers();
  assert.equal(rule.source, "/:path*");
  const headers = Object.fromEntries(rule.headers.map(({ key, value }) => [key, value]));
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.equal(headers["X-Frame-Options"], "DENY");
  assert.equal(headers["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.equal(headers["Permissions-Policy"], "camera=(), microphone=(), geolocation=()");
  assert.match(headers["Strict-Transport-Security"], /max-age=31536000/);
  assert.equal(headers["Content-Security-Policy"], undefined);
});
