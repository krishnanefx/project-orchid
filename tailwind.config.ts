import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/(marketing)/**/*.{ts,tsx}",
    "./components/marketing/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Vanda Miss Joaquim, Singapore's national orchid: the lip's violet-magenta and its
        // darker spots (primary), rosy petals (soft surfaces), the gold-orange throat (secondary)
        // and the green stem (tertiary, for success states only). Material role names are kept
        // because the pages already use them.
        "primary": "#7d2a73",
        "on-primary": "#ffffff",
        "primary-container": "#a23e93",
        "on-primary-container": "#ffffff",
        "primary-fixed": "#f3dcec",
        "primary-fixed-dim": "#e6b9d8",
        "on-primary-fixed": "#3f0f3a",
        // The lip's darkest spots: display headings and the one dark band
        "primary-ink": "#3f0f3a",
        "on-primary-fixed-variant": "#5e1f56",
        "inverse-primary": "#e6a8d8",
        "surface-tint": "#7d2a73",
        "secondary": "#8a5200",
        "on-secondary": "#ffffff",
        "secondary-container": "#fde8bd",
        "on-secondary-container": "#4d2e00",
        "secondary-fixed": "#fde8bd",
        "secondary-fixed-dim": "#f2b84b",
        "on-secondary-fixed": "#2b1a00",
        "on-secondary-fixed-variant": "#6b4000",
        "tertiary": "#2f6b3c",
        "on-tertiary": "#ffffff",
        "tertiary-container": "#e2efdf",
        "on-tertiary-container": "#173a1f",
        "tertiary-fixed": "#e2efdf",
        "tertiary-fixed-dim": "#b9d6b2",
        "on-tertiary-fixed": "#0f2614",
        "on-tertiary-fixed-variant": "#245430",
        "background": "#fcf7f8",
        "surface": "#fcf7f8",
        "surface-bright": "#fcf7f8",
        "surface-dim": "#eadbe3",
        "surface-container-lowest": "#ffffff",
        "surface-container-low": "#f8eef2",
        "surface-container": "#f3e4ec",
        "surface-container-high": "#eedbe6",
        "surface-container-highest": "#e8d1df",
        "surface-variant": "#eedbe6",
        "on-background": "#2b1a2a",
        "on-surface": "#2b1a2a",
        "on-surface-variant": "#6b4f66",
        "outline": "#8f7489",
        "outline-variant": "#dcc6d4",
        "inverse-surface": "#3f0f3a",
        "inverse-on-surface": "#fcf7f8",
        "error": "#b3261e",
        "on-error": "#ffffff",
        "error-container": "#fbe4e1",
        "on-error-container": "#7a1410"
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem"
      },
      spacing: {
        "sidebar-width": "260px",
        "margin-mobile": "16px",
        "base": "8px",
        "gutter": "24px"
      },
      maxWidth: {
        "container-max": "1280px"
      },
      fontFamily: {
        // DM Sans, the UKSSC website's typeface
        display: ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        label: ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        "body-sm": ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        "body-md": ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        "body-lg": ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        "h1": ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        "h2": ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        "h3": ["var(--font-dm-sans)", "system-ui", "sans-serif"]
      },
      fontSize: {
        display: ["48px", { lineHeight: "1.2", fontWeight: "700" }],
        label: ["12px", { lineHeight: "1", letterSpacing: "0.02em", fontWeight: "600" }],
        h1: ["32px", { lineHeight: "1.3", fontWeight: "700" }],
        "body-sm": ["14px", { lineHeight: "1.5", fontWeight: "400" }],
        "body-lg": ["18px", { lineHeight: "1.6", fontWeight: "400" }],
        h3: ["20px", { lineHeight: "1.4", fontWeight: "600" }],
        h2: ["24px", { lineHeight: "1.3", fontWeight: "600" }],
        "body-md": ["16px", { lineHeight: "1.6", fontWeight: "400" }]
      }
    }
  },
  plugins: []
};

export default config;
