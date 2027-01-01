import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, describe, expect, it } from "vitest";
import { DataTable } from "@/components/ui/data-table";
import { InfoTip, TermLabel } from "@/components/ui/info-tip";
import { useLanguage } from "@/i18n/LanguageContext";
import { renderWithProviders } from "@/test/test-utils";

function LangToggleHarness() {
  const { lang, toggleLang } = useLanguage();
  return (
    <div>
      <button type="button" onClick={toggleLang}>
        Switch ({lang})
      </button>
      <TermLabel term="precision">Precision (1)</TermLabel>
    </div>
  );
}

interface MetricRow {
  name: string;
  precision: number;
}

const METRIC_ROWS: MetricRow[] = [
  { name: "Naive Bayes", precision: 0.9927 },
  { name: "KNN", precision: 0.7344 },
];

const METRIC_COLUMNS: ColumnDef<MetricRow, unknown>[] = [
  { accessorKey: "name", header: "Model" },
  {
    accessorKey: "precision",
    header: "Precision (1)",
    meta: { helpTerm: "precision" },
  },
];

describe("InfoTip and DataTable help slots", () => {
  afterEach(() => {
    localStorage.clear();
  });
  it("opens on click with beginner summary, high/low guidance, technical note, plain border, and closes on Escape", async () => {
    const user = userEvent.setup();
    renderWithProviders(<InfoTip term="f1_score" />);

    const trigger = screen.getByRole("button", { name: /Penjelasan istilah: F1-Score/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);

    const dialog = await screen.findByRole("dialog");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(dialog).toHaveTextContent(/menyeimbangkan ketepatan alarm/i);
    expect(dialog).toHaveTextContent(/Jika tinggi/i);
    expect(dialog).toHaveTextContent(/Jika rendah/i);
    expect(dialog).toHaveTextContent(/2 \* \(Precision \* Recall\)/i);
    expect(dialog.className).toContain("rounded-[4px]");
    expect(dialog.className).not.toMatch(/border-l-[248]/);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("opens on mouse hover and switches glossary text live when language toggles ID -> EN", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LangToggleHarness />);

    const trigger = screen.getByRole("button", { name: /Penjelasan istilah: Precision/i });
    await user.hover(trigger);

    expect(await screen.findByRole("dialog")).toHaveTextContent(/Alarm jarang palsu/i);

    await user.unhover(trigger);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Switch \(id\)/i }));
    const enTrigger = screen.getByRole("button", { name: /Term explanation: Precision/i });
    await user.click(enTrigger);

    const enDialog = await screen.findByRole("dialog");
    expect(enDialog).toHaveTextContent(/Few false alarms/i);
    expect(enDialog).toHaveTextContent(/When high/i);
    expect(enDialog).toHaveTextContent(/When low/i);
  });

  it("renders DataTable column help trigger outside sort button and opens tooltip without sorting rows", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable columns={METRIC_COLUMNS} data={METRIC_ROWS} ariaLabel="Model metrics" />,
    );

    const helpButton = screen.getByRole("button", { name: /Penjelasan istilah: Precision/i });
    // Verify zero nested <button> inside sort <button>.
    expect(helpButton.parentElement?.closest("button")).toBeNull();

    const firstCellBefore = screen.getAllByRole("cell")[0]?.textContent;
    expect(firstCellBefore).toBe("Naive Bayes");

    await user.click(helpButton);
    expect(await screen.findByRole("dialog")).toHaveTextContent(/TP \/ \(TP \+ FP\)/i);

    const firstCellAfter = screen.getAllByRole("cell")[0]?.textContent;
    expect(firstCellAfter).toBe("Naive Bayes");
  });
});
