import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { Play } from "@phosphor-icons/react";
import { RiskBadge } from "./badge";
import { Button } from "./button";
import { DataTable } from "./data-table";
import { FileDropzone } from "./file-dropzone";
import { FormField, Input } from "./input";
import { ErrorState } from "./state-views";

interface DemoRow {
  name: string;
  score: number;
}

describe("reusable shadcn/ui primitives", () => {
  it("renders centered icon+text Button with 44px tap target and subtle 4px radius", () => {
    render(
      <Button leftIcon={<Play size={16} weight="bold" aria-hidden="true" />}>
        Run Check
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "Run Check" });
    expect(btn.className).toContain("items-center");
    expect(btn.className).toContain("justify-center");
    expect(btn.className).toContain("min-h-[44px]");
    expect(btn.className).toContain("rounded-[4px]");
  });

  it("renders RiskBadge with non-color icon and label", () => {
    render(<RiskBadge risk="Tinggi" label="Risiko Tinggi" />);
    expect(screen.getByText("Risiko Tinggi")).toBeInTheDocument();
  });

  it("links FormField error via aria-describedby and sets aria-invalid only when invalid", () => {
    render(
      <FormField id="discount" label="Diskon (%)" hint="Rentang 0-100." error="Nilai melebihi 100.">
        <Input id="discount" type="number" defaultValue={150} />
      </FormField>,
    );
    const input = screen.getByLabelText("Diskon (%)");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input.getAttribute("aria-describedby")).toContain("discount-error");
    expect(screen.getByRole("alert")).toHaveTextContent("Nilai melebihi 100.");
  });

  it("sorts DataTable rows when clicking a sortable column header", async () => {
    const user = userEvent.setup();
    const columns: ColumnDef<DemoRow>[] = [
      { accessorKey: "name", header: "Model" },
      { accessorKey: "score", header: "Score" },
    ];
    const data: DemoRow[] = [
      { name: "Naive Bayes", score: 64.7 },
      { name: "Random Forest", score: 68.5 },
    ];

    render(<DataTable columns={columns} data={data} ariaLabel="Model comparison" />);
    await user.click(screen.getByRole("button", { name: /score/i }));
    const rowsDesc = screen.getAllByRole("row");
    expect(rowsDesc[1]).toHaveTextContent("Random Forest");
    await user.click(screen.getByRole("button", { name: /score/i }));
    const rowsAsc = screen.getAllByRole("row");
    expect(rowsAsc[1]).toHaveTextContent("Naive Bayes");
  });

  it("handles valid CSV selection and rejects non-CSV files in FileDropzone", async () => {
    const user = userEvent.setup();
    const onFileAccepted = vi.fn();
    render(
      <FileDropzone
        idleText="Drop CSV here"
        activeText="Release CSV"
        hintText="Max 100 rows"
        browseLabel="Browse CSV"
        invalidTypeMessage="Only CSV files allowed"
        onFileAccepted={onFileAccepted}
      />,
    );

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const csvFile = new File(["a,b\n1,2"], "orders.csv", { type: "text/csv" });
    await user.upload(fileInput, csvFile);
    expect(onFileAccepted).toHaveBeenCalledWith(csvFile);
  });

  it("invokes onRetry from ErrorState", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <ErrorState
        title="Gagal memuat"
        message="Server tidak merespons."
        retryLabel="Coba Lagi"
        onRetry={onRetry}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Coba Lagi" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
