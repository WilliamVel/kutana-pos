import { expect, test } from "@playwright/test";
import {
  expectMainOrderView,
  installStatefulPaymentFixture,
  paymentFixtureTable,
} from "./fixtures/stateful-payment-fixture.js";

const scenarios = [
  { name: "S1 sin pago", paidCents: 0, pending: "$15.12" },
  { name: "S2 pago parcial", paidCents: 392, pending: "$11.20" },
  { name: "S3 pago total", paidCents: 1512, pending: "$0.00" },
] as const;

for (const scenario of scenarios) {
  test(`${scenario.name}: tarjeta, resumen y cobro completo reflejan el saldo`, async ({
    page,
  }, testInfo) => {
    await installStatefulPaymentFixture(page, {
      initialTicketPaymentsCents: scenario.paidCents,
    });
    await page.goto("/");
    await page.locator(`[data-table-id="${paymentFixtureTable.id}"]`).click();
    await expectMainOrderView(page);

    const orderCard = page.locator(`[data-table-id="${paymentFixtureTable.id}"]`);
    const summary = page.locator("[data-layout-summary]");
    await expect(orderCard).toContainText(scenario.pending);
    await expect(summary).toContainText("Total de la orden");
    await expect(summary).toContainText("$15.12");
    await expect(summary).toContainText("Pagado");
    await expect(summary).toContainText(
      scenario.paidCents === 0 ? "$0.00" : scenario.paidCents === 392 ? "$3.92" : "$15.12",
    );
    await expect(summary).toContainText("Saldo pendiente");
    await expect(summary).toContainText(scenario.pending);

    const fullTableButton = page.getByRole("button", { name: "Pagar mesa completa" });
    await expect(fullTableButton).toBeVisible();
    if (scenario.paidCents === 1512) {
      await expect(fullTableButton).toBeDisabled();
    } else {
      await expect(fullTableButton).toBeEnabled();
    }

    await testInfo.attach("balance-evidence.json", {
      body: JSON.stringify(
        {
          scenario: scenario.name,
          paidCents: scenario.paidCents,
          expectedPending: scenario.pending,
          cardText: await orderCard.innerText(),
          summaryText: await summary.innerText(),
          fullTableCheckoutDisabled: await fullTableButton.isDisabled(),
        },
        null,
        2,
      ),
      contentType: "application/json",
    });
  });
}

test("S4 saldo cero: intenta cobrar productos pendientes sin backend real", async ({
  page,
}, testInfo) => {
  const paymentRequests: Array<Record<string, unknown>> = [];
  page.on("request", (request) => {
    if (request.url() === "http://localhost:3000/payments" && request.method() === "POST") {
      paymentRequests.push(request.postDataJSON() as Record<string, unknown>);
    }
  });

  await installStatefulPaymentFixture(page, { initialTicketPaymentsCents: 1512 });
  await page.goto("/");
  await page.locator(`[data-table-id="${paymentFixtureTable.id}"]`).click();
  await expectMainOrderView(page);

  await page.getByRole("button", { name: "Dividir cuenta" }).click();
  await page.getByRole("menuitem", { name: "Cobrar productos" }).click();
  const selection = page.locator('[aria-label="Seleccionar productos para cobrar"]');
  await expect(selection).toBeVisible();
  await selection.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Revisar y cobrar" }).click();
  await expect(
    page.locator('[role="dialog"][aria-labelledby="product-review-title"]'),
  ).toBeVisible();
  await page.getByRole("button", { name: /Cobrar \$/ }).click();

  await expect(page.getByRole("heading", { name: "Cobrar orden" })).toBeVisible();
  await page.getByRole("radio", { name: "Pago QR" }).click();
  await page.getByRole("checkbox", { name: "Confirmo que el pago QR fue recibido." }).check();
  const registerPaymentButton = page.getByRole("button", { name: /Registrar pago ·/ });
  const confirmationPossible = await registerPaymentButton.isEnabled();
  if (confirmationPossible) {
    await registerPaymentButton.click();
    await expectMainOrderView(page);
  }

  if (confirmationPossible) {
    expect(paymentRequests).toHaveLength(1);
  } else {
    expect(paymentRequests).toHaveLength(0);
  }

  await testInfo.attach("zero-balance-product-payment.json", {
    body: JSON.stringify(
      {
        selectionPossible: true,
        reviewPossible: true,
        confirmationPossible,
        paymentRequests,
        interceptedOnly: true,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });
  await testInfo.attach("zero-balance-product-payment.png", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
});
