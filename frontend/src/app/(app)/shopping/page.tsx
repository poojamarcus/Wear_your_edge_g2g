"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, ShoppingBag, X } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Field, Input, Spinner, Tabs } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useUser } from "@/lib/hooks";
import { supabase } from "@/lib/supabase/client";

type Rec = { id: string; category: string; colour: string; fabric: string; style: string; budget_note: string; reason: string; matches_count: number; search_query: string; status: string; created_at: string };

// Search pages (not product links) — we never fabricate product availability, prices or URLs.
const STORES = [
  { name: "Myntra", url: (q: string) => `https://www.myntra.com/${encodeURIComponent(q.trim().replace(/\s+/g, "-"))}` },
  { name: "Ajio", url: (q: string) => `https://www.ajio.com/search/?text=${encodeURIComponent(q)}` },
  { name: "Amazon.in", url: (q: string) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}` },
  { name: "Flipkart", url: (q: string) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}` },
];

export default function ShoppingPage() {
  const { user } = useUser();
  const [recs, setRecs] = useState<Rec[]>([]);
  const [tab, setTab] = useState("open");
  const [focus, setFocus] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<{ category: string; colour?: string; reason: string }[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase().from("shopping_recommendations").select("*").eq("user_id", user.id).order("matches_count", { ascending: false });
    setRecs((data as Rec[]) ?? []);
  }, [user]);
  useEffect(() => { load(); }, [load]);

  async function analyse() {
    setLoading(true); setErr(null); setSkipped([]);
    try {
      const r = await api<{ suggestions: Rec[]; skipped: typeof skipped }>("/api/shopping/analyze", { focus: focus || null, max_items: 5 });
      setSkipped(r.skipped);
      if (!r.suggestions.length) setErr("Your wardrobe already covers the essentials for your style — nothing new is needed right now.");
      await load();
      setTab("open");
    } catch (e) { setErr(errorText(e)); } finally { setLoading(false); }
  }

  async function setStatus(id: string, status: string) {
    const { error } = await supabase().from("shopping_recommendations").update({ status }).eq("id", id);
    if (error) setErr(error.message);
    else setRecs((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  const shown = recs.filter((r) => r.status === tab);
  return (
    <>
      <PageHeader title="Smart Shopping" subtitle="Your stylist looks at what you own first, then suggests only versatile pieces that fill real gaps — never duplicates." />
      <Card className="mb-8">
        <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-end">
          <Field label="Any focus? (optional)" className="flex-1"><Input value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={300} placeholder="e.g. office wear, a wedding next month, monsoon" /></Field>
          <Button onClick={analyse} loading={loading}><ShoppingBag className="h-4 w-4" /> Analyse my wardrobe</Button>
        </CardContent>
      </Card>
      {loading && <Spinner label="Checking your wardrobe for gaps…" />}
      {err && <Alert className="mb-4">{err}</Alert>}
      {skipped.length > 0 && <Alert className="mb-4">Filtered out {skipped.length} suggestion(s): {skipped.map((s) => `${s.colour ?? ""} ${s.category} (${s.reason})`).join("; ")}.</Alert>}
      <Tabs tabs={[{ value: "open", label: "To consider" }, { value: "bought", label: "Bought" }, { value: "dismissed", label: "Dismissed" }]} value={tab} onChange={setTab} />
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {shown.length === 0 && <p className="text-sm text-charcoal-soft">Nothing here yet.</p>}
        {shown.map((r) => (
          <Card key={r.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle>{[r.colour, r.category].filter(Boolean).join(" ")}</CardTitle>
                <Badge tone="owned">Matches {r.matches_count} owned item{r.matches_count === 1 ? "" : "s"}</Badge>
              </div>
              <p className="text-sm text-charcoal-soft">{[r.fabric, r.style].filter(Boolean).join(" · ")}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm"><span className="font-medium">Why:</span> {r.reason}</p>
              {r.budget_note && <p className="text-sm"><span className="font-medium">Budget:</span> {r.budget_note}</p>}
              {r.search_query && (
                <div>
                  <p className="mb-1 text-xs text-charcoal-soft">Search “{r.search_query}” on:</p>
                  <div className="flex flex-wrap gap-2">
                    {STORES.map((s) => (
                      <a key={s.name} href={s.url(r.search_query)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-champagne-dark/50 px-3 py-1 text-xs hover:bg-champagne-light">
                        {s.name} <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-charcoal-soft">These open store search pages; availability and prices are on the store’s site.</p>
                </div>
              )}
              {r.status === "open" && (
                <div className="flex gap-2">
                  <Button size="sm" variant="soft" onClick={() => setStatus(r.id, "bought")}><Check className="h-4 w-4" /> I bought this</Button>
                  <Button size="sm" variant="ghost" onClick={() => setStatus(r.id, "dismissed")}><X className="h-4 w-4" /> Not for me</Button>
                </div>
              )}
              {r.status !== "open" && <Button size="sm" variant="ghost" onClick={() => setStatus(r.id, "open")}>Move back to list</Button>}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
