import type { ReactElement, ReactNode } from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/lib/cn";

interface ChartContainerProps {
  title: string;
  titleAddon?: ReactNode;
  subtitle?: string;
  height?: number;
  headerRight?: ReactNode;
  children: ReactElement;
  className?: string;
}

export function ChartContainer({
  title,
  titleAddon,
  subtitle,
  height = 270,
  headerRight,
  children,
  className,
}: ChartContainerProps) {
  return (
    <figure
      className={cn(
        "rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 mb-3 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center gap-1.5">
            <figcaption className="text-sm font-bold text-[var(--foreground)]">{title}</figcaption>
            {titleAddon}
          </div>
          {subtitle ? (
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">{subtitle}</p>
          ) : null}
        </div>
        {headerRight ? <div>{headerRight}</div> : null}
      </div>
      <div style={{ width: "100%", height }} className="min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
