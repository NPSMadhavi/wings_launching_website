import test from "node:test";
import assert from "node:assert/strict";
import { createAuthenticatedFetch } from "../../admin/src/lib/authenticatedFetch.js";

test("website fetch transport", async (t) => {
  const requests = [];
  const expired = [];
  let status = 200;
  const send = createAuthenticatedFetch(async (url, init) => {
    requests.push({ url, init });
    return new Response("{}", { status });
  }, {
    origin: "http://localhost:5173", getTokens: () => ({ admin: "staff-token", candidate: "candidate-token" }),
    onUnauthorized: (...args) => expired.push(args),
  });
  const last = () => requests.at(-1).init;
  await t.test("legacy content calls receive candidate credentials", async () => {
    await send("/api/jobs?active=true");
    assert.equal(last().headers.get("Authorization"), "Bearer candidate-token");
    assert.equal(last().credentials, "include");
  });
  await t.test("admin and candidate requests keep separate credentials", async () => {
    await send("/api/admin/team");
    assert.equal(last().headers.get("Authorization"), "Bearer staff-token");
    await send("/api/applications", { method: "POST", body: "{}" });
    assert.equal(last().headers.get("Authorization"), "Bearer candidate-token");
  });
  await t.test("existing authorization and request headers are preserved", async () => {
    await send("/api/auth/session", { headers: { Authorization: "Bearer explicit", "X-Request": "yes" } });
    assert.equal(last().headers.get("Authorization"), "Bearer explicit");
    assert.equal(last().headers.get("X-Request"), "yes");
  });
  await t.test("third-party requests never receive our tokens", async () => {
    await send("https://example.test/api/jobs");
    assert.equal(last().headers, undefined);
    await send("/assets/photo.jpg");
    assert.equal(last().headers, undefined);
  });
  await t.test("failed sign-in does not expire an existing session", async () => {
    status = 401;
    await send("/api/candidate/login", { method: "POST" });
    assert.equal(last().headers.has("Authorization"), false);
    assert.equal(expired.length, 0);
  });
  await t.test("unauthorized responses invalidate the account used by that request", async () => {
    await send("/api/jobs");
    assert.deepEqual(expired.pop(), ["candidate", "candidate-token"]);
    await send("/api/admin/team");
    assert.deepEqual(expired.pop(), ["admin", "staff-token"]);
  });
});
