"use client";
import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { Button, Input, Modal, Spinner } from "@/components/ui";
import { useSignedUrls, useWardrobe } from "@/lib/hooks";
import type { WardrobeItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ItemThumb({ item, url, className }: { item: WardrobeItem; url?: string; className?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={item.name ?? item.category} className={cn("aspect-square w-full rounded-xl object-cover", className)} />
  ) : (
    <div className={cn("flex aspect-square w-full items-center justify-center rounded-xl bg-champagne-light text-xs text-brown-light", className)}>{item.category}</div>
  );
}

export function WardrobePicker({
  open, onClose, onPick, multiple = false, max = 4, kinds, initial = [],
}: {
  open: boolean; onClose: () => void; onPick: (items: WardrobeItem[]) => void; multiple?: boolean; max?: number;
  kinds?: WardrobeItem["kind"][]; initial?: string[];
}) {
  const { items, loading } = useWardrobe();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>(initial);
  const list = useMemo(
    () => items.filter((i) => (!kinds || kinds.includes(i.kind)) && `${i.name} ${i.category} ${i.colour}`.toLowerCase().includes(q.toLowerCase())),
    [items, kinds, q],
  );
  const urls = useSignedUrls(list.map((i) => i.image_path));

  function toggle(id: string) {
    if (!multiple) {
      const it = items.find((i) => i.id === id);
      if (it) onPick([it]);
      onClose();
      return;
    }
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= max ? s : [...s, id]));
  }

  return (
    <Modal open={open} onClose={onClose} title={multiple ? `Choose up to ${max} items` : "Choose an item"} wide>
      <div className="relative mb-4">
        <Search className="absolute left-3 top-3 h-4 w-4 text-charcoal-soft" />
        <Input className="pl-9" placeholder="Search your wardrobe…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {loading ? <Spinner /> : list.length === 0 ? (
        <p className="py-8 text-center text-sm text-charcoal-soft">No items yet. Add some in My Wardrobe first.</p>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {list.map((i) => (
            <button key={i.id} onClick={() => toggle(i.id)} className={cn("relative text-left", sel.includes(i.id) && "ring-2 ring-brown-elegant rounded-xl")}>
              <ItemThumb item={i} url={i.image_path ? urls[i.image_path] : undefined} />
              {sel.includes(i.id) && <Check className="absolute right-2 top-2 h-5 w-5 rounded-full bg-brown-elegant p-0.5 text-white" />}
              <p className="mt-1 truncate text-xs">{i.name || i.category}</p>
            </button>
          ))}
        </div>
      )}
      {multiple && (
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!sel.length} onClick={() => { onPick(items.filter((i) => sel.includes(i.id))); onClose(); }}>Use {sel.length} item{sel.length === 1 ? "" : "s"}</Button>
        </div>
      )}
    </Modal>
  );
}
