// Shared (server-safe) style variants.
import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-muted focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-charcoal text-ivory hover:bg-brown-elegant",
        accent: "bg-brown-elegant text-ivory hover:bg-charcoal",
        outline: "border border-champagne-dark/60 bg-transparent text-charcoal hover:bg-champagne-light",
        ghost: "text-charcoal hover:bg-champagne-light",
        soft: "bg-champagne-light text-charcoal hover:bg-champagne",
        danger: "bg-red-700 text-white hover:bg-red-800",
      },
      size: { default: "h-10 px-5", sm: "h-8 px-3 text-xs", lg: "h-12 px-7 text-base", icon: "h-9 w-9" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
