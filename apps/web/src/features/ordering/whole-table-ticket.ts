import type { Ticket } from "@kutana/shared/billing/model/ticket.js";
import type { TicketRepository } from "@kutana/shared/billing/ports/ticket-repository.js";
import type { PaymentRepository } from "@kutana/shared/payments/ports/payment-repository.js";

export function findWholeTableTicket(tickets: readonly Ticket[]): Ticket | null {
  return tickets.find((ticket) => ticket.status !== "paid") ?? null;
}

/** Reads the same legacy ticket as whole-table checkout, without creating one. */
export async function loadWholeTableTicketPaidCents(
  orderId: string,
  tickets: TicketRepository,
  payments: PaymentRepository,
): Promise<number> {
  const ticket = findWholeTableTicket(await tickets.listByOrder(orderId));
  if (!ticket) return 0;
  const ticketPayments = await payments.listByTicket(ticket.id);
  return ticketPayments.reduce((sum, payment) => sum + payment.amountCents, 0);
}
