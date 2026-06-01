import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#ff4d00", 500: "#ff4d00", 600: "#e54500" },
      },
      fontFamily: {
        display: ['"JetBrains Mono"', "ui-monospace", "monospace"],
        sans: ['"JetBrains Mono"', "ui-monospace", "monospace"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      borderRadius: { none: "0", DEFAULT: "0", md: "0", lg: "0", xl: "0", "2xl": "0" },
    },
  },
  plugins: [],
} satisfies Config;
