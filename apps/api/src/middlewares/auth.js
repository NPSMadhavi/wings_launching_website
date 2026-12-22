import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { pool } from "../config/db.js";
import { getAdminEmail } from "../config/microsoftConfig.js";

const developmentSecret = randomBytes(32).toString("hex");
const verified = Symbol("verifiedAdmin");

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" &&
      (!secret || secret.length < 32 || secret === "wings-admin-secret-change-in-prod")) {
    throw new Error("Set JWT_SECRET to a unique secret of at least 32 characters");
  }
  return secret || developmentSecret;
}

export async function requireAdmin(req, res, next) {
  if (req[verified]) return next();
  res.setHeader("Cache-Control", "no-store");
  // EventSource cannot send an Authorization header. Limit query tokens to SSE.
  const token = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1] ||
    (req.method === "GET" && req.path === "/admin/notifications/stream" &&
      typeof req.query.token === "string" ? req.query.token : null);

  if (!token) {
    return res.status(401).json({ error: "Unauthorised" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] });
    if (!decoded || typeof decoded !== "object" || typeof decoded.email !== "string" || !decoded.email ||
        !Number.isFinite(decoded.exp) || decoded.role === "candidate") {
      return res.status(401).json({ error: "Unauthorised" });
    }
  } catch (_err) {
    return res.status(401).json({ error: "Unauthorised" });
  }

  const primaryEmail = getAdminEmail().trim().toLowerCase();
  if (primaryEmail && decoded.email.toLowerCase() === primaryEmail) {
    req.admin = { ...decoded, id: 0, isSuperAdmin: true, sections: ["all"] };
    req[verified] = true;
    return next();
  }

  try {
    const { rows } = await pool.query(
      "SELECT id, email, role, sections, is_active FROM admin_users WHERE LOWER(email) = $1 LIMIT 1",
      [decoded.email.toLowerCase()]
    );
    const admin = rows[0];
    if (!admin || !admin.is_active) {
      return res.status(401).json({ error: "Unauthorised" });
    }
    const sections = typeof admin.sections === "string"
      ? JSON.parse(admin.sections) : admin.sections;
    req.admin = { ...admin, isSuperAdmin: false, sections: Array.isArray(sections) ? sections : [] };
    req[verified] = true;
    return next();
  } catch {
    return res.status(503).json({ error: "Unable to verify admin account" });
  }
}

export function requireAdminSection(section) {
  return (req, res, next) => requireAdmin(req, res, () => {
    const admin = req.admin;
    if (admin.isSuperAdmin || admin.sections?.includes("all") ||
        (Array.isArray(admin.sections) && admin.sections.includes(section))) {
      return next();
    }
    return res.status(403).json({ error: "Access denied" });
  });
}

export { getJwtSecret };
