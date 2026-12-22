import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { db } from "../src/config/db.js";
import { apiAccess } from "../src/middlewares/apiAccess.js";

test("public footer subscription and token-based unsubscribe", async (t) => {
  const originalExecute = db.execute;
  const subscribers = [];
  const confirmations = [];
  db.execute = async (statement, values = []) => {
    const sql = statement.replace(/\s+/g, " ").trim();
    if (/^CREATE TABLE/i.test(sql)) return [{}, []];
    if (/^SELECT.*FROM notify_subscribers WHERE LOWER\(email\)/i.test(sql)) {
      return [subscribers.filter((row) => row.email === values[0] && row.type === values[1]), []];
    }
    if (/^SELECT.*FROM notify_subscribers WHERE unsubscribe_token/i.test(sql)) {
      return [subscribers.filter((row) => row.unsubscribe_token === values[0]), []];
    }
    if (/^INSERT INTO notify_subscribers/i.test(sql)) {
      const row = { id: subscribers.length + 1, email: values[0], type: values[1], status: "active", unsubscribe_token: values[2] };
      subscribers.push(row);
      return [{ insertId: row.id }, []];
    }
    if (/^UPDATE notify_subscribers SET status = 'unsubscribed'/i.test(sql)) {
      subscribers.filter((row) => row.email === values[0]).forEach((row) => { row.status = "unsubscribed"; });
      return [{ affectedRows: 2 }, []];
    }
    throw new Error("Unexpected test database operation");
  };

  const { default: notifyRouter, createSubscribeHandler, rateLimitSubscribe } = await import("../src/routes/notify.js");
  const app = express();
  app.use(express.json());
  app.use("/api", apiAccess);
  app.post("/api/notify/subscribe", rateLimitSubscribe, createSubscribeHandler({
    sendConfirmation: async (payload) => { confirmations.push(payload); },
  }));
  app.use("/api", notifyRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}/api`;
  const subscribe = (payload) => fetch(`${origin}/notify/subscribe`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });

  try {
    await t.test("guest submissions reach email and type validation", async () => {
      for (const payload of [{ type: "all" }, { email: "invalid", type: "all" }, { email: "test@example.invalid", type: "unknown" }]) {
        const response = await subscribe(payload);
        assert.equal(response.status, 400);
        assert.ok((await response.json()).error);
      }
      assert.equal(subscribers.length, 0);
      assert.equal(confirmations.length, 0);
    });
    await t.test("a guest can subscribe to article and event updates", async () => {
      const response = await subscribe({ email: " Footer-Test@Example.Invalid ", type: "all" });
      assert.equal(response.status, 201);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const result = await response.json();
      assert.equal(result.ok, true);
      assert.equal(result.subscribers, undefined);
      assert.equal(subscribers.length, 2);
      assert.deepEqual(subscribers.map((row) => row.type).sort(), ["article", "event"]);
      assert.ok(subscribers.every((row) => row.email === "footer-test@example.invalid"));
      assert.equal(confirmations.length, 1);
      assert.equal(confirmations[0].type, "all");
    });
    await t.test("duplicate submissions do not insert rows or send more confirmations", async () => {
      const response = await subscribe({ email: "footer-test@example.invalid", type: "all" });
      assert.equal(response.status, 409);
      assert.equal((await response.json()).alreadySubscribed, true);
      assert.equal(subscribers.length, 2);
      assert.equal(confirmations.length, 1);
    });
    await t.test("subscriber lists and deletion remain authenticated", async () => {
      for (const [method, path] of [["GET", "/admin/notify-subscribers"], ["DELETE", "/admin/notify-subscribers/1"], ["GET", "/notify/subscribe"], ["POST", "/notify/subscribe/1"]]) {
        assert.equal((await fetch(origin + path, { method })).status, 401);
      }
    });
    await t.test("email links validate their token without requiring account login", async () => {
      const missing = await fetch(`${origin}/notify/unsubscribe/not-a-real-token/status`);
      assert.equal(missing.status, 404);
      const token = subscribers[0].unsubscribe_token;
      const status = await fetch(`${origin}/notify/unsubscribe/${token}/status`);
      assert.equal(status.status, 200);
      assert.deepEqual(await status.json(), { ok: true, alreadyUnsubscribed: false });
      const page = await fetch(`${origin}/notify/unsubscribe/${token}`, { headers: { "Sec-Fetch-Dest": "document" } });
      assert.equal(page.status, 200);
      const response = await fetch(`${origin}/notify/unsubscribe/${token}/confirm`, { method: "POST" });
      assert.equal(response.status, 200);
      assert.ok(subscribers.every((row) => row.status === "unsubscribed"));
    });
    await t.test("the public subscription rate limit is still enforced", async () => {
      let limited;
      for (let attempt = 0; attempt < 9; attempt++) {
        const response = await subscribe({ type: "all" });
        if (response.status === 429) { limited = response; break; }
        assert.equal(response.status, 400);
      }
      assert.ok(limited);
      assert.match((await limited.json()).error, /Too many requests/);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.execute = originalExecute;
  }
});
