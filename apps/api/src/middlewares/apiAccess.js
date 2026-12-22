import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import { requireAdmin } from "./auth.js";
import { requireCandidate } from "./candidateAuth.js";
import { requestToken } from "./authTransport.js";

// Only website content is public. Personal records and management stay private.
const publicReads = [
  /^\/(team|team\/group-photo|articles|articles\/by-slug\/[^/]+|events|events\/stream)$/,
  /^\/(jobs|jobs\/by-job-id\/[^/]+|jobs\/[^/]+|categories|partners|testimonials|social-media)$/,
  /^\/counselling-types(?:\/sub\/[^/]+)?$/,
  /^\/visitors\/public-total$/,
  /^\/uploads\/(?:[^/]+\.(?:png|jpe?g|gif|webp|avif|svg|ico)|documents\/[^/]+)$/,
];
const signedInReads = [
  /^\/(health|healthz|test)$/,
  /^\/auth\/(logout|microsoft|microsoft\/status|microsoft\/callback)$/,
];
const signedInPosts = [
  /^\/(volunteers|event-subscribe)$/,
];

export function adminSectionsForPath(path) {
  if (/^\/admin\/(me|system-sections)$/.test(path)) return [];
  if (/^\/admin\/system-users(?:\/|$)/.test(path)) return ["super-admin"];
  if (/^\/admin\/(notifications)(?:\/|$)/.test(path)) return ["all"];
  if (/^\/admin\/languages$/.test(path)) return ["articles", "services", "events", "careers", "partners", "testimonials"];
  if (/^\/admin\/upload$/.test(path)) return ["team", "articles", "services", "events", "careers", "partners", "testimonials"];
  if (/^\/admin\/documents$/.test(path)) return ["articles"];
  const name = path.replace(/^\/admin/, "").split("/")[1];
  const sections = {
    team: "team", articles: "articles", jobs: "careers", categories: "careers",
    applications: "careers", mcq: "careers", users: "user-management",
    events: "events", "event-subscribers": "events", appointments: "appointments",
    volunteers: "volunteers", "counselling-types": "services", "counselling-sub-types": "services",
    partners: "partners", testimonials: "testimonials", "social-media": "social-media",
    visitors: "visitors", settings: "mails", "notify-subscribers": "mails",
  };
  if (name?.startsWith("interview-") || name === "slot-settings") return ["careers"];
  return [sections[name] || "super-admin"];
}

export function apiAccess(req, res, next) {
  let path;
  try { path = decodeURIComponent(req.path).replace(/\/+$/, "") || "/"; }
  catch { return res.status(400).json({ error: "Invalid path" }); }
  if (path.includes("\\") || path.split("/").some((part) => part === "." || part === "..")) {
    return res.status(400).json({ error: "Invalid path" });
  }
  const normalized = path.toLowerCase();
  const read = req.method === "GET" || req.method === "HEAD";

  // Email unsubscribe links authenticate with the token in their own URL.
  // Their handlers validate that token; an unrelated website login is not needed.
  if ((read && /^\/notify\/unsubscribe\/[^/]+(?:\/status|\/confirm)?$/.test(normalized)) ||
      (req.method === "POST" && /^\/notify\/unsubscribe\/[^/]+\/confirm$/.test(normalized))) {
    res.setHeader("Cache-Control", "no-store");
    return next();
  }

  // Navigation behaviour only: published content still needs to be available
  // to the public website. These headers do not replace token authorization.
  if (read && !normalized.startsWith("/uploads/")) {
    res.vary("Sec-Fetch-Mode");
    res.vary("Sec-Fetch-Dest");
    const navigation = req.get("Sec-Fetch-Mode") === "navigate" ||
      ["document", "iframe", "frame"].includes(req.get("Sec-Fetch-Dest"));
    if (navigation) return requireSignedIn(req, res, next);
  }

  // Login must accept credentials before a bearer token can be issued.
  if (req.method === "POST" && /^\/(admin|candidate)\/login$/.test(normalized)) return next();
  // Public forms create requests; they cannot list or modify existing records.
  if (req.method === "POST" && ["/appointments", "/notify/subscribe"].includes(normalized)) {
    res.setHeader("Cache-Control", "no-store");
    return next();
  }
  if (normalized === "/auth/session") return requireSignedIn(req, res, next);
  if (normalized === "/candidate/register") return requireAdmin(req, res, () => {
    if (!req.admin.isSuperAdmin) return res.status(403).json({ error: "Access denied" });
    return next();
  });

  // CVs share the uploads directory with public site images. Never serve them anonymously.
  if (/^\/uploads\/resume-[^/]+$/i.test(path)) {
    if (!read) return requireAdmin(req, res, () => res.sendStatus(405));
    return requirePrivateResume(req, res, next, path);
  }
  if ((read && publicReads.some((rule) => rule.test(normalized))) ||
      (req.method === "POST" && /^\/visitors\/(join|leave|heartbeat)$/.test(normalized))) return next();
  if ((read && signedInReads.some((rule) => rule.test(normalized))) ||
      (req.method === "POST" && signedInPosts.some((rule) => rule.test(normalized)))) return requireSignedIn(req, res, next);
  if (/^\/(candidate(?:\/|$)|profile$|applications(?:\/|$))/.test(normalized) ||
      /^\/jobs\/[^/]+\/apply$/.test(normalized)) return requireCandidate(req, res, next);

  return requireAdmin(req, res, () => {
    const required = adminSectionsForPath(normalized);
    if (req.admin.isSuperAdmin || (!required.includes("super-admin") &&
        (req.admin.sections.includes("all") || required.length === 0 || required.some((s) => req.admin.sections.includes(s))))) return next();
    return res.status(403).json({ error: "Access denied" });
  });
}

function requirePrivateResume(req, res, next, path) {
  const token = requestToken(req, "candidate") || requestToken(req, "admin");
  // Unverified role only selects the verifier; neither branch trusts it for access.
  if (jwt.decode(token || "")?.role === "candidate") {
    return requireCandidate(req, res, async () => {
      try {
        const { rows } = await pool.query(
          "SELECT id FROM job_applications WHERE candidate_id = $1 AND resume_url = $2 LIMIT 1",
          [req.candidate.id, `/api${path}`]
        );
        if (!rows.length) return res.status(403).json({ error: "Access denied" });
        return next();
      } catch { return res.status(503).json({ error: "Unable to verify file access" }); }
    });
  }
  return requireAdmin(req, res, () => {
    if (req.admin.isSuperAdmin || req.admin.sections.some((s) => s === "all" || s === "careers")) return next();
    return res.status(403).json({ error: "Access denied" });
  });
}

export function requireSignedIn(req, res, next) {
  const token = requestToken(req, "candidate") || requestToken(req, "admin");
  return jwt.decode(token || "")?.role === "candidate"
    ? requireCandidate(req, res, next) : requireAdmin(req, res, next);
}
