import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      colors: {
        canvas: "#f6f7fb",
        ink: "#0f172a",
        surface: "#ffffff",
        border: {
          DEFAULT: "#e6e8ef",
          strong: "#d4d7e3",
        },
        brand: {
          50: "#f0f1ff",
          100: "#e3e5ff",
          200: "#c9ccff",
          300: "#a5a8ff",
          400: "#8285f7",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#372fa3",
          900: "#2d2882",
        },
        success: { 50: "#ecfdf5", 500: "#10b981", 700: "#047857" },
        warning: { 50: "#fffbeb", 500: "#f59e0b", 700: "#b45309" },
        danger: { 50: "#fef2f2", 500: "#ef4444", 700: "#b91c1c" },
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)",
        popover: "0 8px 24px -4px rgb(15 23 42 / 0.12), 0 2px 8px -2px rgb(15 23 42 / 0.08)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
    },
  },
  plugins: [],
};

export default config;
