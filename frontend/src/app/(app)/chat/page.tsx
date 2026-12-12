"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Brain, Plus, Send } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { LookCard } from "@/components/look-card";
import { Alert, Button, Card, Spinner, Textarea } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useUser } from "@/lib/hooks";
import { supabase } from "@/lib/supabase/client";
import type { Look } from "@/lib/types";
import { cn } from "@/lib/utils";

type Msg = { id?: string; role: "user" | "assistant"; content: string; looks?: Look[] | null };
type Session = { id: string; title: string; created_at: string };
type ChatRes = { session_id: string; reply: string; looks: Look[]; memory: { statement: string; status: string }[] };

const STARTERS = [
  "What should I wear to college tomorrow?", "Suggest a modest birthday outfit.", "Suggest a traditional temple outfit.",
  "Can I create an outfit using only my wardrobe?", "What footwear matches my salwar suit?", "Which saree colour suits my preferences?",
];

export default function ChatPage() {
  const { user } = useUser();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sid, setSid] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [memNote, setMemNote] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadSessions = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase().from("chat_sessions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30);
    setSessions((data as Session[]) ?? []);
  }, [user]);
  useEffect(() => { loadSessions(); }, [loadSessions]);

  async function open(id: string) {
    setSid(id); setErr(null); setMemNote(null);
    const { data } = await supabase().from("chat_messages").select("id,role,content,looks").eq("session_id", id).order("created_at");
    setMsgs((data as Msg[]) ?? []);
  }
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, sending]);

  async function send(m?: string) {
    const message = (m ?? text).trim();
    if (!message || sending) return;
    setText(""); setErr(null); setMemNote(null);
    setMsgs((x) => [...x, { role: "user", content: message }]);
    setSending(true);
    try {
      const r = await api<ChatRes>("/api/chat", { message, session_id: sid });
      setMsgs((x) => [...x, { role: "assistant", content: r.reply, looks: r.looks }]);
      if (!sid) { setSid(r.session_id); loadSessions(); }
      if (r.memory.length) {
        const active = r.memory.filter((x) => x.status === "active").length;
        const pending = r.memory.length - active;
        setMemNote([active && `Remembered ${active} preference${active > 1 ? "s" : ""}`, pending && `${pending} to review`].filter(Boolean).join(" · "));
      }
    } catch (e) {
      setErr(errorText(e));
      setMsgs((x) => x.slice(0, -1));
      setText(message);
    } finally { setSending(false); }
  }

  return (
    <>
      <PageHeader title="Stylist Chat" subtitle="Ask anything. Your stylist already knows your profile, dressing standards and wardrobe." />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-2">
          <Button variant="outline" className="w-full" onClick={() => { setSid(null); setMsgs([]); }}><Plus className="h-4 w-4" /> New conversation</Button>
          <ul className="max-h-[60vh] space-y-1 overflow-y-auto">
            {sessions.map((s) => (
              <li key={s.id}>
                <button onClick={() => open(s.id)} className={cn("w-full truncate rounded-xl px-3 py-2 text-left text-sm", s.id === sid ? "bg-champagne-light" : "hover:bg-champagne-light/60")}>{s.title}</button>
              </li>
            ))}
          </ul>
        </aside>
        <Card className="flex min-h-[70vh] flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {msgs.length === 0 && (
              <div className="py-8 text-center">
                <p className="font-serif text-2xl">How can I style you today?</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-champagne-dark/50 px-3 py-1.5 text-sm hover:bg-champagne-light">{s}</button>)}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={m.id ?? i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[92%] space-y-3", m.role === "user" ? "rounded-2xl rounded-br-sm bg-brown-elegant px-4 py-2.5 text-ivory" : "")}>
                  {m.role === "user" ? <p className="whitespace-pre-wrap text-sm">{m.content}</p> : (
                    <div className="prose-chat rounded-2xl rounded-bl-sm bg-ivory-deep px-4 py-3 text-sm"><ReactMarkdown>{m.content}</ReactMarkdown></div>
                  )}
                  {m.looks && m.looks.length > 0 && (
                    <div className="grid gap-4 md:grid-cols-2">{m.looks.map((l, j) => <LookCard key={j} look={l} index={j} compact />)}</div>
                  )}
                </div>
              </div>
            ))}
            {sending && <Spinner label="Your stylist is thinking…" />}
            <div ref={endRef} />
          </div>
          <div className="space-y-2 border-t border-champagne p-4">
            {memNote && <p className="flex items-center gap-1 text-xs text-emerald-700"><Brain className="h-3.5 w-3.5" /> {memNote} — <Link href="/memory" className="underline">view Fashion Memory</Link></p>}
            {err && <Alert tone="error">{err}</Alert>}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <Textarea rows={1} className="min-h-[44px] flex-1 resize-none" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="e.g. Style my black kurti for office"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
              <Button type="submit" size="icon" className="h-11 w-11" aria-label="Send" disabled={!text.trim() || sending}><Send className="h-4 w-4" /></Button>
            </form>
          </div>
        </Card>
      </div>
    </>
  );
}
