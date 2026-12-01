// Credenciales del panel. Lo recomendado es guardar en el servidor solo el HASH del token
// (ADMIN_TOKEN_HASH, con scrypt: lento a propósito y resistente a ataques con GPU), nunca el token.
// Si alguien lee las variables del servidor, con el hash no puede entrar.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const PARAMETROS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const LARGO = 32;

export function hashToken(token) {
  const sal = randomBytes(16);
  const hash = scryptSync(token, sal, LARGO, PARAMETROS);
  return ["scrypt", PARAMETROS.N, PARAMETROS.r, PARAMETROS.p, sal.toString("base64url"), hash.toString("base64url")].join(":");
}

export function leerHash(texto) {
  const partes = String(texto).trim().split(":");
  if (partes.length !== 6 || partes[0] !== "scrypt") throw new Error("formato no válido");
  const [, N, r, p, sal, hash] = partes;
  const datos = { N: Number(N), r: Number(r), p: Number(p), sal: Buffer.from(sal, "base64url"), hash: Buffer.from(hash, "base64url") };
  if (!Number.isInteger(datos.N) || datos.N < 2 ** 14 || datos.sal.length < 16 || datos.hash.length !== LARGO) {
    throw new Error("parámetros débiles o incompletos");
  }
  return datos;
}

// Compara en tiempo constante, con el hash (scrypt) o con el token en texto (solo para desarrollo)
export function crearVerificadorDeToken(config) {
  if (config.adminTokenHash) {
    const { N, r, p, sal, hash } = config.adminTokenHash;
    return (token) => {
      if (typeof token !== "string" || !token || token.length > 200) return false;
      return timingSafeEqual(scryptSync(token, sal, LARGO, { N, r, p, maxmem: PARAMETROS.maxmem }), hash);
    };
  }
  if (config.adminToken) {
    const digest = (s) => createHash("sha256").update(String(s)).digest();
    const esperado = digest(config.adminToken);
    return (token) => typeof token === "string" && token.length > 0 && timingSafeEqual(digest(token), esperado);
  }
  return () => false;
}
