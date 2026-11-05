#!/usr/bin/env node
/**
 * Drive Baynote auth (sign-in or sign-up) and capture proof artifacts.
 * Uses Playwright against VERIFY_BASE_URL. Does not start the server.
 *
 * Env: VERIFY_BASE_URL, VERIFY_ARTIFACT_DIR (required), E2E_EMAIL/E2E_PASSWORD optional.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const baseURL = process.env.VERIFY_BASE_URL ?? "http://127.0.0.1:3100";
const artifactDir = process.env.VERIFY_ARTIFACT_DIR;
if (!artifactDir) {
  console.error("VERIFY_ARTIFACT_DIR is required");
  process.exit(1);
}
fs.mkdirSync(artifactDir, { recursive: true });

const email =
  process.env.E2E_EMAIL ?? `verify+${Date.now()}@baynote.test`;
const password = process.env.E2E_PASSWORD ?? "baynote-verify-pass-123";
const existing = Boolean(process.env.E2E_EMAIL && process.env.E2E_PASSWORD);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ locale: "es-VE" });

try {
  if (existing) {
    await page.goto(`${baseURL}/iniciar-sesion`);
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();
  } else {
    await page.goto(`${baseURL}/crear-cuenta`);
    await page.locator("#email").fill(email);
    await page.locator("#displayName").fill("Verify Mecánico");
    await page.locator("#password").fill(password);
    await page.locator("#confirmPassword").fill(password);
    await page.locator("#workshopName").fill("Taller Verify");
    await page.locator("#markupPercent").fill("15");
    await page.locator("#laborRateDollars").fill("25.00");
    await page.getByRole("button", { name: "Crear mi cuenta" }).click();

    const checkEmail = page.getByText(
      "Revisa tu correo para confirmar la cuenta. Después puedes iniciar sesión.",
    );
    await Promise.race([
      page.waitForURL(/\/inicio/, { timeout: 30_000 }),
      checkEmail.waitFor({ state: "visible", timeout: 30_000 }),
    ]);
    if (await checkEmail.isVisible().catch(() => false)) {
      throw new Error(
        "Sign-up needs email confirmation. Disable confirm-email on the Supabase project or set E2E_EMAIL + E2E_PASSWORD.",
      );
    }
  }

  await page.waitForURL(/\/inicio/, { timeout: 30_000 });
  const heading = page.getByRole("heading", { name: "Inicio" });
  await heading.waitFor({ state: "visible", timeout: 15_000 });

  const shot = path.join(artifactDir, "sign-in-inicio.png");
  const ariaPath = path.join(artifactDir, "sign-in-inicio.aria.txt");
  await page.screenshot({ path: shot, fullPage: true });
  const aria = await page.locator("body").ariaSnapshot();
  fs.writeFileSync(
    ariaPath,
    [
      `feature: auth-sign-in`,
      `entry: ${existing ? "/iniciar-sesion" : "/crear-cuenta"}`,
      `url: ${page.url()}`,
      `email_mode: ${existing ? "E2E_EMAIL" : "signup"}`,
      "",
      aria,
    ].join("\n"),
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        url: page.url(),
        artifacts: { screenshot: shot, aria: ariaPath },
      },
      null,
      2,
    ),
  );
} catch (err) {
  const failShot = path.join(artifactDir, "sign-in-failure.png");
  await page.screenshot({ path: failShot, fullPage: true }).catch(() => {});
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
}
