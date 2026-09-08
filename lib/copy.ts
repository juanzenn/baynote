export const copy = {
  appName: "Baynote",
  tagline: "Libreta de mantenimiento para tu taller",

  nav: {
    home: "Inicio",
    customers: "Clientes",
    vehicles: "Vehículos",
    addWork: "Agregar trabajo",
    settings: "Ajustes",
    openMenu: "Abrir menú",
    closeMenu: "Cerrar menú",
    untitledWorkshop: "Tu taller",
  },

  auth: {
    signIn: "Iniciar sesión",
    signUp: "Crear cuenta",
    signOut: "Cerrar sesión",
    email: "Correo",
    password: "Contraseña",
    confirmPassword: "Confirmar contraseña",
    noAccount: "¿No tienes cuenta?",
    hasAccount: "¿Ya tienes cuenta?",
    submitSignIn: "Entrar",
    submitSignUp: "Crear mi cuenta",
    checkEmail:
      "Revisa tu correo para confirmar la cuenta. Después puedes iniciar sesión.",
    errors: {
      invalidCredentials: "Correo o contraseña incorrectos.",
      emailTaken: "Este correo ya tiene una cuenta.",
      emailNotConfirmed: "Confirma tu correo antes de iniciar sesión.",
      weakPassword: "La contraseña es demasiado corta.",
      invalidEmail: "Ese correo no es válido.",
      mismatch: "Las contraseñas no coinciden.",
      required: "Este campo es obligatorio.",
      minPassword: "Usa al menos 8 caracteres.",
      unauthenticated: "Tienes que iniciar sesión.",
      missingConfig:
        "Baynote no está conectado a Supabase. Revisa las variables de entorno.",
      generic: "No se pudo completar. Inténtalo de nuevo.",
    },
  },

  settings: {
    title: "Ajustes",
    workshop: "Taller",
    workshopName: "Nombre del taller",
    workshopNamePlaceholder: "Ej. Taller El Motor",
    markup: "Recargo de repuestos",
    markupHint: "Porcentaje que se suma al costo de cada repuesto.",
    markupSuffix: "%",
    laborRate: "Tarifa por hora",
    laborRateHint: "Valor por defecto de la mano de obra, en USD.",
    laborRatePrefix: "$",
    save: "Guardar cambios",
    saved: "Ajustes guardados.",
    passwordSection: "Cambiar contraseña",
    currentPassword: "Contraseña actual",
    newPassword: "Nueva contraseña",
    confirmNewPassword: "Confirmar nueva contraseña",
    changePassword: "Actualizar contraseña",
    passwordChanged: "Contraseña actualizada.",
    account: "Cuenta",
    signedInAs: "Sesión de",
    errors: {
      markup: "El recargo debe ser un porcentaje entre 0 y 1000.",
      laborRate: "La tarifa debe ser un monto en USD mayor o igual a 0.",
      workshopName: "El nombre del taller es demasiado largo.",
      password: "No se pudo cambiar la contraseña.",
      currentPassword: "La contraseña actual no es correcta.",
      samePassword: "La nueva contraseña debe ser distinta a la actual.",
      save: "No se pudieron guardar los ajustes.",
    },
  },

  placeholders: {
    comingSoon: "Esta sección llega pronto.",
    home: "Aquí vas a ver el resumen de tu taller: trabajos del mes y próximos servicios.",
    customers:
      "Aquí vas a registrar a tus clientes. Nombre, teléfono o correo, y sus vehículos.",
    vehicles:
      "Aquí vas a ver todos los vehículos del taller, con placa y kilometraje.",
    addWork:
      "Desde aquí vas a agregar un trabajo a un vehículo: notas, repuestos, mano de obra y fotos.",
  },

  common: {
    loading: "Cargando…",
    errorTitle: "Algo salió mal",
    errorBody: "Recarga la página e inténtalo otra vez.",
    notFoundTitle: "Página no encontrada",
    notFoundBody: "Esa ruta no existe.",
    backHome: "Ir a Clientes",
    retry: "Reintentar",
  },
} as const;
