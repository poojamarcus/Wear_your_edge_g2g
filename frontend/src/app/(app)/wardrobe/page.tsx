"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Heart, Plus, Search, Shirt, Sparkles, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { ItemForm } from "@/components/item-form";
import { ItemThumb } from "@/components/wardrobe-picker";
import { Alert, Badge, Button, Input, Modal, Spinner, Tabs, buttonVariants } from "@/components/ui";
import { useSignedUrls, useWardrobe } from "@/lib/hooks";
import { supabase } from "@/lib/supabase/client";
import type { WardrobeItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_TABS = [
  { value: "all", label: "All" }, { value: "clothing", label: "Clothing" }, { value: "footwear", label: "Footwear" },
  { value: "accessory", label: "Accessories" }, { value: "makeup", label: "Makeup" },
];

export default function WardrobePage() {
  const { items, setItems, loading, error } = useWardrobe();
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<WardrobeItem | null>(null);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const list = useMemo(() => {
    const t = q.toLowerCase();
    return items.filter((i) => (kind === "all" || i.kind === kind) && (!favOnly || i.favourite) &&
      (!t || [i.name, i.category, i.colour, i.pattern, i.fabric, i.style, i.notes, ...(i.occasions ?? [])].join(" ").toLowerCase().includes(t)));
  }, [items, kind, q, favOnly]);
  const urls = useSignedUrls(list.map((i) => i.image_path));

  const replace = (it: WardrobeItem) => setItems((xs) => xs.some((x) => x.id === it.id) ? xs.map((x) => (x.id === it.id ? it : x)) : [it, ...xs]);

  async function wore(it: WardrobeItem) {
    const { error } = await supabase().rpc("log_wear", { item: it.id });
    if (error) return setMsg(error.message);
    const updated = { ...it, times_worn: it.times_worn + 1, last_worn_at: new Date().toISOString().slice(0, 10) };
    replace(updated);
    setOpen(updated);
  }
  async function toggleFav(it: WardrobeItem) {
    const { data, error } = await supabase().from("wardrobe_items").update({ favourite: !it.favourite }).eq("id", it.id).select().single();
    if (error) return setMsg(error.message);
    replace(data as WardrobeItem);
    setOpen(data as WardrobeItem);
  }
  async function remove(it: WardrobeItem) {
    if (!confirm(`Delete “${it.name || it.category}” from your wardrobe? This also deletes its photo.`)) return;
    const sb = supabase();
    const { error } = await sb.from("wardrobe_items").delete().eq("id", it.id);
    if (error) return setMsg(error.message);
    if (it.image_path) await sb.storage.from("wardrobe").remove([it.image_path]);
    setItems((xs) => xs.filter((x) => x.id !== it.id));
    setOpen(null);
  }

  return (
    <>
      <PageHeader
        title="My Wardrobe"
        subtitle="Photograph what you own. AI suggests the details; you have the final word."
        actions={<Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add item</Button>}
      />
      {(error || msg) && <Alert tone="error" className="mb-4">{error || msg}</Alert>}
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
        <Tabs tabs={KIND_TABS} value={kind} onChange={setKind} />
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-charcoal-soft" />
          <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search colour, fabric, occasion…" aria-label="Search wardrobe" />
        </div>
        <Button variant={favOnly ? "soft" : "ghost"} onClick={() => setFavOnly(!favOnly)}><Heart className={cn("h-4 w-4", favOnly && "fill-rose-muted text-rose-muted")} /> Favourites</Button>
      </div>

      {loading ? <Spinner /> : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-champagne-dark p-12 text-center">
          <Shirt className="mx-auto h-8 w-8 text-brown-light" />
          <p className="mt-3 font-serif text-2xl">{items.length ? "Nothing matches your search" : "Your wardrobe is waiting"}</p>
          {!items.length && <p className="mt-1 text-sm text-charcoal-soft">Add your kurtis, sarees, jeans, footwear, jewellery and makeup to get outfits built from what you own.</p>}
          {!items.length && <Button className="mt-5" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add your first item</Button>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((i) => (
            <button key={i.id} onClick={() => { setOpen(i); setEditing(false); }} className="group text-left">
              <div className="relative overflow-hidden rounded-xl">
                <ItemThumb item={i} url={i.image_path ? urls[i.image_path] : undefined} className="transition-transform duration-300 group-hover:scale-[1.03]" />
                {i.favourite && <Heart className="absolute right-2 top-2 h-5 w-5 fill-rose-muted text-white drop-shadow" />}
              </div>
              <p className="mt-2 truncate text-sm font-medium">{i.name || i.category}</p>
              <p className="truncate text-xs text-charcoal-soft">{[i.colour, i.category].filter(Boolean).join(" · ")} · worn {i.times_worn}×</p>
            </button>
          ))}
        </div>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title="Add to wardrobe" wide>
        <ItemForm onDone={(it) => { replace(it); setAdding(false); }} onCancel={() => setAdding(false)} />
      </Modal>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name || open?.category || "Item"} wide>
        {open && (editing ? (
          <ItemForm item={open} onDone={(it) => { replace(it); setOpen(it); setEditing(false); }} onCancel={() => setEditing(false)} />
        ) : (
          <div className="grid gap-6 md:grid-cols-[260px_1fr]">
            <ItemThumb item={open} url={open.image_path ? urls[open.image_path] : undefined} />
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[open.kind, open.category, open.colour, open.pattern, open.fabric, open.sleeve_type && `${open.sleeve_type} sleeves`, open.neckline && `${open.neckline} neck`, open.length, open.fit, open.style].filter(Boolean).map((t) => <Badge key={String(t)}>{String(t).replace(/_/g, " ")}</Badge>)}
              </div>
              {open.design && <p className="text-sm">{open.design}</p>}
              {open.notes && <p className="text-sm text-charcoal-soft">{open.notes}</p>}
              <p className="text-sm text-charcoal-soft">
                Worn {open.times_worn} time{open.times_worn === 1 ? "" : "s"}{open.last_worn_at ? `, last on ${open.last_worn_at}` : ""}.
                {open.purchase_price ? ` Cost per wear: ₹${(Number(open.purchase_price) / Math.max(open.times_worn, 1)).toFixed(0)}.` : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => wore(open)}>I wore this today</Button>
                <Button size="sm" variant="outline" onClick={() => toggleFav(open)}><Heart className={cn("h-4 w-4", open.favourite && "fill-rose-muted text-rose-muted")} /> {open.favourite ? "Unfavourite" : "Favourite"}</Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit details</Button>
                <Button size="sm" variant="ghost" onClick={() => remove(open)}><Trash2 className="h-4 w-4" /> Delete</Button>
              </div>
              {open.kind === "clothing" && (
                <div className="flex flex-wrap gap-2 border-t border-champagne pt-4">
                  <Link href={`/ten-looks?item=${open.id}`} className={buttonVariants({ size: "sm", variant: "soft" })}><Sparkles className="h-4 w-4" /> Ten looks with this</Link>
                  <Link href={`/mix-match?item=${open.id}`} className={buttonVariants({ size: "sm", variant: "soft" })}>Mix & match</Link>
                  <Link href={`/accessories?item=${open.id}`} className={buttonVariants({ size: "sm", variant: "soft" })}>Accessorise</Link>
                </div>
              )}
            </div>
          </div>
        ))}
      </Modal>
    </>
  );
}
