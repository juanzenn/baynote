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
    await page.locator("#password").fill(password);
    await page.locator("#confirmPassword").fill(password);
    await page.getByRole("button", { name: "Crear mi cuenta" }).click();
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
      await page.getByRole("link", { name: "Agregar vehículo" }).click();
      await page.locator("#make").fill(vehicle.make);
      await page.locator("#model").fill(vehicle.model);
      await page.locator("#year").fill(vehicle.year);
      await page.locator("#currentKm").fill(vehicle.km);
      await page.getByRole("button", { name: "Guardar vehículo" }).click();
      await expect(page.getByRole("heading", { name: customerName })).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByText(`${vehicle.year} ${vehicle.make} ${vehicle.model}`)).toBeVisible();
    }

    // Open first vehicle → add job
    await page.getByRole("link", { name: /2016 Toyota Yaris/ }).click();
    await page.getByRole("link", { name: "Agregar trabajo" }).first().click();
    await expect(page.getByRole("heading", { name: "Agregar trabajo" })).toBeVisible();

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
    await expect(page.getByText("Cambio de aceite").first()).toBeVisible({
      timeout: 15_000,
    });

    // Photo
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(photoFixture);
    await expect(page.getByText("Vista previa")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(page.getByText(/1 foto|Antes/)).toBeVisible({ timeout: 20_000 });

    // Complete
    await page.getByRole("button", { name: "Completar" }).click();
    await expect(page.getByText("Completado")).toBeVisible({ timeout: 20_000 });

    // Timeline on vehicle
    await page.getByRole("link", { name: "Volver al vehículo" }).click();
    await expect(page.getByText("Cambio de aceite E2E")).toBeVisible();
    await expect(page.getByText(/50[\u00a0 ]?500 km|50\.500 km|50500/)).toBeVisible();

    // Archive customer; history via archived toggle
    await page.getByRole("link", { name: customerName }).click();
    await page.getByRole("button", { name: "Archivar" }).click();
    await page.getByRole("button", { name: "Archivar" }).last().click();
    await page.getByRole("link", { name: "Clientes" }).first().click();
    await expect(page.getByRole("link", { name: customerName })).toHaveCount(0);
    await page.getByRole("link", { name: "Ver archivados" }).click();
    await expect(page.getByRole("link", { name: customerName })).toBeVisible();
    await page.getByRole("link", { name: customerName }).click();
    await expect(page.getByText(/2016 Toyota Yaris/)).toBeVisible();
  });
});
