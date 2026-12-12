"use client";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Alert, Button, ChipGroup, Field, Input, Select, Spinner, Textarea } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useRow } from "@/lib/hooks";
import * as O from "@/lib/options";
import { toCm, toDisplay } from "@/lib/utils";

type Row = Record<string, unknown>;
type FormProps = { onSaved?: () => void; submitLabel?: string; extra?: React.ReactNode };

const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function useDraft(table: Parameters<typeof useRow>[0]) {
  const r = useRow<Row>(table);
  const [draft, setDraft] = useState<Row>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  useEffect(() => {
    if (r.row) setDraft(r.row);
  }, [r.row]);
  const set = (k: string, v: unknown) => setDraft((d) => ({ ...d, [k]: v }));
  async function save(values: Row, onSaved?: () => void) {
    setSaving(true);
    setMsg(null);
    try {
      await r.save(values);
      setMsg({ tone: "success", text: "Saved." });
      onSaved?.();
    } catch (e) {
      setMsg({ tone: "error", text: errorText(e) });
    } finally {
      setSaving(false);
    }
  }
  return { ...r, draft, set, saving, msg, saveDraft: save };
}

function Footer({ saving, msg, label, extra }: { saving: boolean; msg: { tone: "error" | "success"; text: string } | null; label?: string; extra?: React.ReactNode }) {
  return (
    <div className="space-y-3 pt-2">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>{label ?? "Save"}</Button>
        {extra}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- personal
export function PersonalForm({ onSaved, submitLabel, extra }: FormProps) {
  const f = useDraft("profiles");
  if (f.loading) return <Spinner />;
  const d = f.draft;
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        f.saveDraft({
          full_name: str(d.full_name).slice(0, 80) || null, age_range: d.age_range || null,
          preferred_language: d.preferred_language || null, location: str(d.location).slice(0, 80) || null,
          measurement_units: d.measurement_units || "cm",
        }, onSaved);
      }}
    >
      <Field label="Name"><Input value={str(d.full_name)} onChange={(e) => f.set("full_name", e.target.value)} maxLength={80} /></Field>
      <Field label="Age range"><Select options={O.AGE_RANGES} value={str(d.age_range)} onChange={(v) => f.set("age_range", v)} /></Field>
      <Field label="Preferred language"><Select options={O.LANGUAGES} value={str(d.preferred_language)} onChange={(v) => f.set("preferred_language", v)} /></Field>
      <Field label="City / region (optional)" hint="Used only to think about climate."><Input value={str(d.location)} onChange={(e) => f.set("location", e.target.value)} maxLength={80} /></Field>
      <Field label="Measurement units">
        <ChipGroup multiple={false} options={[{ value: "cm", label: "Centimetres" }, { value: "in", label: "Inches" }]} value={[str(d.measurement_units) || "cm"]} onChange={(v) => f.set("measurement_units", v[0] ?? "cm")} />
      </Field>
      <div className="sm:col-span-2"><Footer saving={f.saving} msg={f.msg} label={submitLabel} extra={extra} /></div>
    </form>
  );
}

// ---------------------------------------------------------------- identity (styles)
export function StylesForm({ onSaved, submitLabel, extra }: FormProps) {
  const f = useDraft("dressing_identities");
  if (f.loading) return <Spinner />;
  const d = f.draft;
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); f.saveDraft({ styles: arr(d.styles), custom_notes: str(d.custom_notes).slice(0, 1000) || null }, onSaved); }}>
      <Field label="Which styles feel like you? Choose as many as you like.">
        <ChipGroup options={O.STYLES} value={arr(d.styles)} onChange={(v) => f.set("styles", v)} />
      </Field>
      <Field label="Anything else about your style, in your own words (optional)">
        <Textarea value={str(d.custom_notes)} onChange={(e) => f.set("custom_notes", e.target.value)} maxLength={1000} placeholder="e.g. I love handloom cottons and simple silhouettes for work, a bit more colour for festivals." />
      </Field>
      <Footer saving={f.saving} msg={f.msg} label={submitLabel} extra={extra} />
    </form>
  );
}

