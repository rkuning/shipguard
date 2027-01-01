import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titleId: string;
  title: ReactNode;
  subtitle?: ReactNode;
  closeLabel: string;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}

function isOutsideRect(clientX: number, clientY: number, rect: DOMRect): boolean {
  return (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  );
}

export function Dialog({
  open,
  onOpenChange,
  titleId,
  title,
  subtitle,
  closeLabel,
  footer,
  className,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native HTMLDialogElement.closedBy support (e.g. Safari).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutsideRect(event.clientX, event.clientY, dialog.getBoundingClientRect());
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (
        pressedOutside &&
        dialog.open &&
        isOutsideRect(event.clientX, event.clientY, dialog.getBoundingClientRect())
      ) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    if (open) {
      onOpenChange(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className={cn(
        "shipguard-dialog m-auto w-[min(680px,calc(100vw-2rem))] max-h-[min(86dvh,780px)] flex-col overflow-hidden rounded-[4px] border-[1.5px] border-[var(--border-strong)] bg-[var(--card)] p-0 text-[var(--foreground)] shadow-lg",
        className,
      )}
    >
      {open ? (
        <>
          <header className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 shrink-0">
            <div className="min-w-0 space-y-1">
              {subtitle ? (
                <div className="text-xs text-[var(--muted-foreground)]">{subtitle}</div>
              ) : null}
              <h2
                id={titleId}
                className="text-base sm:text-lg font-bold tracking-tight text-[var(--foreground)]"
              >
                {title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={closeLabel}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 items-center justify-center rounded-[4px] border border-transparent text-[var(--muted-foreground)] transition-colors cursor-pointer hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footer ? (
            <footer className="border-t border-[var(--border)] bg-[var(--muted)]/50 px-5 py-3 shrink-0">
              {footer}
            </footer>
          ) : null}
        </>
      ) : null}
    </dialog>
  );
}
