"use client";
import { useState, useEffect } from "react";
import { formatMet, formatUtcDoyClock, formatUtcFromMet } from "@/lib/met";
import { useMetContext } from "@/context/MetContext";

type MetClockSize = "large" | "medium" | "small";

interface MetClockProps {
  metMs: number;
  size?: MetClockSize;
  /** If true, shows "T+" prefix; if false shows "MET " prefix */
  showTPlus?: boolean;
  /** Top bar: UTC (DOY) + MET stacked; no MET/UTC toggle */
  layout?: "default" | "dual";
  className?: string;
}

const SIZE_STYLES: Record<MetClockSize, React.CSSProperties> = {
  large: {
    fontSize: "2rem",
    fontWeight: 700,
    letterSpacing: "0.06em",
    lineHeight: 1,
  },
  medium: {
    fontSize: "1.1rem",
    fontWeight: 700,
    letterSpacing: "0.05em",
    lineHeight: 1,
  },
  small: {
    fontSize: "0.75rem",
    fontWeight: 600,
    letterSpacing: "0.04em",
    lineHeight: 1,
  },
};

const LABEL_STYLES: Record<MetClockSize, React.CSSProperties> = {
  large: { fontSize: "0.6rem" },
  medium: { fontSize: "0.55rem" },
  small: { fontSize: "0.5rem" },
};

const DUAL_ROW: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "baseline",
  gap: "0.75em",
  fontSize: 11,
  fontWeight: 600,
  lineHeight: 1.05,
  fontVariantNumeric: "tabular-nums",
};

const DUAL_LABEL: React.CSSProperties = {
  fontSize: 8,
  fontWeight: 700,
  color: "var(--text-dim)",
  letterSpacing: "0.06em",
  width: "1.6em",
  flexShrink: 0,
};

export function MetClock({
  metMs,
  size = "medium",
  showTPlus = false,
  layout = "default",
  className = "",
}: MetClockProps) {
  // Avoid hydration mismatch: render placeholder on server, real time on client
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { timeFormat, setTimeFormat } = useMetContext();
  const isUtc = timeFormat === "UTC";

  const isNegative = metMs < 0;

  if (layout === "dual") {
    const utcStr = mounted ? formatUtcDoyClock(metMs) : "---/--:--:--";
    const metStr = mounted ? formatMet(metMs) : "---/--:--:--";
    return (
      <div
        className={`tabular-nums ${className}`}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.5em",
          justifyContent: "center",
          fontFamily: "inherit",
          color: isNegative ? "var(--accent-yellow)" : "var(--accent-cyan)",
        }}
        role="group"
        aria-label="UTC and mission elapsed time"
      >
        <div style={DUAL_ROW}>
          <span style={DUAL_LABEL}>UTC</span>
          <span>{utcStr}</span>
        </div>
        <div style={DUAL_ROW}>
          <span style={DUAL_LABEL}>MET</span>
          <span>{metStr}</span>
        </div>
      </div>
    );
  }

  const formatted = mounted
    ? (isUtc ? formatUtcFromMet(metMs) : formatMet(metMs))
    : (isUtc ? "----------" : "---/--:--:--");
  const prefix = isUtc ? "UTC " : showTPlus ? "T+ " : "MET ";

  return (
    <span
      className={`tabular-nums ${className}`}
      style={{
        ...SIZE_STYLES[size],
        color: isNegative ? "var(--accent-yellow)" : "var(--accent-cyan)",
        fontFamily: "inherit",
        display: "inline-flex",
        alignItems: "baseline",
        gap: "0.25em",
        cursor: "pointer",
      }}
      onClick={() => setTimeFormat(isUtc ? "MET" : "UTC")}
      title="Click to toggle MET/UTC"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setTimeFormat(isUtc ? "MET" : "UTC");
        }
      }}
    >
      <span style={{ ...LABEL_STYLES[size], color: "var(--text-dim)", fontWeight: 400 }}>
        {prefix}
      </span>
      {formatted}
    </span>
  );
}
