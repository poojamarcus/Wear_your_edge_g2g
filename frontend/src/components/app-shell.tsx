"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bookmark, Brain, Brush, CalendarDays, Footprints, Gauge, Heart, LayoutDashboard, LogOut, Menu, MessageCircle,
  Palette, Repeat, Settings, Shirt, ShoppingBag, Sparkles, Sun, User, Wand2, X, Image as ImageIcon,
} from "lucide-react";
import { Logo } from "./logo";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export const NAV = [
  { group: "You", items: [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/identity", label: "My Dressing Identity", icon: Heart },
    { href: "/profile", label: "Personal Profile", icon: User },
    { href: "/memory", label: "Fashion Memory", icon: Brain },
  ] },
  { group: "Wardrobe", items: [
    { href: "/wardrobe", label: "My Wardrobe", icon: Shirt },
    { href: "/insights", label: "Wardrobe Intelligence", icon: Gauge },
    { href: "/saved", label: "Saved Looks", icon: Bookmark },
  ] },
  { group: "Stylist", items: [
    { href: "/designer", label: "AI Fashion Designer", icon: Wand2 },
    { href: "/occasions", label: "Occasions", icon: Sun },
    { href: "/makeup", label: "Makeup Studio", icon: Brush },
    { href: "/accessories", label: "Footwear & Accessories", icon: Footprints },
    { href: "/mix-match", label: "Mix & Match", icon: Repeat },
    { href: "/ten-looks", label: "One Item – Ten Looks", icon: Sparkles },
    { href: "/planner", label: "Weekly Planner", icon: CalendarDays },
    { href: "/colour", label: "Colour Studio", icon: Palette },
    { href: "/moodboard", label: "Look Visualiser", icon: ImageIcon },
    { href: "/shopping", label: "Smart Shopping", icon: ShoppingBag },
    { href: "/chat", label: "Stylist Chat", icon: MessageCircle },
  ] },
  { group: "", items: [{ href: "/settings", label: "Settings", icon: Settings }] },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="space-y-5" aria-label="Main">
      {NAV.map((g) => (
        <div key={g.group || "more"}>
          {g.group && <p className="mb-1 px-3 text-[11px] uppercase tracking-[0.2em] text-brown-light">{g.group}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ href, label, icon: Icon }) => {
              const active = path === href || path.startsWith(href + "/");
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                      active ? "bg-brown-elegant text-ivory" : "text-charcoal hover:bg-champagne-light")}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [onboarded, setOnboarded] = useState(true);
  const path = usePathname();

  useEffect(() => {
    const sb = supabase();
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: p } = await sb.from("profiles").select("onboarding_completed").eq("id", data.user.id).maybeSingle();
      setOnboarded(!!p?.onboarding_completed);
    });
  }, []);

  async function logout() {
    await supabase().auth.signOut();
    window.location.href = "/";
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col overflow-y-auto border-r border-champagne bg-ivory-deep/60 p-4 lg:flex">
        <Logo href="/dashboard" className="mb-6 px-2" />
        <NavList />
        <button onClick={logout} className="mt-6 flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-charcoal-soft hover:bg-champagne-light">
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-champagne bg-ivory/95 px-4 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-full p-2 hover:bg-champagne-light"><Menu /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-charcoal/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 overflow-y-auto bg-ivory p-4 animate-fadein" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <Logo href="/dashboard" />
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-full p-2 hover:bg-champagne-light"><X /></button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
            <button onClick={logout} className="mt-6 flex items-center gap-3 px-3 py-2 text-sm text-charcoal-soft"><LogOut className="h-4 w-4" /> Log out</button>
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-10">
        {!onboarded && path !== "/settings" && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-soft bg-rose-soft/40 px-4 py-3 text-sm">
            <span>Finish your style profile so recommendations can respect your dressing standards.</span>
            <Link href="/onboarding" className="font-medium text-brown-elegant underline">Continue onboarding →</Link>
          </div>
        )}
        <div className="mx-auto max-w-6xl animate-fadein">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-4xl text-charcoal">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-charcoal-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
