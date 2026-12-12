"use client";
import { Suspense, useEffect, useState } from "react";
import { Columns2, Repeat } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { LookCard, Swatches } from "@/components/look-card";
import { useParamItem } from "@/components/use-param-item";
import { ItemForm } from "@/components/item-form";
import { ItemThumb, WardrobePicker } from "@/components/wardrobe-picker";
import { Alert, Button, Card, CardContent, ChipGroup, Field, Input, Modal, Spinner } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSignedUrls } from "@/lib/hooks";
import type { LooksResponse, WardrobeItem } from "@/lib/types";

const IDEAS = ["Bottoms", "A dupatta or shawl", "A jacket or layer", "Footwear", "Jewellery", "Something for office", "Something festive"].map((v) => ({ value: v, label: v }));

function MixMatch() {
  const pre = useParamItem();
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [occasion, setOccasion] = useState("");
  const [picker, setPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<LooksResponse | null>(null);
  const [compare, setCompare] = useState<number[]>([]);
  const urls = useSignedUrls(items.map((i) => i.image_path));

  useEffect(() => { if (pre) setItems([pre]); }, [pre]);

  async function run() {
    setLoading(true); setErr(null); setRes(null); setCompare([]);
    try {
      setRes(await api<LooksResponse>("/api/styling/mix-match", {
        item_ids: items.map((i) => i.id), style_with: [...ideas, custom].filter(Boolean).join("; "), occasion: occasion || null, count: 4,
      }));
    } catch (e) { setErr(errorText(e)); } finally { setLoading(false); }
  }

  const toggleCompare = (i: number) => setCompare((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c.slice(-1), i]));

  return (
    <>
      <PageHeader title="Mix & Match Studio" subtitle="Pick an item you own (or upload a new one) and see how it combines with the rest of your wardrobe." />
      <Card className="mb-8">
        <CardContent className="space-y-5 pt-6">
          <Field label="Your item(s)">
            <div className="flex flex-wrap items-center gap-3">
              {items.map((i) => (
                <div key={i.id} className="w-24"><ItemThumb item={i} url={i.image_path ? urls[i.image_path] : undefined} /><p className="truncate text-xs">{i.name || i.category}</p></div>
              ))}
              <Button variant="outline" onClick={() => setPicker(true)}>{items.length ? "Change" : "Choose from wardrobe"}</Button>
              <Button variant="ghost" onClick={() => setUploading(true)}>Upload a new item</Button>
            </div>
          </Field>
          <Field label="What would you like to style this with?"><ChipGroup options={IDEAS} value={ideas} onChange={setIdeas} /></Field>
          <Field label="Anything specific?"><Input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={300} placeholder="e.g. my white palazzo, or something for a temple visit" /></Field>
          <Field label="Occasion (optional)"><Input value={occasion} onChange={(e) => setOccasion(e.target.value)} maxLength={80} /></Field>
          {err && <Alert tone="error">{err}</Alert>}
          <Button onClick={run} loading={loading} disabled={!items.length}><Repeat className="h-4 w-4" /> Mix & match</Button>
        </CardContent>
      </Card>
      {loading && <Spinner label="Combining with your wardrobe…" />}
      {res && (
        <>
          {res.removed_for_rules.length > 0 && <Alert className="mb-4">{res.removed_for_rules.length} combination(s) were discarded for not meeting your dressing standards.</Alert>}
          {compare.length === 2 && (
            <Card className="mb-6">
              <CardContent className="pt-6">
                <p className="mb-4 flex items-center gap-2 font-serif text-2xl"><Columns2 className="h-5 w-5" /> Side-by-side</p>
                <div className="grid gap-4 md:grid-cols-2">
                  {compare.map((i) => {
                    const l = res.looks[i];
                    const owned = [...l.outfit.pieces, l.footwear, ...(l.accessories ?? [])].filter((x) => x?.source === "owned").length;
                    const buy = [...l.outfit.pieces, l.footwear, ...(l.accessories ?? [])].filter((x) => x?.source === "purchase").length;
                    return (
                      <div key={i} className="rounded-xl bg-ivory-deep p-4 text-sm">
                        <p className="font-serif text-xl">{l.title}</p>
                        <Swatches colours={l.colour_palette ?? []} size="sm" />
                        <ul className="mt-2 list-disc pl-5">{l.outfit.pieces.map((p, j) => <li key={j}>{p.description}</li>)}</ul>
                        <p className="mt-2">Footwear: {l.footwear?.description}</p>
                        <p className="mt-2 text-charcoal-soft">{owned} owned · {buy} to buy</p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            {res.looks.map((l, i) => (
              <LookCard key={i} look={l} index={i} recommendationId={res.recommendation_id} compact selectable selected={compare.includes(i)} onSelect={() => toggleCompare(i)} />
            ))}
          </div>
        </>
      )}
      <WardrobePicker open={picker} onClose={() => setPicker(false)} multiple max={4} kinds={["clothing"]} initial={items.map((i) => i.id)} onPick={setItems} />
      <Modal open={uploading} onClose={() => setUploading(false)} title="Upload an item" wide>
        <ItemForm onDone={(it) => { setItems([it]); setUploading(false); }} onCancel={() => setUploading(false)} />
      </Modal>
    </>
  );
}

export default function MixMatchPage() {
  return <Suspense fallback={<Spinner />}><MixMatch /></Suspense>;
}
