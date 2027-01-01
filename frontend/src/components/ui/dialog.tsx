import { useCallback, useEffect, useRef } from "react";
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
  footer?: ReactNode | ((requestClose: () => void) => ReactNode);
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
  const closingRef = useRef(false);

  // Animate exit while content stays mounted so the modal never flashes blank before closing.
  const requestClose = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open || closingRef.current) return;

    if (typeof dialog.getAnimations !== "function") {
      dialog.close();
      return;
    }

    closingRef.current = true;
    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations({ subtree: false });

    if (animations.length === 0) {
      dialog.removeAttribute("data-closing");
      closingRef.current = false;
      dialog.close();
      return;
    }

    void Promise.race([
      Promise.allSettled(animations.map((anim) => anim.finished)),
      new Promise<void>((resolve) => window.setTimeout(resolve, 300)),
    ]).then(() => {
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
      closingRef.current = false;
      if (dialog.open) {
        dialog.close();
      }
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      closingRef.current = false;
      dialog.removeAttribute("data-closing");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      closingRef.current = false;
      dialog.removeAttribute("data-closing");
      dialog.close();
    }
  }, [open]);

  // Route native cancel (Esc / closedby light-dismiss) through the same animated close flow.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      requestClose();
    };

    dialog.addEventListener("cancel", handleCancel);
    return () => {
      dialog.removeEventListener("cancel", handleCancel);
    };
  }, [requestClose]);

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
        requestClose();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [requestClose]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.removeAttribute("data-closing");
      dialog.returnValue = "";
    }
    closingRef.current = false;
    if (open) {
      onOpenChange(false);
    }
  };

  const renderedFooter = typeof footer === "function" ? footer(requestClose) : footer;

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
              onClick={requestClose}
              aria-label={closeLabel}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 items-center justify-center rounded-[4px] border border-transparent text-[var(--muted-foreground)] transition-colors duration-150 cursor-pointer hover:bg-[var(--muted)] hover:text-[var(--foreground)] motion-safe:active:scale-95"
            >
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {renderedFooter ? (
            <footer className="border-t border-[var(--border)] bg-[var(--muted)]/50 px-5 py-3 shrink-0">
              {renderedFooter}
            </footer>
          ) : null}
        </>
      ) : null}
    </dialog>
  );
}
