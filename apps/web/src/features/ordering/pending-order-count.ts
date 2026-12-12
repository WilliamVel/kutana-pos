import type { AccountLineAllocation, PersonalAccount } from "@kutana/shared/billing/model/personal-account.js";
import type { Order } from "@kutana/shared/ordering/model/order.js";

export function countPendingOrderUnits(
  order: Order,
  accounts: readonly PersonalAccount[],
  allocations: readonly AccountLineAllocation[],
  paidCentsByAccountId: ReadonlyMap<string, number>,
): number {
  const lineById = new Map(order.lineItems.map((line) => [line.id, line]));
  const linePositionById = new Map(order.lineItems.map((line, index) => [line.id, index]));
  const paidCentsByLineId = new Map<string, number>();

  for (const account of accounts) {
    const accountAllocations = allocations
      .filter((allocation) => allocation.accountId === account.id)
      .sort(
        (left, right) =>
          (linePositionById.get(left.lineItemId) ?? Number.MAX_SAFE_INTEGER) -
            (linePositionById.get(right.lineItemId) ?? Number.MAX_SAFE_INTEGER) ||
          left.id.localeCompare(right.id),
      );
    let remainingPaidCents = Math.max(0, paidCentsByAccountId.get(account.id) ?? 0);

    for (const allocation of accountAllocations) {
      const line = lineById.get(allocation.lineItemId);
      const allocationValueCents = line
        ? Math.round((line.totalCents / line.quantity) * allocation.quantity)
        : 0;
      const paidCents = Math.min(remainingPaidCents, Math.max(0, allocationValueCents));
      paidCentsByLineId.set(
        allocation.lineItemId,
        (paidCentsByLineId.get(allocation.lineItemId) ?? 0) + paidCents,
      );
      remainingPaidCents -= paidCents;
      if (remainingPaidCents <= 0) break;
    }
  }

  return order.lineItems.reduce((pendingUnits, line) => {
    const unitCents = line.quantity > 0 ? Math.round(line.totalCents / line.quantity) : 0;
    const paidQuantity =
      unitCents > 0
        ? Math.min(
            line.quantity,
            Math.floor((paidCentsByLineId.get(line.id) ?? 0) / unitCents),
          )
        : 0;
    return pendingUnits + Math.max(0, line.quantity - paidQuantity);
  }, 0);
}
