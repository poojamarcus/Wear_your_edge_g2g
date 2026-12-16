"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bookmark, Brush, CalendarDays, MessageCircle, Shirt, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Alert, Card, CardContent, CardHeader, CardTitle, buttonVariants } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks";

type Health = { ai_provider: string | null; image_generation: boolean; supabase_configured: boolean };

export default function Dashboard() {
  const { user } = useUser();
  const [name, setName] = useState<string>("");
  const [summary, setSummary] = useState<string | null>(null);
  const [counts, setCounts] = useState({ wardrobe: 0, saved: 0, memory: 0 });
  const [health, setHealth] = useState<Health | null | "down">(null);

  useEffect(() => {
    if (!user) return;
    const sb = supabase();
    (async () => {
      const [p, idn, w, s, m] = await Promise.all([
        sb.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
        sb.from("dressing_identities").select("summary,summary_approved").eq("user_id", user.id).maybeSingle(),
        sb.from("wardrobe_items").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        sb.from("saved_looks").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        sb.from("fashion_memory").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "pending"),
      ]);
      setName(p.data?.full_name?.split(" ")[0] ?? "");
      setSummary(idn.data?.summary_approved ? idn.data.summary : null);
      setCounts({ wardrobe: w.count ?? 0, saved: s.count ?? 0, memory: m.count ?? 0 });
    })();
    fetch(`${(process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").trim().replace(/\/+$/, "")}/api/health`)
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth("down"));
  }, [user]);

  const actions = [
    { href: "/designer", icon: Wand2, title: "Style me for an occasion", text: "Three complete looks" },
    { href: "/wardrobe", icon: Shirt, title: "Add to my wardrobe", text: `${counts.wardrobe} items so far` },
    { href: "/planner", icon: CalendarDays, title: "Plan my week", text: "Seven days, no repeats" },
    { href: "/makeup", icon: Brush, title: "Makeup for today", text: "Shades for your profile" },
    { href: "/chat", icon: MessageCircle, title: "Ask my stylist", text: "Chat in your words" },
    { href: "/saved", icon: Bookmark, title: "Saved looks", text: `${counts.saved} saved` },
  ];

  return (
    <>
      <PageHeader title={name ? `Namaste, ${name}` : "Welcome"} subtitle="Discover your style. Define your edge." />
      {health === "down" && <Alert tone="error" className="mb-6">The styling server can’t be reached. AI features will not work until the backend is running.</Alert>}
      {health && health !== "down" && !health.ai_provider && (
        <Alert className="mb-6">AI is not configured on the server yet, so AI recommendations are unavailable. Your profile and wardrobe still work.</Alert>
      )}
      {counts.memory > 0 && (
        <Alert className="mb-6">Your stylist noticed {counts.memory} possible preference{counts.memory > 1 ? "s" : ""}. <Link className="underline" href="/memory">Review them</Link> — nothing is used until you approve.</Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader><CardTitle>My dressing identity</CardTitle></CardHeader>
          <CardContent>
            {summary ? <p className="font-serif text-xl leading-relaxed text-charcoal">“{summary}”</p> : (
              <p className="text-charcoal-soft">You haven’t approved a dressing identity summary yet.</p>
            )}
            <Link href="/identity" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>{summary ? "Edit" : "Create it now"}</Link>
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          {actions.map(({ href, icon: Icon, title, text }) => (
            <Link key={href} href={href} className="rounded-2xl border border-champagne bg-white/80 p-4 transition-colors hover:bg-champagne-light">
              <Icon className="h-5 w-5 text-brown-elegant" />
              <p className="mt-2 text-sm font-medium">{title}</p>
              <p className="text-xs text-charcoal-soft">{text}</p>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
