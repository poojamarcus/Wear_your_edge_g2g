"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ImageIcon, Info } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { SourceBadge, Swatches } from "@/components/look-card";
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Select, Spinner, buttonVariants } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSignedUrls, useUser } from "@/lib/hooks";
import { supabase } from "@/lib/supabase/client";
import type { LookPiece, SavedLook } from "@/lib/types";

function Tile({ label, p, url }: { label: string; p?: LookPiece; url?: string }) {
  if (!p?.description) return null;
  return (
    <div className="overflow-hidden rounded-2xl border border-champagne bg-white">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={p.description} className="aspect-[4/5] w-full object-cover" />
      ) : (
        <div className="flex aspect-[4/5] w-full items-center justify-center p-4 text-center font-serif text-lg text-brown-elegant" style={{ background: "linear-gradient(160deg,#F3E7D2,#FBF7F0)" }}>{p.colour || label}</div>
      )}
      <div className="p-3">
        <p className="text-[11px] uppercase tracking-widest text-brown-light">{label}</p>
        <p className="text-sm">{p.description}</p>
        <div className="mt-1"><SourceBadge source={p.source} /></div>
      </div>
    </div>
  );
}

function Moodboard() {
  const params = useSearchParams();
  const { user } = useUser();
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [sel, setSel] = useState(params.get("look") ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase().from("saved_looks").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).then(({ data }) => {
      setLooks((data as SavedLook[]) ?? []);
      if (!sel && data?.length) setSel(data[0].id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const saved = looks.find((l) => l.id === sel);
  const look = saved?.look;
  const pieces = look?.outfit.pieces ?? [];
  const urls = useSignedUrls([...pieces.map((p) => p.image_path), look?.footwear?.image_path, ...(look?.accessories ?? []).map((a) => a.image_path), saved?.moodboard_path]);

  async function generate() {
    if (!saved) return;
    setBusy(true); setErr(null);
    try {
      const r = await api<{ path: string; notice: string }>("/api/moodboard/generate", { look: saved.look, saved_look_id: saved.id, use_wardrobe_references: true });
      setLooks((ls) => ls.map((l) => (l.id === saved.id ? { ...l, moodboard_path: r.path } : l)));
      setNotice(r.notice);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  const top = pieces.find((p) => ["top", "one_piece", "saree"].includes(p.role ?? "")) ?? pieces[0];
  const bottom = pieces.find((p) => p.role === "bottom");
  const layer = pieces.find((p) => ["dupatta", "layer", "blouse"].includes(p.role ?? ""));
  const jewel = look?.accessories?.find((a) => /ear|neck|bangle|brace|ring|tikka/i.test(a.type ?? a.description ?? ""));
  const bag = look?.accessories?.find((a) => /bag|clutch|tote|potli/i.test(a.type ?? a.description ?? ""));
  const pic = (p?: LookPiece) => (p?.image_path ? urls[p.image_path] : undefined);

  return (
    <>
      <PageHeader title="Look Visualiser" subtitle="See a complete look as a moodboard — using your own wardrobe photos where possible — and optionally generate an AI concept image." />
      {looks.length === 0 ? (
        <Alert>Save a look first (from the Designer, Mix & Match, Ten Looks or Planner), then visualise it here. <Link className="underline" href="/designer">Go to the designer →</Link></Alert>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <Select className="max-w-md" options={looks.map((l) => ({ value: l.id, label: l.title }))} value={sel} onChange={setSel} placeholder="Choose a saved look" />
            <Button onClick={generate} loading={busy} disabled={!saved}><ImageIcon className="h-4 w-4" /> Generate AI concept image</Button>
          </div>
          {err && <Alert tone="error" className="mb-4">{err}</Alert>}
          {look && (
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
              <Card className="jaali p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-3xl">{look.title}</h2>
                    <p className="text-sm text-charcoal-soft">{look.theme}</p>
                  </div>
                  <Swatches colours={look.colour_palette ?? []} />
                </div>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                  <Tile label="Main outfit" p={top} url={pic(top)} />
                  <Tile label="Bottom wear" p={bottom} url={pic(bottom)} />
                  <Tile label="Layer / dupatta" p={layer} url={pic(layer)} />
                  <Tile label="Footwear" p={look.footwear} url={pic(look.footwear)} />
                  <Tile label="Jewellery" p={jewel} url={pic(jewel)} />
                  <Tile label="Bag" p={bag} url={pic(bag)} />
                </div>
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-white/80 p-4">
                    <p className="text-[11px] uppercase tracking-widest text-brown-light">Makeup palette</p>
                    <ul className="mt-1 space-y-0.5 text-sm">{Object.entries(look.makeup ?? {}).filter(([, v]) => v).slice(0, 5).map(([k, v]) => <li key={k}><span className="capitalize">{k}</span>: <span className="text-charcoal-soft">{v}</span></li>)}</ul>
                  </div>
                  <div className="rounded-2xl bg-white/80 p-4">
                    <p className="text-[11px] uppercase tracking-widest text-brown-light">Hairstyle</p>
                    <p className="mt-1 text-sm">{look.hairstyle?.style}</p>
                    <p className="text-xs text-charcoal-soft">{look.hairstyle?.accessories}</p>
                  </div>
                </div>
              </Card>
              <Card className="h-fit">
                <CardHeader><CardTitle>AI concept image</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {busy && <Spinner label="Generating — this can take up to a minute…" />}
                  {saved?.moodboard_path && urls[saved.moodboard_path] ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={urls[saved.moodboard_path]} alt="AI-generated fashion concept" className="w-full rounded-xl" />
                      <p className="flex gap-1 text-xs text-charcoal-soft"><Info className="h-3.5 w-3.5 shrink-0" /> {notice ?? "AI-generated fashion concept — not an exact representation of your real garments."}</p>
                      <a href={urls[saved.moodboard_path]} download className={buttonVariants({ variant: "outline", size: "sm" })}>Download</a>
                    </>
                  ) : !busy && <p className="text-sm text-charcoal-soft">No concept image yet. Generated images respect your coverage, sleeve, neckline and length preferences, and use your wardrobe photos as references when you’ve consented to image analysis.</p>}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function MoodboardPage() {
  return <Suspense fallback={<Spinner />}><Moodboard /></Suspense>;
}
