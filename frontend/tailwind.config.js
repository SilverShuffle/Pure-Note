// Colors are CSS variables (see globals.css) so one class works in light AND dark mode.
// `<alpha-value>` keeps opacity modifiers working, e.g. bg-brand/10.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import("tailwindcss").Config} */
const config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        page: token("page"), // app background
        surface: token("surface"), // cards, panels, dialogs
        tonal: token("tonal"), // search bar, chips, hover fills
        line: token("line"), // borders and dividers
        ink: { DEFAULT: token("ink"), soft: token("ink-soft") },
        brand: {
          DEFAULT: token("brand"),
          hover: token("brand-hover"),
          on: token("on-brand"),
          tonal: token("brand-tonal"),
          "on-tonal": token("on-brand-tonal"),
        },
        danger: { DEFAULT: token("danger"), tonal: token("danger-tonal") },
        success: token("success"),
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        g1: "0 1px 2px rgb(0 0 0 / 0.06), 0 2px 8px rgb(0 0 0 / 0.04)",
        g2: "0 4px 12px rgb(0 0 0 / 0.07), 0 12px 32px rgb(0 0 0 / 0.07)",
        g3: "0 12px 32px rgb(0 0 0 / 0.14), 0 32px 64px rgb(0 0 0 / 0.12)",
      },
      keyframes: {
        pop: {
          from: { opacity: "0", transform: "scale(0.96)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        fade: { from: { opacity: "0" }, to: { opacity: "1" } },
      },
      animation: {
        pop: "pop 160ms cubic-bezier(0.2, 0, 0, 1)",
        fade: "fade 160ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
