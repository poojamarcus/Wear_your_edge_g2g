"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Leaf } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Alert, Card, CardContent, CardHeader, CardTitle, Spinner } from "@/components/ui";
import { api, errorText } from "@/lib/api";

type Item = { id: string; name: string | null; category: string; colour: string | null; times_worn: number; cost_per_wear?: number; purchase_price?: number };
type Insights = {
  total_items: number; by_kind: Record<string, number>; by_category: Record<string, number>; most_worn: Item[]; least_used: Item[];
  never_worn_count: number; cost_per_wear: Item[]; top_colours: { colour: string; count: number }[];
  combinations: { tops: number; bottoms: number; one_pieces: number; outfit_bases: number }; restricted_items: number;
  gaps: { item: string; why: string }[]; saved_outfits: number; wears_last_30_days: number;
  shopping_priorities: { id: string; category: string; colour: string; matches_count: number }[];
};

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="p-5">
      <p className="text-xs uppercase tracking-widest text-brown-light">{label}</p>
      <p className="mt-1 font-serif text-4xl">{value}</p>
      {hint && <p className="text-xs text-charcoal-soft">{hint}</p>}
    </Card>
  );
}

function Bars({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-2">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[110px_1fr_32px] items-center gap-2 text-sm">
          <span className="truncate capitalize">{d.label}</span>
          <span className="h-2.5 rounded-full bg-champagne-light"><span className="block h-full rounded-full bg-brown-elegant" style={{ width: `${(d.value / max) * 100}%` }} /></span>
          <span className="text-right tabular-nums text-charcoal-soft">{d.value}</span>
        </li>
      ))}
    </ul>
  );
}

const nm = (i: Item) => i.name || [i.colour, i.category].filter(Boolean).join(" ");

export default function InsightsPage() {
  const [d, setD] = useState<Insights | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api<Insights>("/api/insights").then(setD).catch((e) => setErr(errorText(e))); }, []);

  return (
    <>
      <PageHeader title="Wardrobe Intelligence" subtitle="What you own, what you wear, and how to get more from it." />
      {err && <Alert tone="error">{err}</Alert>}
      {!d && !err && <Spinner />}
      {d && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Wardrobe items" value={d.total_items} hint={Object.entries(d.by_kind).map(([k, v]) => `${v} ${k}`).join(" · ")} />
            <Stat label="Outfit bases" value={d.combinations.outfit_bases} hint={`${d.combinations.tops} tops × ${d.combinations.bottoms} bottoms + ${d.combinations.one_pieces} one-piece`} />
            <Stat label="Saved outfits" value={d.saved_outfits} />
            <Stat label="Wears (30 days)" value={d.wears_last_30_days} hint={`${d.never_worn_count} items never worn`} />
          </div>
          {d.never_worn_count > 0 && (
            <Alert><Leaf className="mr-1 inline h-4 w-4" />You have {d.never_worn_count} piece{d.never_worn_count > 1 ? "s" : ""} you haven’t worn yet. Try <Link href="/ten-looks" className="underline">One Item – Ten Looks</Link> to give them new life before buying anything new.</Alert>
          )}
          {d.restricted_items > 0 && <Alert>{d.restricted_items} item(s) don’t match your current dressing standards, so the stylist won’t suggest them. You can correct their details in My Wardrobe.</Alert>}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card><CardHeader><CardTitle>Most worn</CardTitle></CardHeader><CardContent>{d.most_worn.length ? <Bars data={d.most_worn.map((i) => ({ label: nm(i), value: i.times_worn }))} /> : <p className="text-sm text-charcoal-soft">Use “I wore this today” in your wardrobe to track wear.</p>}</CardContent></Card>
            <Card><CardHeader><CardTitle>Least used</CardTitle></CardHeader><CardContent><ul className="space-y-1 text-sm">{d.least_used.map((i) => <li key={i.id} className="flex justify-between"><span>{nm(i)}</span><span className="text-charcoal-soft">{i.times_worn}×</span></li>)}</ul></CardContent></Card>
            <Card><CardHeader><CardTitle>Frequent colours</CardTitle></CardHeader><CardContent>{d.top_colours.length ? <Bars data={d.top_colours.map((c) => ({ label: c.colour, value: c.count }))} /> : <p className="text-sm text-charcoal-soft">No colours recorded yet.</p>}</CardContent></Card>
            <Card><CardHeader><CardTitle>Cost per wear</CardTitle></CardHeader><CardContent>{d.cost_per_wear.length ? <ul className="space-y-1 text-sm">{d.cost_per_wear.map((i) => <li key={i.id} className="flex justify-between"><span>{nm(i)}</span><span className="tabular-nums">₹{i.cost_per_wear?.toFixed(0)} <span className="text-charcoal-soft">({i.times_worn}×)</span></span></li>)}</ul> : <p className="text-sm text-charcoal-soft">Add purchase prices to items to see cost per wear.</p>}</CardContent></Card>
            <Card><CardHeader><CardTitle>Wardrobe gaps</CardTitle></CardHeader><CardContent>{d.gaps.length ? <ul className="space-y-2 text-sm">{d.gaps.map((g) => <li key={g.item}><span className="font-medium">{g.item}</span> — <span className="text-charcoal-soft">{g.why}</span></li>)}</ul> : <p className="text-sm text-charcoal-soft">No essential gaps for your style.</p>}</CardContent></Card>
            <Card><CardHeader><CardTitle>Shopping priorities</CardTitle></CardHeader><CardContent>{d.shopping_priorities.length ? <ul className="space-y-1 text-sm">{d.shopping_priorities.map((s) => <li key={s.id} className="flex justify-between"><span>{s.colour} {s.category}</span><span className="text-charcoal-soft">matches {s.matches_count}</span></li>)}</ul> : <p className="text-sm text-charcoal-soft">Run <Link href="/shopping" className="underline">Smart Shopping</Link> to get prioritised suggestions.</p>}</CardContent></Card>
          </div>
          <Card><CardHeader><CardTitle>By category</CardTitle></CardHeader><CardContent><Bars data={Object.entries(d.by_category).slice(0, 12).map(([k, v]) => ({ label: k, value: v }))} /></CardContent></Card>
        </div>
      )}
    </>
  );
}
