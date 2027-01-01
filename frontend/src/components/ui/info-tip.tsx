import { useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent, ReactNode } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Question, X } from "@phosphor-icons/react";
import { useLanguage } from "@/i18n/LanguageContext";
import type { GlossaryTermKey } from "@/i18n/glossary.types";
import { cn } from "@/lib/cn";

interface InfoTipProps {
  term: GlossaryTermKey;
  align?: "start" | "center" | "end";
  className?: string;
}

export function InfoTip({ term, align = "center", className }: InfoTipProps) {
  const { glossary, glossaryLabels } = useLanguage();
  const entry = glossary[term];

  const [open, setOpen] = useState(false);
  const pinnedRef = useRef(false);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    clearTimers();
    if (open) return;
    openTimerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, 90);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    clearTimers();
    if (pinnedRef.current) return;
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 160);
  };

  const handleTriggerClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    clearTimers();
    // Clicking a hover-opened tip pins it open instead of closing immediately.
    if (open && !pinnedRef.current) {
      pinnedRef.current = true;
      setOpen(true);
      return;
    }
    const next = !open;
    pinnedRef.current = next;
    setOpen(next);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    clearTimers();
    if (!nextOpen) {
      pinnedRef.current = false;
    }
    setOpen(nextOpen);
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          onClick={handleTriggerClick}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          aria-label={`${glossaryLabels.triggerPrefix}: ${entry.title}`}
          className={cn(
            "relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-transparent text-[var(--muted-foreground)] leading-none transition-colors cursor-pointer before:content-[''] before:absolute before:-inset-2.5 sm:before:inset-0 hover:border-[var(--border)] hover:bg-[var(--muted)] hover:text-[var(--primary)]",
            className,
          )}
        >
          <Question size={15} weight="bold" aria-hidden="true" />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side="top"
          align={align}
          sideOffset={6}
          collisionPadding={12}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="sg-popover-motion z-50 w-[min(320px,calc(100vw-24px))] rounded-[4px] border border-[var(--border-strong)] bg-[var(--card)] p-3.5 text-left text-xs text-[var(--foreground)] shadow-sm focus:outline-none"
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold leading-snug text-[var(--foreground)]">{entry.title}</p>
              <PopoverPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label={glossaryLabels.closeLabel}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[var(--muted-foreground)] leading-none cursor-pointer hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  <X size={13} weight="bold" aria-hidden="true" />
                </button>
              </PopoverPrimitive.Close>
            </div>

            <p className="leading-relaxed text-[var(--foreground)]">{entry.summary}</p>

            {entry.whenHigh || entry.whenLow ? (
              <div className="space-y-1.5 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-2.5 leading-snug">
                {entry.whenHigh ? (
                  <p>
                    <span className="font-bold text-[var(--foreground)]">
                      {glossaryLabels.highLabel}:{" "}
                    </span>
                    <span className="text-[var(--foreground)]">{entry.whenHigh}</span>
                  </p>
                ) : null}
                {entry.whenLow ? (
                  <p>
                    <span className="font-bold text-[var(--foreground)]">
                      {glossaryLabels.lowLabel}:{" "}
                    </span>
                    <span className="text-[var(--foreground)]">{entry.whenLow}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="border-t border-[var(--border)] pt-2">
              <p className="font-mono text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                <span className="font-semibold text-[var(--foreground)]">
                  {glossaryLabels.technicalLabel}:{" "}
                </span>
                {entry.technical}
              </p>
            </div>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

interface TermLabelProps {
  term: GlossaryTermKey;
  children: ReactNode;
  className?: string;
}

export function TermLabel({ term, children, className }: TermLabelProps) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span>{children}</span>
      <InfoTip term={term} />
    </span>
  );
}
