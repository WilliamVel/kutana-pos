import { describe, expect, it } from "vitest";
import { createLineItem } from "@kutana/shared/ordering/model/line-item.js";
import { createOrder } from "@kutana/shared/ordering/model/order.js";
import { runOrderRepositoryContract } from "@kutana/shared/ordering/ports/__contract__/order-repository.contract.js";
import { MockOrderRepository } from "./order-repository.js";

describe("MockOrderRepository", () => {
  runOrderRepositoryContract(() => new MockOrderRepository());

  it("moves the complete order and preserves every line item", async () => {
    const repository = new MockOrderRepository();
    const order = createOrder({ id: "order-move", tableId: "table-source" });
    const saved = await repository.save({
      ...order,
      lineItems: [createLineItem({ id: "line-1", orderId: order.id, productId: "product-1", nameSnapshot: "Coffee", unitPriceCents: 300, quantity: 2, taxRateBp: 0 })],
    }, order.version);

    const moved = await repository.moveToTable(saved.id, "table-destination", saved.version);

    expect(moved.tableId).toBe("table-destination");
    expect(moved.lineItems).toEqual(saved.lineItems);
    await expect(repository.findByTable("table-source")).resolves.toBeNull();
    await expect(repository.findByTable("table-destination")).resolves.toEqual(moved);
  });

  it("rejects stale, occupied, and closed order moves without changing the order", async () => {
    const repository = new MockOrderRepository();
    const order = await repository.save(createOrder({ id: "order-stale", tableId: "table-source" }), 1);
    await expect(repository.moveToTable(order.id, "table-destination", order.version)).resolves.toMatchObject({ tableId: "table-destination" });
    await expect(repository.moveToTable(order.id, "table-other", order.version)).rejects.toThrow("version conflict");

    const occupied = await repository.save(createOrder({ id: "order-occupied", tableId: "table-occupied" }), 1);
    await expect(repository.moveToTable(occupied.id, "table-destination", occupied.version)).rejects.toThrow("not available");
    const closed = await repository.save({ ...createOrder({ id: "order-closed", tableId: "table-closed" }), status: "paid", closedAt: "2025-01-01T00:00:00.000Z" }, 1);
    await expect(repository.moveToTable(closed.id, "table-new", closed.version)).rejects.toThrow("not active");
  });
});