// ---------------------------------------------------------------- coverage & modesty
export function CoverageForm({ onSaved, submitLabel, extra }: FormProps) {
  const f = useDraft("coverage_preferences");
  if (f.loading) return <Spinner />;
  const d = f.draft;
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        f.saveDraft({
          sleeves: arr(d.sleeves), necklines: arr(d.necklines), lengths: arr(d.lengths), fits: arr(d.fits),
          prefers: arr(d.prefers), avoids: arr(d.avoids),
          v_neck_coverage: str(d.v_neck_coverage).slice(0, 300) || null,
          custom_length: str(d.custom_length).slice(0, 200) || null,
          custom_preferences: str(d.custom_preferences).slice(0, 1500) || null,
        }, onSaved);
      }}
    >
      <Alert>Only what you choose here becomes a rule. We never assume anything from your religion, location, culture or appearance — and the app checks every suggestion against these choices.</Alert>
      <Field label="Sleeves you are comfortable wearing"><ChipGroup options={O.SLEEVES} value={arr(d.sleeves)} onChange={(v) => f.set("sleeves", v)} /></Field>
      <Field label="Necklines you are comfortable wearing"><ChipGroup options={O.NECKLINES} value={arr(d.necklines)} onChange={(v) => f.set("necklines", v)} /></Field>
      {arr(d.necklines).includes("v_neck") && (
        <Field label="Describe the V-neck coverage you are comfortable with">
          <Input value={str(d.v_neck_coverage)} onChange={(e) => f.set("v_neck_coverage", e.target.value)} placeholder="e.g. shallow V only, no lower than the collarbone" maxLength={300} />
        </Field>
      )}
      <Field label="Dress and skirt lengths"><ChipGroup options={O.LENGTHS} value={arr(d.lengths)} onChange={(v) => f.set("lengths", v)} /></Field>
      {arr(d.lengths).includes("custom") && (
        <Field label="Your preferred length"><Input value={str(d.custom_length)} onChange={(e) => f.set("custom_length", e.target.value)} placeholder="e.g. at least mid-calf" maxLength={200} /></Field>
      )}
      <Field label="Fit"><ChipGroup options={O.FITS} value={arr(d.fits)} onChange={(v) => f.set("fits", v)} /></Field>
      <Field label="I prefer…"><ChipGroup options={O.PREFERS} value={arr(d.prefers)} onChange={(v) => f.set("prefers", v)} /></Field>
      <Field label="Please avoid…"><ChipGroup options={O.AVOIDS} value={arr(d.avoids)} onChange={(v) => f.set("avoids", v)} /></Field>
      <Field label="Describe your preferences in your own words (optional)" hint="This is passed to the stylist as a firm requirement.">
        <Textarea value={str(d.custom_preferences)} onChange={(e) => f.set("custom_preferences", e.target.value)} maxLength={1500} placeholder="e.g. Blouses must have at least elbow-length sleeves; I always wear a dupatta outside home." />
      </Field>
      <Footer saving={f.saving} msg={f.msg} label={submitLabel} extra={extra} />
    </form>
  );
}

// ---------------------------------------------------------------- body
const MEAS = [
  ["height_cm", "Height"], ["shoulder_cm", "Shoulder"], ["bust_cm", "Bust"],
  ["waist_cm", "Waist"], ["hip_cm", "Hip"], ["inseam_cm", "Inseam"],
] as const;

export function BodyForm({ onSaved, submitLabel, extra }: FormProps) {
  const f = useDraft("body_profiles");
  const prof = useRow<Row>("profiles");
  const units = str(prof.row?.measurement_units) || "cm";
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!f.row) return;
    const v: Record<string, string> = {};
    MEAS.forEach(([k]) => (v[k] = toDisplay(f.row![k] as number | null, units)));
    v.weight_kg = str(f.row.weight_kg);
    setVals(v);
  }, [f.row, units]);
  if (f.loading || prof.loading) return <Spinner />;
  const d = f.draft;
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const out: Row = { clothing_size: d.clothing_size || null, preferred_fit: d.preferred_fit || null };
        MEAS.forEach(([k]) => (out[k] = toCm(vals[k] ?? "", units)));
        out.weight_kg = toCm(vals.weight_kg ?? "", "cm");
        f.saveDraft(out, onSaved);
      }}
    >
      <Alert>Measurements are used only to suggest garment sizes, proportions and fit — never to judge. Every field is optional.</Alert>
      <div className="grid gap-4 sm:grid-cols-3">
        {MEAS.map(([k, l]) => (
          <Field key={k} label={`${l} (${units})`}>
            <Input inputMode="decimal" value={vals[k] ?? ""} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} />
          </Field>
        ))}
        <Field label="Weight (kg, optional)"><Input inputMode="decimal" value={vals.weight_kg ?? ""} onChange={(e) => setVals({ ...vals, weight_kg: e.target.value })} /></Field>
        <Field label="Usual clothing size"><Select options={O.SIZES} value={str(d.clothing_size)} onChange={(v) => f.set("clothing_size", v)} /></Field>
        <Field label="Preferred fit"><Select options={O.FITS} value={str(d.preferred_fit)} onChange={(v) => f.set("preferred_fit", v)} /></Field>
      </div>
      <Footer saving={f.saving} msg={f.msg} label={submitLabel} extra={extra} />
    </form>
  );
}

