"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Heart, ImageIcon, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { LookCard } from "@/components/look-card";
import { Alert, Button, Spinner, Tabs, buttonVariants } from "@/components/ui";
import { useUser } from "@/lib/hooks";
import { supabase } from "@/lib/supabase/client";
import type { SavedLook } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function SavedPage() {
  const { user } = useUser();
  const [looks, setLooks] = useState<SavedLook[] | null>(null);
  const [tab, setTab] = useState("all");
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase().from("saved_looks").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) setErr(error.message);
    setLooks((data as SavedLook[]) ?? []);
  }, [user]);
  useEffect(() => { load(); }, [load]);

  async function fav(l: SavedLook) {
    const { error } = await supabase().from("saved_looks").update({ favourite: !l.favourite }).eq("id", l.id);
    if (error) return setErr(error.message);
    setLooks((xs) => xs!.map((x) => (x.id === l.id ? { ...x, favourite: !x.favourite } : x)));
  }
  async function del(l: SavedLook) {
    if (!confirm(`Remove “${l.title}” from saved looks?`)) return;
    const sb = supabase();
    const { error } = await sb.from("saved_looks").delete().eq("id", l.id);
    if (error) return setErr(error.message);
    if (l.moodboard_path) await sb.storage.from("wardrobe").remove([l.moodboard_path]);
    setLooks((xs) => xs!.filter((x) => x.id !== l.id));
  }

  const shown = (looks ?? []).filter((l) => tab === "all" || l.favourite);
  return (
    <>
      <PageHeader title="Saved Looks" subtitle="Your favourite outfits, ready to wear again." />
      {err && <Alert tone="error" className="mb-4">{err}</Alert>}
      <Tabs tabs={[{ value: "all", label: "All" }, { value: "fav", label: "Favourites" }]} value={tab} onChange={setTab} />
      {!looks ? <div className="mt-6"><Spinner /></div> : shown.length === 0 ? (
        <p className="mt-8 text-sm text-charcoal-soft">No saved looks yet. Save any look from the <Link className="underline" href="/designer">designer</Link>, mix & match, or chat.</p>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((l, i) => (
            <LookCard key={l.id} look={{ ...l.look, title: l.title }} index={i} compact actions={
              <>
                <Button size="icon" variant="ghost" aria-label={l.favourite ? "Unfavourite" : "Favourite"} onClick={() => fav(l)}><Heart className={cn("h-4 w-4", l.favourite && "fill-rose-muted text-rose-muted")} /></Button>
                <Link href={`/moodboard?look=${l.id}`} className={buttonVariants({ size: "sm", variant: "ghost" })}><ImageIcon className="h-4 w-4" /> Visualise</Link>
                <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => del(l)}><Trash2 className="h-4 w-4" /></Button>
              </>
            } />
          ))}
        </div>
      )}
    </>
  );
}
