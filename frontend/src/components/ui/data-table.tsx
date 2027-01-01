import { useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import type { ColumnDef, RowData, SortingState } from "@tanstack/react-table";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowsDownUp, ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { InfoTip } from "@/components/ui/info-tip";
import type { GlossaryTermKey } from "@/i18n/glossary.types";
import { cn } from "@/lib/cn";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    helpTerm?: GlossaryTermKey;
  }
}

interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  ariaLabel: string;
  initialSorting?: SortingState;
  className?: string;
  onRowClick?: (row: TData) => void;
  getRowAriaLabel?: (row: TData) => string;
}

const INTERACTIVE_SELECTOR = "a, button, input, select, textarea, [role='button']";

function shouldIgnoreRowClick(event: MouseEvent<HTMLTableRowElement>): boolean {
  const target = event.target as HTMLElement | null;
  if (target?.closest(INTERACTIVE_SELECTOR)) return true;
  const selection = window.getSelection();
  return Boolean(selection && selection.toString().length > 0);
}

export function DataTable<TData>({
  columns,
  data,
  ariaLabel,
  initialSorting = [],
  className,
  onRowClick,
  getRowAriaLabel,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, rowData: TData) => {
    if (!onRowClick) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick(rowData);
    }
  };

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={ariaLabel}
      className={cn(
        "w-full overflow-x-auto rounded-[4px] border border-[var(--border)] bg-[var(--card)]",
        className,
      )}
    >
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                const helpTerm = header.column.columnDef.meta?.helpTerm;
                return (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : (
                      <div className="inline-flex items-center gap-1">
                        {canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex min-h-[32px] items-center justify-center gap-1.5 leading-none font-bold text-[var(--foreground)] cursor-pointer hover:text-[var(--primary)]"
                          >
                            <span>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </span>
                            <span className="inline-flex shrink-0 items-center text-[var(--muted-foreground)]">
                              {sorted === "asc" ? (
                                <ArrowUp size={13} weight="bold" aria-hidden="true" />
                              ) : sorted === "desc" ? (
                                <ArrowDown size={13} weight="bold" aria-hidden="true" />
                              ) : (
                                <ArrowsDownUp size={13} weight="regular" aria-hidden="true" />
                              )}
                            </span>
                          </button>
                        ) : (
                          <span>
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                        )}
                        {helpTerm ? <InfoTip term={helpTerm} /> : null}
                      </div>
                    )}
                  </TableHead>
                );
              })}
            </tr>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => {
            const clickable = Boolean(onRowClick);
            return (
              <TableRow
                key={row.id}
                tabIndex={clickable ? 0 : undefined}
                aria-label={clickable ? getRowAriaLabel?.(row.original) : undefined}
                onClick={
                  onRowClick
                    ? (event) => {
                        if (!shouldIgnoreRowClick(event)) {
                          onRowClick(row.original);
                        }
                      }
                    : undefined
                }
                onKeyDown={clickable ? (event) => handleRowKeyDown(event, row.original) : undefined}
                className={cn(
                  clickable &&
                    "group cursor-pointer hover:bg-[var(--muted)]/80 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--primary)]",
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
