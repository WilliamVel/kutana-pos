import { useEffect, useState } from "react";
import type { Order } from "@kutana/shared/ordering/model/order.js";
import type { Table } from "@kutana/shared/ordering/model/table.js";
import { useOrderEvents, useOrders, useTables } from "../../../composition/PortsProvider.js";
import styles from "./MoveOrderTableContainer.module.css";

export interface MoveOrderTableContainerProps {
  readonly tableId: string;
  readonly tableLabel: string;
  readonly onMoved: (table: Table) => void;
}

export function MoveOrderTableContainer({
  tableId,
  tableLabel,
  onMoved,
}: MoveOrderTableContainerProps): JSX.Element {
  const orders = useOrders();
  const tables = useTables();
  const events = useOrderEvents();
  const [order, setOrder] = useState<Order | null>(null);
  const [availableTables, setAvailableTables] = useState<Table[]>([]);
  const [pendingTable, setPendingTable] = useState<Table | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const [foundOrder, allTables] = await Promise.all([
          orders.findByTable(tableId),
          tables.listAll(),
        ]);
        if (cancelled) return;
        setOrder(foundOrder);
        setAvailableTables(
          allTables.filter(
            (table) => table.id !== tableId && table.status === "free" && !table.currentOrderId,
          ),
        );
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : String(loadError));
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [orders, tableId, tables]);

  async function confirmMove(): Promise<void> {
    if (!order || !pendingTable) return;
    setBusy(true);
    setError(null);
    try {
      const moved = await orders.moveToTable(order.id, pendingTable.id, order.version);

      // The HTTP operation updates both tables atomically. The mock order port
      // only moves the aggregate, so mirror the occupancy here when needed.
      const [source, destination] = await Promise.all([
        tables.findById(tableId),
        tables.findById(pendingTable.id),
      ]);
      if (source?.currentOrderId === order.id) {
        await tables.save({ ...source, status: "free", currentOrderId: null }, source.version);
      }
      if (destination && destination.status === "free" && !destination.currentOrderId) {
        await tables.save(
          { ...destination, status: "active", currentOrderId: order.id },
          destination.version,
        );
      }

      events.publish({
        type: "order.updated",
        orderId: moved.id,
        tableId: moved.tableId,
        version: moved.version,
        at: new Date().toISOString(),
        payload: moved,
      });
      onMoved(pendingTable);
    } catch (moveError) {
      setError(moveError instanceof Error ? moveError.message : String(moveError));
      setBusy(false);
    }
  }

  return (
    <div className={styles.dialogBody}>
      {pendingTable ? (
        <>
          <p className={styles.confirmation}>
            ¿Mover todo el pedido de <strong>{tableLabel}</strong> a{" "}
            <strong>{pendingTable.label}</strong>?
          </p>
          <p className={styles.help}>Se moverán todos los productos juntos.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.secondaryButton} onClick={() => setPendingTable(null)} disabled={busy}>
              Volver
            </button>
            <button type="button" className={styles.primaryButton} onClick={() => void confirmMove()} disabled={busy || !order}>
              {busy ? "Moviendo…" : "Confirmar cambio"}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={styles.help}>El cambio moverá todos los productos del pedido.</p>
          {availableTables.length === 0 ? (
            <p className={styles.empty}>No hay mesas libres disponibles.</p>
          ) : (
            <div className={styles.tableList}>
              {availableTables.map((table) => (
                <button
                  key={table.id}
                  type="button"
                  className={styles.tableButton}
                  onClick={() => setPendingTable(table)}
                  disabled={!order || busy}
                >
                  {table.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
    </div>
  );
}
