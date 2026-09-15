export const routes = {
  root: "/",
  signIn: "/iniciar-sesion",
  signUp: "/crear-cuenta",
  home: "/inicio",
  customers: "/clientes",
  customerNew: "/clientes/nuevo",
  customer: (id: string) => `/clientes/${id}` as const,
  customerEdit: (id: string) => `/clientes/${id}/editar` as const,
  customerVehicleNew: (customerId: string) =>
    `/clientes/${customerId}/vehiculos/nuevo` as const,
  vehicles: "/vehiculos",
  vehicle: (id: string) => `/vehiculos/${id}` as const,
  vehicleEdit: (id: string) => `/vehiculos/${id}/editar` as const,
  works: "/trabajos",
  addWork: "/agregar-trabajo",
  work: (id: string) => `/trabajos/${id}` as const,
  workEdit: (id: string) => `/trabajos/${id}/editar` as const,
  settings: "/ajustes",
} as const;

export const authRoutes = [routes.signIn, routes.signUp] as const;

export const appRoutes = [
  routes.home,
  routes.customers,
  routes.vehicles,
  routes.works,
  routes.addWork,
  routes.settings,
] as const;

export const defaultSignedInRoute = routes.home;
