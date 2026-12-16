// Detects whether the app has been connected to a real Supabase project.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").trim().replace(/\/+$/, "");

export function isSupabaseConfigured(url = SUPABASE_URL, key = SUPABASE_ANON_KEY): boolean {
  return (
    /^https?:\/\/.+/.test(url) &&
    !/placeholder|your-project/i.test(url) &&
    key.length > 20 &&
    !/placeholder|your-anon/i.test(key)
  );
}

/** Turn Supabase / network errors into plain, friendly language. */
export function friendlyAuthError(message: string | undefined | null): string {
  const m = (message ?? "").toLowerCase();
  if (!m) return "Something went wrong. Please try again.";
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed") || m.includes("fetch"))
    return "We couldn’t reach the sign-in service. Please check your internet connection and try again.";
  if (m.includes("invalid login credentials")) return "That email and password don’t match. Please check them, or reset your password.";
  if (m.includes("email not confirmed")) return "Please verify your email first — open the link we sent to your inbox (check spam too).";
  if (m.includes("user already registered") || m.includes("already been registered"))
    return "An account with this email already exists. Try logging in instead, or reset your password.";
  if (m.includes("password should be at least") || m.includes("weak password")) return "Please choose a stronger password — at least 8 characters.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("invalid email") || m.includes("unable to validate email")) return "Please enter a valid email address.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "New sign-ups are currently turned off for this app.";
  return message ?? "Something went wrong. Please try again.";
}
