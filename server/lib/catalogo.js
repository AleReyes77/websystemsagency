// Opciones del formulario de cotización y estados de cada solicitud.
// El formulario del sitio usa estos mismos valores (hay una prueba que lo verifica).

export const SERVICIOS = {
  "sitio-web": "Sitio web",
  "tienda-en-linea": "Tienda en línea",
  "app-movil": "App móvil",
  "software-a-medida": "Software a medida",
  rediseno: "Rediseño de un sitio",
  otro: "Otro",
};

export const PRESUPUESTOS = {
  "menos-500": "Menos de US$500",
  "500-1500": "US$500 a US$1,500",
  "1500-5000": "US$1,500 a US$5,000",
  "mas-5000": "Más de US$5,000",
  "no-se": "Todavía no lo sé",
};

export const PLAZOS = {
  urgente: "Lo antes posible",
  "1-mes": "En un mes",
  "1-3-meses": "De 1 a 3 meses",
  "sin-prisa": "Sin prisa",
};

export const ESTADOS = {
  nueva: "Nueva",
  contactada: "Contactada",
  propuesta: "Propuesta enviada",
  ganada: "Ganada",
  perdida: "Perdida",
  spam: "Spam",
};

export const etiqueta = (mapa, clave) => (clave ? mapa[clave] || clave : "");
