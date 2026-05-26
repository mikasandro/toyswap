import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        coral: "#FF6B6B",
        mint: "#4ECDC4",
        sunshine: "#FFE66D",
        eco: "#95E1A3",
        deep: "#2D3436",
        cloud: "#F7F9FC",
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-nunito)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        soft: "0 8px 32px rgba(45, 52, 54, 0.08)",
        card: "0 4px 24px rgba(45, 52, 54, 0.06)",
      },
    },
  },
  plugins: [],
};
export default config;
