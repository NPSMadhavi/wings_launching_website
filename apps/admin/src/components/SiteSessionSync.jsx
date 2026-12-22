import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiUrl } from "@/lib/queryClient";

// Refresh native-media credentials for signed-in users without gating browsing.
export default function SiteSessionSync() {
  const [, refresh] = useState(0);
  useEffect(() => {
    const changed = () => refresh((value) => value + 1);
    window.addEventListener("wings-site-session-changed", changed);
    return () => window.removeEventListener("wings-site-session-changed", changed);
  }, []);
  const token = localStorage.getItem("wings_candidate_token") || sessionStorage.getItem("wings_admin_token");
  useQuery({
    queryKey: ["website-session", token],
    enabled: !!token,
    retry: false,
    staleTime: 30000,
    queryFn: async ({ signal }) => {
      const response = await fetch(apiUrl("/api/auth/session"), { headers: { Authorization: `Bearer ${token}` }, signal });
      if (!response.ok) throw new Error("Unable to verify session");
      return response.json();
    },
  });
  return null;
}
