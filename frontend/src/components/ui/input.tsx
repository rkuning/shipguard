import { cloneElement, isValidElement } from "react";
import type { InputHTMLAttributes, ReactElement, ReactNode } from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full min-h-[44px] rounded-[4px] border border-[var(--border-strong)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

interface FormFieldProps {
  id: string;
  label: string;
  labelAddon?: ReactNode;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}

export function FormField({
  id,
  label,
  labelAddon,
  hint,
  error,
  children,
  className,
}: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const enhancedChild = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id,
        "aria-invalid": error ? "true" : "false",
        "aria-describedby": describedBy,
        className: cn(
          (children.props as { className?: string }).className,
          error && "border-[var(--risk-high)] bg-[var(--risk-high-bg)]",
        ),
      })
    : children;

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-center gap-1.5">
        <LabelPrimitive.Root
          htmlFor={id}
          className="block text-xs font-bold text-[var(--foreground)]"
        >
          {label}
        </LabelPrimitive.Root>
        {labelAddon}
      </div>
      {hint ? (
        <p id={hintId} className="text-xs leading-snug text-[var(--muted-foreground)]">
          {hint}
        </p>
      ) : null}
      {enhancedChild}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--risk-high)]"
        >
          <WarningCircle size={14} weight="bold" className="shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
