# Mobile active table context
Implementation feature for the mobile ordering workspace.
Preserve existing working-tree changes; this task owns only active-table context and whole-order table moves.

## Specs

1. **S1 — Persistent table context**
   User request: "normalmente cuando estoy agregando producto a una mesa no me muestra sobre que mesa estou trabajando en mobile, como podemos mejorar esto, primero pensemos en ideas y luego decisimos cual aplicar"
   The mobile order/product workspace shows the active table label together with the order status and product count. The context remains visible while browsing products and scrolling.

2. **S2 — Whole-order table move**
   User decision: "Mover todo el pedido"
   The "Cambiar mesa" action moves the complete active order, including all products, to one available destination table. It must not move only one product.

3. **S3 — Confirm before moving**
   User decision: "Se solicita confirmación antes de aplicar el cambio."
   Changing a non-empty order's table requires explicit confirmation and leaves the order unchanged when cancelled.

4. **S4 — Accessible mobile interaction**
   The table context and change action use semantic controls, have visible focus, and remain usable on narrow screens with touch-sized targets.

5. **S5 — Optional mobile context visibility**
   User correction: "En la pestaña Pedido, ocultar este contexto. -> O sea tener al opcion de oculta pero si para poderse ver en mobile. En Web no es necesario esto."
   On mobile, the table context is hidden on the Pedido tab and visible on the Productos tab. Desktop does not need this context bar.

6. **S6 — Pending product count**
   User correction: "Creo que solo deberiamos mostrar no las 9 unidades porque algunas cosas ya estan pagadas entonces no esta por despacahar."
   The mobile context count shows only unpaid/pending product units, excluding units already paid.

7. **S7 — Add-product visual feedback**
   User correction: "Opcion 1 para el banner" and "si el nombre del producto es muy largo un desborde".
   The add feedback uses a visible check plus the full product name, without the prefix "Producto agregado:". Long names must remain readable without overflowing, and the feedback stays above the product content.

## Tasks
- T1 [S1] [S4] Add persistent mobile table context and table selector entry point. Route: inline web implementation. Commit: not created (working tree preserved).
- T2 [S2] [S3] Add whole-order table move behavior across shared ports, API, persistence, mock adapter, and web flow. Route: delegated writer plus parent integration. Commit: not created (working tree preserved).
- T3 [S1-S4] Add focused tests and run verification. Route: parent. Commit: not created (working tree preserved).
- T4 [S5] [S6] Adjust mobile context visibility and pending-unit count. Route: delegated bounded implementation. Commit: not created (working tree preserved).
- T5 [S7] Update add-product feedback presentation and overflow behavior. Route: inline web implementation. Commit: not created (working tree preserved).

## Log
- L1: "Listo aplicalo"
- L2: Verification: `pnpm test` passed with 563 tests passed and 61 skipped; `pnpm typecheck` passed; targeted ESLint passed; `git diff --check` passed. Full-repo lint remains blocked by the pre-existing unused `_receipt` parameter in `apps/web/src/features/ordering/components/AddItemPanel.test.tsx`. PostgreSQL integration tests were skipped because `DATABASE_URL` is unavailable.
- L3: "Creo que solo deberiamos mostrar no las 9 unidades porque algunas cosas ya estan pagadas entonces no esta por despacahar. y que este centrado este nuevo icono y que se peude ocultar en l tab de pedidos pero en el otro no este oculto y solo aparezca y tambien es necesario el titulo Mesa cuando ya esta el nombre directo de la mesa.Ademas antes teniamos un banner que al agregar un producto salia epro ahora se queda por atras y ademas no se muestra todo el producto que se agrega y no es necesario que este banner tenga el \"Producto agregado:....\" Si no solo el nombre y que que no se entrecorte pero algo mas como que demuestre sin palabras"
- L4: "En la pestaña Pedido, ocultar este contexto. -> O sea tener al opcion de oculta pero si para poderse ver en mobile. En Web no es necesario esto."
- L5: "Opcion 1 para el banner"
- L6: Verification after S5-S7: focused suite passed with 24 tests; final `pnpm test` passed with 564 tests passed and 61 skipped; final `pnpm typecheck` passed; targeted ESLint passed; `git diff --check` passed. PostgreSQL integration tests remain skipped because `DATABASE_URL` is unavailable. Existing React `act(...)` warnings remain non-failing.
