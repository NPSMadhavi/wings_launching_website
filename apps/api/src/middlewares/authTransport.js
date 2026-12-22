const cookieNames = { admin: "wings_admin_assets", candidate: "wings_candidate_assets" };

// Native media and EventSource requests cannot attach a bearer header.
// Cookies are accepted only for these read-only resources, never for form writes.
export function requestToken(req, kind) {
  if (req.headers.authorization) return req.headers.authorization.match(/^Bearer\s+(\S+)$/i)?.[1];
  const read = req.method === "GET" || req.method === "HEAD";
  const stream = kind === "admin" ? "/admin/notifications/stream" : "/candidate/notifications/stream";
  if (req.method === "GET" && req.path === stream && typeof req.query?.token === "string") return req.query.token;
  if (!read || !(/^\/uploads\//i.test(req.path) || [stream, "/events/stream"].includes(req.path))) return undefined;
  const name = cookieNames[kind];
  const value = (req.headers.cookie || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  try { return value ? decodeURIComponent(value.slice(name.length + 1)) : undefined; }
  catch { return undefined; }
}

const options = () => ({ path: "/api", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
export function setAssetSession(res, kind, token, expiresAt) {
  clearAssetSession(res, kind === "admin" ? "candidate" : "admin");
  res.cookie(cookieNames[kind], token, { ...options(), maxAge: Math.max(0, expiresAt * 1000 - Date.now()) });
}
export function clearAssetSession(res, kind) {
  res.clearCookie(cookieNames[kind], options());
}
