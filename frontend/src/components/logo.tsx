import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2", className)} aria-label="Wear_Your_Edge_g2g home">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="#6B4B3A" />
        {/* paisley-inspired mark */}
        <path d="M16 7c5 0 8 4 8 8.5S20.5 24 16 24c-3 0-5-2-5-4.5 0-2 1.5-3.5 3.5-3.5 1.4 0 2.5 1 2.5 2.3" fill="none" stroke="#E8D3B0" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="16.5" cy="12" r="1.4" fill="#E9D3D2" />
      </svg>
      <span className="font-serif text-xl font-semibold tracking-tight text-charcoal">
        Wear_Your_Edge<span className="text-rose-muted">_g2g</span>
      </span>
    </Link>
  );
}
