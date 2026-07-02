/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "rgba(var(--background), <alpha-value>)",
        foreground: "rgba(var(--foreground), <alpha-value>)",
        primary: {
          DEFAULT: "#EC4899", // Premium Pink
          dark: "#DB2777"
        },
        accent: {
          DEFAULT: "#8B5CF6", // Violet
          dark: "#7C3AED"
        },
        card: "rgba(var(--card), <alpha-value>)",
        border: "rgba(var(--border), <alpha-value>)",
        navy: {
          800: "#1E293B",
          900: "#0F172A",
          950: "#020617"
        }
      },
      fontFamily: {
        sans: ["Outfit", "Inter", "sans-serif"],
      },
      boxShadow: {
        glass: "0 8px 32px 0 rgba(0, 0, 0, 0.37)",
        "glass-sm": "0 4px 16px 0 rgba(0, 0, 0, 0.2)",
      },
      backdropBlur: {
        glass: "12px",
      }
    },
  },
  plugins: [],
}
