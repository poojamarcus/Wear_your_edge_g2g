"use client";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Alert, Button, Field, PasswordInput } from "@/components/ui";
import { friendlyAuthError } from "@/lib/config";
import { supabase } from "@/lib/supabase/client";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setLoading(true);
    const { error } = await supabase().auth.updateUser({ password });
    setLoading(false);
    if (error) setError(friendlyAuthError(error.message));
    else setDone(true);
  }

  return (
    <AuthShell title="Choose a new password">
      {done ? (
        <>
          <Alert tone="success">Your password has been updated.</Alert>
          <Button className="mt-4 w-full" onClick={() => (window.location.href = "/dashboard")}>Go to my dashboard</Button>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="New password">
            <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          </Field>
          <Field label="Confirm password">
            <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" className="w-full" loading={loading}>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}
