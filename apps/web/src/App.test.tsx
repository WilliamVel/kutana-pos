import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { createProduct } from "@kutana/shared/catalog/model/product.js";
import { App } from "./App.js";
import { PortsProvider } from "./composition/PortsProvider.js";
import { buildMockPorts } from "./composition/mock.js";

const renderApp = (ui: JSX.Element): void => {
  render(<MemoryRouter initialEntries={["/orders"]}>{ui}</MemoryRouter>);
};

describe("App", () => {
  it("renders the login gate first, then opens the KUTANA POS workspace", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );

    expect(screen.getByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Inventario" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("img", { name: "KUTANA" })).toHaveAttribute(
      "src",
      "/Kutana_navbar_transparente.svg",
    );
    expect(screen.getByRole("button", { name: "Inventario" })).toBeInTheDocument();
  });

  it("updates the product layout title after renaming the selected table", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );
    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    fireEvent.click(await screen.findByRole("button", { name: /Table 1/ }));
    expect(await screen.findByRole("heading", { name: "Table 1" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Renombrar mesa seleccionada" }));
    fireEvent.change(screen.getByLabelText("Nombre de la mesa"), {
      target: { value: "Terraza" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("heading", { name: "Terraza" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Table 1" })).not.toBeInTheDocument();
  });

  it("opens and dismisses the split-payment menu with keyboard focus restoration", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );
    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    const table = await screen.findByRole("button", { name: /Table 1/ });
    fireEvent.click(table);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Dividir cuenta" })).toBeInTheDocument(),
    );
    const trigger = screen.getByRole("button", { name: "Dividir cuenta" });
    fireEvent.click(trigger);
    expect(screen.getByRole("menu", { name: "Opciones para dividir" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Cobrar productos/ })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /Partes iguales/ }));
    const splitDialog = await screen.findByRole("dialog", { name: "Dividir cuenta" });
    fireEvent.click(screen.getByRole("button", { name: /Table 2/ }));
    expect(splitDialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar división de cuenta" }));
    expect(screen.queryByRole("dialog", { name: "Dividir cuenta" })).not.toBeInTheDocument();
  });

  it("renders product selection in the fullscreen overlay and exits back to the account view", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );
    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    fireEvent.click(await screen.findByRole("button", { name: /Table 1/ }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Dividir cuenta" })).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Dividir cuenta" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Cobrar productos/ }));

    const selectionDialog = await screen.findByRole("dialog", {
      name: "Seleccionar productos para cobrar",
    });
    expect(selectionDialog).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByLabelText("Seleccionar productos para cobrar")).toHaveLength(1),
    );
    expect(selectionDialog).toContainElement(
      screen.getByLabelText("Seleccionar productos para cobrar"),
    );
    expect(
      screen.getByRole("button", { name: /Table 1/ }).closest("[aria-disabled='true']"),
    ).not.toBeNull();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Seleccionar productos para cobrar" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Dividir cuenta" })).toBeInTheDocument(),
    );
  });

  it("resets the split view when navigating away from and back to register", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );
    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    const table = await screen.findByRole("button", { name: /Table 1/ });
    fireEvent.click(table);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Dividir cuenta" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Dividir cuenta" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Partes iguales/ }));
    expect(await screen.findByRole("dialog", { name: "Dividir cuenta" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Inventario" }));
    fireEvent.click(screen.getByRole("button", { name: "Órdenes" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Dividir cuenta" })).not.toBeInTheDocument(),
    );
  });

  it("opens category management from the inventory actions", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );

    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Órdenes" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Inventario" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Agregar producto" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Categorías" }));

    expect(screen.getByRole("heading", { name: "Categorías" })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Categorías existentes" })).toBeInTheDocument();
  });

  it("opens customer management from the top bar", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );

    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Clientes" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Clientes" }));

    expect(screen.getByRole("heading", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nuevo cliente" })).toBeInTheDocument();
  });

  it("edits an existing product from the inventory screen", async () => {
    const ports = buildMockPorts();
    await ports.products.save(
      createProduct({
        id: "product-editable-app",
        name: "Blonde Ale 330ml",
        categoryId: "category-draft-beer",
        sku: "MENU-BLONDE-ALE-330",
        priceCents: 300,
        taxRateBp: 1200,
        stockKind: "volume",
        pourSizeMl: 330,
      }),
      0,
    );

    renderApp(
      <PortsProvider value={ports}>
        <App />
      </PortsProvider>,
    );

    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Inventario" }));

    await waitFor(() => expect(screen.getByText("Blonde Ale 330ml")).toBeInTheDocument());
    const row = screen.getByText("Blonde Ale 330ml").closest("tr");
    expect(row).not.toBeNull();
    fireEvent.click(within(row!).getByRole("button", { name: "Editar producto Blonde Ale 330ml" }));

    await waitFor(() => expect(screen.getByDisplayValue("Blonde Ale 330ml")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Nombre del producto *"), {
      target: { value: "Blonde Ale 330ml Editada" },
    });
    fireEvent.change(screen.getByLabelText("Precio de venta * (USD)"), {
      target: { value: "3.25" },
    });
    fireEvent.submit(screen.getByRole("form"));

    await waitFor(() => expect(screen.getByText("Blonde Ale 330ml Editada")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText("$3.25")).toBeInTheDocument());
  });

  it("logs out from the account menu", async () => {
    renderApp(
      <PortsProvider value={buildMockPorts()}>
        <App />
      </PortsProvider>,
    );

    fireEvent.change(screen.getByLabelText("Usuario"), { target: { value: "Mina" } });
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Cuenta\s+Mina/ })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: /Cuenta\s+Mina/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(screen.getByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
  });
});
