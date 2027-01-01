import type { ReactNode } from "react";
import { ArrowClockwise, CircleNotch, Tray, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function LoadingState({ message }: { message: string }) {
  return (
    <Card
      variant="subtle"
      role="status"
      aria-live="polite"
      className="sg-panel-enter relative overflow-hidden flex items-center justify-center gap-3 p-8 text-sm font-medium text-[var(--foreground)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-[var(--border)]/50"
      >
        <span className="sg-loading-sweep block h-full w-2/5 bg-[var(--primary)]" />
      </span>
      <CircleNotch
        size={20}
        weight="bold"
        className="shrink-0 motion-safe:animate-spin text-[var(--primary)]"
        aria-hidden="true"
      />
      <span>{message}</span>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="sg-panel-enter flex flex-col items-center justify-center gap-2.5 p-8 text-center">
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)]">
        <Tray size={20} weight="regular" aria-hidden="true" />
      </div>
      <h2 className="text-sm font-bold text-[var(--foreground)]">{title}</h2>
      <p className="max-w-md text-xs leading-relaxed text-[var(--muted-foreground)]">
        {description}
      </p>
      {action ? <div className="pt-1">{action}</div> : null}
    </Card>
  );
}

export function ErrorState({
  title,
  message,
  retryLabel,
  onRetry,
}: {
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="sg-panel-enter flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[4px] border border-[var(--risk-high)] bg-[var(--risk-high-bg)] p-4 text-[var(--risk-high)]"
    >
      <div className="flex items-start gap-3">
        <WarningCircle size={20} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-bold">{title}</p>
          <p className="text-xs leading-relaxed">{message}</p>
        </div>
      </div>
      {onRetry && retryLabel ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<ArrowClockwise size={15} weight="bold" aria-hidden="true" />}
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
