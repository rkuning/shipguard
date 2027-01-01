import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[4px] font-semibold leading-none whitespace-nowrap transition-[color,background-color,border-color,opacity,transform] duration-150 motion-safe:active:translate-y-[1px] cursor-pointer disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--primary)] text-[var(--primary-foreground)] border border-[var(--primary)] hover:opacity-90",
        outline:
          "bg-[var(--card)] text-[var(--foreground)] border border-[var(--border-strong)] hover:bg-[var(--muted)]",
        secondary:
          "bg-[var(--muted)] text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--border-strong)]",
        ghost:
          "bg-transparent text-[var(--foreground)] border border-transparent hover:bg-[var(--muted)] hover:border-[var(--border)]",
      },
      size: {
        md: "min-h-[44px] px-4 text-sm",
        sm: "min-h-[44px] sm:min-h-[38px] px-3 text-xs",
        icon: "min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  leftIcon,
  rightIcon,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <Slot className={cn(buttonVariants({ variant, size }), className)} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {leftIcon ? <span className="inline-flex shrink-0 items-center">{leftIcon}</span> : null}
      {children ? <span>{children}</span> : null}
      {rightIcon ? <span className="inline-flex shrink-0 items-center">{rightIcon}</span> : null}
    </button>
  );
}
