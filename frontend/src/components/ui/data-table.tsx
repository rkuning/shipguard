import { useState } from "react";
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
}

export function DataTable<TData>({
  columns,
  data,
  ariaLabel,
  initialSorting = [],
  className,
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
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
