"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Alert, Button, Field, Input } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";

function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error"));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { data, error } = await supabase().auth.signInWithPassword({ email, password });
    if (error) {
      setLoading(false);
      return setError(error.message === "Email not confirmed" ? "Please verify your email first — check your inbox." : error.message);
    }
    const { data: prof } = await supabase().from("profiles").select("onboarding_completed").eq("id", data.user.id).maybeSingle();
    const next = params.get("next");
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    window.location.href = prof?.onboarding_completed ? safeNext : "/onboarding";
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email">
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </Field>
      <Field label="Password">
        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </Field>
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" className="w-full" loading={loading}>Log in</Button>
      <div className="flex justify-between text-sm">
        <Link className="text-brown-elegant underline" href="/forgot-password">Forgot password?</Link>
        <Link className="text-brown-elegant underline" href="/signup">Create account</Link>
      </div>
    </form>
  );
}

export default function Login() {
  return (
    <AuthShell title="Welcome back" subtitle="Log in to your wardrobe and stylist.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
