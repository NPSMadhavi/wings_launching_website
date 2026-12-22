import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    sessionStorage.getItem("wings_admin_token")
  );

  const [user, setUser] = useState(null);

  const [loadingUser, setLoadingUser] = useState(() => !!token);

  const fetchProfile = useCallback(async (authToken) => {
    if (!authToken) return;
    try {
      setLoadingUser(true);
      const profile = await api.getMe();
      const session = await fetch(`${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/api/auth/session`, {
        headers: { Authorization: `Bearer ${authToken}` }, credentials: "include",
      });
      if (!session.ok) throw new Error("Unable to verify session");
      if (sessionStorage.getItem("wings_admin_token") !== authToken) return;
      if (!profile?.email || !profile.isActive) throw new Error("Invalid profile");
      setUser(profile);
      sessionStorage.setItem("wings_admin_user", JSON.stringify(profile));
    } catch (_err) {
      if (sessionStorage.getItem("wings_admin_token") === authToken) {
        sessionStorage.removeItem("wings_admin_token");
        sessionStorage.removeItem("wings_admin_user");
        setToken(null);
        setUser(null);
      }
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    function handleSessionExpired() {
      sessionStorage.removeItem("wings_admin_token");
      sessionStorage.removeItem("wings_admin_user");
      setToken(null);
      setUser(null);
    }

    window.addEventListener("wings-admin-session-expired", handleSessionExpired);
    return () =>
      window.removeEventListener("wings-admin-session-expired", handleSessionExpired);
  }, []);

  useEffect(() => {
    if (token) {
      fetchProfile(token);
    } else {
      setUser(null);
    }
  }, [token, fetchProfile]);

  const login = (newToken) => {
    sessionStorage.setItem("wings_admin_token", newToken);
    sessionStorage.removeItem("wings_admin_user");
    setUser(null);
    setLoadingUser(true);
    setToken(newToken);
    window.dispatchEvent(new Event("wings-site-session-changed"));
  };

  const logout = () => {
    const currentToken = sessionStorage.getItem("wings_admin_token");
    if (currentToken) void fetch(`${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/api/auth/session`, { method: "DELETE", headers: { Authorization: `Bearer ${currentToken}` }, credentials: "include" }).catch(() => {});
    sessionStorage.removeItem("wings_admin_token");
    sessionStorage.removeItem("wings_admin_user");
    setToken(null);
    setUser(null);
    window.dispatchEvent(new Event("wings-site-session-changed"));
  };

  // Helper to determine if user can access a specific section
  const canAccess = useCallback(
    (sectionKey) => {
      // Access requires a profile verified by the server.
      if (!user) return false;

      // Super Admin or users with ["all"] have access to every module
      if (user.isSuperAdmin || (Array.isArray(user.sections) && user.sections.includes("all"))) {
        return true;
      }

      if (!Array.isArray(user.sections)) {
        return false;
      }

      // Check section key
      return user.sections.includes(sectionKey);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loadingUser,
        login,
        logout,
        canAccess,
        refreshProfile: () => fetchProfile(token),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
