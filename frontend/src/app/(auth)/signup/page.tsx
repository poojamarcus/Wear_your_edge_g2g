"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Alert, Button, Field, Input } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";

export default function SignUp() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    setLoading(true);
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { data, error } = await supabase().auth.signUp({
      email,
      password,
      options: { data: { full_name: name }, emailRedirectTo: `${site}/auth/callback?next=/onboarding` },
    });
    setLoading(false);
    if (error) return setError(error.message);
    if (data.session) window.location.href = "/onboarding";
    else setSent(true);
  }

  if (sent)
    return (
      <AuthShell title="Verify your email" subtitle={`We sent a confirmation link to ${email}.`}>
        <Alert tone="success">Open the link in that email to activate your account. You’ll then start your style profile.</Alert>
        <p className="mt-6 text-sm">
          Already verified? <Link className="text-brown-elegant underline" href="/login">Log in</Link>
        </p>
      </AuthShell>
    );

  return (
    <AuthShell title="Create your account" subtitle="Your personal Indian stylist starts with understanding you.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={80} />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" className="w-full" loading={loading}>Sign up</Button>
      </form>
      <p className="mt-6 text-sm text-charcoal-soft">
        Have an account? <Link className="text-brown-elegant underline" href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
