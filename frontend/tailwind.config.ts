import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.25rem", screens: { "2xl": "1280px" } },
    extend: {
      colors: {
        ivory: { DEFAULT: "#FBF7F0", deep: "#F4EDE1" },
        champagne: { DEFAULT: "#E8D3B0", light: "#F3E7D2", dark: "#C9AE84" },
        rose: { muted: "#B88A8E", soft: "#E9D3D2", deep: "#8E5F64" },
        beige: { soft: "#EFE4D3" },
        charcoal: { DEFAULT: "#2E2B2A", soft: "#54504D" },
        brown: { elegant: "#6B4B3A", light: "#94715D" },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: { soft: "0 6px 30px -12px rgba(107, 75, 58, 0.25)" },
      keyframes: { fadein: { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } } },
      animation: { fadein: "fadein .35s ease-out both" },
    },
  },
  plugins: [],
} satisfies Config;
