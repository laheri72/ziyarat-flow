import type { ReactNode } from "react";

type Variant = "primary" | "secondary" | "quiet";
type Size = "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-marble hover:bg-[#0c2520] active:bg-[#081a16] disabled:bg-ink-3",
  secondary:
    "bg-surface text-ink border border-line-strong hover:border-ink hover:bg-white active:bg-marble disabled:text-ink-3",
  quiet: "text-ink hover:bg-ink/6 active:bg-ink/10 disabled:text-ink-3",
};

const SIZES: Record<Size, string> = {
  md: "min-h-12 px-5 text-base gap-2",
  lg: "min-h-14 px-7 text-lg gap-2.5",
};

export function buttonStyles(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `inline-flex items-center justify-center rounded-control font-semibold transition-colors duration-150 select-none disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

type OctagonTone = "start" | "stop" | "nearby" | "included";

const TONES: Record<OctagonTone, { fill: string; stroke: string; text: string }> = {
  start: { fill: "var(--color-ink)", stroke: "var(--color-ink)", text: "var(--color-marble)" },
  stop: { fill: "var(--color-zari)", stroke: "var(--color-zari-deep)", text: "#fff" },
  nearby: { fill: "#fff", stroke: "var(--color-zari)", text: "var(--color-zari-deep)" },
  included: { fill: "var(--color-zari-wash)", stroke: "var(--color-zari-deep)", text: "var(--color-zari-deep)" },
};

// The logo's octagon, reused as the mark for every stop on the journey.
export function Octagon({ tone = "stop", label, size = 32 }: { tone?: OctagonTone; label?: ReactNode; size?: number }) {
  const t = TONES[tone];
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 32 32" width={size} height={size} className="absolute inset-0">
        <path
          d="M10.62 3h10.76L29 10.62v10.76L21.38 29H10.62L3 21.38V10.62z"
          style={{ fill: t.fill, stroke: t.stroke }}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </svg>
      {label !== undefined && (
        <span className="relative text-[0.8125rem] font-bold tabular leading-none" style={{ color: t.text }}>
          {label}
        </span>
      )}
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "alert"; children: ReactNode }) {
  const styles = tone === "alert" ? "bg-alert-wash text-alert border-alert/25" : "bg-estimate-wash text-estimate border-estimate/20";
  return (
    <div role={tone === "alert" ? "alert" : "status"} className={`rounded-control border px-4 py-3 text-base ${styles}`}>
      {children}
    </div>
  );
}
