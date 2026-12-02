// Cifrado de respaldos con AES-256-GCM (confidencialidad y detección de cambios) y una clave
// derivada de RESPALDO_CLAVE con scrypt. Solo node:crypto, sin librerías.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const FIRMA = Buffer.from("WSA-RESPALDO-1\n");
const KDF = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derivar = (clave, sal) => scryptSync(String(clave), sal, 32, KDF);

export const estaCifrado = (datos) => datos.subarray(0, FIRMA.length).equals(FIRMA);

export function cifrar(datos, clave) {
  const sal = randomBytes(16);
  const iv = randomBytes(12);
  const cifrador = createCipheriv("aes-256-gcm", derivar(clave, sal), iv);
  const cuerpo = Buffer.concat([cifrador.update(datos), cifrador.final()]);
  return Buffer.concat([FIRMA, sal, iv, cifrador.getAuthTag(), cuerpo]);
}

export function descifrar(paquete, clave) {
  if (!estaCifrado(paquete)) throw new Error("no es un respaldo cifrado de Web Systems Agency");
  let i = FIRMA.length;
  const sal = paquete.subarray(i, (i += 16));
  const iv = paquete.subarray(i, (i += 12));
  const etiqueta = paquete.subarray(i, (i += 16));
  const descifrador = createDecipheriv("aes-256-gcm", derivar(clave, sal), iv);
  descifrador.setAuthTag(etiqueta);
  try {
    return Buffer.concat([descifrador.update(paquete.subarray(i)), descifrador.final()]);
  } catch {
    throw new Error("la clave no es correcta o el archivo fue modificado");
  }
}
