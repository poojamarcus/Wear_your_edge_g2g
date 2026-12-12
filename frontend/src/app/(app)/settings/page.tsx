"use client";
import { useState } from "react";
import { Download, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, ChipGroup, Field, Input, Spinner } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useRow } from "@/lib/hooks";
import { supabase } from "@/lib/supabase/client";

export default function SettingsPage() {
  const prof = useRow<Record<string, unknown>>("profiles");
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");

  async function toggle(field: string, value: unknown) {
    setMsg(null);
    try { await prof.save({ [field]: value }); setMsg({ tone: "success", text: "Saved." }); }
    catch (e) { setMsg({ tone: "error", text: errorText(e) }); }
  }

  async function changePassword() {
    if (pw.length < 8) return setMsg({ tone: "error", text: "Use at least 8 characters." });
    setBusy("pw");
    const { error } = await supabase().auth.updateUser({ password: pw });
    setBusy(null);
    setPw("");
    setMsg(error ? { tone: "error", text: error.message } : { tone: "success", text: "Password updated." });
  }

  async function exportData() {
    setBusy("export"); setMsg(null);
    try {
      const data = await api("/api/account/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `wear-your-edge-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { setMsg({ tone: "error", text: errorText(e) }); } finally { setBusy(null); }
  }

  async function deleteAccount() {
    setBusy("delete"); setMsg(null);
    try {
      await api("/api/account/delete", { confirm: confirmText });
      await supabase().auth.signOut();
      window.location.href = "/";
    } catch (e) { setMsg({ tone: "error", text: errorText(e) }); setBusy(null); }
  }

  if (prof.loading) return <Spinner />;
  const p = prof.row ?? {};
  return (
    <>
      <PageHeader title="Settings" />
      {msg && <Alert tone={msg.tone} className="mb-6">{msg.text}</Alert>}
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Privacy & consent</CardTitle><CardDescription>Your photos and measurements are private to you and protected by row-level security.</CardDescription></CardHeader>
          <CardContent>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brown-elegant" checked={!!p.consent_image_analysis} onChange={(e) => toggle("consent_image_analysis", e.target.checked)} />
              <span><strong>Allow AI image analysis</strong> — wardrobe and selfie photos may be sent securely to the AI provider to identify garments and colours. Turning this off stops all image analysis; you can still add items manually.</span>
            </label>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Preferences</CardTitle></CardHeader>
          <CardContent>
            <Field label="Measurement units">
              <ChipGroup multiple={false} options={[{ value: "cm", label: "Centimetres" }, { value: "in", label: "Inches" }]} value={[String(p.measurement_units ?? "cm")]} onChange={(v) => v[0] && toggle("measurement_units", v[0])} />
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Password</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row">
            <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" autoComplete="new-password" />
            <Button onClick={changePassword} loading={busy === "pw"}>Update password</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Your data</CardTitle><CardDescription>Download everything we store about you as JSON (profile, preferences, wardrobe records, looks, plans, memory and chat).</CardDescription></CardHeader>
          <CardContent><Button variant="outline" onClick={exportData} loading={busy === "export"}><Download className="h-4 w-4" /> Export my data</Button></CardContent>
        </Card>
        <Card className="border-red-200">
          <CardHeader><CardTitle className="flex items-center gap-2 text-red-800"><ShieldAlert className="h-5 w-5" /> Delete account</CardTitle><CardDescription>Permanently deletes your account, all photos and every record. This cannot be undone.</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row">
            <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="Type DELETE to confirm" aria-label="Type DELETE to confirm" />
            <Button variant="danger" disabled={confirmText !== "DELETE"} onClick={deleteAccount} loading={busy === "delete"}>Delete everything</Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
