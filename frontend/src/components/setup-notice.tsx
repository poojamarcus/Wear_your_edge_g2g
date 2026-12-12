import Link from "next/link";
import { Settings2 } from "lucide-react";

/** Shown on auth screens while the app isn't connected to Supabase yet. */
export function SetupNotice() {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="flex items-center gap-2 font-semibold"><Settings2 className="h-4 w-4" /> One-time setup needed</p>
      <p className="mt-1">
        Sign-in isn’t connected yet — the app still has placeholder settings. Connect a free Supabase project and
        accounts will work.
      </p>
      <Link href="/setup" className="mt-3 inline-block font-medium text-brown-elegant underline">Show me how (takes ~5 minutes) →</Link>
    </div>
  );
}
