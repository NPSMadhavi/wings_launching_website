import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { pool } from "../config/db.js";

const developmentSecret = randomBytes(32).toString("hex");
const verified = Symbol("verifiedCandidate");
export function getCandidateJwtSecret() {
  const secret = process.env.CANDIDATE_JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32 || secret === "wings-candidate-secret-2025" || secret === process.env.JWT_SECRET)) {
    throw new Error("Set CANDIDATE_JWT_SECRET to a separate unique secret of at least 32 characters");
  }
  return secret || developmentSecret;
}
export async function requireCandidate(req, res, next) {
  if (req[verified]) return next();
  res.setHeader("Cache-Control", "no-store");
  const token = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1] ||
    (req.method === "GET" && req.path === "/candidate/notifications/stream" && typeof req.query.token === "string" ? req.query.token : null);
  let decoded;
  try {
    decoded = jwt.verify(token, getCandidateJwtSecret(), { algorithms: ["HS256"] });
    if (decoded.role !== "candidate" || !Number.isInteger(decoded.id) || decoded.id <= 0 || !Number.isFinite(decoded.exp)) throw new Error("Invalid candidate");
  } catch {
    return res.status(401).json({ error: "Unauthorised" });
  }
  try {
    const { rows } = await pool.query("SELECT id, email, is_blocked FROM candidates WHERE id = $1 LIMIT 1", [decoded.id]);
    if (!rows[0] || rows[0].is_blocked) return res.status(401).json({ error: "Unauthorised" });
    req.candidate = { id: rows[0].id, email: rows[0].email, role: "candidate" };
    req[verified] = true;
  } catch {
    return res.status(503).json({ error: "Unable to verify candidate account" });
  }
  return next();
}
