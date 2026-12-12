"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Sparkles } from "lucide-react";
import { Alert, Badge, Button, ChipGroup, Field, Input, Select, Spinner, Textarea } from "@/components/ui";
import { Swatches } from "@/components/look-card";
import { api, ApiError, errorText } from "@/lib/api";
import { uploadUserImage } from "@/lib/image";
import * as O from "@/lib/options";
import { supabase } from "@/lib/supabase/client";
import type { WardrobeItem } from "@/lib/types";

type Draft = Partial<WardrobeItem> & { extra?: Record<string, string> };
type Analysis = { attributes: Record<string, unknown>; colours: { hex: string; name: string; share: number }[] };

const EXTRA_TABLE = { footwear: "footwear", accessory: "accessories", makeup: "makeup_products" } as const;
const OCCASION_OPTS = ["college", "daily-wear", "office", "formal-meeting", "casual-outing", "birthday-party", "wedding", "reception", "festival", "temple-visit", "family-function", "date-night", "interview", "travel", "evening-party"].map((v) => ({ value: v, label: v.replace(/-/g, " ") }));

const s = (v: unknown) => (typeof v === "string" && v !== "null" ? v : "");

export function ItemForm({ item, onDone, onCancel }: { item?: WardrobeItem; onDone: (i: WardrobeItem) => void; onCancel: () => void }) {
  const [d, setD] = useState<Draft>(item ?? { kind: "clothing", occasions: [], colour_hex: [] });
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<"upload" | "analyze" | "save" | null>(null);
  const [aiFields, setAiFields] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Draft, v: unknown) => { setD((x) => ({ ...x, [k]: v })); setAiFields((a) => { const n = new Set(a); n.delete(k as string); return n; }); };

  useEffect(() => {
    if (item?.image_path) {
      supabase().storage.from("wardrobe").createSignedUrl(item.image_path, 3600).then(({ data }) => data && setPreview(data.signedUrl));
    }
    if (item && item.kind !== "clothing") {
      const t = EXTRA_TABLE[item.kind];
      supabase().from(t).select("*").eq("item_id", item.id).maybeSingle().then(({ data }) => data && setD((x) => ({ ...x, extra: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v == null ? "" : String(v)])) })));
    }
  }, [item]);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setErr(null);
    setInfo(null);
    setPreview(URL.createObjectURL(f));
    setBusy("upload");
    try {
      const path = await uploadUserImage(f, "items");
      setD((x) => ({ ...x, image_path: path }));
      setBusy("analyze");
      try {
        const res = await api<Analysis>("/api/wardrobe/analyze", { image_path: path });
        const a = res.attributes;
        const filled = new Set<string>();
        const next: Draft = {};
        const kind = s(a.kind);
        if (["clothing", "footwear", "accessory", "makeup"].includes(kind)) { next.kind = kind as WardrobeItem["kind"]; filled.add("kind"); }
        const cat = s(a.category);
        const cats = O.WARDROBE_CATEGORIES[next.kind ?? d.kind ?? "clothing"];
        const match = cats.find((c) => c.toLowerCase() === cat.toLowerCase());
        if (cat) { next.category = match ?? cat; filled.add("category"); }
        for (const k of ["name", "colour", "pattern", "fabric", "design", "sleeve_type", "neckline", "length", "fit", "style"] as const) {
          if (s(a[k])) { (next as Record<string, unknown>)[k] = s(a[k]); filled.add(k); }
        }
        if (Array.isArray(a.occasions)) { next.occasions = (a.occasions as string[]).filter((o) => OCCASION_OPTS.some((x) => x.value === o)); filled.add("occasions"); }
        next.colour_hex = res.colours.map((c) => c.hex);
        next.ai_attributes = { ...a, colours: res.colours };
        setD((x) => ({ ...x, ...next }));
        setAiFields(filled);
        setInfo("AI filled in the details below — please check and correct anything that’s wrong.");
      } catch (e) {
        if (e instanceof ApiError && e.status === 403) setInfo("Image analysis is off (no consent). Fill in the details yourself, or enable it in Settings.");
        else setInfo(`AI couldn’t analyse this photo (${errorText(e)}). Please fill in the details yourself.`);
      }
    } catch (e) {
      setErr(errorText(e));
      setPreview(null);
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    // a photo uploaded for an item that is never saved should not linger in storage
    if (!item && d.image_path) await supabase().storage.from("wardrobe").remove([d.image_path]);
    onCancel();
  }

  async function save() {
    if (!d.category) return setErr("Please choose a category.");
    setBusy("save");
    setErr(null);
    const sb = supabase();
    const { data: u } = await sb.auth.getUser();
    const row = {
      user_id: u.user!.id, kind: d.kind ?? "clothing", category: d.category, name: d.name || null, colour: d.colour || null,
      colour_hex: d.colour_hex ?? [], pattern: d.pattern || null, fabric: d.fabric || null, design: d.design || null,
      sleeve_type: d.sleeve_type || null, neckline: d.neckline || null, length: d.length || null, fit: d.fit || null,
      style: d.style || null, occasions: d.occasions ?? [], size: d.size || null, notes: d.notes || null,
      image_path: d.image_path ?? null, ai_attributes: d.ai_attributes ?? null, ai_confirmed: true,
      purchase_price: d.purchase_price ? Number(d.purchase_price) : null,
    };
    const q = item ? sb.from("wardrobe_items").update(row).eq("id", item.id).select().single() : sb.from("wardrobe_items").insert(row).select().single();
    const { data, error } = await q;
    if (error) { setBusy(null); return setErr(error.message); }
    const saved = data as WardrobeItem;
    if (saved.kind !== "clothing") {
      const e = d.extra ?? {};
      const extra: Record<string, unknown> = { item_id: saved.id, user_id: saved.user_id };
      if (saved.kind === "footwear") Object.assign(extra, { footwear_type: saved.category, heel_height_cm: e.heel_height_cm ? Number(e.heel_height_cm) : null, comfort_rating: e.comfort_rating ? Number(e.comfort_rating) : null });
      if (saved.kind === "accessory") Object.assign(extra, { accessory_type: saved.category, metal_tone: e.metal_tone || null, material: e.material || null });
      if (saved.kind === "makeup") Object.assign(extra, { product_type: saved.category, brand: e.brand || null, shade_name: e.shade_name || null, finish: e.finish || null, ingredients: e.ingredients || null, expiry_date: e.expiry_date || null });
      const r = await sb.from(EXTRA_TABLE[saved.kind]).upsert(extra);
      if (r.error) { setBusy(null); return setErr(r.error.message); }
    }
    setBusy(null);
    onDone(saved);
  }

  const kind = d.kind ?? "clothing";
  const ai = (k: string) => aiFields.has(k) ? <Badge className="ml-1 align-middle"><Sparkles className="h-3 w-3" />AI</Badge> : null;
  const extra = d.extra ?? {};
  const setExtra = (k: string, v: string) => setD((x) => ({ ...x, extra: { ...(x.extra ?? {}), [k]: v } }));

  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <div>
        <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-champagne-dark bg-champagne-light/50 hover:bg-champagne-light">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Item" className="h-full w-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm text-brown-light"><Camera className="h-6 w-6" /> Add a photo</span>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        {busy === "upload" && <div className="mt-2"><Spinner label="Uploading privately…" /></div>}
        {busy === "analyze" && <div className="mt-2"><Spinner label="Identifying your item…" /></div>}
        {d.colour_hex && d.colour_hex.length > 0 && <div className="mt-3"><p className="mb-1 text-xs text-charcoal-soft">Detected colours</p><Swatches colours={d.colour_hex} /></div>}
      </div>
      <div className="space-y-4">
        {info && <Alert>{info}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <Select options={O.WARDROBE_KINDS} value={kind} onChange={(v) => set("kind", v || "clothing")} />
          </Field>
          <Field label="Category *">
            <Select options={O.WARDROBE_CATEGORIES[kind].map((c) => ({ value: c, label: c })).concat(d.category && !O.WARDROBE_CATEGORIES[kind].includes(d.category) ? [{ value: d.category, label: d.category }] : [])} value={d.category} onChange={(v) => set("category", v)} />
          </Field>
          <Field label="Name" className="sm:col-span-2"><Input value={d.name ?? ""} onChange={(e) => set("name", e.target.value)} maxLength={120} placeholder="e.g. Navy block-print cotton kurti" /></Field>
          <Field label="Colour"><Input value={d.colour ?? ""} onChange={(e) => set("colour", e.target.value)} maxLength={40} />{ai("colour")}</Field>
          <Field label="Pattern"><Input value={d.pattern ?? ""} onChange={(e) => set("pattern", e.target.value)} maxLength={60} />{ai("pattern")}</Field>
          {kind !== "makeup" && <Field label="Fabric / material"><Input value={d.fabric ?? ""} onChange={(e) => set("fabric", e.target.value)} maxLength={60} />{ai("fabric")}</Field>}
          <Field label="Size"><Input value={d.size ?? ""} onChange={(e) => set("size", e.target.value)} maxLength={20} /></Field>
          {kind === "clothing" && (
            <>
              <Field label="Sleeves"><Select options={O.ITEM_SLEEVES} value={d.sleeve_type} onChange={(v) => set("sleeve_type", v)} />{ai("sleeve_type")}</Field>
              <Field label="Neckline"><Select options={O.ITEM_NECKLINES} value={d.neckline} onChange={(v) => set("neckline", v)} />{ai("neckline")}</Field>
              <Field label="Length"><Select options={O.ITEM_LENGTHS} value={d.length} onChange={(v) => set("length", v)} />{ai("length")}</Field>
              <Field label="Fit"><Select options={O.ITEM_FITS} value={d.fit} onChange={(v) => set("fit", v)} />{ai("fit")}</Field>
              <Field label="Style"><Select options={O.ITEM_STYLES} value={d.style} onChange={(v) => set("style", v)} />{ai("style")}</Field>
            </>
          )}
          {kind === "footwear" && (
            <>
              <Field label="Heel height (cm)"><Input inputMode="decimal" value={extra.heel_height_cm ?? ""} onChange={(e) => setExtra("heel_height_cm", e.target.value)} /></Field>
              <Field label="Comfort (1–5)"><Select options={["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: v }))} value={extra.comfort_rating} onChange={(v) => setExtra("comfort_rating", v)} /></Field>
            </>
          )}
          {kind === "accessory" && (
            <>
              <Field label="Metal tone"><Select options={["Gold", "Silver", "Rose gold", "Oxidised", "Antique gold", "None"].map((v) => ({ value: v, label: v }))} value={extra.metal_tone} onChange={(v) => setExtra("metal_tone", v)} /></Field>
              <Field label="Material"><Input value={extra.material ?? ""} onChange={(e) => setExtra("material", e.target.value)} maxLength={60} /></Field>
            </>
          )}
          {kind === "makeup" && (
            <>
              <Field label="Brand"><Input value={extra.brand ?? ""} onChange={(e) => setExtra("brand", e.target.value)} maxLength={60} /></Field>
              <Field label="Shade name"><Input value={extra.shade_name ?? ""} onChange={(e) => setExtra("shade_name", e.target.value)} maxLength={60} /></Field>
              <Field label="Finish"><Input value={extra.finish ?? ""} onChange={(e) => setExtra("finish", e.target.value)} maxLength={40} placeholder="matte, satin, dewy…" /></Field>
              <Field label="Expiry date"><Input type="date" value={extra.expiry_date ?? ""} onChange={(e) => setExtra("expiry_date", e.target.value)} /></Field>
              <Field label="Key ingredients (optional)" className="sm:col-span-2"><Input value={extra.ingredients ?? ""} onChange={(e) => setExtra("ingredients", e.target.value)} maxLength={300} /></Field>
            </>
          )}
          <Field label="Design details" className="sm:col-span-2"><Input value={d.design ?? ""} onChange={(e) => set("design", e.target.value)} maxLength={200} />{ai("design")}</Field>
          <Field label="Purchase price (₹, optional)" hint="Used for cost-per-wear."><Input inputMode="decimal" value={d.purchase_price ?? ""} onChange={(e) => set("purchase_price", e.target.value)} /></Field>
        </div>
        {kind !== "makeup" && <Field label="Suitable occasions">{ai("occasions")}<ChipGroup options={OCCASION_OPTS} value={d.occasions ?? []} onChange={(v) => set("occasions", v)} /></Field>}
        <Field label="Notes"><Textarea rows={2} value={d.notes ?? ""} onChange={(e) => set("notes", e.target.value)} maxLength={500} placeholder="e.g. needs a safety pin at the neck; pairs well with my white palazzo" /></Field>
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex gap-2">
          <Button onClick={save} loading={busy === "save"} disabled={busy === "upload" || busy === "analyze"}>{item ? "Save changes" : "Add to wardrobe"}</Button>
          <Button variant="ghost" onClick={cancel}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}
