// Punto de entrada: carga la configuración, abre la base de datos y arranca el servidor
// con apagado ordenado (termina las peticiones en curso y cierra la base de datos).
import { crearApp } from "./app.js";
import { cargarConfig } from "./config.js";
import { abrirBaseDeDatos } from "./db.js";
import { crearCorreo } from "./lib/correo.js";
import { crearRegistro } from "./lib/registro.js";
import { programarRespaldos } from "./lib/respaldos.js";

let config;
try {
  config = cargarConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const registro = crearRegistro(config.nivelRegistro);
let db;
try {
  db = abrirBaseDeDatos(config.rutaBaseDeDatos, config.claveDatos);
} catch (error) {
  registro.error("no se pudo abrir la base de datos", { error });
  process.exit(1);
}
const correo = crearCorreo(config.smtp, registro);
const app = crearApp({ config, db, registro, correo });

if (!config.panelConfigurado) registro.aviso("ADMIN_TOKEN_HASH no está definido: el panel /admin queda desactivado (npm run token)");
if (config.panelConfigurado && !config.totpSecreto) {
  if (config.exige2fa) registro.aviso("ADMIN_TOTP_SECRET no está definido: el panel queda bloqueado hasta activar la verificación en dos pasos (npm run 2fa)");
  else registro.aviso("Panel sin verificación en dos pasos: actívala con npm run 2fa antes de publicar");
}
if (config.tokenEnTextoPlano && config.produccion) registro.aviso("ADMIN_TOKEN está en texto plano: usa ADMIN_TOKEN_HASH (npm run token)");
if (config.salIpGenerada && config.produccion) registro.aviso("IP_SALT no está definido: se generó uno temporal");
if (!config.claveDatos) registro.aviso("DATOS_CLAVE no está definida: los correos y WhatsApp se guardan sin cifrar (npm run clave)");
if (!config.smtp) registro.info("SMTP no configurado: las solicitudes y los errores solo se guardan en la base de datos");
if (config.respaldos.activos && !config.respaldos.clave && config.produccion) {
  registro.aviso("Sin copia de los respaldos fuera del servidor: define RESPALDO_CLAVE y SMTP, o descárgalos desde el panel");
}

const detenerRespaldos = config.respaldos.activos ? programarRespaldos({ db, config, registro, correo }) : () => {};

const servidor = app.listen(config.puerto, config.host, () => {
  registro.info("servidor listo", { url: `http://localhost:${config.puerto}`, entorno: config.entorno, carpeta: config.carpetaPublica });
});
servidor.keepAliveTimeout = 65_000;
servidor.headersTimeout = 66_000;

let cerrando = false;
function apagar(senal) {
  if (cerrando) return;
  cerrando = true;
  registro.info("apagando", { senal });
  detenerRespaldos();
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
