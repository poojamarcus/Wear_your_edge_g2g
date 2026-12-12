"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase/client";
import type { WardrobeItem } from "./types";

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const sb = supabase();
    sb.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setLoading(false);
    });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return { user, loading };
}

type RowTable =
  | "profiles"
  | "body_profiles"
  | "beauty_profiles"
  | "dressing_identities"
  | "coverage_preferences"
  | "fashion_preferences";

/** Load and save one of the user's 1:1 profile rows (RLS guarantees ownership). */
export function useRow<T extends Record<string, unknown>>(table: RowTable) {
  const { user } = useUser();
  const [row, setRow] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const key = table === "profiles" ? "id" : "user_id";

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase().from(table).select("*").eq(key, user.id).maybeSingle();
    if (error) setError(error.message);
    setRow((data as T) ?? ({ [key]: user.id } as unknown as T));
    setLoading(false);
  }, [user, table, key]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    async (values: Partial<T>) => {
      if (!user) throw new Error("Not signed in");
      const payload = { ...values, [key]: user.id } as Record<string, unknown>;
      delete payload.updated_at;
      delete payload.created_at;
      const { data, error } = await supabase().from(table).upsert(payload).select().single();
      if (error) throw new Error(error.message);
      setRow(data as T);
      return data as T;
    },
    [user, table, key],
  );

  return { row, setRow, loading, error, save, reload: load, user };
}

/** Signed URLs for private storage images, refreshed when the path list changes. */
export function useSignedUrls(paths: (string | null | undefined)[]) {
  const list = useMemo(() => Array.from(new Set(paths.filter((p): p is string => !!p))).sort(), [paths]);
  const keyStr = list.join("|");
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!list.length) return;
    let alive = true;
    supabase()
      .storage.from("wardrobe")
      .createSignedUrls(list, 3600)
      .then(({ data }) => {
        if (!alive || !data) return;
        const m: Record<string, string> = {};
        data.forEach((d) => d.path && d.signedUrl && (m[d.path] = d.signedUrl));
        setUrls((prev) => ({ ...prev, ...m }));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyStr]);
  return urls;
}

export function useWardrobe() {
  const { user } = useUser();
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase()
      .from("wardrobe_items")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) setError(error.message);
    setItems((data as WardrobeItem[]) ?? []);
    setLoading(false);
  }, [user]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { items, setItems, loading, error, reload, user };
}
