import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrdersOverview, type OrdersOverviewRow } from "./OrdersOverview.js";

const ROWS: OrdersOverviewRow[] = [
  {
    tableId: "table-1",
    tableLabel: "Table 1",
    status: "active",
    itemCount: 2,
    totalCents: 1350,
    openedAt: "2026-08-30T12:00:00.000Z",
  },
  {
    tableId: "table-2",
    tableLabel: "Table 2",
    status: "needs-check",
    itemCount: 4,
    totalCents: 2200,
    openedAt: "2026-08-30T11:30:00.000Z",
  },
];

describe("OrdersOverview", () => {
  it("does not present an empty state during the initial load", () => {
    render(
      <OrdersOverview
        rows={[]}
        loadState="initial-loading"
        selectedTableId={null}
        onSelectTable={vi.fn()}
      />,
    );

    expect(screen.queryByText("No hay órdenes abiertas.")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando órdenes…");
  });

  it("lists each table's order with status, item count, and formatted total", () => {
    render(<OrdersOverview rows={ROWS} selectedTableId={null} onSelectTable={vi.fn()} />);

    expect(screen.getByText("Table 1")).toBeInTheDocument();
    expect(screen.getByText("2 productos")).toBeInTheDocument();
    expect(screen.getByText("$13.50")).toBeInTheDocument();
    expect(screen.getByText("Table 2")).toBeInTheDocument();
    expect(screen.getByText("4 productos")).toBeInTheDocument();
    expect(screen.getByText("$22.00")).toBeInTheDocument();
  });

  it("calls onSelectTable when a row is clicked", () => {
    const onSelectTable = vi.fn();
    render(<OrdersOverview rows={ROWS} selectedTableId={null} onSelectTable={onSelectTable} />);

    fireEvent.click(screen.getByRole("button", { name: /Table 2/ }));

    expect(onSelectTable).toHaveBeenCalledWith("table-2");
  });

  it("marks the currently selected table row", () => {
    render(<OrdersOverview rows={ROWS} selectedTableId="table-1" onSelectTable={vi.fn()} />);

    expect(screen.getByRole("button", { name: /Table 1/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Table 2/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("renames the selected active table from its card", () => {
    const onRenameTable = vi.fn().mockResolvedValue(undefined);
    render(
      <OrdersOverview
        rows={ROWS}
        selectedTableId="table-1"
        onSelectTable={vi.fn()}
        onRenameTable={onRenameTable}
      />,
    );

    expect(screen.getAllByRole("button", { name: "Renombrar mesa seleccionada" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Renombrar mesa seleccionada" }));

    const dialog = screen.getByRole("dialog", { name: "Renombrar mesa" });
    const input = within(dialog).getByLabelText("Nombre de la mesa");
    expect(input).toHaveValue("Table 1");
    fireEvent.change(input, { target: { value: "Terraza" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));

    expect(onRenameTable).toHaveBeenCalledWith("table-1", "Terraza");
  });

  it("keeps the empty-order delete action accessible beside the rename action", () => {
    const onRemoveEmptyOrder = vi.fn();
    render(
      <OrdersOverview
        rows={[{ ...ROWS[0]!, itemCount: 0 }]}
        selectedTableId="table-1"
        onSelectTable={vi.fn()}
        onRenameTable={vi.fn()}
        onRemoveEmptyOrder={onRemoveEmptyOrder}
      />,
    );

    expect(screen.getByRole("button", { name: "Renombrar mesa seleccionada" })).toBeInTheDocument();
    const removeButton = screen.getByRole("button", {
      name: "Eliminar orden vacía de Table 1",
    });
    fireEvent.click(removeButton);

    expect(onRemoveEmptyOrder).toHaveBeenCalledWith("table-1");
  });

  it("preserves long labels for assistive technology and the hover tooltip", () => {
    const longLabel = "cliente@dominio-muy-largo.example/" + "x".repeat(60);
    render(
      <OrdersOverview
        rows={[{ ...ROWS[0]!, tableId: "long-label", tableLabel: longLabel }]}
        selectedTableId="long-label"
        onSelectTable={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: new RegExp(longLabel) })).not.toHaveAttribute("title");
    expect(screen.getByText(longLabel)).toHaveAttribute("aria-label", longLabel);
  });

  it("does not re-scroll the selected table when parent rerenders with equivalent rows", () => {
    vi.useFakeTimers();
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    try {
      const scrollIntoView = vi.fn();
      Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
        configurable: true,
        value: scrollIntoView,
      });
      const { rerender } = render(
        <OrdersOverview rows={ROWS} selectedTableId="table-2" onSelectTable={vi.fn()} />,
      );

      vi.runAllTimers();
      expect(scrollIntoView).toHaveBeenCalledOnce();
      scrollIntoView.mockClear();

      rerender(
        <OrdersOverview rows={[...ROWS]} selectedTableId="table-2" onSelectTable={vi.fn()} />,
      );

      vi.runAllTimers();
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      if (originalScrollIntoView) {
        Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
          configurable: true,
          value: originalScrollIntoView,
        });
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      }
      vi.useRealTimers();
    }
  });

  it("keeps both header actions visible and usable when there are no open orders", () => {
    const onCreateOrder = vi.fn();
    render(
      <OrdersOverview
        rows={[]}
        selectedTableId={null}
        onSelectTable={vi.fn()}
        newOrder={
          <button type="button" onClick={onCreateOrder}>
            Crear orden
          </button>
        }
      />,
    );

    expect(screen.getByText("No hay órdenes abiertas.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Crear orden" }));
    expect(onCreateOrder).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: /Ver todas \(0\)/ }));
    expect(screen.getByRole("dialog", { name: "Mesas y órdenes" })).toBeInTheDocument();
  });
});
