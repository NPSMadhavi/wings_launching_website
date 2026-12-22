import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../src/config/db.js";
import { getJwtSecret } from "../src/middlewares/auth.js";
import { getCandidateJwtSecret } from "../src/middlewares/candidateAuth.js";
import { apiAccess } from "../src/middlewares/apiAccess.js";
import authRouter from "../src/routes/auth.js";

const publicReadPaths = new Set([
  "/team", "/team/group-photo", "/articles", "/articles/by-slug/1", "/events", "/events/stream",
  "/jobs", "/jobs/1", "/jobs/by-job-id/1", "/categories", "/partners", "/testimonials", "/social-media",
  "/counselling-types", "/counselling-types/sub/1", "/visitors/public-total",
]);

test("API-wide access policy", async (t) => {
  const saved = { ...process.env };
  const query = pool.query;
  process.env.JWT_SECRET = "test-admin-secret-of-at-least-32-characters";
  process.env.CANDIDATE_JWT_SECRET = "test-candidate-secret-of-at-least-32-characters";
  process.env.ADMIN_EMAIL = "primary@example.test";
  let sections = [];
  let blocked = false;
  let ownsResume = false;
  pool.query = async (sql) => ({ rows: sql.includes("FROM admin_users") ? [{
    id: 4, email: "staff@example.test", is_active: true, sections,
  }] : sql.includes("FROM candidates") ? [{ id: 9, email: "candidate@example.test", is_blocked: blocked }]
    : ownsResume ? [{ id: 1 }] : [] });
  const app = express();
  app.use("/api", apiAccess);
  app.use("/api", authRouter);
  app.use((_req, res) => res.json({ reached: true }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}/api`;
  const admin = jwt.sign({ email: "staff@example.test" }, getJwtSecret(), { expiresIn: "1h" });
  const candidate = jwt.sign({ id: 9, role: "candidate" }, getCandidateJwtSecret(), { expiresIn: "1h" });
  const request = (path, method = "GET", token) => fetch(origin + path, {
    method, headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  try {
    await t.test("all declared private endpoints reject anonymous requests", async () => {
      const dir = new URL("../src/routes/", import.meta.url);
      let count = 0;
      for (const file of fs.readdirSync(dir)) {
        const source = fs.readFileSync(new URL(file, dir), "utf8").replace(/^\s*\/\/.*$/gm, "");
        for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']/g)) {
          if (match[1] === "post" && ["/admin/login", "/candidate/login"].includes(match[2])) continue;
          const prefix = { "appointment.js": "/appointments", "volunteers.js": "/volunteers", "counsellingTypes.js": "/counselling-types" }[file] || "";
          const path = (prefix + match[2]).replace(/:[^/]+/g, "1");
          const relativePath = path.replace(/\/$/, "");
          if (match[1] === "post" && ["/appointments", "/notify/subscribe"].includes(relativePath)) continue;
          if (/^\/notify\/unsubscribe\/[^/]+(?:\/status|\/confirm)?$/.test(relativePath)) continue;
          if (match[1] === "get" && publicReadPaths.has(relativePath)) continue;
          if (match[1] === "post" && /^\/visitors\/(join|leave|heartbeat)$/.test(relativePath)) continue;
          assert.equal((await request(path, match[1].toUpperCase())).status, 401, `${file}: ${match[1]} ${path}`);
          count++;
        }
      }
      assert.ok(count > 130, "route audit covers every API module");
    });
    await t.test("each admin module enforces its section on the server", async () => {
      for (const [path, section, method] of [
        ["/admin/team", "team"], ["/admin/articles", "articles"], ["/admin/applications", "careers"],
        ["/admin/events", "events"], ["/appointments", "appointments"], ["/volunteers", "volunteers"],
        ["/counselling-types/1", "services", "PUT"], ["/admin/partners", "partners"],
        ["/admin/testimonials", "testimonials"], ["/admin/social-media", "social-media"],
        ["/visitors/stats", "visitors"], ["/admin/settings/emails", "mails"],
        ["/admin/users", "user-management"], ["/jobs", "careers", "POST"],
        ["/categories/1", "careers", "DELETE"],
      ]) {
        sections = [];
        assert.equal((await request(path, method, admin)).status, 403, path);
        sections = [section];
        assert.equal((await request(path, method, admin)).status, 200, path);
      }
    });
    await t.test("future endpoints are private by default", async () => {
      assert.equal((await request("/future-private-data")).status, 401);
      sections = ["team"];
      assert.equal((await request("/admin/future-feature", "GET", admin)).status, 403);
    });
    await t.test("website content is available to guests while forms and health stay protected", async () => {
      for (const path of ["/team", "/articles", "/events", "/jobs", "/categories", "/partners", "/testimonials", "/social-media", "/counselling-types", "/uploads/photo.jpg", "/uploads/documents/article.pdf"]) {
        const response = await request(path);
        assert.equal(response.status, 200, path);
        assert.equal((await request(path, "GET", candidate)).status, 200, path);
      }
      assert.equal((await request("/appointments", "POST")).status, 200);
      assert.equal((await request("/notify/subscribe", "POST")).status, 200);
      for (const path of ["/volunteers", "/event-subscribe"]) {
        assert.equal((await request(path, "POST")).status, 401, path);
        assert.equal((await request(path, "POST", candidate)).status, 200, path);
      }
    });
    await t.test("guest access is limited to website reads and visitor heartbeats", async () => {
      assert.equal((await request("/team", "HEAD")).status, 200);
      assert.equal((await request("/team", "POST")).status, 401);
      assert.equal((await request("/health")).status, 401);
      assert.equal((await request("/uploads/resume-private.pdf")).status, 401);
      for (const path of ["/visitors/join", "/visitors/leave", "/visitors/heartbeat"]) {
        assert.equal((await request(path, "POST")).status, 200);
      }
    });
    await t.test("address-bar API navigation requires authentication while website fetching works", async () => {
      for (const path of ["/events", "/articles", "/jobs", "/team"]) {
        const navigation = await fetch(origin + path, {
          headers: { "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate" },
        });
        assert.equal(navigation.status, 401, path);
        assert.deepEqual(await navigation.json(), { error: "Unauthorised" });
        assert.equal(navigation.headers.get("cache-control"), "no-store");
        assert.match(navigation.headers.get("vary"), /Sec-Fetch-Dest/i);
        const content = await request(path);
        assert.equal(content.status, 200, path);
        assert.match(content.headers.get("vary"), /Sec-Fetch-Mode/i);
      }
      assert.equal((await fetch(`${origin}/events`, {
        headers: { "Sec-Fetch-Dest": "document", Authorization: `Bearer ${candidate}` },
      })).status, 200);
      // Native images/article downloads continue to work on the public site.
      assert.equal((await fetch(`${origin}/uploads/documents/article.pdf`, {
        headers: { "Sec-Fetch-Dest": "document" },
      })).status, 200);
      assert.equal((await fetch(`${origin}/appointments`, {
        headers: { "Sec-Fetch-Dest": "empty", "Sec-Fetch-Mode": "cors" },
      })).status, 401);
    });
    await t.test("credential login works and registration remains protected", async () => {
      for (const path of ["/admin/login", "/candidate/login"]) {
        // This test app mounts the real admin login and a candidate-route stub.
        assert.equal((await request(path, "POST")).status, path === "/admin/login" ? 400 : 200);
        assert.equal((await request(path)).status, 401);
      }
      assert.equal((await request("/candidate/register", "POST")).status, 401);
      assert.equal((await request("/candidate/register", "POST", candidate)).status, 401);
      assert.equal((await request("/appointments", "GET", "invalid")).status, 401);
    });
    await t.test("verified media cookies support native images without opening data APIs", async () => {
      const session = await request("/auth/session", "GET", candidate);
      assert.equal(session.status, 200);
      const setCookie = session.headers.getSetCookie().find((cookie) => cookie.startsWith("wings_candidate_assets="));
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=Lax/i);
      const cookie = setCookie.split(";")[0];
      ownsResume = true;
      const media = await fetch(`${origin}/uploads/resume-9-1700000000-test.pdf`, { headers: { Cookie: cookie } });
      assert.equal(media.status, 200);
      for (const path of ["/appointments", "/auth/session", "/candidate/me"]) {
        assert.equal((await fetch(origin + path, { headers: { Cookie: cookie } })).status, 401);
      }
      assert.equal((await fetch(`${origin}/volunteers`, { method: "POST", headers: { Cookie: cookie } })).status, 401);
      blocked = true;
      assert.equal((await fetch(`${origin}/uploads/resume-9-1700000000-test.pdf`, { headers: { Cookie: cookie } })).status, 401);
      blocked = false;
      const logout = await request("/auth/session", "DELETE", candidate);
      assert.equal(logout.status, 200);
      assert.match(logout.headers.get("set-cookie"), /Expires=Thu, 01 Jan 1970/i);
      ownsResume = false;
    });
    await t.test("candidate routes require a live, unblocked candidate account", async () => {
      for (const path of ["/candidate/me", "/profile", "/candidate/applications", "/candidate/interview-availability", "/applications/check/1"]) {
        assert.equal((await request(path)).status, 401);
        assert.equal((await request(path, "GET", admin)).status, 401);
        assert.equal((await request(path, "GET", candidate)).status, 200);
      }
      blocked = true;
      assert.equal((await request("/candidate/me", "GET", candidate)).status, 401);
      blocked = false;
      assert.equal((await request(`/candidate/me?token=${candidate}`)).status, 401);
    });
    await t.test("CV downloads require staff permission or verified ownership", async () => {
      const path = "/uploads/resume-1700000000-abc.pdf";
      assert.equal((await request(path)).status, 401);
      sections = ["team"];
      assert.equal((await request(path, "GET", admin)).status, 403);
      sections = ["careers"];
      assert.equal((await request(path, "GET", admin)).status, 200);
      assert.equal((await request(path, "GET", candidate)).status, 403);
      ownsResume = true;
      assert.equal((await request(path, "GET", candidate)).status, 200);
      assert.equal((await request("/uploads/resume-123.jpg")).status, 401);
    });
    await t.test("staff cannot elevate themselves by managing admin accounts", async () => {
      sections = ["all"];
      assert.equal((await request("/admin/system-users", "POST", admin)).status, 403);
      const primary = jwt.sign({ email: "primary@example.test" }, getJwtSecret(), { expiresIn: "1h" });
      assert.equal((await request("/admin/system-users", "POST", primary)).status, 200);
    });
    await t.test("candidate production secret must be configured separately", () => {
      process.env.NODE_ENV = "production";
      process.env.CANDIDATE_JWT_SECRET = process.env.JWT_SECRET;
      assert.throws(getCandidateJwtSecret);
      process.env.CANDIDATE_JWT_SECRET = "";
      assert.throws(getCandidateJwtSecret);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    pool.query = query;
    for (const key of ["JWT_SECRET", "CANDIDATE_JWT_SECRET", "ADMIN_EMAIL", "NODE_ENV"]) {
      if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
    }
  }
});
