/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        app: {
          bg: "rgb(var(--nx-bg) / <alpha-value>)",
          surface: "rgb(var(--nx-surface) / <alpha-value>)",
          surfaceAlt: "rgb(var(--nx-surface-alt) / <alpha-value>)",
          panel: "rgb(var(--nx-panel) / <alpha-value>)",
          text: "rgb(var(--nx-text) / <alpha-value>)",
          secondary: "rgb(var(--nx-text-secondary) / <alpha-value>)",
          muted: "rgb(var(--nx-text-muted) / <alpha-value>)",
          border: "rgb(var(--nx-border) / <alpha-value>)",
        },
        nx: {
          blue: "rgb(var(--nx-accent) / <alpha-value>)",
          gain: "rgb(var(--nx-gain) / <alpha-value>)",
          loss: "rgb(var(--nx-loss) / <alpha-value>)",
          warning: "rgb(var(--nx-warning) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Inter"',
          "system-ui",
          "sans-serif",
        ],
        mono: ['"SF Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        "2xl": "16px",
        "3xl": "22px",
      },
      boxShadow: {
        subtle: "0 1px 2px rgba(0, 0, 0, 0.04)",
        card: "0 4px 20px rgba(0, 0, 0, 0.05)",
        sheet: "0 18px 48px rgba(0, 0, 0, 0.16)",
      },
    },
  },
  plugins: [],
};
