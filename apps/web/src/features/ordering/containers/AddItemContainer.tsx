import { useEffect, useState } from "react";
import { ConflictError } from "@kutana/shared/errors/conflict-error.js";
import type { Order } from "@kutana/shared/ordering/model/order.js";
import { addLineItem, removeLineItem } from "@kutana/shared/ordering/services/line-item-service.js";
import {
  useCategories,
  useOrderEvents,
  useOrders,
  usePayments,
  usePersonalAccounts,
  useProducts,
} from "../../../composition/PortsProvider.js";
import { AddItemPanel, type AdditionReceipt, type AddItemPanelProduct } from "../components/AddItemPanel.js";
import { countPendingOrderUnits } from "../pending-order-count.js";

export interface AddItemContainerProps {
  readonly tableId: string;
}

/**
 * Wires `AddItemPanel` to the catalog and ordering ports. Mirrors the
 * future `POST /orders/:orderId/line-items` endpoint: the caller supplies
 * only a productId + quantity, and name/price/tax/pour-size are snapshotted
 * from the catalog loaded from the database. Follows the codebase's
 * read -> apply-domain-fn -> save -> catch-`ConflictError` seam; there is
 * no new repository method.
 */
export function AddItemContainer({ tableId }: AddItemContainerProps): JSX.Element | null {
  const categories = useCategories();
  const products = useProducts();
  const orders = useOrders();
  const personalAccounts = usePersonalAccounts();
  const payments = usePayments();
  const events = useOrderEvents();

  const [catalog, setCatalog] = useState<AddItemPanelProduct[]>([]);
  const [categoryNames, setCategoryNames] = useState<string[]>([]);
  const [order, setOrder] = useState<Order | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);

  async function pendingUnitCount(current: Order): Promise<number> {
    const [accounts, allocations] = await Promise.all([
      personalAccounts.listByOrder(current.id),
      personalAccounts.listAllocationsByOrder(current.id),
    ]);
    const accountPayments = await Promise.all(
      accounts.map((account) =>
        payments.listByTarget({ kind: "personal_account", accountId: account.id }),
      ),
    );
    const paidCentsByAccountId = new Map(
      accounts.map((account, index) => [
        account.id,
        accountPayments[index]?.reduce((sum, payment) => sum + payment.amountCents, 0) ?? 0,
      ]),
    );
    return countPendingOrderUnits(current, accounts, allocations, paidCentsByAccountId);
  }

  async function publishOrderUpdated(current: Order | null, productCount: number): Promise<void> {
    window.dispatchEvent(new CustomEvent("kutana.order.updated", {
      detail: {
        orderId: current?.id,
        tableId,
        orderCount: current ? await pendingUnitCount(current) : 0,
        productCount,
      },
    }));
  }

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      const cats = await categories.listAll();
      const perCat = await Promise.all(
        cats.map((category) => products.listByCategory(category.id)),
      );
      if (cancelled) return;
      setCategoryNames(cats.map((category) => category.name));
      setCatalog(
        cats.flatMap((category, index) =>
          (perCat[index] ?? []).map((product) => ({
            id: product.id,
            name: product.name,
            priceCents: product.priceCents,
            categoryName: category.name,
            taxRateBp: product.taxRateBp,
            pourSizeMl: product.pourSizeMl,
            imageUrl: product.imageUrl,
          })),
        ),
      );

      const found = await orders.findByTable(tableId);
      if (cancelled) return;
      setOrder(found);
      await publishOrderUpdated(found, cats.flatMap((_, index) => perCat[index] ?? []).length);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [tableId, categories, products, orders, personalAccounts, payments]);

  const disabled = order === null || order.status === "paid";

  async function handleAdd(productId: string, quantity: number): Promise<AdditionReceipt> {
    const current = await orders.findByTable(tableId);
    if (!current) throw new Error("La orden ya no está disponible.");

    const product = catalog.find((candidate) => candidate.id === productId);
    if (!product) throw new Error("El producto ya no está disponible.");

    const next = addLineItem(current, {
      productId,
      nameSnapshot: product.name,
      unitPriceCents: product.priceCents,
      taxRateBp: product.taxRateBp,
      quantity,
      pourSizeMl: product.pourSizeMl ?? null,
    });

    try {
      const saved = await orders.save(next, current.version);
      setOrder(saved);
      window.dispatchEvent(new CustomEvent("kutana.order.updated", {
        detail: {
          orderId: saved.id,
          tableId,
          orderCount: await pendingUnitCount(saved),
          productCount: catalog.length,
        },
      }));
      events.publish({
        type: "order.updated",
        orderId: saved.id,
        tableId,
        version: saved.version,
        at: new Date().toISOString(),
        payload: saved,
      });
      setConflict(null);
      // addLineItem appends exactly one immutable line, even when the ticket
      // visually groups several units of the same product.
      return { orderId: saved.id, lineItemId: next.lineItems[next.lineItems.length - 1]!.id };
    } catch (error) {
      if (error instanceof ConflictError) {
        setOrder((error.currentSnapshot as Order | null) ?? null);
        setConflict("El pedido cambió; el producto no se agregó. Intenta nuevamente.");
      } else {
        setConflict("No se pudo agregar el producto. Intenta nuevamente.");
      }
      throw error;
    }
  }

  async function handleUndo(receipt: AdditionReceipt): Promise<void> {
    const current = await orders.findByTable(tableId);
    if (!current || current.id !== receipt.orderId ||
        !current.lineItems.some((line) => line.id === receipt.lineItemId)) {
      throw new Error("La adición ya no está en esta orden.");
    }

    // Never undo by product name or by index: another click may have added
    // the same product since this toast was created.
    const next = removeLineItem(current, receipt.lineItemId);
    const saved = await orders.save(next, current.version);
    setOrder(saved);
    window.dispatchEvent(new CustomEvent("kutana.order.updated", {
      detail: {
        orderId: saved.id,
        tableId,
        orderCount: await pendingUnitCount(saved),
        productCount: catalog.length,
      },
    }));
    events.publish({
      type: "order.updated",
      orderId: saved.id,
      tableId,
      version: saved.version,
      at: new Date().toISOString(),
      payload: saved,
    });
  }

  if (!order && catalog.length === 0) return null;

  return (
    <AddItemPanel
      products={catalog}
      categories={categoryNames}
      onAdd={handleAdd}
      onUndo={handleUndo}
      disabled={disabled}
      conflictMessage={conflict}
      onDismissConflict={() => setConflict(null)}
    />
  );
}
