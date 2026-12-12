"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Heart } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Select, Spinner } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { uploadUserImage } from "@/lib/image";
import { useRow } from "@/lib/hooks";
import { HAIR_COLOURS, SKIN_TONES, UNDERTONES } from "@/lib/options";

type Swatch = { name: string; hex: string; favourite: boolean };
type PaletteRes = { undertone_used: string; palettes: Record<string, Swatch[]>; notes: string[] };
type PhotoRes = { skin_tone?: string; undertone?: string; hair_colour?: string; confidence?: number; lighting_note?: string };

const TITLES: Record<string, string> = {
  clothing: "Clothing colours", saree: "Saree colours", kurti: "Kurti colours", dupatta: "Dupatta colours",
  lipstick: "Lipstick shades", blush: "Blush shades", eyeshadow: "Eyeshadow palette", jewellery: "Jewellery metals",
};

export default function ColourPage() {
  const beauty = useRow<Record<string, unknown>>("beauty_profiles");
  const [pal, setPal] = useState<PaletteRes | null>(null);
  const [tone, setTone] = useState(""); const [under, setUnder] = useState(""); const [hair, setHair] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [photo, setPhoto] = useState<PhotoRes | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (beauty.row) { setTone(String(beauty.row.skin_tone ?? "")); setUnder(String(beauty.row.undertone ?? "")); setHair(String(beauty.row.hair_colour ?? "")); }
  }, [beauty.row]);

  const loadPalette = useCallback(async () => {
    try { setPal(await api<PaletteRes>("/api/colour/palette")); } catch (e) { setErr(errorText(e)); }
  }, []);
  useEffect(() => { loadPalette(); }, [loadPalette]);

  async function saveProfile() {
    setBusy("save"); setErr(null);
    try {
      await beauty.save({ skin_tone: tone || null, undertone: under || null, hair_colour: hair || null });
      setPhoto(null);
      await loadPalette();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(null); }
  }

  async function analysePhoto(f?: File) {
    if (!f) return;
    setBusy("photo"); setErr(null);
    try {
      const path = await uploadUserImage(f, "colour");
      const r = await api<PhotoRes>("/api/colour/analyze-photo", { image_path: path });
      setPhoto(r);
      if (r.skin_tone) setTone(r.skin_tone);
      if (r.undertone) setUnder(r.undertone);
      if (r.hair_colour) { const m = HAIR_COLOURS.find((h) => r.hair_colour!.toLowerCase().includes(h.value.toLowerCase())); if (m) setHair(m.value); }
    } catch (e) { setErr(errorText(e)); } finally { setBusy(null); }
  }

  return (
    <>
      <PageHeader title="Personal Colour Studio" subtitle="Colour palettes from your skin tone, undertone, hair and taste. No skin colour is better or worse — every palette is equally rich." />
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card className="h-fit">
          <CardHeader><CardTitle>Your colouring</CardTitle><CardDescription>Set it yourself, or estimate it from a photo and then correct it.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Skin tone"><Select options={SKIN_TONES} value={tone} onChange={setTone} /></Field>
            <Field label="Undertone" hint="Tip: gold jewellery glows on you → warm; silver → cool; both → neutral."><Select options={UNDERTONES} value={under} onChange={setUnder} /></Field>
            <Field label="Hair colour"><Select options={HAIR_COLOURS} value={hair} onChange={setHair} /></Field>
            {photo && (
              <Alert>
                Photo estimate ({Math.round((photo.confidence ?? 0) * 100)}% confidence): {photo.skin_tone}, {photo.undertone} undertone.
                {photo.lighting_note && <span className="block text-xs text-charcoal-soft">{photo.lighting_note}</span>}
                <span className="block text-xs">Adjust anything above, then save.</span>
              </Alert>
            )}
            {err && <Alert tone="error">{err}</Alert>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={saveProfile} loading={busy === "save"}>Save & update palette</Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()} loading={busy === "photo"}><Camera className="h-4 w-4" /> Analyse a selfie</Button>
              <input ref={fileRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => analysePhoto(e.target.files?.[0])} />
            </div>
            <p className="text-xs text-charcoal-soft">Use daylight, no filter, no makeup if possible. Selfies are stored privately and analysed only with your consent.</p>
          </CardContent>
        </Card>
        <div className="space-y-5">
          {!pal ? <Spinner /> : (
            <>
              {pal.notes.map((n) => <p key={n} className="text-sm text-charcoal-soft">• {n}</p>)}
              <div className="grid gap-5 sm:grid-cols-2">
                {Object.entries(pal.palettes).map(([k, sw]) => (
                  <Card key={k}>
                    <CardHeader><CardTitle className="text-lg">{TITLES[k] ?? k}</CardTitle></CardHeader>
                    <CardContent className="flex flex-wrap gap-3">
                      {sw.map((s) => (
                        <div key={s.name} className="w-16 text-center">
                          <span className="relative block h-14 w-14 rounded-2xl ring-1 ring-black/10" style={{ background: s.hex }}>
                            {s.favourite && <Heart className="absolute -right-1 -top-1 h-4 w-4 fill-rose-muted text-white" />}
                          </span>
                          <span className="mt-1 block text-[11px] leading-tight text-charcoal-soft">{s.name}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
