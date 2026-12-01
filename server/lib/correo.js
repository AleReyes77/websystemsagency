// Aviso por correo cuando llega una solicitud nueva (opcional: solo si hay SMTP configurado).
// Solo se escribe a la agencia, nunca al cliente: así el formulario no se puede usar para mandar spam.
import nodemailer from "nodemailer";
import { PLAZOS, PRESUPUESTOS, SERVICIOS, etiqueta } from "./catalogo.js";

const escaparHtml = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Quita saltos de línea para que nada del usuario pueda inyectar cabeceras
const unaLinea = (s = "") => String(s).replace(/[\r\n]+/g, " ").trim();

export function resumenSolicitud(s) {
  return [
    ["Nombre", s.nombre],
    ["Correo", s.email],
    ["WhatsApp", s.whatsapp],
    ["Empresa", s.empresa],
    ["Servicio", etiqueta(SERVICIOS, s.servicio)],
    ["Presupuesto", etiqueta(PRESUPUESTOS, s.presupuesto)],
    ["Plazo", etiqueta(PLAZOS, s.plazo)],
  ].filter(([, v]) => v);
}

// Como máximo un aviso de error cada 15 minutos (y solo la primera vez que aparece cada error)
const PAUSA_AVISOS_DE_ERROR_MS = 15 * 60_000;

export function crearCorreo(smtp, registro) {
  if (!smtp) {
    return { activo: false, notificarSolicitud: async () => false, notificarError: async () => false, enviarRespaldo: async () => false };
  }

  const transporte = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  async function notificarSolicitud(s) {
    const filas = resumenSolicitud(s);
    const texto = [...filas.map(([k, v]) => `${k}: ${v}`), "", s.mensaje].join("\n");
    const html = `
      <h2 style="font-family:sans-serif">Nueva solicitud de cotización</h2>
      <table style="font-family:sans-serif;border-collapse:collapse">
        ${filas.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><strong>${escaparHtml(v)}</strong></td></tr>`).join("")}
      </table>
      <p style="font-family:sans-serif;white-space:pre-wrap">${escaparHtml(s.mensaje)}</p>
      <p style="font-family:sans-serif;color:#888;font-size:12px">ID ${escaparHtml(s.id)}</p>`;

    await transporte.sendMail({
      from: smtp.remitente,
      to: smtp.destino,
      replyTo: s.email ? { name: unaLinea(s.nombre), address: s.email } : undefined,
      subject: unaLinea(`Nueva solicitud: ${etiqueta(SERVICIOS, s.servicio)} de ${s.nombre}`).slice(0, 150),
      text: texto,
      html,
    });
    registro.info("correo enviado", { solicitud: s.id });
    return true;
  }

  let ultimoAvisoDeError = 0;
  async function notificarError({ origen, mensaje, pagina = "" }) {
    if (Date.now() - ultimoAvisoDeError < PAUSA_AVISOS_DE_ERROR_MS) return false;
    ultimoAvisoDeError = Date.now();
    const lugar = origen === "servidor" ? "el servidor" : "el navegador de un visitante";
    await transporte.sendMail({
      from: smtp.remitente,
      to: smtp.destino,
      subject: unaLinea(`Error nuevo en el sitio: ${mensaje}`).slice(0, 150),
      text: [
        `Apareció un error nuevo en ${lugar}.`,
        "",
        `Mensaje: ${unaLinea(mensaje)}`,
        pagina ? `Página: ${unaLinea(pagina)}` : "",
        "",
        "Revisa la sección Errores del sitio en el panel /admin.",
      ].join("\n"),
    });
    registro.info("aviso de error enviado por correo");
    return true;
  }

  // Copia del respaldo diario, ya cifrada, para que exista fuera del servidor
  async function enviarRespaldo({ nombre, contenido, solicitudes }) {
    await transporte.sendMail({
      from: smtp.remitente,
      to: smtp.destino,
      subject: unaLinea(`Respaldo cifrado de Web Systems Agency: ${nombre}`),
      text: [
        `Adjunto va el respaldo de hoy (${solicitudes} solicitudes), cifrado con tu RESPALDO_CLAVE.`,
        "Guárdalo en otro lugar (Google Drive, OneDrive o un disco). Para restaurarlo:",
        "npm run restaurar -- ruta/al/archivo.db.cifrado --confirmar",
      ].join("\n"),
      attachments: [{ filename: nombre, content: contenido, contentType: "application/octet-stream" }],
    });
    registro.info("respaldo cifrado enviado por correo", { archivo: nombre });
    return true;
  }

  return { activo: true, notificarSolicitud, notificarError, enviarRespaldo };
}
