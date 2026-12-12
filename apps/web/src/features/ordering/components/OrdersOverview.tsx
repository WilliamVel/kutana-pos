import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { OrderStatus } from "../../../design-system/molecules/StatusPill.js";
import { Icon } from "../../../design-system/atoms/Icon.js";
import { PriceTag } from "../../../design-system/molecules/PriceTag.js";
import { StatusPill } from "../../../design-system/molecules/StatusPill.js";
import type { OrdersOverviewLoadState } from "../containers/OrdersOverviewContainer.js";
import styles from "./OrdersOverview.module.css";

export interface OrdersOverviewRow {
  readonly tableId: string;
  readonly tableLabel: string;
  readonly status: OrderStatus;
  readonly itemCount: number;
  /** Integer cents — current balance remaining. */
  readonly totalCents: number;
  /** Integer cents already paid through personal accounts. */
  readonly paidCents?: number;
  /** Integer cents before partial payments. */
  readonly originalTotalCents?: number;
  readonly openedAt: string;
}

export interface OrdersOverviewProps {
  readonly rows: readonly OrdersOverviewRow[];
  readonly selectedTableId: string | null;
  readonly onSelectTable: (tableId: string) => void;
  readonly onRenameTable?: (tableId: string, label: string) => Promise<void> | void;
  readonly onRemoveEmptyOrder?: (tableId: string) => void;
  readonly onNewOrder?: () => void;
  readonly newOrder?: ReactNode;
  readonly loadError?: string | null;
  readonly loadState?: OrdersOverviewLoadState;
}

/**
 * Purely presentational: props in, markup out, no port access, no
 * `OrderEvents` subscription — realtime updates are the container's job
 * (`OrdersOverviewContainer`), which re-renders this component with fresh
 * rows whenever the mock `OrderEvents` emitter fires.
 */
