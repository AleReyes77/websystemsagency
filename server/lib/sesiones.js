// Sesiones del panel. Al entrar con el token (y el código de verificación) se entrega una llave
// temporal: así el ADMIN_TOKEN no queda guardado en el navegador. Solo se guarda el hash de cada llave;
// reiniciar el servidor cierra todas las sesiones.
import { createHash, randomBytes } from "node:crypto";

const MAXIMO_SESIONES = 20;

export function crearSesiones({ duracionMs = 8 * 3_600_000, ahora = Date.now } = {}) {
  const sesiones = new Map(); // hash de la llave -> vence (ms)
  const hash = (llave) => createHash("sha256").update(String(llave)).digest("hex");

  function limpiar() {
    const t = ahora();
    for (const [h, vence] of sesiones) if (vence <= t) sesiones.delete(h);
    // Si alguien abre sesiones sin parar, se descartan las más viejas
    while (sesiones.size >= MAXIMO_SESIONES) sesiones.delete(sesiones.keys().next().value);
  }

  return {
    abrir() {
      limpiar();
      const llave = randomBytes(32).toString("base64url");
      const vence = ahora() + duracionMs;
      sesiones.set(hash(llave), vence);
      return { llave, vence: new Date(vence).toISOString() };
    },
    valida(llave) {
      if (!llave) return false;
      const h = hash(llave);
      const vence = sesiones.get(h);
      if (!vence) return false;
      if (vence <= ahora()) {
        sesiones.delete(h);
        return false;
      }
      return true;
    },
    cerrar(llave) {
      sesiones.delete(hash(llave));
    },
  };
}
