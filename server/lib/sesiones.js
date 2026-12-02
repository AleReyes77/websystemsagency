// Sesiones del panel. Al entrar con el token y el código de verificación se crea una llave nueva
// (rotación en cada inicio de sesión) que viaja en una cookie HttpOnly: JavaScript no la puede leer.
// Solo se guarda el hash de cada llave. Vence tras un rato sin uso o a las pocas horas, lo que pase
// primero; reiniciar el servidor cierra todas las sesiones.
import { createHash, randomBytes } from "node:crypto";

const MAXIMO_SESIONES = 20;

export function crearSesiones({ duracionMs = 8 * 3_600_000, inactividadMs = 30 * 60_000, ahora = Date.now } = {}) {
  const sesiones = new Map(); // hash de la llave -> { vence, ultimoUso }
  const hash = (llave) => createHash("sha256").update(String(llave)).digest("hex");

  function limpiar() {
    const t = ahora();
    for (const [h, s] of sesiones) if (s.vence <= t || t - s.ultimoUso > inactividadMs) sesiones.delete(h);
    // Si alguien abre sesiones sin parar, se descartan las más viejas
    while (sesiones.size >= MAXIMO_SESIONES) sesiones.delete(sesiones.keys().next().value);
  }

  return {
    abrir() {
      limpiar();
      const llave = randomBytes(32).toString("base64url");
      const t = ahora();
      sesiones.set(hash(llave), { vence: t + duracionMs, ultimoUso: t });
      return { llave, vence: new Date(t + duracionMs).toISOString(), maxAgeMs: duracionMs };
    },
    // Si es válida, renueva el tiempo de inactividad
    valida(llave) {
      if (!llave) return false;
      const h = hash(llave);
      const s = sesiones.get(h);
      if (!s) return false;
      const t = ahora();
      if (s.vence <= t || t - s.ultimoUso > inactividadMs) {
        sesiones.delete(h);
        return false;
      }
      s.ultimoUso = t;
      return true;
    },
    cerrar(llave) {
      sesiones.delete(hash(llave));
    },
  };
}
