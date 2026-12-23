import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#050b1a", 900: "#0a1530", 800: "#0f2147", 700: "#16306b" },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,23,42,.04), 0 10px 30px -14px rgba(15,23,42,.18)",
        glow: "0 0 0 1px rgba(56,189,248,.25), 0 10px 40px -10px rgba(14,165,233,.45)",
      },
      keyframes: {
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
        ping2: { "0%": { transform: "scale(1)", opacity: ".6" }, "100%": { transform: "scale(2.6)", opacity: "0" } },
        fadeUp: { "0%": { opacity: "0", transform: "translateY(10px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        pop: { "0%": { opacity: "0", transform: "scale(.85)" }, "60%": { transform: "scale(1.04)" }, "100%": { opacity: "1", transform: "scale(1)" } },
        sheet: { "0%": { opacity: "0", transform: "translateY(40px) scale(.97)" }, "100%": { opacity: "1", transform: "none" } },
        wave: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        drift: { "0%,100%": { transform: "translate(0,0) scale(1)" }, "50%": { transform: "translate(40px,-30px) scale(1.15)" } },
        glow: { "0%,100%": { boxShadow: "0 0 0 0 rgba(56,189,248,.45)" }, "50%": { boxShadow: "0 0 0 10px rgba(56,189,248,0)" } },
        gradientShift: { "0%,100%": { backgroundPosition: "0% 50%" }, "50%": { backgroundPosition: "100% 50%" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        rise: { "0%": { opacity: "0", transform: "translateY(14px)" }, "100%": { opacity: "1", transform: "none" } },
        spinSlow: { "0%": { transform: "rotate(0deg)" }, "100%": { transform: "rotate(360deg)" } },
        dash: { "0%": { strokeDashoffset: "0" }, "100%": { strokeDashoffset: "-52" } },
        twinkle: { "0%,100%": { opacity: ".15" }, "50%": { opacity: "1" } },
        bubble: { "0%": { transform: "translateY(0) scale(.6)", opacity: "0" }, "20%": { opacity: ".7" }, "100%": { transform: "translateY(-220px) scale(1.1)", opacity: "0" } },
      },
      animation: {
        floaty: "floaty 6s ease-in-out infinite",
        ping2: "ping2 2s cubic-bezier(0,0,.2,1) infinite",
        fadeUp: "fadeUp .5s ease-out both",
        pop: "pop .45s cubic-bezier(.2,.9,.3,1.2) both",
        sheet: "sheet .6s cubic-bezier(.2,.8,.2,1) both",
        wave: "wave 14s linear infinite",
        "wave-slow": "wave 22s linear infinite",
        drift: "drift 16s ease-in-out infinite",
        glow: "glow 2.4s ease-out infinite",
        gradient: "gradientShift 8s ease infinite",
        "spin-slow": "spinSlow 120s linear infinite",
        dash: "dash 2.2s linear infinite",
        twinkle: "twinkle 4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
