export const routes = {
  root: "/",
  signIn: "/iniciar-sesion",
  signUp: "/crear-cuenta",
  home: "/inicio",
  customers: "/clientes",
  customerNew: "/clientes/nuevo",
  customer: (id: string) => `/clientes/${id}` as const,
  customerEdit: (id: string) => `/clientes/${id}/editar` as const,
  vehicles: "/vehiculos",
  addWork: "/agregar-trabajo",
  settings: "/ajustes",
} as const;

export const authRoutes = [routes.signIn, routes.signUp] as const;

export const appRoutes = [
  routes.home,
  routes.customers,
  routes.vehicles,
  routes.addWork,
  routes.settings,
] as const;

export const defaultSignedInRoute = routes.customers;
