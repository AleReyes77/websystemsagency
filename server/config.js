// Configuración desde variables de entorno, validada al arrancar.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { base32Decodificar } from "./lib/totp.js";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const NIVELES = ["debug", "info", "aviso", "error", "silencio"];

function entero(valor, porDefecto, nombre) {
  if (valor === undefined || valor === "") return porDefecto;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${nombre} debe ser un número entero positivo`);
  return n;
}

function lista(valor) {
  return (valor || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

// "true", "1", "loopback", "10.0.0.0/8"… se pasa tal cual a Express; un número indica saltos de proxy
function trustProxy(valor) {
  if (valor === undefined || valor === "" || valor === "false") return false;
  if (valor === "true") return true;
  if (/^\d+$/.test(valor)) return Number(valor);
  return valor;
}

// En producción se sirve dist/ (código minificado, sin comentarios ni mapas) si ya se construyó con npm run build
function carpetaPublica(env, produccion) {
  if (env.CARPETA_PUBLICA) return resolve(raiz, env.CARPETA_PUBLICA);
  const dist = join(raiz, "dist");
  return produccion && existsSync(join(dist, "index.html")) ? dist : join(raiz, "public");
}

export function cargarConfig(env = process.env) {
  const produccion = env.NODE_ENV === "production";
  const errores = [];

  const adminToken = env.ADMIN_TOKEN || "";
  if (adminToken && adminToken.length < 24) errores.push("ADMIN_TOKEN debe tener al menos 24 caracteres");
  if (adminToken && new Set(adminToken).size < 10) errores.push("ADMIN_TOKEN es demasiado predecible: genera uno con npm run token");

  // Verificación en dos pasos del panel (clave base32 de la app de autenticación). Obligatoria en producción.
  let totpSecreto = null;
  if (env.ADMIN_TOTP_SECRET) {
    try {
      totpSecreto = base32Decodificar(env.ADMIN_TOTP_SECRET);
      if (totpSecreto.length < 16) errores.push("ADMIN_TOTP_SECRET es muy corto: genera uno con npm run 2fa");
    } catch {
      errores.push("ADMIN_TOTP_SECRET no es una clave base32 válida: genera una con npm run 2fa");
    }
  }

  const rutaBaseDeDatos = env.DB_PATH || join(raiz, "data", "websystemsagency.db");
  const enMemoria = rutaBaseDeDatos === ":memory:";

  const nivel = env.LOG_LEVEL || (produccion ? "info" : "debug");
  if (!NIVELES.includes(nivel)) errores.push(`LOG_LEVEL debe ser uno de: ${NIVELES.join(", ")}`);

  const smtp = env.SMTP_HOST
    ? {
        host: env.SMTP_HOST,
        port: entero(env.SMTP_PORT, 587, "SMTP_PORT"),
        secure: env.SMTP_SECURE === "true",
        user: env.SMTP_USER || "",
        pass: env.SMTP_PASS || "",
        destino: env.CORREO_DESTINO || "",
        remitente: env.CORREO_REMITENTE || env.SMTP_USER || "",
      }
    : null;
  if (smtp && !smtp.destino) errores.push("CORREO_DESTINO es obligatorio si configuras SMTP_HOST");

  if (errores.length) throw new Error(`Configuración inválida:\n- ${errores.join("\n- ")}`);

  return {
    produccion,
    entorno: env.NODE_ENV || "development",
    host: env.HOST || "0.0.0.0",
    puerto: entero(env.PORT, 3000, "PORT"),
    rutaBaseDeDatos,
    carpetaPublica: carpetaPublica(env, produccion),
    adminToken,
    totpSecreto,
    exige2fa: produccion,
    // Respaldo diario de la base de datos (se conservan los últimos N)
    respaldos: {
      activos: !enMemoria && env.RESPALDOS !== "false",
      carpeta: env.RESPALDOS_DIR || (enMemoria ? join(tmpdir(), "wsa-respaldos") : join(dirname(rutaBaseDeDatos), "respaldos")),
      conservar: entero(env.RESPALDOS_CONSERVAR, 14, "RESPALDOS_CONSERVAR") || 1,
    },
    // Sal para guardar las IP como hash (privacidad). Si no se define, cambia en cada arranque.
    salIp: env.IP_SALT || randomBytes(16).toString("hex"),
    salIpGenerada: !env.IP_SALT,
    trustProxy: trustProxy(env.TRUST_PROXY),
    origenesPermitidos: lista(env.CORS_ORIGINS),
    nivelRegistro: nivel,
    whatsapp: (env.WHATSAPP_NUMERO || "50576287760").replace(/\D/g, ""),
    limiteContacto: {
      ventanaMs: entero(env.LIMITE_CONTACTO_MINUTOS, 15, "LIMITE_CONTACTO_MINUTOS") * 60_000,
      maximo: entero(env.LIMITE_CONTACTO_MAXIMO, 5, "LIMITE_CONTACTO_MAXIMO"),
    },
    smtp,
    version: env.npm_package_version || "1.0.0",
  };
}
