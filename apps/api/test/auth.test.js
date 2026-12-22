import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { db, pool } from "../src/config/db.js";
import { getJwtSecret } from "../src/middlewares/auth.js";
import { apiAccess } from "../src/middlewares/apiAccess.js";

test("sensitive routes require an active administrator with section access", async (t) => {
  // Keep all tests isolated from the configured database, mail and real records.
  const originalExecute = db.execute;
  const originalDbQuery = db.query;
  const originalQuery = pool.query;
  const originalSecret = process.env.JWT_SECRET;
  const originalEmail = process.env.ADMIN_EMAIL;
  const originalMode = process.env.NODE_ENV;
  process.env.JWT_SECRET = "test-only-admin-secret-at-least-32-characters";
  process.env.ADMIN_EMAIL = "primary@example.test";
  let account = {
    id: 7, email: "staff@example.test", role: "counsellor", is_active: true,
    sections: ["appointments", "volunteers", "services"],
  };
  db.execute = async () => [[], []];
  db.query = async () => [[], []];
  pool.query = async () => ({ rows: account ? [account] : [] });

  const { default: appointments, createAppointmentHandler } = await import("../src/routes/appointment.js");
  const { default: volunteers } = await import("../src/routes/volunteers.js");
  const { default: services } = await import("../src/routes/counsellingTypes.js");
  const app = express();
  app.use(express.json());
  app.use("/api", apiAccess);
  app.use("/api/appointments", appointments);
  app.use("/api/volunteers", volunteers);
  app.use("/api/counselling-types", services);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const token = (claims = {}, options = {}) => jwt.sign(
    { id: 7, email: "staff@example.test", ...claims },
    getJwtSecret(), { expiresIn: "1h", ...options }
  );
  const request = (path, method = "GET", auth) => fetch(origin + path, {
    method, headers: auth ? { Authorization: `Bearer ${auth}` } : {},
  });

  try {
    await t.test("anonymous requests cannot read, edit or delete sensitive records", async () => {
      for (const base of ["appointments", "volunteers"]) {
        for (const [method, suffix] of [["GET", ""], ["GET", "/1"], ["HEAD", ""], ["PUT", "/1"], ["DELETE", "/1"]]) {
          const response = await request(`/api/${base}${suffix}`, method);
          assert.equal(response.status, 401, `${method} ${base}${suffix}`);
          assert.equal(response.headers.get("cache-control"), "no-store");
        }
      }
      for (const [method, suffix] of [["POST", "/create"], ["PUT", "/1"], ["DELETE", "/1"]]) {
        assert.equal((await request(`/api/counselling-types${suffix}`, method)).status, 401);
      }
    });

    await t.test("invalid, expired and candidate credentials are rejected", async () => {
      for (const credential of ["invalid", token({}, { expiresIn: -1 }), token({ role: "candidate" })]) {
        assert.equal((await request("/api/appointments", "GET", credential)).status, 401);
      }
      const noExpiry = jwt.sign({ email: "staff@example.test" }, getJwtSecret());
      assert.equal((await request("/api/appointments", "GET", noExpiry)).status, 401);
    });

    await t.test("ordinary API requests do not accept query-string credentials", async () => {
      assert.equal((await request(`/api/appointments?token=${token()}`)).status, 401);
    });

    await t.test("authorized administrators can list appointments and volunteers", async () => {
      for (const base of ["appointments", "volunteers"]) {
        const response = await request(`/api/${base}`, "GET", token());
        assert.equal(response.status, 200);
        assert.equal((await response.json()).success, true);
      }
    });

    await t.test("the configured primary administrator has access to every section", async () => {
      const credential = token({ email: "primary@example.test" });
      assert.equal((await request("/api/appointments", "GET", credential)).status, 200);
      assert.equal((await request("/api/volunteers", "GET", credential)).status, 200);
    });

    await t.test("permissions come from the current account, including after changes", async () => {
      const credential = token({ isSuperAdmin: true, sections: ["all"] });
      account.sections = [];
      assert.equal((await request("/api/appointments", "GET", credential)).status, 403);
      assert.equal((await request("/api/counselling-types/create", "POST", credential)).status, 403);
      account.sections = ["appointments"];
      assert.equal((await request("/api/appointments", "GET", credential)).status, 200);
      assert.equal((await request("/api/volunteers", "GET", credential)).status, 403);
    });

    await t.test("deactivated and deleted administrators lose access", async () => {
      account.is_active = false;
      assert.equal((await request("/api/appointments", "GET", token())).status, 401);
      account = null;
      assert.equal((await request("/api/appointments", "GET", token())).status, 401);
    });

    await t.test("account verification errors fail closed", async () => {
      pool.query = async () => { throw new Error("Database unavailable"); };
      assert.equal((await request("/api/appointments", "GET", token())).status, 503);
      pool.query = async () => ({ rows: [] });
    });

    await t.test("guest booking reaches validation while existing records remain private", async () => {
      const response = await fetch(`${origin}/api/appointments`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      assert.equal(response.status, 400);
      assert.match((await response.json()).message, /Missing required fields/);
      for (const [method, suffix] of [["GET", ""], ["GET", "/1"], ["PUT", "/1"], ["PATCH", "/1"], ["DELETE", "/1"], ["POST", "/1"]]) {
        assert.equal((await request(`/api/appointments${suffix}`, method)).status, 401);
      }
    });

    await t.test("a valid guest booking returns 201 without database or email side effects", async () => {
      const previousExecute = db.execute;
      const inserted = [];
      const confirmed = [];
      db.execute = async (sql, values) => {
        assert.match(sql, /INSERT INTO appointments/);
        inserted.push(values);
        return [{ insertId: 42 }, []];
      };
      const bookingApp = express();
      bookingApp.use(express.json());
      bookingApp.use("/api", apiAccess);
      bookingApp.post("/api/appointments", createAppointmentHandler(async (booking) => {
        confirmed.push(booking);
        return true;
      }));
      const bookingServer = bookingApp.listen(0, "127.0.0.1");
      await new Promise((resolve) => bookingServer.once("listening", resolve));
      try {
        const payload = {
          nric_fin_number: "TEST-REF", name: "Booking regression test", age: 31,
          gender: "Other", nationality: "Test", email: "booking@example.invalid",
          phone: "00000000", description: "Automated regression test",
          counselling_type: "Counselling", enquirer_type: "Self",
        };
        const response = await fetch(`http://127.0.0.1:${bookingServer.address().port}/api/appointments`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        });
        assert.equal(response.status, 201);
        assert.equal(response.headers.get("cache-control"), "no-store");
        const result = await response.json();
        assert.equal(result.success, true);
        assert.equal(result.appointment.id, 42);
        assert.equal(result.emailSent, true);
        assert.equal(inserted.length, 1);
        assert.equal(confirmed.length, 1);
        assert.equal(confirmed[0].email, payload.email);
      } finally {
        await new Promise((resolve) => bookingServer.close(resolve));
        db.execute = previousExecute;
      }
    });

    await t.test("authenticated forms still reach validation", async () => {
      const credential = token({ email: "primary@example.test" });
      for (const base of ["appointments", "volunteers"]) {
        const response = await fetch(`${origin}/api/${base}`, {
          method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${credential}` }, body: "{}",
        });
        assert.equal(response.status, 400);
      }
      assert.equal((await request("/api/counselling-types", "GET", credential)).status, 200);
    });

    await t.test("production requires a configured secret", () => {
      process.env.NODE_ENV = "production";
      process.env.JWT_SECRET = "";
      assert.throws(getJwtSecret, /JWT_SECRET/);
      process.env.JWT_SECRET = "wings-admin-secret-change-in-prod";
      assert.throws(getJwtSecret, /JWT_SECRET/);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.execute = originalExecute;
    db.query = originalDbQuery;
    pool.query = originalQuery;
    for (const [key, value] of Object.entries({
      JWT_SECRET: originalSecret, ADMIN_EMAIL: originalEmail, NODE_ENV: originalMode,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
