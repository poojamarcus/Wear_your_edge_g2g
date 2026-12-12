"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { BeautyForm, BodyForm, CoverageForm, FashionForm, PersonalForm, StylesForm, SummaryEditor } from "@/components/profile-forms";
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Spinner } from "@/components/ui";
import { useRow } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "personal", title: "About you", desc: "A few basics. Everything is editable later.", optional: false },
  { key: "styles", title: "Your style", desc: "The kinds of fashion that feel like you.", optional: false },
  { key: "coverage", title: "Your dressing standards", desc: "What you are comfortable wearing. These become firm rules.", optional: false },
  { key: "body", title: "Fit & measurements", desc: "Optional — used only for sizing and fit.", optional: true },
  { key: "beauty", title: "Skin & hair", desc: "Optional — for makeup, colour and hairstyle guidance.", optional: true },
  { key: "fashion", title: "Colours, fabrics & budget", desc: "Optional — your likes, dislikes and comfort needs.", optional: true },
  { key: "summary", title: "Your dressing identity", desc: "Review, edit and approve your summary.", optional: false },
];

export default function Onboarding() {
  const prof = useRow<Record<string, unknown>>("profiles");
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prof.row) {
      setStep(Math.min(Number(prof.row.onboarding_step ?? 0), STEPS.length - 1));
      setConsent(!!prof.row.consent_image_analysis);
    }
  }, [prof.row]);

  async function go(n: number) {
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      await prof.save({ onboarding_step: n });
    } catch {
      /* progress saving is best-effort */
    }
  }

  async function finish() {
    setFinishing(true);
    setError(null);
    try {
      await prof.save({ onboarding_completed: true, onboarding_step: STEPS.length - 1, consent_image_analysis: consent });
      window.location.href = "/dashboard";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not finish onboarding.");
      setFinishing(false);
    }
  }

  if (prof.loading) return <div className="p-10"><Spinner /></div>;
  const s = STEPS[step];
  const next = () => go(Math.min(step + 1, STEPS.length - 1));
  const skip = s.optional ? <Button type="button" variant="ghost" onClick={next}>Skip for now</Button> : null;

  return (
    <div className="jaali min-h-screen pb-20">
      <header className="container flex h-20 items-center justify-between">
        <Logo href="/dashboard" />
        <Button variant="ghost" onClick={() => (window.location.href = "/dashboard")}>Finish later</Button>
      </header>
      <div className="container grid max-w-5xl gap-8 md:grid-cols-[220px_1fr]">
        <ol className="flex gap-2 overflow-x-auto md:flex-col" aria-label="Onboarding steps">
          {STEPS.map((x, i) => (
            <li key={x.key}>
              <button
                onClick={() => go(i)}
                className={cn("flex w-full items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-left text-sm",
                  i === step ? "bg-brown-elegant text-ivory" : "text-charcoal-soft hover:bg-champagne-light")}
              >
                <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs", i < step ? "bg-emerald-600 text-white" : i === step ? "bg-ivory text-brown-elegant" : "bg-champagne-light")}>
                  {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                {x.title}
              </button>
            </li>
          ))}
        </ol>
        <Card className="animate-fadein">
          <CardHeader>
            <p className="text-xs uppercase tracking-widest text-brown-light">Step {step + 1} of {STEPS.length}{s.optional && " · optional"}</p>
            <CardTitle className="text-3xl">{s.title}</CardTitle>
            <CardDescription>{s.desc}</CardDescription>
          </CardHeader>
          <CardContent>
            {s.key === "personal" && <PersonalForm onSaved={next} submitLabel="Save & continue" />}
            {s.key === "styles" && <StylesForm onSaved={next} submitLabel="Save & continue" />}
            {s.key === "coverage" && <CoverageForm onSaved={next} submitLabel="Save & continue" />}
            {s.key === "body" && <BodyForm onSaved={next} submitLabel="Save & continue" extra={skip} />}
            {s.key === "beauty" && <BeautyForm onSaved={next} submitLabel="Save & continue" extra={skip} />}
            {s.key === "fashion" && <FashionForm onSaved={next} submitLabel="Save & continue" extra={skip} />}
            {s.key === "summary" && (
              <div className="space-y-6">
                <SummaryEditor />
                <div className="rounded-xl border border-champagne bg-ivory p-4">
                  <label className="flex items-start gap-3 text-sm">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brown-elegant" />
                    <span>
                      <strong>Allow AI image analysis.</strong> When I upload wardrobe or selfie photos, they may be sent securely to the AI
                      provider to identify garments and colours. Photos stay private to me. I can turn this off any time in Settings.
                    </span>
                  </label>
                </div>
                {error && <Alert tone="error">{error}</Alert>}
                <Button size="lg" onClick={finish} loading={finishing}>Finish & go to my dashboard</Button>
              </div>
            )}
            {step > 0 && (
              <button className="mt-6 text-sm text-charcoal-soft underline" onClick={() => go(step - 1)}>← Back</button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
