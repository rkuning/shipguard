import type { HTMLAttributes, ReactNode } from "react";
import { CheckCircle, Warning, WarningCircle } from "@phosphor-icons/react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";
import type { RiskLevel } from "@/types/api";

const badgeVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-bold leading-none whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-[var(--muted)] text-[var(--foreground)] border-[var(--border)]",
        brand: "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]",
        high: "bg-[var(--risk-high-bg)] text-[var(--risk-high)] border-[var(--risk-high)]",
        med: "bg-[var(--risk-med-bg)] text-[var(--risk-med)] border-[var(--risk-med)]",
        low: "bg-[var(--risk-low-bg)] text-[var(--risk-low)] border-[var(--risk-low)]",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  icon?: ReactNode;
}

export function Badge({ className, tone, icon, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone }), className)} {...props}>
      {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
      <span>{children}</span>
    </span>
  );
}

export function RiskBadge({
  risk,
  label,
  className,
}: {
  risk: RiskLevel;
  label: string;
  className?: string;
}) {
  if (risk === "Tinggi") {
    return (
      <Badge
        tone="high"
        className={className}
        icon={<Warning size={14} weight="bold" aria-hidden="true" />}
      >
        {label}
      </Badge>
    );
  }
  if (risk === "Sedang") {
    return (
      <Badge
        tone="med"
        className={className}
        icon={<WarningCircle size={14} weight="bold" aria-hidden="true" />}
      >
        {label}
      </Badge>
    );
  }
  return (
    <Badge
      tone="low"
      className={className}
      icon={<CheckCircle size={14} weight="bold" aria-hidden="true" />}
    >
      {label}
    </Badge>
  );
}
