// Exportación a CSV compatible con Excel, protegida contra "inyección de fórmulas"
// (un mensaje que empiece con =, +, - o @ no se ejecuta al abrir el archivo).
import { ESTADOS, PLAZOS, PRESUPUESTOS, SERVICIOS, etiqueta } from "./catalogo.js";

export function celda(valor) {
  let s = valor === null || valor === undefined ? "" : String(valor);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n\r;]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

const COLUMNAS = [
  ["Fecha", (s) => s.creadaEn],
  ["Estado", (s) => etiqueta(ESTADOS, s.estado)],
  ["Nombre", (s) => s.nombre],
  ["Correo", (s) => s.email],
  ["WhatsApp", (s) => s.whatsapp],
  ["Empresa", (s) => s.empresa],
  ["Servicio", (s) => etiqueta(SERVICIOS, s.servicio)],
  ["Presupuesto", (s) => etiqueta(PRESUPUESTOS, s.presupuesto)],
  ["Plazo", (s) => etiqueta(PLAZOS, s.plazo)],
  ["Mensaje", (s) => s.mensaje],
  ["Notas", (s) => s.notas],
  ["ID", (s) => s.id],
];

export function* filasCsv(solicitudes) {
  yield "﻿" + COLUMNAS.map(([titulo]) => celda(titulo)).join(",") + "\r\n";
  for (const s of solicitudes) {
    yield COLUMNAS.map(([, valor]) => celda(valor(s))).join(",") + "\r\n";
  }
}
