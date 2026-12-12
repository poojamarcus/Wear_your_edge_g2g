import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CM_PER_IN = 2.54;
export function toDisplay(cm: number | null | undefined, units: string): string {
  if (cm === null || cm === undefined) return "";
  return units === "in" ? (Number(cm) / CM_PER_IN).toFixed(1) : String(cm);
}
export function toCm(value: string, units: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round((units === "in" ? n * CM_PER_IN : n) * 10) / 10;
}

export function mondayOf(d = new Date()): string {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  return x.toISOString().slice(0, 10);
}