export function OrdersOverview({
  rows,
  selectedTableId,
  onSelectTable,
  onRenameTable,
  onRemoveEmptyOrder = () => {},
  onNewOrder,
  newOrder,
  loadError = null,
  loadState = rows.length === 0 ? "empty" : "success",
}: OrdersOverviewProps): JSX.Element {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pendingRename, setPendingRename] = useState<OrdersOverviewRow | null>(null);
  const [renameLabel, setRenameLabel] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "in-review" | "paid">("all");
  const lastScrolledSelectedTableIdRef = useRef<string | null>(null);
  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        const matchesQuery = row.tableLabel
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase().trim());
        const matchesFilter =
          filter === "all" ||
          (filter === "in-review" ? row.status === "in-review" : filter === row.status);
        return matchesQuery && matchesFilter;
      }),
    [filter, query, rows],
  );

  useEffect(() => {
    if (!pendingRename) return;
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
    const dialog = document.querySelector<HTMLElement>(
      '[role="dialog"][aria-labelledby="active-table-rename-title"]',
    );
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!renaming) setPendingRename(null);
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>("button:not([disabled]), input")];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [pendingRename, renaming]);

  useEffect(() => {
    if (!selectedTableId || !rows.some((row) => row.tableId === selectedTableId)) {
      lastScrolledSelectedTableIdRef.current = null;
      return;
    }
    if (lastScrolledSelectedTableIdRef.current === selectedTableId) return;
    lastScrolledSelectedTableIdRef.current = selectedTableId;
    const frame = window.requestAnimationFrame(() => {
      Array.from(document.querySelectorAll<HTMLElement>("[data-table-id]"))
        .find((element) => element.dataset.tableId === selectedTableId)
        ?.scrollIntoView?.({ behavior: "smooth", block: "nearest", inline: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [rows, selectedTableId]);

  if (loadState === "initial-loading") {
    return (
      <section className={styles.loadingState} aria-label="Órdenes activas" role="status">
        <p>Cargando órdenes…</p>
      </section>
    );
  }

  if (loadState === "error" && rows.length === 0) {
    return (
      <section className={styles.loadingState} aria-label="Órdenes activas" role="alert">
        <p className={styles.error}>
          Error cargando órdenes: {loadError ?? "No se pudieron cargar las órdenes."}
        </p>
      </section>
    );
  }

  const openRename = (row: OrdersOverviewRow): void => {
    if (!onRenameTable) return;
    setPendingRename(row);
    setRenameLabel(row.tableLabel);
    setRenameError(null);
  };

  const submitRename = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!pendingRename || !onRenameTable) return;
    const label = renameLabel.trim();
    if (!label || label === pendingRename.tableLabel) return;
    setRenaming(true);
    setRenameError(null);
    try {
      await onRenameTable(pendingRename.tableId, label);
      setPendingRename(null);
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : "No se pudo renombrar la mesa.");
    } finally {
      setRenaming(false);
    }
  };

  const selectFromSheet = (tableId: string): void => {
    onSelectTable(tableId);
    setSheetOpen(false);
    requestAnimationFrame(() => {
      const card = Array.from(document.querySelectorAll<HTMLElement>("[data-table-id]")).find(
        (element) => element.dataset.tableId === tableId,
      );
      card?.scrollIntoView?.({ behavior: "smooth", block: "nearest", inline: "center" });
    });
  };

  return (
    <section className={styles.ordersSection} aria-label="Órdenes activas">
      <header className={styles.ordersHeader}>
        <h2>Órdenes activas</h2>
        <div className={styles.headerActions}>
          <button type="button" className={styles.allButton} onClick={() => setSheetOpen(true)}>
            Ver todas ({rows.length}) <span aria-hidden="true">›</span>
          </button>
          {newOrder ? <div className={styles.newOrderSlot}>{newOrder}</div> : null}
        </div>
      </header>
      {loadState === "refreshing" ? (
        <p className={styles.refreshing} role="status">
          Actualizando órdenes…
        </p>
      ) : null}
      {loadState === "error" && loadError ? (
        <p className={styles.error} role="alert">
          No se pudo actualizar la lista: {loadError}
        </p>
      ) : null}
      <div className={styles.carousel}>
        <div className={styles.list} aria-label="Mesas activas">
          {rows.length === 0 && loadState === "empty" ? (
            <p className={styles.empty}>No hay órdenes abiertas.</p>
          ) : null}
          {rows.map((row) => (
            <OrderCard
              key={row.tableId}
              row={row}
              selected={row.tableId === selectedTableId}
              onSelectTable={onSelectTable}
              onRenameTable={onRenameTable ? openRename : undefined}
              onRemoveEmptyOrder={onRemoveEmptyOrder}
            />
          ))}
        </div>
      </div>

      {sheetOpen ? (
        <div
          className={styles.sheetBackdrop}
          role="presentation"
          onMouseDown={() => setSheetOpen(false)}
        >
          <section
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="all-orders-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className={styles.sheetHeader}>
              <h2 id="all-orders-title">Mesas y órdenes</h2>
              <button
                type="button"
                className={styles.closeButton}
                aria-label="Cerrar"
                onClick={() => setSheetOpen(false)}
              >
                ×
              </button>
            </div>
            <div className={styles.searchWrap}>
              <input
                className={styles.search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar mesa u orden"
                aria-label="Buscar mesa u orden"
              />
              {query ? (
                <button type="button" className={styles.clearSearch} aria-label="Borrar búsqueda" title="Borrar búsqueda" onClick={(event) => { setQuery(""); event.currentTarget.parentElement?.querySelector<HTMLInputElement>("input")?.focus(); }}>×</button>
              ) : null}
            </div>
            <div className={styles.filters} role="tablist" aria-label="Filtros de órdenes">
              {(
                [
                  ["all", "Todas"],
                  ["active", "Activas"],
                  ["in-review", "En revisión"],
                  ["paid", "Pagadas"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className={styles.sheetList}>
              {filteredRows.map((row) => (
                <button
                  key={row.tableId}
                  type="button"
                  className={styles.sheetRow}
                  data-selected={row.tableId === selectedTableId}
                  onClick={() => selectFromSheet(row.tableId)}
                >
                  <span>
                    <strong>{row.tableLabel}</strong>
                    <small>
                      {row.itemCount} productos · <PriceTag cents={row.totalCents} />
                    </small>
                  </span>
                  <StatusPill status={row.status} />
                  {row.tableId === selectedTableId ? (
                    <span className={styles.selectedMark} aria-label="Seleccionada">
                      ✓
                    </span>
                  ) : null}
                </button>
              ))}
              {filteredRows.length === 0 ? (
                <p className={styles.empty}>No se encontraron órdenes.</p>
              ) : null}
            </div>
            <button
              type="button"
              className={styles.newOrderAction}
              onClick={() => {
                setSheetOpen(false);
                onNewOrder?.();
              }}
            >
              + Nueva orden
            </button>
          </section>
        </div>
      ) : null}

      {pendingRename ? (
        <div
          className={styles.renameBackdrop}
          role="presentation"
          onMouseDown={() => {
            if (!renaming) setPendingRename(null);
          }}
        >
          <section
            className={styles.renameModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="active-table-rename-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className={styles.renameHeader}>
              <h2 id="active-table-rename-title">Renombrar mesa</h2>
              <button
                type="button"
                aria-label="Cerrar"
                disabled={renaming}
                onClick={() => setPendingRename(null)}
              >
                ×
              </button>
            </div>
            <form className={styles.renameForm} onSubmit={(event) => void submitRename(event)}>
              <label htmlFor="active-table-rename-label">Nombre de la mesa</label>
              <input
                ref={renameInputRef}
                id="active-table-rename-label"
                value={renameLabel}
                disabled={renaming}
                autoComplete="off"
                onChange={(event) => {
                  setRenameLabel(event.target.value);
                  setRenameError(null);
                }}
              />
              {renameError ? (
                <p className={styles.renameError} role="alert">
                  {renameError}
                </p>
              ) : null}
              <div className={styles.renameActions}>
                <button
                  type="button"
                  className={styles.renameCancel}
                  disabled={renaming}
                  onClick={() => setPendingRename(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={styles.renameSave}
                  disabled={
                    renaming ||
                    renameLabel.trim().length === 0 ||
                    renameLabel.trim() === pendingRename.tableLabel
                  }
                >
                  {renaming ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </section>
  );
}

interface OrderCardProps {
  readonly row: OrdersOverviewRow;
  readonly selected: boolean;
  readonly onSelectTable: (tableId: string) => void;
  readonly onRenameTable?: (row: OrdersOverviewRow) => void;
  readonly onRemoveEmptyOrder: (tableId: string) => void;
}

function OrderCard({
  row,
  selected,
  onSelectTable,
  onRenameTable,
  onRemoveEmptyOrder,
}: OrderCardProps): JSX.Element {
  const titleRef = useRef<HTMLElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const tooltipId = `order-title-tooltip-${row.tableId}`;
  const isContinuousLabel = !/\s/.test(row.tableLabel) && row.tableLabel.length > 32;

  useLayoutEffect(() => {
    const title = titleRef.current;
    if (!title) return undefined;

    const updateTruncation = (): void => {
      setIsTruncated(
        title.scrollHeight > title.clientHeight + 1 || title.scrollWidth > title.clientWidth + 1,
      );
    };

    updateTruncation();
    window.addEventListener("resize", updateTruncation);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateTruncation);
    observer?.observe(title);

    return () => {
      window.removeEventListener("resize", updateTruncation);
      observer?.disconnect();
    };
  }, [row.tableLabel]);

  const showTooltip = (): void => {
    if (isTruncated) setTooltipOpen(true);
  };

  return (
    <div
      className={`${styles.row} ${row.itemCount === 0 ? styles.hasRemove : ""}`}
      data-table-id={row.tableId}
      data-selected={selected}
    >
      <button
        type="button"
        className={styles.rowMain}
        aria-describedby={tooltipOpen && isTruncated ? tooltipId : undefined}
        aria-pressed={selected}
        onClick={() => onSelectTable(row.tableId)}
        onFocus={showTooltip}
        onBlur={() => setTooltipOpen(false)}
      >
        <span
          className={styles.identity}
          onMouseEnter={showTooltip}
          onMouseLeave={() => setTooltipOpen(false)}
        >
          <strong
            data-order-title
            ref={titleRef}
            className={isContinuousLabel ? styles.continuousLabel : undefined}
            aria-label={row.tableLabel}
          >
            {row.tableLabel}
          </strong>
        </span>
        <span className={styles.badges} aria-label="Estados de la orden">
          {selected ? <StatusPill status={row.status} /> : null}
        </span>
        <span className={styles.meta}>{row.itemCount} productos</span>
        <span className={styles.balance}>
          <small>Pendiente</small>
          <PriceTag cents={row.totalCents} />
        </span>
        {tooltipOpen && isTruncated ? (
          <span id={tooltipId} className={styles.titleTooltip} role="tooltip">
            {row.tableLabel}
          </span>
        ) : null}
      </button>
      <div className={styles.actionRail}>
        {selected && onRenameTable ? (
          <button
            type="button"
            className={styles.editButton}
            aria-label="Renombrar mesa seleccionada"
            title={`Renombrar ${row.tableLabel}`}
            onClick={() => onRenameTable(row)}
          >
            <Icon name="edit" size={18} />
          </button>
        ) : null}
        {row.itemCount === 0 ? (
          <button
            type="button"
            className={styles.removeButton}
            aria-label={`Eliminar orden vacía de ${row.tableLabel}`}
            onClick={() => onRemoveEmptyOrder(row.tableId)}
          >
            ×
          </button>
        ) : null}
      </div>
    </div>
  );
}
