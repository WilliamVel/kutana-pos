# Playwright payment balance regression
Repository: `inventory-system`
Scope: permanent Playwright regression and fixture changes only; no production code, migrations, seeds, commits, push, or deploy.

## Specs
1. The base branch must include commit `d0a28a5` from `origin/main`: `fix(web): reconcile order balances with ticket payments`.
2. "Agregá una prueba permanente con una orden de $15.12 y un ticket abierto. Probá tres escenarios: sin pago ($15.12 pendientes), con $3.92 pagados ($11.20 pendientes) y con $15.12 pagados ($0.00 pendientes). Verificá que la tarjeta, el resumen y «Pagar mesa completa» coincidan, y que el botón de cobro esté deshabilitado cuando el saldo es cero."
3. "En el escenario de saldo cero, si todavía hay productos marcados como «Pendientes», intentá entrar por «Dividir cuenta → Cobrar productos». Verificá si se puede seleccionar, llegar a confirmar o emitir una solicitud de pago. Si se emite, interceptala y registrala como evidencia: no dejes que llegue a un backend real."
4. "Usá datos ficticios y una API interceptada por Playwright. No toques la base real, ni ejecutes migraciones o seeds. En esta primera ronda, modificá solo pruebas y fixtures: si encontrás un bug, reproducilo y reportalo antes de corregir código de producción. No hagas commit, push ni deploy."

## Tasks
- T1 [S1-S4] route: inline; commit: pending — Extend the existing payment fixture only as needed for an open ticket and observable intercepted state.
- T2 [S2-S4] route: inline; commit: pending — Add the permanent Playwright regression covering the three balance states and zero-balance product-payment attempt.
- T3 [S1-S4] route: inline; commit: pending — Run Chromium, collect traces/screenshots/request evidence, and report pass/fail findings without production fixes.

## Log
L1: Quiero empezar una primera ronda de detección de bugs en KUTANA POS con Playwright. Trabajá sobre el repositorio inventory-system y verificá que la rama base incluya el commit d0a28a5 de origin/main: fix(web): reconcile order balances with ticket payments. Si hay cambios locales, preservalos.

Objetivo de esta sesión: dejar una regresión permanente del saldo de mesa y verificar si se puede iniciar un cobro por producto cuando el saldo de la mesa ya es $0.00.

1. Revisá apps/web/e2e/, playwright.config.ts y el fixture stateful-payment-fixture.ts. Reutilizá la infraestructura existente.
2. Agregá una prueba permanente con una orden de $15.12 y un ticket abierto. Probá tres escenarios: sin pago ($15.12 pendientes), con $3.92 pagados ($11.20 pendientes) y con $15.12 pagados ($0.00 pendientes). Verificá que la tarjeta, el resumen y «Pagar mesa completa» coincidan, y que el botón de cobro esté deshabilitado cuando el saldo es cero.
3. En el escenario de saldo cero, si todavía hay productos marcados como «Pendientes», intentá entrar por «Dividir cuenta → Cobrar productos». Verificá si se puede seleccionar, llegar a confirmar o emitir una solicitud de pago. Si se emite, interceptala y registrala como evidencia: no dejes que llegue a un backend real.
4. Ejecutá las pruebas en Chromium. Reportame cuáles pasaron y, para cada hallazgo, los pasos, lo esperado, lo que ocurrió y la ruta de la traza o captura si se generó. Usá datos ficticios y una API interceptada por Playwright. No toques la base real, ni ejecutes migraciones o seeds. En esta primera ronda, modificá solo pruebas y fixtures: si encontrás un bug, reproducilo y reportalo antes de corregir código de producción. No hagas commit, push ni deploy.

L2: Verificación Chromium enfocada (`pnpm exec playwright test e2e/payment-balance-regression.spec.ts --project=chromium`): 3 pasaron y 1 falló de forma reproducible. S1 sin pago y S2 con $3.92 pasaron; S3 con $15.12 pagados confirmó tarjeta/resumen en $0.00 pero falló porque «Pagar mesa completa» quedó habilitado; S4 permitió seleccionar productos y llegar a la pantalla de cobro, dejó el botón «Registrar pago» deshabilitado y no emitió `POST /payments`. Evidencia: `apps/web/test-results/payment-balance-regression-cfe68--completo-reflejan-el-saldo-chromium/error-context.md`. No se modificó producción.
