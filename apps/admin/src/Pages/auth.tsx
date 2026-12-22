import { useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { useCandidateAuth, candidateLogin } from "@/context/CandidateAuthContext";
import { api } from "@/admin/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SEO from "@/components/SEO";

export default function Auth() {
  const [, navigate] = useLocation();
  const candidateAuth = useCandidateAuth();
  const [staff, setStaff] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      if (staff) {
        const result = await api.login(email.trim(), password);
        candidateAuth.logout();
        sessionStorage.setItem("wings_admin_token", result.token);
        window.dispatchEvent(new Event("wings-site-session-changed"));
      } else {
        const result = await candidateLogin(email.trim(), password);
        candidateAuth.login(result.token, result.candidate);
      }
      const saved = sessionStorage.getItem("returnTo") || "/";
      sessionStorage.removeItem("returnTo");
      navigate(saved.startsWith("/") && !saved.startsWith("//") && saved !== "/auth" ? saved : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Please try again.");
    } finally { setPending(false); }
  }
  return (
    <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-6">
      <SEO title="Sign in | WINGS Counselling Centre" noindex={true} />
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg border border-blue-100">
        <h1 className="text-3xl font-semibold text-[#0D4A7A]">Sign in to WINGS</h1>
        <p className="mt-3 mb-6 text-gray-600">Please sign in to view the website and available career opportunities.</p>
        <div className="flex gap-2 mb-6" role="group" aria-label="Account type">
          <Button type="button" variant={!staff ? "default" : "outline"} onClick={() => { setStaff(false); setError(""); }} disabled={pending}>Website account</Button>
          <Button type="button" variant={staff ? "default" : "outline"} onClick={() => { setStaff(true); setError(""); }} disabled={pending}>Staff account</Button>
        </div>
        <form onSubmit={submit} className="space-y-5">
          <div><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
          <div><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
        </form>
        <p className="mt-6 text-sm text-gray-600">Need an account? Please contact your administrator.</p>
        <Link href="/admin" className="mt-4 inline-block text-sm text-[#0D4A7A] underline">Admin dashboard sign in</Link>
      </section>
    </main>
  );
}
