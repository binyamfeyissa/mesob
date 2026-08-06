import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        mesob: {
          brand: "#2563EB", // Primary Blue
          success: "#10B981",
          warning: "#F59E0B",
          danger: "#F43F5E",
          bg: "#F4F7FE",
          surface: "#FFFFFF",
          textMain: "#111827",
          textMuted: "#64748B",
          border: "#E2E8F0",
        },
      },
      boxShadow: {
        soft: "0 4px 15px rgba(0, 0, 0, 0.03)",
      },
    },
  },
  plugins: [],
};

export default config;
