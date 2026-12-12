"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase/client";
import type { Occasion } from "./types";

export const COMMON_QUESTIONS = [
  { key: "dress_code", label: "Is there a dress code? (e.g. traditional, business formal, colour theme)" },
  { key: "location", label: "Where is it? (indoor/outdoor, venue type)" },
  { key: "time", label: "Time of day" },
  { key: "weather", label: "Expected weather" },
  { key: "budget", label: "Budget for anything new (or 'only my wardrobe')" },
];

export function useOccasions() {
  const [list, setList] = useState<Occasion[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase().from("occasions").select("*").order("sort_order").then(({ data, error }) => {
      if (error) setError(error.message);
      setList((data as Occasion[]) ?? []);
    });
  }, []);
  return { list, error };
}
