# Create customer

Create customer lets a mechanic add a cliente with name (and optional phone) and find that customer again from **Clientes**.

## Sub-features

- `customer-open-form` opens the add-customer form from the list.
- `customer-save` persists name/phone and shows the customer heading.
- `customer-list-roundtrip` finds the new customer from **Clientes**.

## How to get to it (user POV)

- From home or shell, open **Clientes**, then **Agregar cliente**.
- Submit **Guardar cliente**.

## Driving it with Playwright

Preconditions:

- Signed in (see [auth-sign-in](./auth-sign-in.md)); heading `Inicio` visible.
- Pick a unique name, e.g. `Cliente Verify <timestamp>`.

- **Open list.** Click nav link `Clientes`. Observable: heading `Clientes`.
- **Open form.** Click link `Agregar cliente`. Fill `#name` and `#phone`.
- **Save.** Click button `Guardar cliente`. Observable: heading equals the customer name within ~20s.
- **List roundtrip.** Click `Clientes`, then the customer link by name. Observable: same heading.
- **Proof.** Screenshot + ARIA of the customer detail page under `$ARTIFACT_DIR/create-customer/`, recording the name used.

Manual Playwright sketch (same selectors as `tests/e2e/mechanic-flow.spec.ts`):

```js
await page.getByRole("link", { name: "Clientes" }).first().click();
await page.getByRole("link", { name: "Agregar cliente" }).first().click();
await page.locator("#name").fill(customerName);
await page.locator("#phone").fill("+58 412 555 9999");
await page.getByRole("button", { name: "Guardar cliente" }).click();
await expect(page.getByRole("heading", { name: customerName })).toBeVisible();
```

## Gotchas

- Duplicate names are allowed by the product; use a timestamp so list assertions stay unique.
- After archive, the name disappears from the active list — use **Ver archivados** (see mechanic job flow), not this feature, to prove archive.
