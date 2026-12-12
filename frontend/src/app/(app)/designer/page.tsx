"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Wand2 } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { LooksResult } from "@/components/look-card";
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Select, Spinner, Textarea } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { COMMON_QUESTIONS, useOccasions } from "@/lib/occasions";
import type { LooksResponse } from "@/lib/types";

function Designer() {
  const params = useSearchParams();
  const { list } = useOccasions();
  const [slug, setSlug] = useState(params.get("occasion") ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [wardrobeOnly, setWardrobeOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<LooksResponse | null>(null);
  const occ = list.find((o) => o.slug === slug);

  useEffect(() => setAnswers({}), [slug]);

  async function run() {
    setLoading(true);
    setErr(null);
    setRes(null);
    try {
      setRes(await api<LooksResponse>("/api/designer/recommend", { occasion_slug: slug, answers, wardrobe_only: wardrobeOnly, notes: notes || null }));
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setLoading(false);
    }
  }

  const questions = [...COMMON_QUESTIONS, ...(occ?.extra_questions ?? [])];
  return (
    <>
      <PageHeader title="AI Fashion Designer" subtitle="Three complete looks — outfit, footwear, accessories, makeup and hair — built from your profile, your dressing standards and your wardrobe." />
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Tell me about the occasion</CardTitle>
          <CardDescription>Answer what you can — everything is optional except the occasion.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Occasion">
            <Select options={list.map((o) => ({ value: o.slug, label: o.name }))} value={slug} onChange={setSlug} placeholder="Choose an occasion…" />
          </Field>
          {occ && <p className="text-sm text-charcoal-soft">{occ.guidance}</p>}
          {occ && (
            <div className="grid gap-4 sm:grid-cols-2">
              {questions.map((q) => (
                <Field key={q.key} label={q.label}>
                  <Input value={answers[q.key] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })} maxLength={300} />
                </Field>
              ))}
            </div>
          )}
          <Field label="Anything else? (optional)">
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="e.g. I want to wear my mother’s maroon silk saree; I’ll be on my feet all day." />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={wardrobeOnly} onChange={(e) => setWardrobeOnly(e.target.checked)} className="h-4 w-4 accent-brown-elegant" />
            Use only clothes I already own
          </label>
          {err && <Alert tone="error">{err}</Alert>}
          <Button size="lg" onClick={run} disabled={!slug} loading={loading}><Wand2 className="h-4 w-4" /> Design my looks</Button>
        </CardContent>
      </Card>
      {loading && <Spinner label="Your stylist is checking your profile, wardrobe and dressing standards…" />}
      {res && <LooksResult res={res} occasionSlug={slug} />}
    </>
  );
}

export default function DesignerPage() {
  return <Suspense fallback={<Spinner />}><Designer /></Suspense>;
}
