import { describe, expect, it } from "vitest";
import { createAccountLineAllocation, createPersonalAccount } from "@kutana/shared/billing/model/personal-account.js";
import { createOrder } from "@kutana/shared/ordering/model/order.js";
import { addLineItem } from "@kutana/shared/ordering/services/line-item-service.js";
import { countPendingOrderUnits } from "./pending-order-count.js";

describe("countPendingOrderUnits", () => {
  it("excludes units paid through account allocations and keeps unpaid units", () => {
    const original = createOrder({ id: "order-1", tableId: "table-1" });
    const withFirstLine = addLineItem(original, {
      productId: "product-paid",
      nameSnapshot: "Paid product",
      unitPriceCents: 100,
      taxRateBp: 0,
      quantity: 7,
    });
    const order = addLineItem(withFirstLine, {
      productId: "product-pending",
      nameSnapshot: "Pending product",
      unitPriceCents: 100,
      taxRateBp: 0,
      quantity: 10,
    });
    const account = createPersonalAccount({ id: "account-1", orderId: order.id, freeName: "Customer" });
    const allocation = createAccountLineAllocation({
      accountId: account.id,
      lineItemId: order.lineItems[0]!.id,
      quantity: 7,
    });

    expect(countPendingOrderUnits(order, [account], [allocation], new Map([[account.id, 700]]))).toBe(10);
  });
});
