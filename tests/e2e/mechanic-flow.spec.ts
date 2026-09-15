import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

/**
 * Core mechanic notebook flow (Spanish UI).
 * Needs a running app pointed at a dedicated Supabase project
 * (confirm-email off for sign-up path). See docs/e2e.md.
 */

const customerName = `Cliente E2E ${Date.now()}`;
const photoFixture = path.join(__dirname, "fixtures", "sample.jpg");

function credentials() {
  const email =
    process.env.E2E_EMAIL ??
    `e2e+${Date.now()}@baynote.test`;
  const password = process.env.E2E_PASSWORD ?? "baynote-e2e-pass-123";
  const existing = Boolean(process.env.E2E_EMAIL && process.env.E2E_PASSWORD);
  return { email, password, existing };
}

async function signInOrUp(page: Page) {
  const { email, password, existing } = credentials();

  if (existing) {
    await page.goto("/iniciar-sesion");
    await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();
  } else {
    await page.goto("/crear-cuenta");
    await expect(page.getByRole("heading", { name: "Crear cuenta" })).toBeVisible();
    await page.locator("#email").fill(email);
    await page.locator("#displayName").fill("E2E Mecánico");
    await page.locator("#password").fill(password);
    await page.locator("#confirmPassword").fill(password);
    await page.locator("#workshopName").fill("Taller E2E");
    await page.locator("#markupPercent").fill("15");
    await page.locator("#laborRateDollars").fill("25.00");
    await page.getByRole("button", { name: "Crear mi cuenta" }).click();

    const checkEmailMessage = page.getByText(
      "Revisa tu correo para confirmar la cuenta. Después puedes iniciar sesión.",
    );

    await Promise.race([
      page.waitForURL(/\/inicio/, { timeout: 30_000 }),
      checkEmailMessage.waitFor({ state: "visible", timeout: 30_000 }),
    ]);

    if (await checkEmailMessage.isVisible()) {
      throw new Error(
        "Sign-up did not create a session because email confirmation is enabled. Disable confirm email for the e2e Supabase project or run with E2E_EMAIL and E2E_PASSWORD for an existing confirmed user.",
      );
    }
  }

  await expect(page).toHaveURL(/\/inicio/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
}

async function pickToday(page: Page, triggerId: string) {
  await page.locator(`#${triggerId}`).click();
  const today = page.locator('[data-day][data-today="true"], button[name="day"][aria-selected="true"], .rdp-day_today, [data-today]');
  // react-day-picker v9 uses data-day buttons
  const dayButton = page.locator("button[data-day]").filter({ hasText: new RegExp(`^${new Date().getDate()}$`) }).first();
  if (await dayButton.count()) {
    await dayButton.click();
  } else if (await today.count()) {
    await today.first().click();
  } else {
    await page.locator('[role="gridcell"] button').first().click();
  }
}

test.describe("mechanic core flow", () => {
  test("customer → vehicles → job → complete → archive", async ({ page }) => {
    test.setTimeout(180_000);
    await signInOrUp(page);

    // Spanish nav
    await expect(page.getByRole("link", { name: "Clientes" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Trabajos" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Agregar trabajo" }).first()).toBeVisible();

    // Create customer
    await page.getByRole("link", { name: "Clientes" }).first().click();
    await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
    await page.getByRole("link", { name: "Agregar cliente" }).first().click();
    await page.locator("#name").fill(customerName);
    await page.locator("#phone").fill("+58 412 555 9999");
    await page.getByRole("button", { name: "Guardar cliente" }).click();
    await expect(page.getByRole("heading", { name: customerName })).toBeVisible({
      timeout: 20_000,
    });

    // Two vehicles
    for (const vehicle of [
      { make: "Toyota", model: "Yaris", year: "2016", km: "50000" },
      { make: "Honda", model: "Civic", year: "2019", km: "32000" },
    ]) {
      const vehicleLabel = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
      await page.getByRole("link", { name: "Agregar vehículo" }).click();
      await page.locator("#make").fill(vehicle.make);
      await page.locator("#model").fill(vehicle.model);
      await page.locator("#year").fill(vehicle.year);
      await page.locator("#currentKm").fill(vehicle.km);
      await page.getByRole("button", { name: "Guardar vehículo" }).click();
      await expect(page.getByRole("heading", { name: vehicleLabel })).toBeVisible({
        timeout: 20_000,
      });
      await page.getByRole("link", { name: customerName }).click();
      await expect(page.getByText(vehicleLabel)).toBeVisible();
      await expect(page.getByRole("heading", { name: customerName })).toBeVisible({
        timeout: 20_000,
      });
    }

    // Open first vehicle → add job (main CTA, not the shell nav link)
    await page.getByRole("link", { name: /2016 Toyota Yaris/ }).click();
    await expect(page.getByRole("heading", { name: /2016 Toyota Yaris/ })).toBeVisible({
      timeout: 20_000,
    });
    await page.locator("main").getByRole("link", { name: "Agregar trabajo" }).click();
    await expect(page.getByRole("heading", { name: "Agregar trabajo" })).toBeVisible();
    await expect(page.locator("#vehicleId")).toContainText(/Toyota Yaris/);

    await page.locator("#title").fill("Cambio de aceite E2E");
    await pickToday(page, "date");
    await page.locator("#km").fill("50500");
    await page.locator("#description").fill("Aceite y filtro para prueba e2e.");
    await page.getByRole("button", { name: "Guardar trabajo" }).click();
    await expect(page.getByRole("heading", { name: "Cambio de aceite E2E" })).toBeVisible({
      timeout: 20_000,
    });

    // Part
    await page.getByRole("button", { name: "Agregar repuesto" }).click();
    await page.locator("#part-name").fill("Filtro de aceite");
    await page.locator("#part-qty").fill("1");
    await page.locator("#part-cost").fill("12.00");
    await page.getByRole("button", { name: "Guardar repuesto" }).click();
    await expect(page.getByText("Filtro de aceite")).toBeVisible({ timeout: 15_000 });

    // Labor
    await page.getByRole("button", { name: "Agregar mano de obra" }).click();
    await page.locator("#labor-description").fill("Cambio de aceite");
    await page.locator("#labor-hours").fill("0");
    await page.locator("#labor-minutes").fill("45");
    await page.locator("#labor-rate").fill("25.00");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(
      page.locator("main").getByText("Cambio de aceite", { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    // Photo
    await page.locator('input[type="file"]').setInputFiles(photoFixture);
    await expect(page.getByText("Vista previa")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(page.getByText("1 foto", { exact: true })).toBeVisible({
      timeout: 20_000,
    });

    // Complete — status shows on badge + combobox; assert the combobox value
    await page.getByRole("button", { name: "Completar" }).click();
    await expect(page.getByRole("combobox", { name: "Cambiar estado" })).toHaveText(
      "Completado",
      { timeout: 20_000 },
    );
    await expect(page.getByRole("button", { name: "Completar" })).toHaveCount(0);

    // Timeline on vehicle (title appears in Último servicio + Historial)
    await page.getByRole("link", { name: "Volver al vehículo" }).click();
    await expect(page.getByRole("heading", { name: /2016 Toyota Yaris/ })).toBeVisible({
      timeout: 20_000,
    });
    const history = page.locator('[data-slot="card"]').filter({ hasText: "Historial" });
    await expect(history.getByText("Cambio de aceite E2E")).toBeVisible();
    await expect(history.getByText("50.500 km")).toBeVisible();
    await expect(history.getByText("Completado")).toBeVisible();

    // Archive customer; history via archived toggle
    await page.getByRole("link", { name: customerName }).click();
    await expect(page.getByRole("heading", { name: customerName })).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: "Archivar" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Archivar" })
      .click();
    await expect(
      page.getByRole("heading", { name: customerName }).locator("..").getByText("Archivado"),
    ).toBeVisible({ timeout: 20_000 });

    await page.getByRole("link", { name: "Clientes" }).first().click();
    await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
    await expect(page.getByRole("link", { name: customerName })).toHaveCount(0);
    await page.getByRole("link", { name: "Ver archivados" }).click();
    await expect(page.getByRole("link", { name: customerName })).toBeVisible();
    await page.getByRole("link", { name: customerName }).click();
    await expect(page.getByRole("heading", { name: customerName })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/2016 Toyota Yaris/)).toBeVisible();
  });
});