// ---------------------------------------------------------------- beauty (skin + hair)
export function BeautyForm({ onSaved, submitLabel, extra }: FormProps) {
  const f = useDraft("beauty_profiles");
  const [allergy, setAllergy] = useState("");
  if (f.loading) return <Spinner />;
  const d = f.draft;
  const allergies = arr(d.allergies);
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        f.saveDraft({
          skin_tone: d.skin_tone || null, undertone: d.undertone || null, skin_type: d.skin_type || null,
          makeup_preferences: arr(d.makeup_preferences), allergies, sensitive_skin: !!d.sensitive_skin,
          hair_colour: d.hair_colour || null, hair_length: d.hair_length || null, hair_texture: d.hair_texture || null,
          preferred_hairstyles: arr(d.preferred_hairstyles),
        }, onSaved);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Skin tone" hint="Every tone is equally beautiful — this only guides shades."><Select options={O.SKIN_TONES} value={str(d.skin_tone)} onChange={(v) => f.set("skin_tone", v)} /></Field>
        <Field label="Undertone" hint="Not sure? Try the Colour Studio."><Select options={O.UNDERTONES} value={str(d.undertone)} onChange={(v) => f.set("undertone", v)} /></Field>
        <Field label="Skin type"><Select options={O.SKIN_TYPES} value={str(d.skin_type)} onChange={(v) => f.set("skin_type", v)} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!d.sensitive_skin} onChange={(e) => f.set("sensitive_skin", e.target.checked)} className="h-4 w-4 accent-brown-elegant" />
        I have sensitive skin
      </label>
      <Field label="Makeup preferences"><ChipGroup options={O.MAKEUP_PREFS} value={arr(d.makeup_preferences)} onChange={(v) => f.set("makeup_preferences", v)} /></Field>
      <Field label="Product allergies / ingredients to avoid">
        <div className="flex gap-2">
          <Input value={allergy} onChange={(e) => setAllergy(e.target.value)} placeholder="e.g. fragrance, parabens, lanolin" maxLength={60}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (allergy.trim()) { f.set("allergies", [...allergies, allergy.trim()]); setAllergy(""); } } }} />
          <Button type="button" variant="outline" onClick={() => { if (allergy.trim()) { f.set("allergies", [...allergies, allergy.trim()]); setAllergy(""); } }}>Add</Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {allergies.map((a) => (
            <button type="button" key={a} onClick={() => f.set("allergies", allergies.filter((x) => x !== a))} className="rounded-full bg-red-50 px-3 py-1 text-xs text-red-800" aria-label={`Remove ${a}`}>{a} ×</button>
          ))}
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Hair colour"><Select options={O.HAIR_COLOURS} value={str(d.hair_colour)} onChange={(v) => f.set("hair_colour", v)} /></Field>
        <Field label="Hair length"><Select options={O.HAIR_LENGTHS} value={str(d.hair_length)} onChange={(v) => f.set("hair_length", v)} /></Field>
        <Field label="Hair texture"><Select options={O.HAIR_TEXTURES} value={str(d.hair_texture)} onChange={(v) => f.set("hair_texture", v)} /></Field>
      </div>
      <Field label="Hairstyles you like"><ChipGroup options={O.HAIRSTYLES} value={arr(d.preferred_hairstyles)} onChange={(v) => f.set("preferred_hairstyles", v)} /></Field>
      <Footer saving={f.saving} msg={f.msg} label={submitLabel} extra={extra} />
    </form>
  );
}

