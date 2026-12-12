"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { SetupNotice } from "@/components/setup-notice";
import { Alert, Button, Field, Input } from "@/components/ui";
import { friendlyAuthError, isSupabaseConfigured } from "@/lib/config";
import { supabase } from "@/lib/supabase/client";

export default function ForgotPassword() {
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
      const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${site}/auth/callback?next=/reset-password` });
      if (error) throw error;
      setDone(true);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : String(err)));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Reset your password" subtitle="We’ll email you a secure link to choose a new one.">
      {done ? (
        <Alert tone="success">If an account exists for {email}, a reset link is on its way. Check your spam folder too.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {!configured && <SetupNotice />}
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" className="w-full" loading={loading} disabled={!configured}>Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-sm"><Link className="text-brown-elegant underline" href="/login">← Back to log in</Link></p>
    </AuthShell>
  );
}
