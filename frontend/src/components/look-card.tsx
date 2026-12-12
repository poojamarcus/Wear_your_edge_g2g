"use client";
import { useState } from "react";
import { Bookmark, BookmarkCheck, ChevronDown, Footprints, Gem, ShieldCheck, ThumbsDown, ThumbsUp } from "lucide-react";
import { Alert, Badge, Button, Card, Textarea } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { useSignedUrls } from "@/lib/hooks";
import type { Look, LookPiece, LooksResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

const SOURCE_LABEL = { owned: "You own this", purchase: "To buy", optional: "Optional" } as const;

export function SourceBadge({ source }: { source: LookPiece["source"] }) {
  return <Badge tone={source}>{SOURCE_LABEL[source] ?? source}</Badge>;
}

export function Swatches({ colours, size = "md" }: { colours: (string | { hex: string; name?: string })[]; size?: "sm" | "md" }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {colours.map((c, i) => {
        const hex = typeof c === "string" ? c : c.hex;
        const name = typeof c === "string" ? c : c.name ?? c.hex;
        return <span key={i} title={name} aria-label={name} className={cn("rounded-full ring-1 ring-black/10", size === "sm" ? "h-4 w-4" : "h-7 w-7")} style={{ background: hex }} />;
      })}
    </div>
  );
}

function PieceRow({ p, url }: { p: LookPiece; url?: string }) {
  const meta = [p.colour, p.fabric, p.fit, p.sleeve && p.sleeve !== "n/a" && `${p.sleeve.replace("_", "-")} sleeves`, p.neckline && p.neckline !== "n/a" && `${p.neckline.replace("_", "-")} neck`, p.length && p.length !== "n/a" && p.length.replace("_", "-")].filter(Boolean);
  return (
    <li className="flex gap-3">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={p.description ?? ""} className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-champagne" />
      ) : (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-champagne-light text-[10px] uppercase tracking-wide text-brown-light">{p.role ?? p.type ?? "item"}</div>
      )}
      <div className="min-w-0">
        <p className="text-sm font-medium text-charcoal">{p.description}</p>
        {meta.length > 0 && <p className="text-xs text-charcoal-soft">{meta.join(" · ")}</p>}
        {p.why && <p className="text-xs text-charcoal-soft">{p.why}</p>}
        <div className="mt-1"><SourceBadge source={p.source} /></div>
      </div>
    </li>
  );
}

