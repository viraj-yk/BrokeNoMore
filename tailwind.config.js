/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        base: "#0F172A",
        "base-deep": "#0B1220",
        panel: "#1E293B",
        ink: "#F8FAFC",
        muted: "#94A3B8",
        primary: "#22C55E",
        gold: "#FACC15",
        coral: "#FB7185",
        line: "#334155",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        display: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "18px",
      },
      boxShadow: {
        card: "0 18px 40px -24px rgba(0,0,0,0.75)",
        glow: "0 0 0 1px rgba(34,197,94,0.25), 0 12px 40px -12px rgba(34,197,94,0.35)",
        "glow-gold": "0 0 0 1px rgba(250,204,21,0.25), 0 12px 40px -12px rgba(250,204,21,0.35)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-500px 0" },
          "100%": { backgroundPosition: "500px 0" },
        },
        floaty: {
          "0%,100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
        pulseSoft: {
          "0%,100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s linear infinite",
        floaty: "floaty 6s ease-in-out infinite",
        pulseSoft: "pulseSoft 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
