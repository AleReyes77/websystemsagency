// Restaura la base de datos desde un respaldo.
// Uso (con el servidor DETENIDO): npm run restaurar -- ruta/al/respaldo.db --confirmar
// Antes de reemplazarla guarda una copia de la base de datos actual, por si acaso.
import { copyFileSync, existsSync, rmSync } from "node:fs";
import { cargarConfig } from "../server/config.js";
import { comprobarRespaldo } from "../server/lib/respaldos.js";

const archivo = process.argv[2];
const confirmado = process.argv.includes("--confirmar");
const config = cargarConfig();
const destino = config.rutaBaseDeDatos;

if (!archivo || !existsSync(archivo)) {
  console.error("Indica el respaldo: npm run restaurar -- ruta/al/respaldo.db --confirmar");
  process.exit(1);
}

const r = comprobarRespaldo(archivo);
console.log(`Respaldo válido: ${r.solicitudes} solicitudes (${Math.round(r.bytes / 1024)} KB).`);

if (!confirmado) {
  console.log(`\nVa a reemplazar ${destino}.\nDetén el servidor y vuelve a ejecutar el comando con --confirmar.`);
  process.exit(0);
}

if (existsSync(destino)) {
  const copia = `${destino}.antes-de-restaurar-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  copyFileSync(destino, copia);
  console.log(`Copia de la base de datos actual: ${copia}`);
}
// Los archivos -wal y -shm pertenecen a la base anterior: si quedaran, mezclarían datos viejos
for (const sufijo of ["-wal", "-shm"]) rmSync(destino + sufijo, { force: true });
copyFileSync(archivo, destino);
console.log(`Base de datos restaurada en ${destino}. Ya puedes iniciar el servidor.`);
