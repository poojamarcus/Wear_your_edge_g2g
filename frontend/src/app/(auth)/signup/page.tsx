"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { SetupNotice } from "@/components/setup-notice";
import { Alert, Button, Field, Input, PasswordInput } from "@/components/ui";
import { friendlyAuthError, isSupabaseConfigured } from "@/lib/config";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

function Rule({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-1.5 text-xs", ok ? "text-emerald-700" : "text-charcoal-soft")}>
      <Check className={cn("h-3.5 w-3.5", !ok && "opacity-30")} /> {children}
    </li>
  );
}

export default function SignUp() {
  const configured = isSupabaseConfigured();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const longEnough = password.length >= 8;
  const hasMix = /[A-Za-z]/.test(password) && /\d/.test(password);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!longEnough) return setError("Please use at least 8 characters for your password.");
    setLoading(true);
    try {
      const site = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
      const { data, error } = await supabase().auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: `${site}/auth/callback?next=/onboarding` },
      });
      if (error) throw error;
      // Supabase returns a user with no identities when the email is already registered
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        throw new Error("User already registered");
      }
      if (data.session) window.location.href = "/onboarding";
      else setSent(true);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : String(err)));
    } finally {
      setLoading(false);
    }
  }

  if (sent)
    return (
      <AuthShell title="Check your inbox" subtitle={`We sent a verification link to ${email}.`}>
        <div className="space-y-4 text-sm">
          <div className="flex gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
            <MailCheck className="h-5 w-5 shrink-0" />
            <p>Open the email and tap <strong>Confirm</strong>. You’ll come straight back here to start your style profile.</p>
          </div>
          <p className="text-charcoal-soft">Can’t find it? Check your spam or promotions folder. It can take a minute to arrive.</p>
          <Link className="block font-medium text-brown-elegant underline" href="/login">I’ve verified — take me to log in</Link>
        </div>
      </AuthShell>
    );

  return (
    <AuthShell title="Create your account" subtitle="Your personal Indian stylist starts by understanding you.">
      <form onSubmit={submit} className="space-y-4">
        {!configured && <SetupNotice />}
        <Field label="Your name">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="e.g. Priya" required maxLength={80} />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
        </Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          <ul className="mt-2 space-y-0.5">
            <Rule ok={longEnough}>At least 8 characters</Rule>
            <Rule ok={hasMix}>Letters and numbers (recommended)</Rule>
          </ul>
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" className="w-full" loading={loading} disabled={!configured}>Create my account</Button>
        <p className="text-center text-xs text-charcoal-soft">Your details stay private to you. You can export or delete them any time.</p>
      </form>
      <p className="mt-6 text-sm text-charcoal-soft">
        Already have an account? <Link className="text-brown-elegant underline" href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