export function LookCard({
  look, recommendationId, occasionSlug, index = 0, compact, selectable, selected, onSelect, actions,
}: {
  look: Look; recommendationId?: string; occasionSlug?: string | null; index?: number; compact?: boolean;
  selectable?: boolean; selected?: boolean; onSelect?: () => void; actions?: React.ReactNode;
}) {
  const [open, setOpen] = useState(!compact);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fb, setFb] = useState<"up" | "down" | null>(null);
  const [comment, setComment] = useState("");
  const [remember, setRemember] = useState(false);
  const [fbSent, setFbSent] = useState(false);
  const paths = [...look.outfit.pieces.map((p) => p.image_path), look.footwear?.image_path, ...(look.accessories ?? []).map((a) => a.image_path)];
  const urls = useSignedUrls(paths);

  async function save() {
    setSaving(true);
    setErr(null);
    const sb = supabase();
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from("saved_looks").insert({
      user_id: u.user!.id, title: look.title || "Saved look", look, recommendation_id: recommendationId ?? null, occasion_slug: occasionSlug ?? null,
    });
    setSaving(false);
    if (error) setErr(error.message);
    else setSaved(true);
  }

  async function sendFeedback() {
    const sb = supabase();
    const { data: u } = await sb.auth.getUser();
    const uid = u.user!.id;
    const { error } = await sb.from("user_feedback").insert({
      user_id: uid, recommendation_id: recommendationId ?? null, look_index: index, rating: fb === "up" ? 5 : 2, comment: comment.trim() || null,
    });
    if (!error && remember && comment.trim()) {
      await sb.from("fashion_memory").insert({ user_id: uid, statement: comment.trim().slice(0, 300), kind: "preference", source: "feedback", status: "active" });
    }
    if (error) setErr(error.message);
    else setFbSent(true);
  }

  const owned = [...look.outfit.pieces, look.footwear, ...(look.accessories ?? [])].filter((x) => x?.source === "owned").length;

  return (
    <Card className={cn("flex flex-col overflow-hidden", selected && "ring-2 ring-brown-elegant")}>
      <div className="border-b border-champagne/70 bg-gradient-to-br from-champagne-light to-ivory p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            {look.day && <p className="text-xs uppercase tracking-widest text-brown-light">{look.day}</p>}
            <h3 className="font-serif text-2xl leading-tight">{look.title || `Look ${index + 1}`}</h3>
            {look.theme && <p className="mt-1 text-sm text-charcoal-soft">{look.theme}</p>}
          </div>
          {look.colour_palette && look.colour_palette.length > 0 && <Swatches colours={look.colour_palette} size="sm" />}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-charcoal-soft">
          <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-700" /> Checked against your dressing standards</span>
          <span>· {owned} owned item{owned === 1 ? "" : "s"}</span>
        </div>
      </div>

      <div className="flex-1 space-y-5 p-5">
        <section>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-brown-light">Outfit</h4>
          <ul className="space-y-3">
            {look.outfit.pieces.map((p, i) => <PieceRow key={i} p={p} url={p.image_path ? urls[p.image_path] : undefined} />)}
          </ul>
          {look.outfit.dupatta_or_shawl && <p className="mt-2 text-sm"><span className="font-medium">Dupatta / shawl:</span> {look.outfit.dupatta_or_shawl}</p>}
          {look.outfit.layering && <p className="mt-1 text-sm"><span className="font-medium">Layering:</span> {look.outfit.layering}</p>}
        </section>

        {look.missing && look.missing.length > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"><strong>Missing:</strong> {look.missing.join(", ")}</p>
        )}

        {(open || !compact) && (
          <>
            {look.footwear?.description && (
              <section>
                <h4 className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-brown-light"><Footprints className="h-3.5 w-3.5" /> Footwear</h4>
                <ul><PieceRow p={look.footwear} url={look.footwear.image_path ? urls[look.footwear.image_path] : undefined} /></ul>
              </section>
            )}
            {look.accessories && look.accessories.length > 0 && (
              <section>
                <h4 className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-brown-light"><Gem className="h-3.5 w-3.5" /> Accessories</h4>
                <ul className="space-y-3">{look.accessories.map((a, i) => <PieceRow key={i} p={a} url={a.image_path ? urls[a.image_path] : undefined} />)}</ul>
              </section>
            )}
            {look.makeup && Object.values(look.makeup).some(Boolean) && (
              <section>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-brown-light">Makeup</h4>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                  {Object.entries(look.makeup).filter(([, v]) => v).map(([k, v]) => (
                    <div key={k}><dt className="inline font-medium capitalize">{k}: </dt><dd className="inline text-charcoal-soft">{v}</dd></div>
                  ))}
                </dl>
              </section>
            )}
            {look.hairstyle?.style && (
              <section>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-brown-light">Hairstyle</h4>
                <p className="text-sm font-medium">{look.hairstyle.style}</p>
                {look.hairstyle.accessories && <p className="text-sm text-charcoal-soft">Accessories: {look.hairstyle.accessories}</p>}
                {look.hairstyle.instructions && <p className="text-sm text-charcoal-soft">{look.hairstyle.instructions}</p>}
              </section>
            )}
            {look.explanation && Object.values(look.explanation).some(Boolean) && (
              <section className="rounded-xl bg-ivory-deep p-4">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-brown-light">Why this works for you</h4>
                <ul className="space-y-1 text-sm text-charcoal-soft">
                  {Object.entries(look.explanation).filter(([, v]) => v).map(([k, v]) => (
                    <li key={k}><span className="font-medium capitalize text-charcoal">{k}:</span> {v}</li>
                  ))}
                </ul>
              </section>
            )}
            {look.notes && <p className="text-xs text-charcoal-soft">{look.notes}</p>}
          </>
        )}
      </div>

      <div className="space-y-3 border-t border-champagne/70 p-4">
        {err && <Alert tone="error">{err}</Alert>}
        <div className="flex flex-wrap items-center gap-2">
          {compact && (
            <Button size="sm" variant="ghost" onClick={() => setOpen(!open)}>
              <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /> {open ? "Less" : "Full look"}
            </Button>
          )}
          <Button size="sm" variant={saved ? "soft" : "outline"} onClick={save} disabled={saved} loading={saving}>
            {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />} {saved ? "Saved" : "Save look"}
          </Button>
          {selectable && <Button size="sm" variant={selected ? "default" : "outline"} onClick={onSelect}>{selected ? "Selected" : "Compare"}</Button>}
          {actions}
          {recommendationId && !fbSent && (
            <span className="ml-auto flex gap-1">
              <Button size="icon" variant={fb === "up" ? "soft" : "ghost"} aria-label="I like this" onClick={() => setFb("up")}><ThumbsUp className="h-4 w-4" /></Button>
              <Button size="icon" variant={fb === "down" ? "soft" : "ghost"} aria-label="Not for me" onClick={() => setFb("down")}><ThumbsDown className="h-4 w-4" /></Button>
            </span>
          )}
          {fbSent && <span className="ml-auto text-xs text-emerald-700">Thanks — feedback saved.</span>}
        </div>
        {fb && !fbSent && (
          <div className="space-y-2">
            <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} placeholder={fb === "up" ? "What did you like?" : "What would you change? e.g. “I prefer flats over heels”"} />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-brown-elegant" /> Remember this for future recommendations
            </label>
            <Button size="sm" onClick={sendFeedback}>Send feedback</Button>
          </div>
        )}
      </div>
    </Card>
  );
}

export function LooksResult({ res, occasionSlug, compact }: { res: LooksResponse; occasionSlug?: string | null; compact?: boolean }) {
  return (
    <div className="space-y-4">
      {res.clarifications?.length > 0 && (
        <Alert><strong>Your stylist notes:</strong><ul className="mt-1 list-disc pl-5">{res.clarifications.map((c, i) => <li key={i}>{c}</li>)}</ul></Alert>
      )}
      {res.removed_for_rules?.length > 0 && (
        <Alert>
          {res.removed_for_rules.length} AI suggestion{res.removed_for_rules.length > 1 ? "s were" : " was"} discarded because{" "}
          {res.removed_for_rules.length > 1 ? "they" : "it"} did not meet your dressing standards
          <span className="text-charcoal-soft"> ({res.removed_for_rules.flatMap((r) => r.reasons).slice(0, 3).join("; ")})</span>.
        </Alert>
      )}
      {res.looks.length === 0 && <Alert tone="error">No looks met all your requirements this time. Try again or adjust the request.</Alert>}
      <div className={cn("grid gap-5", compact ? "md:grid-cols-2" : "lg:grid-cols-3 md:grid-cols-2")}>
        {res.looks.map((l, i) => <LookCard key={i} look={l} index={i} recommendationId={res.recommendation_id} occasionSlug={occasionSlug} compact={compact} />)}
      </div>
    </div>
  );
}
