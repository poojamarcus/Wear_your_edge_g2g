import { Logo } from "./logo";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="jaali flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-fadein rounded-3xl border border-champagne bg-ivory/95 p-8 shadow-soft">
        <Logo className="mb-6" />
        <h1 className="text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-charcoal-soft">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
