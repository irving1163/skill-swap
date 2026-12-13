import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#EEF2F8", 100: "#D9E1EE", 200: "#B3C2DC", 300: "#8299C2",
          400: "#4F6B9F", 500: "#2D4A7E", 600: "#1D3763", 700: "#142A4E",
          800: "#0D1E3B", 900: "#08142A", 950: "#050C1C",
        },
        mint: {
          50: "#E8FBF5", 100: "#C6F5E6", 200: "#8EEBCF", 300: "#52DDB5",
          400: "#1FC99A", 500: "#0EAD83", 600: "#078A69", 700: "#086E55",
          800: "#0A5745", 900: "#0A483A",
        },
        coral: { 400: "#FF8A6B", 500: "#F96A47" },
        sun: { 300: "#FFD877", 400: "#FFC94A" },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ['"Inter Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: { "4xl": "2rem" },
      boxShadow: {
        card: "0 1px 2px rgba(8,20,42,.04), 0 8px 24px -12px rgba(8,20,42,.12)",
        lift: "0 2px 4px rgba(8,20,42,.05), 0 20px 40px -16px rgba(8,20,42,.25)",
      },
      keyframes: {
        "fade-up": { "0%": { opacity: "0", transform: "translateY(12px)" }, "100%": { opacity: "1", transform: "none" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
        "spin-slow": { to: { transform: "rotate(360deg)" } },
      },
      animation: {
        "fade-up": "fade-up .5s ease-out both",
        float: "float 6s ease-in-out infinite",
        "spin-slow": "spin-slow 40s linear infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
