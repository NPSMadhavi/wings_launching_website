import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useCandidateAuth } from "@/context/CandidateAuthContext";

export default function RequireCandidate({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();
  const { openAuthModal } = useCandidateAuth();
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      sessionStorage.setItem("returnTo", location + window.location.search);
      openAuthModal(location + window.location.search);
    }
  }, [isLoading, isAuthenticated, location, openAuthModal]);
  if (isLoading) return <div role="status" className="p-8 text-center">Verifying your session…</div>;
  if (!isAuthenticated) return <div className="p-8 text-center"><button className="underline" onClick={() => openAuthModal(location + window.location.search)}>Sign in with your candidate account</button></div>;
  return children;
}
