import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: {
        sm: "640px",
        md: "768px",
        lg: "1024px",
        xl: "1280px",
        "2xl": "1400px",
      },
    },
    extend: {
      // The planner's larger reading sizes apply only inside .planner-root, which defines these variables.
      fontSize: {
        sm: ["var(--fs-sm, 0.875rem)", { lineHeight: "var(--lh-sm, 1.25rem)" }],
        base: ["var(--fs-base, 1rem)", { lineHeight: "var(--lh-base, 1.5rem)" }],
        lg: ["var(--fs-lg, 1.125rem)", { lineHeight: "var(--lh-lg, 1.75rem)" }],
        xl: ["var(--fs-xl, 1.25rem)", { lineHeight: "var(--lh-xl, 1.75rem)" }],
        "2xl": ["var(--fs-2xl, 1.5rem)", { lineHeight: "var(--lh-2xl, 2rem)" }],
        "3xl": ["var(--fs-3xl, 1.875rem)", { lineHeight: "var(--lh-3xl, 2.25rem)" }],
        "4xl": ["var(--fs-4xl, 2.25rem)", { lineHeight: "var(--lh-4xl, 2.5rem)" }],
      },
      fontFamily: {
        // The planner (src/planner) sets --planner-sans / --planner-serif on its own root; elsewhere these are unchanged.
        sans: ["var(--planner-sans, Inter)", "system-ui", "sans-serif"],
        serif: ["var(--planner-serif, Amiri)", "Georgia", "serif"],
        kufi: ["var(--planner-kufi, Amiri)", "sans-serif"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        header: {
          DEFAULT: "hsl(var(--header-bg))",
        },
        marble: "#f7f7f4",
        surface: "#ffffff",
        ink: { DEFAULT: "#12302a", 2: "#3d5650", 3: "#5e6e68" },
        line: { DEFAULT: "#dcdfd7", strong: "#b4bcb3" },
        zari: { DEFAULT: "#b08a3e", deep: "#8a6620", wash: "#f4ecdb" },
        estimate: { DEFAULT: "#3f4c8c", wash: "#e9ebf5" },
        alert: { DEFAULT: "#9f3a22", wash: "#f8e9e4" },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      // The route planner's palette (src/planner/planner.css).
      opacity: { 6: "0.06" },
      spacing: { 13: "3.25rem" },
      boxShadow: { lift: "0 1px 0 rgb(18 48 42 / 0.04), 0 12px 32px -12px rgb(18 48 42 / 0.18)" },
      borderRadius: {
        control: "0.875rem",
        panel: "1.375rem",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.3s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
