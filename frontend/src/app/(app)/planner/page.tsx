"use client";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Pencil, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { LookCard } from "@/components/look-card";
import { Alert, Button, Card, CardContent, Field, Input, Modal, Select, Spinner } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useUser } from "@/lib/hooks";
import { PLANNER_ACTIVITIES } from "@/lib/options";
import { supabase } from "@/lib/supabase/client";
import type { Look } from "@/lib/types";
import { mondayOf } from "@/lib/utils";

type DayIn = { date: string; activity: string; event_note: string; weather: string };
type Plan = { id: string; week_start: string; days: (DayIn & { look: Look | null })[] };

const addDays = (iso: string, n: number) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const weekday = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
const blankWeek = (start: string): DayIn[] => Array.from({ length: 7 }, (_, i) => ({ date: addDays(start, i), activity: i < 5 ? "College" : "Daily activities", event_note: "", weather: "" }));

export default function PlannerPage() {
  const { user } = useUser();
  const [start, setStart] = useState(mondayOf());
  const [days, setDays] = useState<DayIn[]>(blankWeek(mondayOf()));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyDay, setBusyDay] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [replaceFor, setReplaceFor] = useState<number | null>(null);
  const [instruction, setInstruction] = useState("");
  const [editFor, setEditFor] = useState<number | null>(null);
  const [editLook, setEditLook] = useState<Look | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase().from("weekly_plans").select("*").eq("user_id", user.id).eq("week_start", start).maybeSingle();
    if (data) {
      setPlan(data as Plan);
      const byDate = Object.fromEntries((data as Plan).days.map((d) => [d.date, d]));
      setDays(blankWeek(start).map((b) => {
        const d = byDate[b.date];
        return d ? { date: d.date, activity: d.activity, event_note: d.event_note ?? "", weather: d.weather ?? "" } : { ...b, activity: "Rest day" };
      }));
    } else {
      setPlan(null);
      setDays(blankWeek(start));
    }
  }, [user, start]);
  useEffect(() => { load(); }, [load]);

  const setDay = (i: number, k: keyof DayIn, v: string) => setDays((d) => d.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  async function generate() {
    setLoading(true); setErr(null); setNotes([]);
    try {
      const active = days.filter((d) => d.activity && d.activity !== "Rest day");
      const r = await api<{ plan: Plan; clarifications: string[]; removed_for_rules: unknown[] }>("/api/planner/generate", {
        week_start: start, days: active.map((d) => ({ ...d, event_note: d.event_note || null, weather: d.weather || null })),
      });
      setPlan(r.plan);
      setNotes([...(r.clarifications ?? []), ...(r.removed_for_rules?.length ? [`${r.removed_for_rules.length} suggestion(s) were replaced for not meeting your dressing standards.`] : [])]);
    } catch (e) { setErr(errorText(e)); } finally { setLoading(false); }
  }

  async function replaceDay() {
    if (!plan || replaceFor === null) return;
    const i = replaceFor;
    setReplaceFor(null); setBusyDay(i); setErr(null);
    try {
      const r = await api<{ plan: Plan }>("/api/planner/replace-day", { plan_id: plan.id, day_index: i, instruction: instruction || null });
      setPlan(r.plan);
      setInstruction("");
    } catch (e) { setErr(errorText(e)); } finally { setBusyDay(null); }
  }

  async function saveEdit() {
    if (!plan || editFor === null || !editLook) return;
    const nextDays = plan.days.map((d, j) => (j === editFor ? { ...d, look: editLook } : d));
    const { data, error } = await supabase().from("weekly_plans").update({ days: nextDays }).eq("id", plan.id).select().single();
    if (error) return setErr(error.message);
    setPlan(data as Plan);
    setEditFor(null);
  }

  return (
    <>
      <PageHeader title="Weekly Planner" subtitle="Seven days of outfits from your own wardrobe first, matched to your schedule, dress codes and weather — without unnecessary repeats." />
      <Card className="mb-8">
        <CardContent className="space-y-4 pt-6">
          <Field label="Week starting (Monday)" className="max-w-xs">
            <Input type="date" value={start} onChange={(e) => e.target.value && setStart(mondayOf(new Date(e.target.value + "T00:00:00")))} />
          </Field>
          <div className="space-y-3">
            {days.map((d, i) => (
              <div key={d.date} className="grid gap-2 rounded-xl bg-ivory-deep/70 p-3 md:grid-cols-[150px_1fr_1.4fr_1fr] md:items-center">
                <p className="text-sm font-medium">{weekday(d.date)}</p>
                <Select aria-label="Activity" options={PLANNER_ACTIVITIES} value={d.activity} onChange={(v) => setDay(i, "activity", v)} />
                <Input aria-label="Event or dress code" placeholder="Event / dress code (optional)" value={d.event_note} onChange={(e) => setDay(i, "event_note", e.target.value)} maxLength={300} />
                <Input aria-label="Weather" placeholder="Weather (optional)" value={d.weather} onChange={(e) => setDay(i, "weather", e.target.value)} maxLength={80} />
              </div>
            ))}
          </div>
          {err && <Alert tone="error">{err}</Alert>}
          <Button size="lg" onClick={generate} loading={loading}><CalendarDays className="h-4 w-4" /> {plan ? "Re-plan my week" : "Plan my week"}</Button>
        </CardContent>
      </Card>
      {loading && <Spinner label="Planning seven days of outfits…" />}
      {notes.map((n, i) => <Alert key={i} className="mb-3">{n}</Alert>)}
      {plan && (
        <div className="grid gap-5 md:grid-cols-2">
          {plan.days.map((d, i) => (
            <div key={d.date}>
              <p className="mb-2 text-sm font-medium text-brown-elegant">{weekday(d.date)} · {d.activity}{d.event_note ? ` · ${d.event_note}` : ""}</p>
              {busyDay === i ? <Card className="p-6"><Spinner label="Finding a new outfit…" /></Card> : d.look ? (
                <LookCard look={d.look} compact index={i} actions={
                  <>
                    <Button size="sm" variant="ghost" onClick={() => setReplaceFor(i)}><RefreshCw className="h-4 w-4" /> Replace</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setEditFor(i); setEditLook(JSON.parse(JSON.stringify(d.look))); }}><Pencil className="h-4 w-4" /> Edit</Button>
                  </>
                } />
              ) : (
                <Card className="p-6 text-sm text-charcoal-soft">No outfit for this day. <Button size="sm" variant="ghost" onClick={() => setReplaceFor(i)}>Suggest one</Button></Card>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={replaceFor !== null} onClose={() => setReplaceFor(null)} title="Replace this outfit">
        <Field label="Anything you’d like instead? (optional)">
          <Input value={instruction} onChange={(e) => setInstruction(e.target.value)} maxLength={500} placeholder="e.g. something with my blue kurti; more comfortable footwear" />
        </Field>
        <Button className="mt-4" onClick={replaceDay}>Suggest a new outfit</Button>
      </Modal>

      <Modal open={editFor !== null} onClose={() => setEditFor(null)} title="Edit outfit">
        {editLook && (
          <div className="space-y-3">
            <Field label="Title"><Input value={editLook.title ?? ""} onChange={(e) => setEditLook({ ...editLook, title: e.target.value })} /></Field>
            {editLook.outfit.pieces.map((p, j) => (
              <Field key={j} label={`Piece ${j + 1} (${p.role ?? "item"})`}>
                <Input value={p.description ?? ""} onChange={(e) => setEditLook({ ...editLook, outfit: { ...editLook.outfit, pieces: editLook.outfit.pieces.map((x, k) => (k === j ? { ...x, description: e.target.value } : x)) } })} />
              </Field>
            ))}
            <Field label="Footwear"><Input value={editLook.footwear?.description ?? ""} onChange={(e) => setEditLook({ ...editLook, footwear: { ...(editLook.footwear ?? { source: "optional" }), description: e.target.value } })} /></Field>
            <Button onClick={saveEdit}>Save changes</Button>
          </div>
        )}
      </Modal>
    </>
  );
}
