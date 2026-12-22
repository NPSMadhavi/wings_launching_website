import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

export default function RequireCandidate({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [location, navigate] = useLocation();
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      sessionStorage.setItem("returnTo", location + window.location.search);
      navigate("/auth", { replace: true });
    }
  }, [isLoading, isAuthenticated, location, navigate]);
  if (isLoading || !isAuthenticated) return <div role="status" className="p-8 text-center">Verifying your session…</div>;
  return children;
}
