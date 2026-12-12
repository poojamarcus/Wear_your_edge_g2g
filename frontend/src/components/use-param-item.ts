"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import type { WardrobeItem } from "@/lib/types";

/** Pre-select a wardrobe item passed as ?item=<id>. */
export function useParamItem() {
  const params = useSearchParams();
  const id = params.get("item");
  const [item, setItem] = useState<WardrobeItem | null>(null);
  useEffect(() => {
    if (!id) return;
    supabase().from("wardrobe_items").select("*").eq("id", id).maybeSingle().then(({ data }) => data && setItem(data as WardrobeItem));
  }, [id]);
  return item;
}
