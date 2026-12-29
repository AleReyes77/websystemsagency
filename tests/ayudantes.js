// Arma una app de prueba con base de datos en memoria y un correo falso que registra los envíos.
import { randomBytes } from "node:crypto";
import { crearApp } from "../server/app.js";
import { cargarConfig } from "../server/config.js";
import { abrirBaseDeDatos } from "../server/db.js";
import { crearRegistro } from "../server/lib/registro.js";

export const TOKEN = "token-de-prueba-suficientemente-largo-123";

export const CLAVE_DATOS = randomBytes(32).toString("base64url");

export function crearPrueba(env = {}) {
  const config = cargarConfig({
    NODE_ENV: "test",
    DB_PATH: ":memory:",
    ADMIN_TOKEN: TOKEN,
    IP_SALT: "sal-de-prueba",
    DATOS_CLAVE: CLAVE_DATOS,
    LOG_LEVEL: "silencio",
    ...env,
  });
  const db = abrirBaseDeDatos(config.rutaBaseDeDatos, config.claveDatos);
  const enviados = [];
  const correo = {
    activo: true,
    notificarSolicitud: async (s) => {
      enviados.push(s);
      return true;
    },
  };
  const app = crearApp({ config, db, correo, registro: crearRegistro("silencio") });
  return { app, db, config, enviados };
}

// Una solicitud válida; abiertoEn de hace 10 s para no caer en el filtro antispam de rapidez
export const solicitudValida = (cambios = {}) => ({
  nombre: "Ana López",
  email: "ana@example.com",
  whatsapp: "",
  empresa: "Panadería Ana",
  servicio: "sitio-web",
  presupuesto: "500-1500",
  plazo: "1-mes",
  mensaje: "Necesito un sitio para mostrar mis productos y recibir pedidos.",
  acepta: true,
  origen: "pruebas",
  sitio_web: "",
  abiertoEn: Date.now() - 10_000,
  ...cambios,
});

export const conToken = (peticion) => peticion.set("Authorization", `Bearer ${TOKEN}`);
