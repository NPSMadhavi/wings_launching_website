// Apply authentication consistently to legacy fetch calls as well as React Query.
export function createAuthenticatedFetch(fetchImpl, { origin, apiRoot = "", getTokens, onUnauthorized }) {
  const api = new URL(`${apiRoot}/api/`, origin);
  return async (input, init = {}) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, origin);
    if (url.origin !== api.origin || !url.pathname.startsWith(api.pathname)) return fetchImpl(input, init);
    const path = url.pathname.slice(api.pathname.length - 1);
    const method = (init.method || input?.method || "GET").toUpperCase();
    const headers = new Headers(init.headers || input?.headers);
    const tokens = getTokens();
    const candidateOnly = /^\/(candidate|applications)(?:\/|$)/.test(path) || path === "/profile" || /^\/jobs\/[^/]+\/apply$/.test(path);
    const adminOnly = path.startsWith("/admin/") || path === "/candidate/register";
    const login = method === "POST" && ["/admin/login", "/candidate/login"].includes(path);
    const token = adminOnly ? tokens.admin : candidateOnly ? tokens.candidate : tokens.candidate || tokens.admin;
    if (!login && token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
    const sentToken = headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const response = await fetchImpl(input, { ...init, headers, credentials: init.credentials || "include" });
    if (response.status === 401 && !login) {
      if (!adminOnly && sentToken && sentToken === tokens.candidate) onUnauthorized?.("candidate", sentToken);
      else if (!candidateOnly && sentToken && sentToken === tokens.admin) onUnauthorized?.("admin", sentToken);
    }
    return response;
  };
}

export function installAuthenticatedFetch(apiRoot) {
  const original = window.fetch.bind(window);
  window.fetch = createAuthenticatedFetch(original, {
    origin: window.location.origin,
    apiRoot,
    getTokens: () => ({ admin: sessionStorage.getItem("wings_admin_token"), candidate: localStorage.getItem("wings_candidate_token") }),
    onUnauthorized(kind, token) {
      const storage = kind === "admin" ? sessionStorage : localStorage;
      const key = `wings_${kind}_token`;
      if (storage.getItem(key) !== token) return;
      storage.removeItem(key);
      window.dispatchEvent(new Event(`wings-${kind}-session-expired`));
      window.dispatchEvent(new Event("wings-site-session-changed"));
    },
  });
  return () => { window.fetch = original; };
}
