"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { SetupNotice } from "@/components/setup-notice";
import { Alert, Button, Field, Input, PasswordInput } from "@/components/ui";
import { friendlyAuthError, isSupabaseConfigured } from "@/lib/config";
import { supabase } from "@/lib/supabase/client";

function LoginForm() {
  const params = useSearchParams();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error"));
  const [resent, setResent] = useState(false);
  const unverified = !!error && error.toLowerCase().includes("verify your email");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResent(false);
    try {
      const { data, error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      const { data: prof } = await supabase().from("profiles").select("onboarding_completed").eq("id", data.user.id).maybeSingle();
      const next = params.get("next");
      const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
      window.location.href = prof?.onboarding_completed ? safeNext : "/onboarding";
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : String(err)));
      setLoading(false);
    }
  }

  async function resend() {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error } = await supabase().auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${site}/auth/callback?next=/onboarding` } });
    if (error) setError(friendlyAuthError(error.message));
    else setResent(true);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {!configured && <SetupNotice />}
      <Field label="Email">
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
      </Field>
      <Field label="Password">
        <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </Field>
      {error && (
        <Alert tone="error">
          {error}
          {unverified && email && (
            <button type="button" onClick={resend} className="mt-1 block font-medium underline">Resend the verification email</button>
          )}
        </Alert>
      )}
      {resent && <Alert tone="success">A new verification email is on its way.</Alert>}
      <Button type="submit" className="w-full" loading={loading} disabled={!configured}>Log in</Button>
      <div className="flex justify-between text-sm">
        <Link className="text-brown-elegant underline" href="/forgot-password">Forgot password?</Link>
        <Link className="text-brown-elegant underline" href="/signup">Create an account</Link>
      </div>
    </form>
  );
}

export default function Login() {
  return (
    <AuthShell title="Welcome back" subtitle="Log in to your wardrobe and personal stylist.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
