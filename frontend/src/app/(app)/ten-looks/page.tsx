"use client";
import { Suspense, useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { LooksResult } from "@/components/look-card";
import { useParamItem } from "@/components/use-param-item";
import { ItemThumb, WardrobePicker } from "@/components/wardrobe-picker";
import { Alert, Button, Card, CardContent, Spinner } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSignedUrls } from "@/lib/hooks";
import type { LooksResponse, WardrobeItem } from "@/lib/types";

function TenLooks() {
  const pre = useParamItem();
  const [item, setItem] = useState<WardrobeItem | null>(null);
  const [picker, setPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<LooksResponse | null>(null);
  const urls = useSignedUrls([item?.image_path]);
  useEffect(() => { if (pre) setItem(pre); }, [pre]);

  async function run() {
    if (!item) return;
    setLoading(true); setErr(null); setRes(null);
    try { setRes(await api<LooksResponse>("/api/styling/ten-looks", { item_id: item.id })); }
    catch (e) { setErr(errorText(e)); } finally { setLoading(false); }
  }

  const ownedCount = res?.looks.filter((l) => !(l.missing?.length)).length ?? 0;
  return (
    <>
      <PageHeader title="One Item – Ten Looks" subtitle="Choose one piece you own and discover up to ten ways to wear it — using what’s already in your wardrobe." />
      <Card className="mb-8">
        <CardContent className="flex flex-wrap items-center gap-5 pt-6">
          {item ? (
            <div className="w-32"><ItemThumb item={item} url={item.image_path ? urls[item.image_path] : undefined} /><p className="mt-1 truncate text-sm">{item.name || item.category}</p></div>
          ) : <p className="text-sm text-charcoal-soft">No item chosen yet.</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setPicker(true)}>{item ? "Choose another" : "Choose an item"}</Button>
            <Button onClick={run} disabled={!item} loading={loading}><Sparkles className="h-4 w-4" /> Show me the looks</Button>
          </div>
          {err && <Alert tone="error" className="w-full">{err}</Alert>}
        </CardContent>
      </Card>
      {loading && <Spinner label="Exploring combinations — this can take a little longer…" />}
      {res && (
        <>
          <p className="mb-4 text-sm text-charcoal-soft">{res.looks.length} looks · {ownedCount} can be made entirely from your wardrobe.</p>
          <LooksResult res={res} compact />
        </>
      )}
      <WardrobePicker open={picker} onClose={() => setPicker(false)} kinds={["clothing"]} onPick={(xs) => setItem(xs[0])} />
    </>
  );
}

export default function TenLooksPage() {
  return <Suspense fallback={<Spinner />}><TenLooks /></Suspense>;
}
