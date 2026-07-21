import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { securityConfig } from "../config/security.config.js";

/**
 * Cifragem de campo (field-level encryption) com AES-256-GCM.
 *
 * Nota de decisão: o pedido original menciona @noble/ciphers, mas essa
 * dependência não existia na árvore do projeto. Em vez de a acrescentar
 * apenas para reimplementar o que o Node já oferece nativamente, uso o
 * módulo `node:crypto` — é a mesma cifra (AES-256-GCM, padrão bancário/
 * NIST), auditada como parte do próprio runtime, sem dependência extra
 * para gerir. Se preferires @noble/ciphers por ser "audit-friendly" em
 * puro JS sem bindings nativos, a troca é só nesta função — a interface
 * (encryptField/decryptField) mantém-se igual para o resto do código.
 *
 * Uso típico: cifrar número de documento de identificação de integrantes
 * estrangeiros, dados financeiros sensíveis, antes de gravar na BD.
 */
const ALGORITMO = "aes-256-gcm";
const IV_BYTES = 12; // recomendado pelo NIST para GCM

function chaveMestraBuffer() {
  const hex = securityConfig.encryption.masterKeyHex;
  if (!hex) {
    throw new Error(
      "FIELD_ENCRYPTION_KEY não está definida. Gera uma com: openssl rand -hex 32 e define no .env do backend."
    );
  }
  const buf = Buffer.from(hex, "hex");
  if (buf.length !== 32) {
    throw new Error("FIELD_ENCRYPTION_KEY inválida — deve ter 64 caracteres hexadecimais (32 bytes).");
  }
  return buf;
}

/**
 * Cifra um valor de texto. Retorna uma string única, em Base64, que
 * concatena IV + authTag + ciphertext — pronta para gravar num campo
 * VARCHAR/TEXT da base de dados.
 */
export function encryptField(valorClaro) {
  if (valorClaro == null || valorClaro === "") return null;
  const chave = chaveMestraBuffer();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITMO, chave, iv);
  const ciphertext = Buffer.concat([cipher.update(String(valorClaro), "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]).toString("base64");
}

/**
 * Decifra um valor produzido por encryptField. Lança erro se o authTag
 * não bater certo — ou seja, se o dado tiver sido alterado ou a chave
 * estiver errada (integridade + confidencialidade, próprio do modo GCM).
 */
export function decryptField(valorCifrado) {
  if (!valorCifrado) return null;
  const chave = chaveMestraBuffer();
  const raw = Buffer.from(valorCifrado, "base64");
  const iv = raw.subarray(0, IV_BYTES);
  const authTag = raw.subarray(IV_BYTES, IV_BYTES + 16);
  const ciphertext = raw.subarray(IV_BYTES + 16);
  const decipher = createDecipheriv(ALGORITMO, chave, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

/**
 * Hash unidirecional (não reversível) para palavras-passe e para
 * pseudonimizar identificadores em logs — nunca usar encryptField para
 * senhas, porque essas nunca devem poder ser decifradas.
 * Usa scrypt (via createHash não serve para senhas — ver hashPassword).
 */
export { hashPassword, verifyPassword } from "./password.js";

/**
 * Pseudonimização determinística (ex: para logs de auditoria que não podem
 * conter o dado em claro, mas precisam de permitir correlacionar o mesmo
 * valor em eventos diferentes).
 */
export function pseudonimizar(valor) {
  if (valor == null) return null;
  return createHash("sha256").update(String(valor)).update(chaveMestraBuffer()).digest("hex").slice(0, 32);
}
