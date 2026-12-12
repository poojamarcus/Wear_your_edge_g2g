"use client";
import { useState } from "react";
import { Brush } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, ChipGroup, Field, Spinner, Textarea } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { MAKEUP_LOOKS } from "@/lib/options";

type Sw = { name: string; hex: string };
type MakeupRes = {
  title?: string;
  base?: Record<string, string>; cheeks?: Record<string, string>; eyes?: Record<string, string>; lips?: Record<string, string>;
  lipstick_palette?: Sw[]; eyeshadow_palette?: Sw[]; blush_palette?: Sw[];
  brushes?: string[]; steps?: string[]; alternatives?: Record<string, string>;
  owned_products?: { id: string; name: string | null; category: string }[];
  sensitivity_notes?: string; disclaimer?: string;
};

function Section({ title, data }: { title: string; data?: Record<string, string> }) {
  if (!data || !Object.values(data).some(Boolean)) return null;
  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-widest text-brown-light">{title}</h4>
      <dl className="space-y-1 text-sm">
        {Object.entries(data).filter(([, v]) => v).map(([k, v]) => (
          <div key={k}><dt className="inline font-medium capitalize">{k.replace(/_/g, " ")}: </dt><dd className="inline text-charcoal-soft">{v}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function Palette({ title, sw }: { title: string; sw?: Sw[] }) {
  if (!sw?.length) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{title}</p>
      <div className="flex flex-wrap gap-3">
        {sw.map((s) => (
          <div key={s.hex + s.name} className="text-center">
            <span className="block h-12 w-12 rounded-full ring-1 ring-black/10" style={{ background: /^#[0-9a-f]{6}$/i.test(s.hex) ? s.hex : "#ccc" }} />
            <span className="mt-1 block w-16 text-[11px] leading-tight text-charcoal-soft">{s.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MakeupPage() {
  const [look, setLook] = useState<string[]>(["everyday"]);
  const [intensity, setIntensity] = useState<string[]>(["natural"]);
  const [outfit, setOutfit] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<MakeupRes | null>(null);

  async function run() {
    setLoading(true); setErr(null); setRes(null);
    try {
      setRes(await api<MakeupRes>("/api/makeup/recommend", { look_type: look[0], intensity: intensity[0] ?? "natural", outfit_description: outfit || null }));
    } catch (e) { setErr(errorText(e)); } finally { setLoading(false); }
  }

  return (
    <>
      <PageHeader title="Makeup Studio" subtitle="Personalised to your skin profile, preferences and allergies. Shade guidance — never fake exact product matches." />
      <Card className="mb-8">
        <CardContent className="space-y-5 pt-6">
          <Field label="Look"><ChipGroup multiple={false} options={MAKEUP_LOOKS} value={look} onChange={(v) => v.length && setLook(v)} /></Field>
          <Field label="Intensity"><ChipGroup multiple={false} options={[{ value: "subtle", label: "Subtle" }, { value: "natural", label: "Natural" }, { value: "glamorous", label: "Glamorous" }]} value={intensity} onChange={(v) => v.length && setIntensity(v)} /></Field>
          <Field label="What are you wearing? (optional)"><Textarea rows={2} value={outfit} onChange={(e) => setOutfit(e.target.value)} maxLength={1000} placeholder="e.g. bottle-green silk saree with gold zari border" /></Field>
          {err && <Alert tone="error">{err}</Alert>}
          <Button onClick={run} loading={loading}><Brush className="h-4 w-4" /> Create my makeup look</Button>
        </CardContent>
      </Card>
      {loading && <Spinner label="Reading your beauty profile…" />}
      {res && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Card>
            <CardHeader><CardTitle>{res.title || "Your look"}</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <Section title="Base" data={res.base} />
              <Section title="Cheeks" data={res.cheeks} />
              <Section title="Eyes" data={res.eyes} />
              <Section title="Lips" data={res.lips} />
              {res.steps && res.steps.length > 0 && (
                <div>
                  <h4 className="mb-1 text-xs font-semibold uppercase tracking-widest text-brown-light">Application sequence</h4>
                  <ol className="list-decimal space-y-1 pl-5 text-sm">{res.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
                </div>
              )}
              {res.brushes && res.brushes.length > 0 && (
                <div>
                  <h4 className="mb-1 text-xs font-semibold uppercase tracking-widest text-brown-light">Brushes & tools</h4>
                  <ul className="list-disc space-y-1 pl-5 text-sm">{res.brushes.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </div>
              )}
            </CardContent>
          </Card>
          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle>Palettes</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <Palette title="Lipstick" sw={res.lipstick_palette} />
                <Palette title="Eyeshadow" sw={res.eyeshadow_palette} />
                <Palette title="Blush" sw={res.blush_palette} />
              </CardContent>
            </Card>
            {res.alternatives && (
              <Card>
                <CardHeader><CardTitle>Alternatives</CardTitle></CardHeader>
                <CardContent><Section title="" data={res.alternatives} /></CardContent>
              </Card>
            )}
            {res.owned_products && res.owned_products.length > 0 && (
              <Alert tone="success">Uses your own products: {res.owned_products.map((p) => p.name || p.category).join(", ")}</Alert>
            )}
            {res.sensitivity_notes && <Alert>{res.sensitivity_notes}</Alert>}
            <p className="text-xs text-charcoal-soft">{res.disclaimer || "Shades are directions, not exact product matches. Always patch-test new products."}</p>
          </div>
        </div>
      )}
    </>
  );
}
