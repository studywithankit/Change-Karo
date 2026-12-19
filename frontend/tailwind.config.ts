import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#E63946",
          hover: "#C92D3A",
          soft: "#FDECEE",
        },
        surface: "#F7F7F8",
        ink: "#242424",
        muted: "#737373",
        line: "#E8E8E8",
        success: "#16A36A",
        danger: "#DC3545",
        night: {
          bg: "#0F1115",
          panel: "#191B20",
          elevated: "#22252C",
          border: "#30343C",
          text: "#F3F4F6",
          muted: "#9CA3AF",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.05)",
        lift: "0 12px 32px rgba(230,57,70,0.14)",
      },
      borderRadius: {
        xl: "14px",
        "2xl": "20px",
      },
    },
  },
  plugins: [],
};

export default config;
