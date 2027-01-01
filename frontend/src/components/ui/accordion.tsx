import type { ComponentProps } from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { CaretDown } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

export const Accordion = AccordionPrimitive.Root;

export function AccordionItem({
  className,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      className={cn("rounded-[4px] border border-[var(--border)] bg-[var(--card)]", className)}
      {...props}
    />
  );
}

export function AccordionTrigger({
  className,
  children,
  headingLevel = 3,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Trigger> & { headingLevel?: 2 | 3 }) {
  const HeadingTag = headingLevel === 2 ? "h2" : "h3";
  return (
    <AccordionPrimitive.Header asChild>
      <HeadingTag className="flex m-0">
        <AccordionPrimitive.Trigger
          className={cn(
            "group flex w-full min-h-[44px] items-center justify-between gap-3 px-4 py-3 text-left text-xs sm:text-sm font-bold text-[var(--primary)] cursor-pointer transition-colors hover:bg-[var(--muted)]",
            className,
          )}
          {...props}
        >
          <span>{children}</span>
          <CaretDown
            size={16}
            weight="bold"
            className="shrink-0 transition-transform duration-200 ease-[var(--ease-out)] group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </AccordionPrimitive.Trigger>
      </HeadingTag>
    </AccordionPrimitive.Header>
  );
}

export function AccordionContent({
  className,
  children,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content className="sg-accordion-content" {...props}>
      <div className={cn("border-t border-[var(--border)] px-4 py-4 text-sm", className)}>
        {children}
      </div>
    </AccordionPrimitive.Content>
  );
}