// ---------------------------------------------------------------- fashion preferences
export function FashionForm({ onSaved, submitLabel, extra }: FormProps) {
  const f = useDraft("fashion_preferences");
  if (f.loading) return <Spinner />;
  const d = f.draft;
  const num = (v: unknown) => (v === "" || v === null || v === undefined ? null : Math.max(0, Math.round(Number(v))) || null);
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        f.saveDraft({
          favourite_colours: arr(d.favourite_colours), disliked_colours: arr(d.disliked_colours), fabrics: arr(d.fabrics),
          favourite_styles: arr(d.favourite_styles), footwear_preferences: arr(d.footwear_preferences),
          jewellery_preference: d.jewellery_preference || null, budget_min: num(d.budget_min), budget_max: num(d.budget_max),
          comfort_requirements: str(d.comfort_requirements).slice(0, 800) || null,
        }, onSaved);
      }}
    >
      <Field label="Favourite colours"><ChipGroup options={O.COLOURS} value={arr(d.favourite_colours)} onChange={(v) => f.set("favourite_colours", v)} /></Field>
      <Field label="Colours you don’t like"><ChipGroup options={O.COLOURS} value={arr(d.disliked_colours)} onChange={(v) => f.set("disliked_colours", v)} /></Field>
      <Field label="Preferred fabrics"><ChipGroup options={O.FABRICS} value={arr(d.fabrics)} onChange={(v) => f.set("fabrics", v)} /></Field>
      <Field label="Footwear you’re comfortable in"><ChipGroup options={O.FOOTWEAR_PREFS} value={arr(d.footwear_preferences)} onChange={(v) => f.set("footwear_preferences", v)} /></Field>
      <Field label="Jewellery style"><Select options={O.JEWELLERY_PREFS} value={str(d.jewellery_preference)} onChange={(v) => f.set("jewellery_preference", v)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Budget per item — from (₹)"><Input inputMode="numeric" value={str(d.budget_min)} onChange={(e) => f.set("budget_min", e.target.value)} /></Field>
        <Field label="Budget per item — up to (₹)"><Input inputMode="numeric" value={str(d.budget_max)} onChange={(e) => f.set("budget_max", e.target.value)} /></Field>
      </div>
      <Field label="Comfort requirements (optional)">
        <Textarea value={str(d.comfort_requirements)} onChange={(e) => f.set("comfort_requirements", e.target.value)} maxLength={800} placeholder="e.g. I stand all day at work; I need pockets; breathable fabrics only in summer." />
      </Field>
      <Footer saving={f.saving} msg={f.msg} label={submitLabel} extra={extra} />
    </form>
  );
}

// ---------------------------------------------------------------- dressing identity summary
export function SummaryEditor({ onApproved }: { onApproved?: () => void }) {
  const f = useDraft("dressing_identities");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  if (f.loading) return <Spinner />;
  const summary = str(f.draft.summary);

  async function generate() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ summary: string; generated_by: string }>("/api/identity/summary", {});
      f.set("summary", r.summary);
      setNote(r.generated_by === "ai" ? "Written by your AI stylist — edit anything that isn’t quite you." : "AI is unavailable, so this summary was assembled directly from your selections.");
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="soft" onClick={generate} loading={busy}><Sparkles className="h-4 w-4" /> {summary ? "Regenerate summary" : "Generate my summary"}</Button>
      </div>
      {note && <p className="text-xs text-charcoal-soft">{note}</p>}
      {err && <Alert tone="error">{err}</Alert>}
      <Textarea value={summary} onChange={(e) => f.set("summary", e.target.value)} rows={6} maxLength={2000} placeholder="Your preferred style is…" />
      {f.msg && <Alert tone={f.msg.tone}>{f.msg.text}</Alert>}
      <Button
        type="button"
        disabled={!summary.trim()}
        loading={f.saving}
        onClick={() => f.saveDraft({ summary: summary.trim(), summary_approved: true }, onApproved)}
      >
        {f.row?.summary_approved ? "Save changes" : "Approve & save summary"}
      </Button>
      {!!f.row?.summary_approved && <p className="text-xs text-emerald-700">✓ Approved and stored in your profile.</p>}
    </div>
  );
}
