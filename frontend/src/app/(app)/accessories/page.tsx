"use client";
import { Suspense, useEffect, useState } from "react";
import { Footprints } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { SourceBadge, Swatches } from "@/components/look-card";
import { useParamItem } from "@/components/use-param-item";
import { ItemThumb, WardrobePicker } from "@/components/wardrobe-picker";
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Field, Input, Spinner, Textarea } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useSignedUrls } from "@/lib/hooks";
import type { LookPiece, WardrobeItem } from "@/lib/types";

type Entry = LookPiece & { why?: string };
type AccRes = Record<string, Entry[]> & { colour_combinations: { colours: string[]; names?: string[]; why: string }[]; explanation?: string };

const GROUPS: [string, string][] = [
  ["footwear", "Footwear"], ["jewellery", "Jewellery"], ["watches", "Watches"], ["bags", "Bags"],
  ["hair_accessories", "Hair accessories"], ["belts", "Belts"], ["scarves", "Scarves"], ["dupattas", "Dupattas"],
];

function Accessories() {
  const pre = useParamItem();
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [desc, setDesc] = useState("");
  const [occasion, setOccasion] = useState("");
  const [picker, setPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<AccRes | null>(null);
  const urls = useSignedUrls([...items.map((i) => i.image_path), ...(res ? GROUPS.flatMap(([k]) => ((res[k] as Entry[]) ?? []).map((e) => e.image_path)) : [])]);

  useEffect(() => { if (pre) setItems([pre]); }, [pre]);

  async function run() {
    setLoading(true); setErr(null); setRes(null);
    try {
      setRes(await api<AccRes>("/api/styling/accessories", { outfit_description: desc, item_ids: items.map((i) => i.id), occasion: occasion || null }));
    } catch (e) { setErr(errorText(e)); } finally { setLoading(false); }
  }

  return (
    <>
      <PageHeader title="Footwear & Accessories" subtitle="Jewellery, footwear, bags, watches, hair accessories, belts, scarves and dupattas — matched to your outfit and comfort." />
      <Card className="mb-8">
        <CardContent className="space-y-4 pt-6">
          <Field label="Outfit pieces from your wardrobe (optional)">
            <div className="flex flex-wrap items-center gap-3">
              {items.map((i) => (
                <div key={i.id} className="w-20"><ItemThumb item={i} url={i.image_path ? urls[i.image_path] : undefined} /><p className="truncate text-xs">{i.name || i.category}</p></div>
              ))}
              <Button variant="outline" onClick={() => setPicker(true)}>{items.length ? "Change" : "Pick items"}</Button>
            </div>
          </Field>
          <Field label="Or describe the outfit"><Textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={1500} placeholder="e.g. Peach chanderi anarkali with gold gota border and matching dupatta" /></Field>
          <Field label="Occasion (optional)"><Input value={occasion} onChange={(e) => setOccasion(e.target.value)} maxLength={80} placeholder="e.g. cousin’s engagement, evening" /></Field>
          {err && <Alert tone="error">{err}</Alert>}
          <Button onClick={run} loading={loading} disabled={!desc.trim() && !items.length}><Footprints className="h-4 w-4" /> Style my accessories</Button>
        </CardContent>
      </Card>
      {loading && <Spinner label="Matching footwear and accessories…" />}
      {res && (
        <div className="space-y-6">
          {res.explanation && <p className="font-serif text-xl">{res.explanation}</p>}
          {res.colour_combinations?.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Colour combinations</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                {res.colour_combinations.map((c, i) => (
                  <div key={i} className="rounded-xl bg-ivory-deep p-4">
                    <Swatches colours={c.colours.filter((h) => /^#[0-9a-f]{6}$/i.test(h)).map((h, j) => ({ hex: h, name: c.names?.[j] }))} />
                    <p className="mt-2 text-sm">{c.names?.join(" · ")}</p>
                    <p className="text-xs text-charcoal-soft">{c.why}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            {GROUPS.filter(([k]) => (res[k] as Entry[])?.length).map(([k, label]) => (
              <Card key={k}>
                <CardHeader><CardTitle className="text-lg">{label}</CardTitle></CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {(res[k] as Entry[]).map((e, i) => (
                      <li key={i} className="flex gap-3">
                        {e.image_path && urls[e.image_path] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={urls[e.image_path]} alt="" className="h-12 w-12 rounded-lg object-cover" />
                        )}
                        <div>
                          <p className="text-sm font-medium">{e.description}</p>
                          {e.why && <p className="text-xs text-charcoal-soft">{e.why}</p>}
                          <div className="mt-1"><SourceBadge source={e.source} /></div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
      <WardrobePicker open={picker} onClose={() => setPicker(false)} multiple max={6} kinds={["clothing"]} initial={items.map((i) => i.id)} onPick={setItems} />
    </>
  );
}

export default function AccessoriesPage() {
  return <Suspense fallback={<Spinner />}><Accessories /></Suspense>;
}
