"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Circle, Copy, Loader2, RefreshCw, XCircle } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button, Card, CardContent } from "@/components/ui";
import { API_URL, SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/config";
import { cn } from "@/lib/utils";

type Status = "checking" | "ok" | "fail" | "skipped";
type Check = { status: Status; detail?: string };

async function timed(url: string, init?: RequestInit, ms = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

function Copyable({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-2 flex items-start gap-2 rounded-lg bg-charcoal p-3 font-mono text-xs text-ivory">
      <pre className="flex-1 whitespace-pre-wrap break-all">{text}</pre>
      <button type="button" onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }} className="shrink-0 rounded p-1 hover:bg-white/10" aria-label="Copy">
        {done ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}

function Step({ n, title, check, children }: { n: number; title: string; check: Check; children: React.ReactNode }) {
  const Icon = check.status === "ok" ? CheckCircle2 : check.status === "fail" ? XCircle : check.status === "checking" ? Loader2 : Circle;
  return (
    <Card className={cn(check.status === "ok" && "border-emerald-200")}>
      <CardContent className="pt-5">
        <div className="flex items-start gap-3">
          <Icon className={cn("mt-1 h-6 w-6 shrink-0", check.status === "ok" ? "text-emerald-600" : check.status === "fail" ? "text-red-600" : "text-champagne-dark", check.status === "checking" && "animate-spin")} />
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-widest text-brown-light">Step {n}</p>
            <h2 className="text-2xl">{title}</h2>
            {check.detail && <p className={cn("mt-1 text-sm", check.status === "ok" ? "text-emerald-700" : "text-red-700")}>{check.detail}</p>}
            {check.status !== "ok" && <div className="mt-3 space-y-2 text-sm text-charcoal">{children}</div>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SetupPage() {
  const configured = isSupabaseConfigured();
  const [keys, setKeys] = useState<Check>({ status: "checking" });
  const [reach, setReach] = useState<Check>({ status: "checking" });
  const [db, setDb] = useState<Check>({ status: "checking" });
  const [api, setApi] = useState<Check>({ status: "checking" });
  const [ai, setAi] = useState<Check>({ status: "checking" });

  const run = useCallback(async () => {
    [setKeys, setReach, setDb, setApi, setAi].forEach((s) => s({ status: "checking" }));
    if (!configured) {
      setKeys({ status: "fail", detail: "frontend/.env.local still has placeholder values." });
      setReach({ status: "skipped" });
      setDb({ status: "skipped" });
    } else {
      setKeys({ status: "ok", detail: "Supabase URL and key are filled in." });
      const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
      try {
        const r = await timed(`${SUPABASE_URL}/auth/v1/health`, { headers });
        setReach(r.ok ? { status: "ok", detail: "Connected to your Supabase project." } : { status: "fail", detail: `Supabase answered with an error (${r.status}). Check that the anon key belongs to this project.` });
      } catch {
        setReach({ status: "fail", detail: "Couldn’t reach that Supabase URL. Check it’s copied exactly and that you’re online." });
      }
      try {
        const r = await timed(`${SUPABASE_URL}/rest/v1/occasions?select=slug&limit=1`, { headers });
        if (r.ok) {
          const rows = await r.json();
          setDb(rows.length ? { status: "ok", detail: "Database tables and occasion data are in place." } : { status: "fail", detail: "Tables exist, but the occasion data is missing — run seed.sql." });
        } else {
          setDb({ status: "fail", detail: "The app’s tables weren’t found — run the two SQL files below." });
        }
      } catch {
        setDb({ status: "fail", detail: "Couldn’t check the database." });
      }
    }
    try {
      const r = await timed(`${API_URL}/api/health`);
      const h = await r.json();
      setApi({ status: "ok", detail: "The styling server is running." });
      setAi(h.ai_provider ? { status: "ok", detail: `AI is connected (${h.ai_provider}).` } : { status: "fail", detail: "The styling server has no AI key yet." });
    } catch {
      setApi({ status: "fail", detail: `The styling server isn’t running at ${API_URL}.` });
      setAi({ status: "skipped" });
    }
  }, [configured]);

  useEffect(() => { run(); }, [run]);

  const allOk = [keys, reach, db, api, ai].every((c) => c.status === "ok");
  const accountsOk = [keys, reach, db].every((c) => c.status === "ok");

  return (
    <div className="jaali min-h-screen pb-16">
      <header className="container flex h-20 items-center justify-between">
        <Logo />
        <Button variant="outline" onClick={run}><RefreshCw className="h-4 w-4" /> Check again</Button>
      </header>
      <div className="container max-w-3xl space-y-5">
        <div>
          <h1 className="text-4xl">Set up Wear_Your_Edge_g2g</h1>
          <p className="mt-1 text-charcoal-soft">A one-time setup. Each step is checked live — green means done.</p>
        </div>
        {allOk && <Card className="border-emerald-300 bg-emerald-50 p-5 text-emerald-900">Everything is connected! <Link href="/signup" className="font-semibold underline">Create your account →</Link></Card>}
        {!allOk && accountsOk && <Card className="border-emerald-200 bg-emerald-50 p-5 text-emerald-900">Sign-up and login are ready. <Link href="/signup" className="font-semibold underline">Create your account →</Link> (AI features need steps 4–5.)</Card>}

        <Step n={1} title="Create a free Supabase project and add its keys" check={keys}>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Go to <a className="underline" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com/dashboard</a>, sign in (GitHub works) and click <strong>New project</strong>. Pick any name and a region near you (e.g. Mumbai).</li>
            <li>When it’s ready, open <strong>Project Settings → API</strong> (or the <strong>Connect</strong> button).</li>
            <li>Open the file <code className="rounded bg-champagne-light px-1">frontend\.env.local</code> in VS Code and replace the two placeholder lines with your <strong>Project URL</strong> and <strong>anon public</strong> key:</li>
          </ol>
          <Copyable text={"NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co\nNEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi..."} />
          <p>Save the file, then <strong>stop and restart</strong> the site (Ctrl + C in the terminal, then <code className="rounded bg-champagne-light px-1">npm run dev</code>) and click <strong>Check again</strong>.</p>
        </Step>

        <Step n={2} title="Supabase is reachable" check={reach}>
          <p>Double-check the Project URL (it ends in <code>.supabase.co</code>) and that the key is the <strong>anon public</strong> one from the same project.</p>
        </Step>

        <Step n={3} title="Create the app’s database" check={db}>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>In Supabase, open <strong>SQL Editor → New query</strong>.</li>
            <li>Open <code className="rounded bg-champagne-light px-1">supabase\migrations\0001_init.sql</code> in VS Code, copy everything, paste it in and click <strong>Run</strong>.</li>
            <li>Do the same with <code className="rounded bg-champagne-light px-1">supabase\seed.sql</code>.</li>
            <li>In <strong>Authentication → URL Configuration</strong>, set Site URL to <code>http://localhost:3000</code> and add <code>http://localhost:3000/auth/callback</code> to Redirect URLs.</li>
          </ol>
        </Step>

        <Step n={4} title="Start the styling server" check={api}>
          <p>Open a <strong>second</strong> terminal in VS Code (Terminal → New Terminal) and run:</p>
          <Copyable text={"cd backend\ncopy .env.example .env\n.venv\\Scripts\\python -m uvicorn app.main:app --port 8000"} />
          <p>Before starting, put the same Supabase URL and anon key into <code className="rounded bg-champagne-light px-1">backend\.env</code>. Keep this terminal open while you use the app.</p>
        </Step>

        <Step n={5} title="Connect the AI stylist" check={ai}>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Get a free Gemini key at <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>.</li>
            <li>Put it in <code className="rounded bg-champagne-light px-1">backend\.env</code> as <code>GEMINI_API_KEY=...</code></li>
            <li>Restart the styling server (Ctrl + C, then run the uvicorn line again).</li>
          </ol>
        </Step>
      </div>
    </div>
  );
}
