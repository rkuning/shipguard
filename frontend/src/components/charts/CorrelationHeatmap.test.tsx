import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CorrelationHeatmap } from "@/components/charts/CorrelationHeatmap";
import { renderWithProviders } from "@/test/test-utils";

const COLUMNS = ["Discount_offered", "Weight_in_gms", "Reached.on.Time_Y.N"];
const MATRIX = [
  [1.0, -0.3761, 0.3971],
  [-0.3761, 1.0, -0.2688],
  [0.3971, -0.2688, 1.0],
];

describe("CorrelationHeatmap", () => {
  it("renders accessible matrix cells and updates live pair readout on cell click", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <CorrelationHeatmap
        title="Matriks Korelasi Pearson"
        columns={COLUMNS}
        matrix={MATRIX}
      />,
    );

    expect(screen.getByRole("region", { name: /Matriks Korelasi Pearson/i })).toBeInTheDocument();
    expect(screen.getAllByText("+0.40").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("-0.38").length).toBeGreaterThanOrEqual(1);

    const cellButton = screen.getByRole("button", {
      name: /Discount_offered .* Weight_in_gms/i,
    });
    await user.click(cellButton);

    const readout = screen.getByTestId("heatmap-readout");
    expect(readout).toHaveTextContent("Discount_offered");
    expect(readout).toHaveTextContent("Weight_in_gms");
    expect(readout).toHaveTextContent("-0.3761");
  });
});
