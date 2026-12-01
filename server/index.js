// Punto de entrada: carga la configuración, abre la base de datos y arranca el servidor
// con apagado ordenado (termina las peticiones en curso y cierra la base de datos).
import { crearApp } from "./app.js";
import { cargarConfig } from "./config.js";
import { abrirBaseDeDatos } from "./db.js";
import { crearRegistro } from "./lib/registro.js";

let config;
try {
  config = cargarConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const registro = crearRegistro(config.nivelRegistro);
const db = abrirBaseDeDatos(config.rutaBaseDeDatos);
const app = crearApp({ config, db, registro });

if (!config.adminToken) registro.aviso("ADMIN_TOKEN no está definido: el panel /admin queda desactivado");
if (config.salIpGenerada && config.produccion) registro.aviso("IP_SALT no está definido: se generó uno temporal");
if (!config.smtp) registro.info("SMTP no configurado: las solicitudes solo se guardan en la base de datos");

const servidor = app.listen(config.puerto, config.host, () => {
  registro.info("servidor listo", { url: `http://localhost:${config.puerto}`, entorno: config.entorno });
});
servidor.keepAliveTimeout = 65_000;
servidor.headersTimeout = 66_000;

let cerrando = false;
function apagar(senal) {
  if (cerrando) return;
  cerrando = true;
  registro.info("apagando", { senal });
  servidor.close(() => {
    db.close();
    registro.info("apagado completo");
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => apagar("SIGTERM"));
process.on("SIGINT", () => apagar("SIGINT"));
process.on("unhandledRejection", (error) => registro.error("promesa rechazada sin manejar", { error }));
