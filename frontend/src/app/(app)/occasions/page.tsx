"use client";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell";
import { Alert, Spinner } from "@/components/ui";
import { useOccasions } from "@/lib/occasions";

export default function OccasionsPage() {
  const { list, error } = useOccasions();
  const groups = list.reduce<Record<string, typeof list>>((acc, o) => ((acc[o.category] ??= []).push(o), acc), {});
  return (
    <>
      <PageHeader title="Choose an occasion" subtitle="Your stylist will ask a few questions about the dress code, venue, time and weather, then design three complete looks." />
      {error && <Alert tone="error">{error}</Alert>}
      {!list.length && !error && <Spinner />}
      <div className="space-y-10">
        {Object.entries(groups).map(([cat, occ]) => (
          <section key={cat}>
            <h2 className="mb-3 text-2xl">{cat}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {occ.map((o) => (
                <Link key={o.slug} href={`/designer?occasion=${o.slug}`} className="rounded-2xl border border-champagne bg-white/80 p-5 transition-colors hover:border-brown-light hover:bg-champagne-light/60">
                  <p className="font-serif text-xl">{o.name}</p>
                  <p className="mt-1 text-sm text-charcoal-soft">{o.guidance}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
