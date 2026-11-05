export const routes = {
  root: "/",
  signIn: "/iniciar-sesion",
  signUp: "/crear-cuenta",
  /** Request a password-reset email (logged out). */
  forgotPassword: "/olvidar-contrasena",
  /** Set a new password after opening the recovery email link. */
  updatePassword: "/nueva-contrasena",
  /** PKCE code exchange for email links (recovery / confirm). */
  authCallback: "/auth/callback",
  /** Token-hash exchange when Auth email templates use `token_hash`. */
  authConfirm: "/auth/confirm",
  home: "/inicio",
  customers: "/clientes",
  customerNew: "/clientes/nuevo",
  customer: (id: string) => `/clientes/${id}` as const,
  customerEdit: (id: string) => `/clientes/${id}/editar` as const,
  customerVehicleNew: (customerId: string) =>
    `/clientes/${customerId}/vehiculos/nuevo` as const,
  vehicles: "/vehiculos",
  vehicleNew: "/vehiculos/nuevo",
  vehicle: (id: string) => `/vehiculos/${id}` as const,
  vehicleEdit: (id: string) => `/vehiculos/${id}/editar` as const,
  works: "/trabajos",
  addWork: "/agregar-trabajo",
  work: (id: string, opts?: { from?: "list" }) =>
    opts?.from === "list"
      ? (`/trabajos/${id}?from=list` as const)
      : (`/trabajos/${id}` as const),
  workEdit: (id: string, opts?: { from?: "list" }) =>
    opts?.from === "list"
      ? (`/trabajos/${id}/editar?from=list` as const)
      : (`/trabajos/${id}/editar` as const),
  settings: "/ajustes",
  /** Named Ajustes pane (`taller` | `pagos` | `equipo` | `cuenta`). */
  settingsSection: (section: string) => `/ajustes/${section}` as const,
  liquidations: "/liquidaciones",
  liquidationNew: "/liquidaciones/nueva",
  liquidation: (id: string) => `/liquidaciones/${id}` as const,
  /** Owner Finanzas cash ledger (ADR 0009 / #176). */
  caja: "/caja",
  /** Caja movement list page (`page` is 1-based; page 1 omits the query). */
  cajaPage: (page: number) =>
    page <= 1 ? ("/caja" as const) : (`/caja?page=${page}` as const),
  /** Owner Nómina under Caja (ADR 0009 / #178). */
  cajaNomina: "/caja/nomina",
  /** Free owe-line assignment under Caja (ADR 0009 / #178). */
  cajaAssign: "/caja/asignar",
  /** Owner outbound member payment accounts (ADR 0009 / #177). Owner uses Pagos. */
  cuentas: "/cuentas",
  cuentaMember: (userId: string) => `/cuentas/${userId}` as const,
  /** Owner service-provider log book + pay (ADR 0009 / #177–#180). */
  providers: "/proveedores",
  providerNew: "/proveedores/nuevo",
  providerPay: "/proveedores/pagar",
  provider: (id: string) => `/proveedores/${id}` as const,
  providerEdit: (id: string) => `/proveedores/${id}/editar` as const,
  /** Owner take-profit / utilidad retiro (ADR 0009 / #180). */
  utilidad: "/utilidad",
  /** Earnings / shop overview (ADR 0009 / #181). */
  resumen: "/resumen",
  /** Owner Resumen movement list page (`page` is 1-based; page 1 omits the query). */
  resumenPage: (page: number) =>
    page <= 1 ? ("/resumen" as const) : (`/resumen?page=${page}` as const),
  /** Legacy member nómina path — redirects to Resumen. */
  myNomina: "/nomina",
  /** Multi-use workshop invite accept (raw token in path). */
  invite: (token: string) => `/invitar/${token}` as const,
  /** Unauthenticated client job share view (`share_token`). */
  publicJob: (shareToken: string) => `/t/${shareToken}` as const,
  /** Unauthenticated liquidation payment page. */
  publicLiquidation: (shareToken: string) =>
    `/t/l/${shareToken}` as const,
  /** Unauthenticated installment (abono) payment page. */
  publicLiquidationInstallment: (shareToken: string) =>
    `/t/l/i/${shareToken}` as const,
  /** Mechanic print/PDF quote surface for a job. Pass `print: true` to auto-open the print dialog. */
  workQuote: (id: string, opts?: { print?: boolean }) =>
    opts?.print
      ? (`/trabajos/${id}/cotizacion?print=1` as const)
      : (`/trabajos/${id}/cotizacion` as const),
} as const;

/** Query value used when navigating list → job detail (back-to-list affordance). */
export const workFromListParam = "list" as const;

export const authRoutes = [
  routes.signIn,
  routes.signUp,
  routes.forgotPassword,
] as const;

/** Unauthenticated Auth handlers (email link exchange). */
export const authExchangeRoutes = [
  routes.authCallback,
  routes.authConfirm,
] as const;

/** Dummy base so `new URL(next, base)` can detect open redirects (e.g. `/\\evil`). */
const AUTH_NEXT_BASE = "https://baynote.invalid";

/**
 * Allow only same-origin relative paths for `next` after Auth redirects.
 * Rejects protocol-relative (`//evil`), absolute URLs, backslash / control
 * chars, and anything whose URL-parsed origin leaves AUTH_NEXT_BASE.
 */
export function safeAuthNextPath(
  next: string | null | undefined,
  fallback: string,
): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return fallback;
  }
  // `\` / controls / encoded `\` — URL parsers treat `/\\host` as https://host
  if (/[\u0000-\u001F\u007F\\]|%5c/i.test(next)) {
    return fallback;
  }
  try {
    const url = new URL(next, AUTH_NEXT_BASE);
    if (url.origin !== AUTH_NEXT_BASE) {
      return fallback;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export const appRoutes = [
  routes.home,
  routes.customers,
  routes.vehicles,
  routes.works,
  routes.addWork,
  routes.liquidations,
  routes.caja,
  routes.cuentas,
  routes.providers,
  routes.utilidad,
  routes.resumen,
  routes.myNomina,
  routes.settings,
] as const;

export const defaultSignedInRoute = routes.home;
