// Reglas de negocio de las solicitudes de cotización, separadas de Express: antispam, duplicados,
// marcado de spam y aviso por correo. Las rutas solo traducen HTTP a estas funciones y viceversa.
import { createHash, randomUUID } from "node:crypto";
import { SERVICIOS, etiqueta } from "../lib/catalogo.js";

const VENTANA_DUPLICADOS_MS = 10 * 60_000;
const ESPERA_MINIMA_MS = 3000; // nadie llena el formulario en menos de 3 segundos

// Mensajes con muchos enlaces casi siempre son spam: se guardan marcados para revisarlos
const pareceSpam = (texto) => (texto.match(/https?:\/\/|www\./gi) || []).length > 3;

export function crearServicioSolicitudes({ config, solicitudes, correo, registro, ahora = Date.now }) {
  const hashIp = (ip) => (ip ? createHash("sha256").update(config.salIp + ip).digest("hex").slice(0, 32) : null);

  const enlaceWhatsapp = (s) =>
    `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(
      `Hola, soy ${s.nombre}. Acabo de enviar una solicitud de ${etiqueta(SERVICIOS, s.servicio).toLowerCase()} (ref. ${s.id.slice(0, 8)}).`
    )}`;

  return {
    // Devuelve { resultado: "creada" | "duplicada" | "descartada", id, whatsapp }
    recibir(datos, { ip, agente, idPeticion } = {}) {
      // Bots: se les responde como si todo saliera bien, pero no se guarda nada
      const demasiadoRapido = datos.abiertoEn && ahora() - datos.abiertoEn < ESPERA_MINIMA_MS;
      if (datos.sitio_web || demasiadoRapido) {
        registro.aviso("solicitud descartada por antispam", { id: idPeticion, motivo: datos.sitio_web ? "trampa" : "rapidez" });
        return { resultado: "descartada", id: randomUUID() };
      }

      const ipHash = hashIp(ip);
      const duplicada = solicitudes.buscarDuplicada(ipHash, datos.mensaje, VENTANA_DUPLICADOS_MS);
      if (duplicada) {
        const s = solicitudes.obtener(duplicada);
        return { resultado: "duplicada", id: s.id, whatsapp: enlaceWhatsapp(s) };
      }

      const estado = pareceSpam(datos.mensaje) ? "spam" : "nueva";
      const solicitud = solicitudes.crear(datos, { ipHash, agente, estado });
      registro.info("solicitud creada", { id: idPeticion, solicitud: solicitud.id, servicio: solicitud.servicio, estado });

      // El aviso por correo no hace esperar a la persona; si falla, queda registrado
      if (estado === "nueva") {
        correo.notificarSolicitud(solicitud).catch((error) =>
          registro.error("no se pudo enviar el aviso por correo", { solicitud: solicitud.id, error })
        );
      }
      return { resultado: "creada", id: solicitud.id, whatsapp: enlaceWhatsapp(solicitud) };
    },
  };
}
