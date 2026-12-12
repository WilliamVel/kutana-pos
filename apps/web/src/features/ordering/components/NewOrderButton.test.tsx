import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NewOrderButton } from "./NewOrderButton.js";

const FREE = [
  { id: "table-4", label: "Table 4" },
  { id: "table-5", label: "Table 5" },
];

describe("NewOrderButton", () => {
  it("hides the free-table picker until the button is pressed", () => {
    render(<NewOrderButton freeTables={FREE} onSelectTable={vi.fn()} />);
    expect(screen.queryByText("Table 4")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    expect(screen.getByText("Table 4")).toBeInTheDocument();
    expect(screen.getByText("Table 5")).toBeInTheDocument();
  });

  it("calls onSelectTable with the chosen free table id", () => {
    const onSelectTable = vi.fn();
    render(<NewOrderButton freeTables={FREE} onSelectTable={onSelectTable} />);

    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    fireEvent.click(screen.getByRole("button", { name: "Table 5" }));

    expect(onSelectTable).toHaveBeenCalledWith("table-5");
  });

  it("opens a responsive modal and renames a free table", async () => {
    const onRenameTable = vi.fn().mockResolvedValue(undefined);
    render(
      <NewOrderButton
        freeTables={FREE}
        onSelectTable={vi.fn()}
        onRenameTable={onRenameTable}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    fireEvent.click(screen.getByRole("button", { name: "Renombrar Table 4" }));

    const dialog = screen.getByRole("dialog", { name: "Renombrar mesa" });
    const input = within(dialog).getByLabelText("Nombre de la mesa");
    expect(input).toHaveValue("Table 4");
    expect(input).toHaveFocus();

    fireEvent.change(input, { target: { value: "Terraza 1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));

    expect(onRenameTable).toHaveBeenCalledWith("table-4", "Terraza 1");
  });

  it("opens a confirmation modal before removing a free table", () => {
    const onRemoveTable = vi.fn();
    render(
      <NewOrderButton
        freeTables={FREE}
        onSelectTable={vi.fn()}
        onRemoveTable={onRemoveTable}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    fireEvent.click(screen.getByRole("button", { name: "Eliminar Table 4" }));

    const dialog = screen.getByRole("dialog", { name: "Eliminar mesa" });
    expect(dialog).toHaveTextContent('¿Eliminar "Table 4"?');
    expect(onRemoveTable).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Eliminar" }));
    expect(onRemoveTable).toHaveBeenCalledWith("table-4");
  });

  it("does not remove a free table when confirmation is cancelled", () => {
    const onRemoveTable = vi.fn();
    render(
      <NewOrderButton
        freeTables={FREE}
        onSelectTable={vi.fn()}
        onRemoveTable={onRemoveTable}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    fireEvent.click(screen.getByRole("button", { name: "Eliminar Table 4" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onRemoveTable).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Eliminar mesa" })).not.toBeInTheDocument();
  });

  it("shows an empty note when no tables are free", () => {
    render(<NewOrderButton freeTables={[]} onSelectTable={vi.fn()} onCreateTable={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    expect(screen.getByText("No hay mesas libres ahora.")).toBeInTheDocument();
  });

  it("creates a table from a custom label", () => {
    const onCreateTable = vi.fn();
    render(<NewOrderButton freeTables={FREE} onSelectTable={vi.fn()} onCreateTable={onCreateTable} />);

    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    fireEvent.change(screen.getByLabelText("Nombre o número"), { target: { value: "Barra" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear orden" }));

    expect(onCreateTable).toHaveBeenCalledWith("Barra");
  });

  it("explains when the table name already exists", async () => {
    const onCreateTable = vi.fn().mockRejectedValue({ status: 409 });
    render(<NewOrderButton freeTables={[]} onSelectTable={vi.fn()} onCreateTable={onCreateTable} />);

    fireEvent.click(screen.getByRole("button", { name: "Nueva orden" }));
    fireEvent.change(screen.getByLabelText("Nombre o número"), { target: { value: "Mesa 7" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear orden" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Mesa duplicada" });
    expect(
      within(dialog).getByText("Ya existe una mesa con ese nombre o número. Prueba con otro."),
    ).toBeInTheDocument();
  });
});
