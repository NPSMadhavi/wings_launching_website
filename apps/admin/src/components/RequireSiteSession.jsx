import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiUrl } from "@/lib/queryClient";

export default function RequireSiteSession({ children }) {
  const [location] = useLocation();
  if (location === "/auth" || /^\/admin(?:\/|$)/.test(location)) return children;
  return <SessionCheck>{children}</SessionCheck>;
}

function SessionCheck({ children }) {
  const [location, navigate] = useLocation();
  const [, refresh] = useState(0);
  useEffect(() => {
    const changed = () => refresh((value) => value + 1);
    window.addEventListener("wings-site-session-changed", changed);
    return () => window.removeEventListener("wings-site-session-changed", changed);
  }, []);
  const token = localStorage.getItem("wings_candidate_token") || sessionStorage.getItem("wings_admin_token");
  const session = useQuery({
    queryKey: ["website-session", token],
    enabled: !!token,
    retry: false,
    staleTime: 30000,
    queryFn: async ({ signal }) => {
      const response = await fetch(apiUrl("/api/auth/session"), { headers: { Authorization: `Bearer ${token}` }, signal });
      if (!response.ok) throw new Error(response.status === 401 ? "Please sign in again." : "Unable to verify your session.");
      return response.json();
    },
  });
  useEffect(() => {
    if (!token) {
      sessionStorage.setItem("returnTo", location + window.location.search);
      navigate("/auth", { replace: true });
    }
  }, [token, location, navigate]);
  if (!token || session.isPending) return <div role="status" className="p-12 text-center">Verifying your session…</div>;
  if (session.isError) return <div role="alert" className="p-12 text-center"><p>Unable to connect to the server. Please try again.</p><button className="mt-4 underline" onClick={() => session.refetch()}>Retry</button></div>;
  return children;
}
