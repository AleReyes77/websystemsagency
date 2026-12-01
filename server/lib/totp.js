// Verificación en dos pasos con códigos de 6 dígitos (TOTP, RFC 6238): los mismos que generan
// Google Authenticator, Microsoft Authenticator, Authy o 1Password. Sin librerías: solo node:crypto.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PASO_SEGUNDOS = 30;

export function base32Codificar(bytes) {
  let bits = 0;
  let valor = 0;
  let salida = "";
  for (const byte of bytes) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += ALFABETO[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
    valor &= (1 << bits) - 1;
  }
  if (bits > 0) salida += ALFABETO[(valor << (5 - bits)) & 31];
  return salida;
}

export function base32Decodificar(texto) {
  const limpio = String(texto).toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let valor = 0;
  const salida = [];
  for (const caracter of limpio) {
    const indice = ALFABETO.indexOf(caracter);
    if (indice < 0) throw new Error("no es base32 válido");
    valor = (valor << 5) | indice;
    bits += 5;
    if (bits >= 8) {
      salida.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
    valor &= (1 << bits) - 1;
  }
  return Buffer.from(salida);
}

export function codigoTotp(secreto, paso) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(paso));
  const h = createHmac("sha1", secreto).update(contador).digest();
  const o = h[h.length - 1] & 15;
  const numero = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(numero % 1_000_000).padStart(6, "0");
}

export const pasoActual = (ahoraMs = Date.now()) => Math.floor(ahoraMs / 1000 / PASO_SEGUNDOS);

// Acepta el código del intervalo actual y el de uno antes o después (relojes un poco desfasados).
// Devuelve el intervalo que coincidió, para no aceptar dos veces el mismo código, o null.
export function verificarTotp(secreto, codigo, ahoraMs = Date.now(), ventana = 1) {
  const texto = String(codigo ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(texto)) return null;
  const actual = pasoActual(ahoraMs);
  let coincide = null;
  for (let d = -ventana; d <= ventana; d++) {
    // Se revisan todos los intervalos para que el tiempo de respuesta no delate cuál coincidió
    if (timingSafeEqual(Buffer.from(codigoTotp(secreto, actual + d)), Buffer.from(texto)) && coincide === null) {
      coincide = actual + d;
    }
  }
  return coincide;
}

export const nuevoSecreto = () => base32Codificar(randomBytes(20));

export const enlaceParaApp = (secreto, cuenta = "panel", emisor = "Web Systems Agency") =>
  `otpauth://totp/${encodeURIComponent(`${emisor}:${cuenta}`)}?secret=${secreto}` +
  `&issuer=${encodeURIComponent(emisor)}&algorithm=SHA1&digits=6&period=${PASO_SEGUNDOS}`;
