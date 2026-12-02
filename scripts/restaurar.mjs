// Restaura la base de datos desde un respaldo (normal o cifrado, el que llega por correo).
// Uso (con el servidor DETENIDO): npm run restaurar -- ruta/al/respaldo.db --confirmar
// Para un respaldo cifrado (.cifrado) define antes RESPALDO_CLAVE con la misma clave del servidor.
// Antes de reemplazarla guarda una copia de la base de datos actual, por si acaso.
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cargarConfig } from "../server/config.js";
import { descifrar, estaCifrado } from "../server/lib/cifrado.js";
import { comprobarRespaldo } from "../server/lib/respaldos.js";

const archivo = process.argv[2];
const confirmado = process.argv.includes("--confirmar");
const config = cargarConfig();
const destino = config.rutaBaseDeDatos;

if (!archivo || !existsSync(archivo)) {
  console.error("Indica el respaldo: npm run restaurar -- ruta/al/respaldo.db --confirmar");
  process.exit(1);
}

// Si está cifrado, se descifra primero a un archivo temporal junto a la base de datos
let origen = archivo;
const datos = readFileSync(archivo);
if (estaCifrado(datos)) {
  if (!config.respaldos.clave) {
    console.error("Este respaldo está cifrado: define RESPALDO_CLAVE con la clave del servidor.");
    process.exit(1);
  }
  origen = `${destino}.descifrado-temporal`;
  writeFileSync(origen, descifrar(datos, config.respaldos.clave));
}

try {
  const r = comprobarRespaldo(origen);
  console.log(`Respaldo válido: ${r.solicitudes} solicitudes (${Math.round(r.bytes / 1024)} KB).`);

  if (!confirmado) {
    console.log(`\nVa a reemplazar ${destino}.\nDetén el servidor y vuelve a ejecutar el comando con --confirmar.`);
  } else {
    if (existsSync(destino)) {
      const copia = `${destino}.antes-de-restaurar-${new Date().toISOString().replace(/[:.]/g, "-")}`;
      copyFileSync(destino, copia);
      console.log(`Copia de la base de datos actual: ${copia}`);
    }
    // Los archivos -wal y -shm pertenecen a la base anterior: si quedaran, mezclarían datos viejos
    for (const sufijo of ["-wal", "-shm"]) rmSync(destino + sufijo, { force: true });
    copyFileSync(origen, destino);
    console.log(`Base de datos restaurada en ${destino}. Ya puedes iniciar el servidor.`);
  }
} finally {
  if (origen !== archivo) rmSync(origen, { force: true });
}
