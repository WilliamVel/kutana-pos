import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AddItemPanel, type AddItemPanelProduct, type AdditionReceipt } from "./AddItemPanel.js";

const PRODUCTS: AddItemPanelProduct[] = [
  {
    id: "product-pilsener-500",
    name: "KUTANA Pilsener 500ml",
    priceCents: 350,
    categoryName: "Draft Beer",
    taxRateBp: 1200,
    pourSizeMl: 500,
  },
  {
    id: "product-nachos",
    name: "Loaded Nachos",
    priceCents: 650,
    categoryName: "Food",
    taxRateBp: 1200,
  },
];

const receipt: AdditionReceipt = { orderId: "order-1", lineItemId: "line-1" };
const onUndo = vi.fn(async () => undefined);
const defaultAdd = vi.fn(async () => receipt);

function renderPanel(props: Partial<React.ComponentProps<typeof AddItemPanel>> = {}) {
  return render(<AddItemPanel products={PRODUCTS} onAdd={defaultAdd} onUndo={onUndo} {...props} />);
}

describe("AddItemPanel", () => {
  it("renders a category tab strip and a tile per product", () => {
    renderPanel();

    expect(screen.getByRole("tab", { name: "Todos" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Draft Beer" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Food" })).toBeInTheDocument();
    expect(screen.getByText("KUTANA Pilsener 500ml")).toBeInTheDocument();
    expect(screen.getByText("$3.50")).toBeInTheDocument();
  });

  it("renders a placeholder tile (no <img>) when a product has no imageUrl", () => {
    renderPanel();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("calls onAdd with the product id and a quantity of one", () => {
    const onAdd = vi.fn(async () => receipt);
    renderPanel({ onAdd });

    fireEvent.click(screen.getByRole("button", { name: "Agregar Loaded Nachos" }));

    expect(onAdd).toHaveBeenCalledWith("product-nachos", 1);
  });

  it("filters the grid to the selected category tab", () => {
    renderPanel();

    fireEvent.click(screen.getByRole("tab", { name: "Food" }));

    expect(screen.queryByText("KUTANA Pilsener 500ml")).not.toBeInTheDocument();
    expect(screen.getByText("Loaded Nachos")).toBeInTheDocument();
  });

  it("narrows the visible product tiles as the search input is typed", () => {
    renderPanel();

    fireEvent.change(screen.getByLabelText("Buscar productos"), {
      target: { value: "nach" },
    });

    expect(screen.queryByText("KUTANA Pilsener 500ml")).not.toBeInTheDocument();
    expect(screen.getByText("Loaded Nachos")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar productos"), {
      target: { value: "zzz" },
    });
    expect(screen.getByText("No hay productos que coincidan.")).toBeInTheDocument();
  });

  it("does not render an empty feedback slot before the first addition", () => {
    const { container } = renderPanel();

    expect(container.querySelector(".successSlot")).not.toBeInTheDocument();
  });

  it("shows one inline undo action for a slow addition and no Sonner toast", async () => {
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Agregar Loaded Nachos" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Loaded Nachos");
    expect(screen.getByRole("status").querySelector('[data-icon="check"]')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deshacer última adición" })).toBeInTheDocument();
    expect(document.querySelector("[data-sonner-toast]")).not.toBeInTheDocument();
  });

  it("groups rapid additions and undoes each captured receipt once", async () => {
    const receipts = PRODUCTS.map((product, index) => ({ orderId: "order-1", lineItemId: `line-${index}` }));
    const onAdd = vi.fn(async (productId: string) =>
      receipts[PRODUCTS.findIndex((product) => product.id === productId)]!,
    );
    const onUndo = vi.fn(async (undoReceipt: AdditionReceipt) => {
      void undoReceipt;
    });
    renderPanel({ onAdd, onUndo });

    fireEvent.click(screen.getByRole("button", { name: "Agregar KUTANA Pilsener 500ml" }));
    fireEvent.click(screen.getByRole("button", { name: "Agregar Loaded Nachos" }));

    const batchUndo = await screen.findByRole("button", { name: "Deshacer lote" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "KUTANA Pilsener 500ml · Loaded Nachos",
    );
    fireEvent.click(batchUndo);
    fireEvent.click(batchUndo);

    await waitFor(() => expect(onUndo).toHaveBeenCalledTimes(2));
    expect(onUndo.mock.calls.map((call) => call[0]?.lineItemId)).toEqual(["line-0", "line-1"]);
  });

  it("disables the add buttons when disabled", () => {
    renderPanel({ disabled: true });

    const addButtons = screen
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-label")?.startsWith("Agregar "));
    expect(addButtons).toHaveLength(PRODUCTS.length);
    for (const button of addButtons) {
      expect(button).toBeDisabled();
    }
  });
});
