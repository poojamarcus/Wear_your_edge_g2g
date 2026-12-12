"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Alert, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, Spinner } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks";

type Memory = { id: string; statement: string; kind: "preference" | "restriction"; source: string; status: string; created_at: string };
const KINDS = [{ value: "preference", label: "Preference" }, { value: "restriction", label: "Restriction (always respected)" }];

export default function MemoryPage() {
  const { user } = useUser();
  const [rows, setRows] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [kind, setKind] = useState("preference");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase().from("fashion_memory").select("*").eq("user_id", user.id).neq("status", "archived").order("created_at", { ascending: false });
    if (error) setErr(error.message);
    setRows((data as Memory[]) ?? []);
    setLoading(false);
  }, [user]);
  useEffect(() => { load(); }, [load]);

  async function run(p: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await p;
    if (error) setErr(error.message);
    else load();
  }
  const sb = supabase();
  const add = () => {
    if (!text.trim() || !user) return;
    run(sb.from("fashion_memory").insert({ user_id: user.id, statement: text.trim().slice(0, 300), kind, source: "user", status: "active" }));
    setText("");
  };

  const pending = rows.filter((r) => r.status === "pending");
  const active = rows.filter((r) => r.status === "active");

  return (
    <>
      <PageHeader title="Fashion Memory" subtitle="What your stylist remembers about you. Restrictions are treated as firm rules; inferred preferences wait for your approval." />
      {err && <Alert tone="error" className="mb-4">{err}</Alert>}
      <Card className="mb-6">
        <CardHeader><CardTitle>Tell your stylist something to remember</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. I do not like high heels" maxLength={300} onKeyDown={(e) => e.key === "Enter" && add()} />
          <Select options={KINDS} value={kind} onChange={(v) => setKind(v || "preference")} className="sm:w-64" />
          <Button onClick={add}>Remember</Button>
        </CardContent>
      </Card>

      {loading ? <Spinner /> : (
        <div className="space-y-6">
          {pending.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Waiting for your approval</CardTitle><CardDescription>Your stylist inferred these from chats. They are not used until you approve them.</CardDescription></CardHeader>
              <CardContent className="space-y-2">
                {pending.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-ivory-deep px-4 py-3">
                    <span className="text-sm">{m.statement} <Badge className="ml-1">{m.kind}</Badge></span>
                    <span className="flex gap-1">
                      <Button size="sm" onClick={() => run(sb.from("fashion_memory").update({ status: "active" }).eq("id", m.id))}><Check className="h-4 w-4" /> Approve</Button>
                      <Button size="sm" variant="ghost" onClick={() => run(sb.from("fashion_memory").delete().eq("id", m.id))}><X className="h-4 w-4" /> Dismiss</Button>
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Remembered</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {active.length === 0 && <p className="text-sm text-charcoal-soft">Nothing yet. Add preferences above, give feedback on looks, or chat with your stylist.</p>}
              {active.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-champagne px-4 py-3">
                  {editing === m.id ? (
                    <div className="flex flex-1 gap-2">
                      <Input value={editText} onChange={(e) => setEditText(e.target.value)} maxLength={300} />
                      <Button size="sm" onClick={() => { run(sb.from("fashion_memory").update({ statement: editText.trim() }).eq("id", m.id)); setEditing(null); }}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <>
                      <span className="text-sm">
                        {m.statement}{" "}
                        <Badge tone={m.kind === "restriction" ? "warn" : "default"}>{m.kind}</Badge>{" "}
                        <span className="text-xs text-charcoal-soft">from {m.source}</span>
                      </span>
                      <span className="flex gap-1">
                        <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setEditing(m.id); setEditText(m.statement); }}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => run(sb.from("fashion_memory").delete().eq("id", m.id))}><Trash2 className="h-4 w-4" /></Button>
                      </span>
                    </>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
