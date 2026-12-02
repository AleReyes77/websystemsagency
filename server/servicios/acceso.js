// Reglas para entrar al panel (sin nada de HTTP): token, código de verificación en dos pasos y sesiones.
import { crearVerificadorDeToken } from "../lib/credenciales.js";
import { verificarTotp } from "../lib/totp.js";

export function crearServicioAcceso({ config, sesiones, registro, ahora = Date.now }) {
  const tokenCorrecto = crearVerificadorDeToken(config);
  // Último intervalo de 30 s cuyo código ya se usó: un código robado no sirve dos veces
  let ultimoPasoUsado = -1;

  // Motivo por el que el panel no se puede usar, o null si está disponible
  function noDisponible() {
    if (!config.panelConfigurado) {
      return { error: "admin_desactivado", mensaje: "El panel está desactivado: define ADMIN_TOKEN_HASH en el servidor (npm run token)." };
    }
    if (config.exige2fa && !config.totpSecreto) {
      return { error: "falta_2fa", mensaje: "Por seguridad, el panel exige verificación en dos pasos: define ADMIN_TOTP_SECRET (npm run 2fa)." };
    }
    return null;
  }

  const fallo = (estado, error, mensaje) => ({ ok: false, estado, error, mensaje });

  return {
    noDisponible,
    usaDosPasos: () => Boolean(config.totpSecreto),

    // { ok: true, sesion: { llave, vence, maxAgeMs } } o { ok: false, estado, error, mensaje }
    iniciarSesion({ token, codigo }, { idPeticion } = {}) {
      const bloqueo = noDisponible();
      if (bloqueo) return fallo(503, bloqueo.error, bloqueo.mensaje);

      if (!tokenCorrecto(token)) {
        registro.aviso("intento fallido de entrar al panel", { id: idPeticion });
        return fallo(401, "no_autorizado", "Token inválido.");
      }
      if (config.totpSecreto) {
        if (!codigo) return fallo(401, "falta_codigo", "Escribe el código de 6 dígitos de tu app de autenticación.");
        const paso = verificarTotp(config.totpSecreto, codigo, ahora());
        if (paso === null || paso <= ultimoPasoUsado) {
          registro.aviso("código de verificación incorrecto en el panel", { id: idPeticion });
          return fallo(401, "codigo_invalido", "El código no es válido o ya se usó. Espera el siguiente.");
        }
        ultimoPasoUsado = paso;
      }
      registro.aviso("sesión del panel abierta", { id: idPeticion });
      return { ok: true, sesion: sesiones.abrir() };
    },

    sesionValida: (llave) => sesiones.valida(llave),
    cerrarSesion: (llave) => sesiones.cerrar(llave),

    // Solo en desarrollo, sin verificación en dos pasos: el token directo sirve para scripts y pruebas
    aceptaTokenDirecto: (token) => !config.totpSecreto && !config.produccion && tokenCorrecto(token),
  };
}
