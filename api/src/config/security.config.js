// SGBILE — Configuração central de segurança.
// Nenhum segredo tem valor por defeito em produção: se faltar, o servidor
// recusa-se a arrancar (ver validação no fim do ficheiro). Isto evita o erro
// clássico de "esqueci-me de definir a variável e fiquei com a chave de
// exemplo em produção".

import { randomBytes } from "node:crypto";

const isProd = process.env.NODE_ENV === "production";

// ---------- Fallback automático em desenvolvimento ----------
// Se o .env não foi criado (só existe o .env.example) ou os segredos
// ficaram vazios, gera-se um segredo efémero em memória, válido apenas
// enquanto o processo estiver de pé. Isto evita que o login rebente com
// erro 500 logo na primeira experiência de alguém que ainda não correu
// `cp .env.example .env`. Em produção isto NUNCA acontece — ver
// validarSegredosCriticos() mais abaixo, que recusa arrancar sem os
// segredos reais definidos.
if (!isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  console.warn(
    "⚠️  JWT_SECRET em falta/curto — gerado um segredo de desenvolvimento efémero em memória. " +
    "As sessões existentes não sobrevivem a um reinício do servidor. Define JWT_SECRET no .env para persistência."
  );
}
if (!isProd && (!process.env.FIELD_ENCRYPTION_KEY || process.env.FIELD_ENCRYPTION_KEY.length !== 64)) {
  process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  console.warn(
    "⚠️  FIELD_ENCRYPTION_KEY em falta/inválida — gerada uma chave de desenvolvimento efémera em memória. Define-a no .env para persistência."
  );
}

export const securityConfig = {
  isProd,

  // ---------- JWT ----------
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
    issuer: "sgbile-api",
  },

  // ---------- Cifragem de campos sensíveis (AES-256-GCM) ----------
  encryption: {
    // 32 bytes em hex (64 caracteres). Gerar com: openssl rand -hex 32
    masterKeyHex: process.env.FIELD_ENCRYPTION_KEY,
  },

  // ---------- Rate limiting ----------
  rateLimit: {
    auth: { windowMs: 15 * 60 * 1000, max: 5 }, // login: 5 tentativas / 15 min / IP
    escrita: { windowMs: 60 * 1000, max: 30 }, // POST/PATCH/DELETE gerais
    exportacao: { windowMs: 60 * 1000, max: 6 }, // Excel/PDF pesados
    leitura: { windowMs: 60 * 1000, max: 300 }, // GET gerais
  },

  // ---------- CSP ----------
  csp: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // Tailwind gera estilos inline em runtime dev
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", process.env.CORS_ORIGIN || "http://localhost:5173"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: isProd ? [] : null,
    },
  },

  // Na Vercel, frontend e API partilham o mesmo domínio; `true` reflecte o
  // Origin do pedido (útil em previews com URL diferente da produção).
  corsOrigin: process.env.CORS_ORIGIN || (process.env.VERCEL ? true : "http://localhost:5173"),
};

/**
 * Valida a presença de segredos obrigatórios em produção. Chamar isto no
 * arranque do server.js — falhar cedo (fail-fast) é preferível a correr
 * com uma chave fraca ou vazia.
 */
export function validarSegredosCriticos() {
  const problemas = [];

  if (isProd && (!securityConfig.jwt.secret || securityConfig.jwt.secret.length < 32)) {
    problemas.push("JWT_SECRET em falta ou demasiado curto (mínimo 32 caracteres) para produção.");
  }
  if (isProd && (!securityConfig.encryption.masterKeyHex || securityConfig.encryption.masterKeyHex.length !== 64)) {
    problemas.push("FIELD_ENCRYPTION_KEY em falta ou com tamanho inválido (deve ter 64 caracteres hex = 32 bytes).");
  }

  if (problemas.length > 0) {
    console.error("\n🔴 Configuração de segurança inválida para produção:");
    problemas.forEach((p) => console.error(`   - ${p}`));
    console.error("\nO servidor não vai arrancar. Corrige as variáveis de ambiente (.env) e tenta novamente.\n");
    process.exit(1);
  }
}
