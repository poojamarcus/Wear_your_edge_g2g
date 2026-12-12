import Link from "next/link";
import {
  Brush, CalendarDays, Footprints, Heart, MessageCircle, Palette, Shirt, ShieldCheck, ShoppingBag, Sparkles, Wand2,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/variants";
import { isSupabaseConfigured } from "@/lib/config";

const SWATCHES = [
  { name: "Kanjeevaram maroon", hex: "#7B1E2B", fabric: "Silk saree" },
  { name: "Haldi yellow", hex: "#E9B52A", fabric: "Cotton kurti" },
  { name: "Peacock teal", hex: "#016A6D", fabric: "Chanderi dupatta" },
  { name: "Ivory chikankari", hex: "#F3EAD8", fabric: "Lucknowi set" },
];

const FEATURES = [
  { icon: Heart, title: "My Dressing Identity", text: "Tell us your coverage, sleeve, neckline, length and fit standards. Every suggestion respects them — always." },
  { icon: Shirt, title: "Digital wardrobe", text: "Photograph what you own. AI identifies category, colour, pattern and design; you confirm or correct." },
  { icon: Wand2, title: "AI fashion designer", text: "Pick an occasion and get three complete looks — outfit, footwear, jewellery, makeup and hairstyle." },
  { icon: Brush, title: "Makeup studio", text: "Shade guidance and palettes for your skin profile, with allergy and sensitive-skin care." },
  { icon: Footprints, title: "Footwear & accessories", text: "Juttis or block heels, jhumkas or studs — matched to the outfit and your comfort." },
  { icon: Sparkles, title: "One item, ten looks", text: "Re-style a single kurti or saree in up to ten ways using what you already own." },
  { icon: CalendarDays, title: "Weekly planner", text: "Seven days of outfits for college, office and family functions, without repeats." },
  { icon: Palette, title: "Personal colour studio", text: "Palettes for sarees, kurtis, dupattas, lipstick and jewellery. No skin tone ranked above another." },
  { icon: ShoppingBag, title: "Smart shopping", text: "Only what fills a real gap, with how many outfits it unlocks — never fabricated prices or links." },
  { icon: MessageCircle, title: "Stylist chat", text: "“What should I wear to the temple tomorrow?” — answered from your profile and wardrobe." },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="container flex h-20 items-center justify-between">
        <Logo />
        <nav className="flex items-center gap-2">
          {!isSupabaseConfigured() && (
            <Link href="/setup" className={buttonVariants({ variant: "soft", size: "sm" })}>Finish setup</Link>
          )}
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>Log in</Link>
          <Link href="/signup" className={buttonVariants()}>Get started</Link>
        </nav>
      </header>

      <section className="jaali relative overflow-hidden">
        <div className="container grid items-center gap-12 py-16 md:grid-cols-2 md:py-24">
          <div className="animate-fadein">
            <p className="mb-4 text-sm uppercase tracking-[0.25em] text-brown-light">Indian-first · AI stylist · Makeup artist</p>
            <h1 className="text-5xl font-semibold leading-[1.05] text-charcoal md:text-6xl">
              Discover your style.<br />
              <span className="italic text-brown-elegant">Define your edge.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-charcoal-soft">
              A personal fashion designer, stylist and makeup artist that first understands <em>you</em> — your dressing
              standards, comfort and wardrobe — and only then recommends.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className={buttonVariants({ size: "lg" })}>Create my style profile</Link>
              <Link href="#principle" className={buttonVariants({ size: "lg", variant: "outline" })}>How it works</Link>
            </div>
          </div>
          <div className="relative mx-auto h-[420px] w-full max-w-md" aria-hidden>
            {SWATCHES.map((s, i) => (
              <div
                key={s.name}
                className="absolute w-56 rounded-2xl border border-white/60 p-4 shadow-soft"
                style={{ background: s.hex, top: `${i * 22}%`, left: `${(i % 2) * 38}%`, transform: `rotate(${[-6, 4, -3, 5][i]}deg)` }}
              >
                <div className="h-28 rounded-xl bg-white/15 ring-1 ring-white/30" style={{ backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,.12) 0 6px, transparent 6px 14px)" }} />
                <p className={`mt-3 font-serif text-lg ${i === 3 ? "text-charcoal" : "text-ivory"}`}>{s.name}</p>
                <p className={`text-xs ${i === 3 ? "text-charcoal-soft" : "text-ivory/80"}`}>{s.fabric}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="principle" className="container py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm uppercase tracking-[0.25em] text-brown-light">Our principle</p>
          <h2 className="mt-3 text-4xl">Understand the woman first. Understand her dressing standards. Then recommend.</h2>
          <p className="mt-5 text-charcoal-soft">
            We never assume what you should wear from your religion, region, culture or appearance. Every boundary is chosen
            by you — and enforced by the app, not just suggested to the AI.
          </p>
        </div>
        <ol className="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-3">
          {[
            ["Share your dressing identity", "Styles, coverage, fit and comfort — all optional, all editable."],
            ["Build your wardrobe", "Upload photos; AI tags them; you stay in control of every detail."],
            ["Get complete looks", "Outfit, footwear, jewellery, makeup and hair — owned items first."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-champagne bg-white/70 p-6">
              <span className="font-serif text-4xl text-rose-muted">0{i + 1}</span>
              <h3 className="mt-2 text-xl">{t}</h3>
              <p className="mt-1 text-sm text-charcoal-soft">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-beige-soft/60 py-20">
        <div className="container">
          <h2 className="text-center text-4xl">Everything your personal stylist would do</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-champagne/70 bg-ivory p-6">
                <Icon className="h-6 w-6 text-brown-elegant" />
                <h3 className="mt-3 text-xl">{title}</h3>
                <p className="mt-1 text-sm text-charcoal-soft">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-20">
        <div className="grid items-center gap-8 rounded-3xl bg-charcoal p-10 text-ivory md:grid-cols-[1fr_auto]">
          <div>
            <ShieldCheck className="h-8 w-8 text-champagne" />
            <h2 className="mt-3 text-3xl">Private by design</h2>
            <p className="mt-2 max-w-2xl text-ivory/80">
              Your photos and measurements are stored privately and never shown to other users. Image analysis runs only with
              your consent, and you can export or permanently delete everything at any time.
            </p>
          </div>
          <Link href="/signup" className={buttonVariants({ variant: "soft", size: "lg" })}>Start for free</Link>
        </div>
      </section>

      <footer className="border-t border-champagne py-8">
        <div className="container flex flex-col items-center justify-between gap-3 text-sm text-charcoal-soft md:flex-row">
          <Logo />
          <p>Discover your style. Define your edge.</p>
        </div>
      </footer>
    </div>
  );
}
