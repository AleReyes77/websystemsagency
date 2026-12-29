// Crea ahora un respaldo de la base de datos (además del automático diario del servidor).
// Uso: npm run respaldo
import { cargarConfig } from "../server/config.js";
import { abrirBaseDeDatos } from "../server/db.js";
import { respaldoDiario } from "../server/lib/respaldos.js";

const config = cargarConfig();
const db = abrirBaseDeDatos(config.rutaBaseDeDatos, config.claveDatos);
try {
  const r = respaldoDiario({ db, carpeta: config.respaldos.carpeta, conservar: config.respaldos.conservar });
  console.log(`Respaldo listo y comprobado: ${r.ruta}`);
  console.log(`${r.solicitudes} solicitudes, ${Math.round(r.bytes / 1024)} KB. Copia este archivo también fuera del servidor.`);
} finally {
  db.close();
}
