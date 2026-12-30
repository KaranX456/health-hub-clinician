import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ConfidenceTier } from "@/lib/db";

export type Tone = "danger" | "warn" | "ok" | "neutral" | "info";

const toneClass: Record<Tone, string> = {
  danger: "border-destructive/40 bg-destructive/10 text-destructive",
  warn: "border-warning/40 bg-warning/10 text-warning",
  ok: "border-success/40 bg-success/10 text-success",
  info: "border-teal/30 bg-teal-soft text-teal-soft-foreground",
  neutral: "border-border bg-muted text-muted-foreground",
};

export function ToneBadge({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn("font-medium", toneClass[tone], className)}>
      {children}
    </Badge>
  );
}

const TIER_LABEL: Record<ConfidenceTier, string> = {
  well_established: "Well established",
  moderate: "Moderate evidence",
  rare_contested: "Rare / contested",
};

export function TierBadge({ tier }: { tier: ConfidenceTier | null }) {
  if (!tier) return <ToneBadge tone="neutral">Unrated</ToneBadge>;
  const tone: Tone =
    tier === "well_established" ? "ok" : tier === "moderate" ? "warn" : "danger";
  return (
    <ToneBadge tone={tone} className="uppercase tracking-wide text-[11px]">
      {TIER_LABEL[tier] ?? tier}
    </ToneBadge>
  );
}

export function severityTone(value?: string | number | null): Tone {
  if (value == null) return "neutral";
  const raw = String(value).trim();
  if (!raw) return "neutral";

  const numeric = Number(raw);
  if (Number.isFinite(numeric)) {
    if (numeric >= 1 && numeric <= 3) return "ok";
    if (numeric >= 4 && numeric <= 6) return "warn";
    if (numeric >= 7 && numeric <= 10) return "danger";
    return "neutral";
  }

  const v = raw.toLowerCase();
  if (["high", "emergency", "critical", "severe", "urgent"].some((k) => v.includes(k)))
    return "danger";
  if (["caution", "moderate", "medium", "amber", "same_day"].some((k) => v.includes(k)))
    return "warn";
  if (["low", "mild", "info", "routine", "benign"].some((k) => v.includes(k))) return "ok";
  return "neutral";
}

const severityDotClass: Record<Tone, string> = {
  danger: "bg-destructive",
  warn: "bg-warning",
  ok: "bg-success",
  info: "bg-teal",
  neutral: "bg-muted-foreground/40",
};

export function SeverityDot({
  severity,
  className,
}: {
  severity: string | number | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block shrink-0 rounded-full", severityDotClass[severityTone(severity)], className)}
    />
  );
}

export function sourceLabel(source: string): string {
  if (source.trim().toLowerCase() === "patient_reported") return "Patient check-in";
  const spaced = source.replaceAll("_", " ").trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : source;
}

export function SourceBadge({ source }: { source: string | null }) {
  if (!source) return null;
  return <ToneBadge tone="info">{sourceLabel(source)}</ToneBadge>;
}

export function UrgencyBadge({ urgency }: { urgency: string | null }) {
  if (!urgency) return null;
  return <ToneBadge tone={severityTone(urgency)}>Urgency: {urgency}</ToneBadge>;
}

export function SeverityBadge({ severity }: { severity: string | number | null }) {
  if (severity == null || severity === "") return null;
  return <ToneBadge tone={severityTone(severity)}>{severity}</ToneBadge>;
}
