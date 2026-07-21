import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Hashing de palavras-passe com scrypt (Node nativo). scrypt é
 * deliberadamente lento e exigente em memória — resistente a ataques de
 * força bruta com GPU/ASIC, o que o torna adequado para "padrão bancário".
 * Parâmetros N=16384, r=8, p=1 são o mínimo recomendado atual; podes subir
 * N para 32768 se o servidor tiver CPU/RAM de sobra.
 */
const KEYLEN = 64;
const SCRYPT_OPTS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function hashPassword(senhaPlana) {
  const salt = randomBytes(16);
  const derived = scryptSync(senhaPlana, salt, KEYLEN, SCRYPT_OPTS);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function verifyPassword(senhaPlana, hashArmazenado) {
  const partes = String(hashArmazenado || "").split("$");
  if (partes.length !== 3 || partes[0] !== "scrypt") return false;
  const salt = Buffer.from(partes[1], "hex");
  const esperado = Buffer.from(partes[2], "hex");
  const derived = scryptSync(senhaPlana, salt, KEYLEN, SCRYPT_OPTS);
  // Comparação em tempo constante — evita timing attacks que revelam
  // quantos bytes do hash coincidem.
  return derived.length === esperado.length && timingSafeEqual(derived, esperado);
}
