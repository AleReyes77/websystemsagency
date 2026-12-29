// Configuración desde variables de entorno, validada al arrancar.
// Los secretos también se pueden leer de archivos (VARIABLE_FILE=/run/secrets/...), como hacen
// Docker Secrets y la mayoría de los hostings: así no quedan en el entorno ni en docker-compose.yml.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { claveValida } from "./lib/cofre.js";
import { leerHash } from "./lib/credenciales.js";
import { base32Decodificar } from "./lib/totp.js";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const NIVELES = ["debug", "info", "aviso", "error", "silencio"];
const SECRETOS = ["ADMIN_TOKEN", "ADMIN_TOKEN_HASH", "ADMIN_TOTP_SECRET", "IP_SALT", "SMTP_PASS", "RESPALDO_CLAVE", "DATOS_CLAVE"];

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

// Copia del entorno donde cada SECRETO_FILE se reemplaza por el contenido del archivo
function conSecretosDeArchivos(env, errores) {
  const resultado = { ...env };
  for (const nombre of SECRETOS) {
    const archivo = env[`${nombre}_FILE`];
    if (!archivo) continue;
    try {
      resultado[nombre] = readFileSync(archivo, "utf8").trim();
    } catch {
      errores.push(`No se pudo leer ${nombre}_FILE (${archivo})`);
    }
  }
  return resultado;
}

export function cargarConfig(entorno = process.env) {
  const errores = [];
  const env = conSecretosDeArchivos(entorno, errores);
  const produccion = env.NODE_ENV === "production";

  // Panel: lo recomendado es ADMIN_TOKEN_HASH (npm run token); ADMIN_TOKEN en texto sirve para desarrollo
  const adminToken = env.ADMIN_TOKEN || "";
  if (adminToken && adminToken.length < 24) errores.push("ADMIN_TOKEN debe tener al menos 24 caracteres");
  if (adminToken && new Set(adminToken).size < 10) errores.push("ADMIN_TOKEN es demasiado predecible: genera uno con npm run token");
  let adminTokenHash = null;
  if (env.ADMIN_TOKEN_HASH) {
    try {
      adminTokenHash = leerHash(env.ADMIN_TOKEN_HASH);
    } catch (error) {
      errores.push(`ADMIN_TOKEN_HASH no es válido (${error.message}): genéralo con npm run token`);
    }
  }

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

  // Cifra los correos y WhatsApp guardados. Obligatoria en producción.
  const claveDatos = env.DATOS_CLAVE || "";
  if (claveDatos && !claveValida(claveDatos)) errores.push("DATOS_CLAVE no es válida: genera una con npm run clave");
  if (!claveDatos && produccion) errores.push("Falta DATOS_CLAVE para cifrar los datos de los clientes: genera una con npm run clave");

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

  // Copia cifrada del respaldo diario enviada por correo (fuera del servidor)
  const claveRespaldo = env.RESPALDO_CLAVE || "";
  if (claveRespaldo && claveRespaldo.length < 16) errores.push("RESPALDO_CLAVE debe tener al menos 16 caracteres");
  if (claveRespaldo && !smtp) errores.push("RESPALDO_CLAVE necesita SMTP_HOST para enviar la copia cifrada");

  const sitioUrl = (env.SITIO_URL || "").replace(/\/$/, "");
  if (sitioUrl && !/^https?:\/\/[^/\s]+$/.test(sitioUrl)) errores.push("SITIO_URL debe ser solo el dominio, por ejemplo https://websystemsagency.com");

  if (errores.length) throw new Error(`Configuración inválida:\n- ${errores.join("\n- ")}`);

  return {
    produccion,
    entorno: env.NODE_ENV || "development",
    host: env.HOST || "0.0.0.0",
    puerto: entero(env.PORT, 3000, "PORT"),
    sitioUrl,
    rutaBaseDeDatos,
    claveDatos,
    carpetaPublica: carpetaPublica(env, produccion),
    adminToken,
    adminTokenHash,
    panelConfigurado: Boolean(adminToken || adminTokenHash),
    tokenEnTextoPlano: Boolean(adminToken && !adminTokenHash),
    totpSecreto,
    exige2fa: produccion,
    // Sesiones del panel: cookie HttpOnly; vencen tras 30 min sin uso o a las 8 horas
    sesion: {
      cookie: produccion ? "__Host-wsa_admin" : "wsa_admin",
      segura: produccion,
      inactividadMs: entero(env.ADMIN_SESION_MINUTOS, 30, "ADMIN_SESION_MINUTOS") * 60_000,
      duracionMs: 8 * 3_600_000,
    },
    // Respaldo diario de la base de datos (se conservan los últimos N)
    respaldos: {
      activos: !enMemoria && env.RESPALDOS !== "false",
      carpeta: env.RESPALDOS_DIR || (enMemoria ? join(tmpdir(), "wsa-respaldos") : join(dirname(rutaBaseDeDatos), "respaldos")),
      conservar: entero(env.RESPALDOS_CONSERVAR, 14, "RESPALDOS_CONSERVAR") || 1,
      clave: claveRespaldo,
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
    // Peticiones por minuto y por IP a todo el sitio (frena bots y ataques de saturación sencillos)
    limiteGlobal: entero(env.LIMITE_GLOBAL_POR_MINUTO, 600, "LIMITE_GLOBAL_POR_MINUTO"),
    smtp,
    version: env.npm_package_version || "1.0.0",
  };
}
