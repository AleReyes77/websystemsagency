// Validación de lo que entra a la API (zod). Los mensajes se muestran tal cual en el formulario.
import { z } from "zod";
import { ESTADOS, PLAZOS, PRESUPUESTOS, SERVICIOS } from "./catalogo.js";

const claves = (mapa) => Object.keys(mapa);

// Los formularios mandan "" en los campos vacíos: se tratan como no enviados
const vacioANada = (v) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opcional = (esquema) => z.preprocess(vacioANada, esquema.optional());

const texto = (min, max, nombre) =>
  z
    .string(`Escribe ${nombre}.`)
    .trim()
    .min(min, `${nombre[0].toUpperCase() + nombre.slice(1)} es muy corto.`)
    .max(max, `${nombre[0].toUpperCase() + nombre.slice(1)} es muy largo (máximo ${max} caracteres).`);

export const esquemaSolicitud = z
  .object({
    nombre: texto(2, 80, "tu nombre"),
    email: opcional(z.email("Ese correo no parece válido.").max(120, "El correo es muy largo.")),
    whatsapp: opcional(
      z
        .string()
        .trim()
        .regex(/^\+?[\d\s().-]{7,22}$/, "Escribe el número con código de país, por ejemplo +505 7628 7760.")
    ),
    empresa: opcional(z.string().trim().max(100, "El nombre de la empresa es muy largo.")),
    servicio: z.enum(claves(SERVICIOS), "Elige qué necesitas."),
    presupuesto: opcional(z.enum(claves(PRESUPUESTOS), "Elige un presupuesto de la lista.")),
    plazo: opcional(z.enum(claves(PLAZOS), "Elige un plazo de la lista.")),
    mensaje: texto(10, 2000, "tu mensaje"),
    acepta: z.literal(true, "Necesitamos tu permiso para responderte."),
    origen: opcional(z.string().trim().max(60)),
    // Trampa para bots: campo oculto que una persona nunca llena
    sitio_web: opcional(z.string().max(200)),
    // Momento en que se abrió el formulario (ms); un envío en menos de 3 s no lo hace una persona
    abiertoEn: opcional(z.coerce.number().int().nonnegative()),
  })
  .refine((d) => d.email || d.whatsapp, {
    error: "Falta un correo o un WhatsApp para poder responderte.",
    path: ["email"],
  });

export const esquemaActualizacion = z
  .object({
    estado: opcional(z.enum(claves(ESTADOS), "Estado no válido.")),
    notas: z.preprocess((v) => (v === null ? "" : v), z.string().trim().max(4000, "Las notas son muy largas.").optional()),
  })
  .refine((d) => d.estado !== undefined || d.notas !== undefined, { error: "No hay nada que actualizar." });

export const esquemaFiltros = z.object({
  estado: opcional(z.enum(claves(ESTADOS), "Estado no válido.")),
  q: opcional(z.string().trim().max(100)),
  pagina: z.preprocess(vacioANada, z.coerce.number().int().min(1).default(1)),
  porPagina: z.preprocess(vacioANada, z.coerce.number().int().min(1).max(100).default(20)),
});

export const esquemaId = z.uuid("Identificador no válido.");

// Entrada al panel: token y, si está activa la verificación en dos pasos, el código de 6 dígitos
export const esquemaSesion = z.object({
  token: z.string().max(200),
  codigo: opcional(z.string().trim().max(10)),
});

// Error que reporta el navegador de un visitante (sin datos personales: solo qué falló y dónde)
const sinConsulta = (v) => (typeof v === "string" ? v.split(/[?#]/)[0] : v);
export const esquemaErrorCliente = z.object({
  mensaje: z.string().trim().min(1).max(500),
  fuente: z.preprocess(sinConsulta, z.string().max(300).optional()),
  linea: z.coerce.number().int().nonnegative().max(1e7).optional(),
  columna: z.coerce.number().int().nonnegative().max(1e7).optional(),
  pila: z.string().max(2000).optional(),
  pagina: z.preprocess(sinConsulta, z.string().max(200).optional()),
});

// { campo: "mensaje de error" } con el primer error de cada campo
export function erroresPorCampo(error) {
  const campos = {};
  for (const issue of error.issues) {
    const campo = issue.path[0] ?? "_";
    if (!campos[campo]) campos[campo] = issue.message;
  }
  return campos;
}
