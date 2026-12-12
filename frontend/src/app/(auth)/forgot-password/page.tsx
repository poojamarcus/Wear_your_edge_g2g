"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Alert, Button, Field, Input } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${site}/auth/callback?next=/reset-password` });
    setLoading(false);
    if (error) setError(error.message);
    else setDone(true);
  }

  return (
    <AuthShell title="Reset your password" subtitle="We’ll email you a secure link.">
      {done ? (
        <Alert tone="success">If an account exists for {email}, a reset link is on its way.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" className="w-full" loading={loading}>Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-sm"><Link className="text-brown-elegant underline" href="/login">Back to log in</Link></p>
    </AuthShell>
  );
}
