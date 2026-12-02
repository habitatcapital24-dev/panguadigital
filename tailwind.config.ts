import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1rem", screens: { "2xl": "1200px" } },
    extend: {
      colors: {
        institucional: { DEFAULT: "#166534", 50: "#f0fdf4", 100: "#dcfce7", 700: "#15803d", 800: "#166534", 900: "#14532d" },
        noche: { DEFAULT: "#0F172A", 700: "#334155", 600: "#475569" },
        niebla: "#F1F5F9",
        acento: "#22C55E",
      },
      borderRadius: { xl: "0.875rem", "2xl": "1.25rem" },
      boxShadow: { tarjeta: "0 1px 2px rgba(15,23,42,.06), 0 4px 16px -4px rgba(15,23,42,.08)" },
      keyframes: { "subir": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } } },
      animation: { subir: "subir .25s ease-out both" },
    },
  },
  plugins: [],
};
export default config;
