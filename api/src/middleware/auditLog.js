import { createHash } from "node:crypto";
import { cache } from "../lib/cache.js";

/**
 * Log de auditoria imutável (hash-chained / tamper-evident), exigido de
 * facto pela nova legislação moçambicana de proteção de dados como prova
 * de conformidade perante o INTIC/futura autoridade de proteção de dados.
 *
 * Cada entrada inclui o hash da entrada anterior — qualquer alteração
 * retroativa a uma entrada quebra a cadeia de hashes de todas as entradas
 * seguintes, tornando a adulteração detetável (o mesmo princípio usado em
 * blockchains simples / git). Isto é mais forte do que um log comum,
 * porque não basta um atacante (ou um admin mal-intencionado) editar uma
 * linha — teria de recalcular toda a cadeia a partir desse ponto.
 *
 * Nota de persistência: no protótipo atual (dados em memória) a cadeia
 * perde-se ao reiniciar, tal como o resto do `db.js`. Ao migrar para
 * MySQL/Postgres, esta classe deve gravar cada entrada como INSERT (nunca
 * UPDATE/DELETE) numa tabela dedicada — a imutabilidade também deve ser
 * garantida ao nível da BD (revogar permissões UPDATE/DELETE nessa tabela
 * para o utilizador da aplicação).
 */
export class AuditLog {
  constructor() {
    this.porTenant = new Map(); // tenantId -> array de entradas
  }

  _cadeia(tenantId) {
    if (!this.porTenant.has(tenantId)) this.porTenant.set(tenantId, []);
    return this.porTenant.get(tenantId);
  }

  registar({ tipo, tenantId, ip, rota, autor, detalhes }) {
    const cadeia = this._cadeia(tenantId || "global");
    const anterior = cadeia.at(-1);
    const hashAnterior = anterior ? anterior.hash : "0".repeat(64);

    const entradaSemHash = {
      seq: cadeia.length + 1,
      tipo,
      tenantId: tenantId || "global",
      ip: ip || null,
      rota: rota || null,
      autor: autor || null,
      detalhes: detalhes || null,
      criadoEm: new Date().toISOString(),
      hashAnterior,
    };

    const hash = createHash("sha256").update(JSON.stringify(entradaSemHash)).digest("hex");
    const entrada = { ...entradaSemHash, hash };
    cadeia.push(entrada);
    return entrada;
  }

  listar(tenantId, { limite = 200 } = {}) {
    return this._cadeia(tenantId).slice(-limite).reverse();
  }

  /** Verifica a integridade da cadeia — devolve `{ integro: true }` ou aponta a primeira entrada adulterada. */
  verificarIntegridade(tenantId) {
    const cadeia = this._cadeia(tenantId);
    let hashAnteriorEsperado = "0".repeat(64);
    for (const entrada of cadeia) {
      if (entrada.hashAnterior !== hashAnteriorEsperado) {
        return { integro: false, primeiraViolacaoSeq: entrada.seq };
      }
      const { hash, ...semHash } = entrada;
      const hashRecalculado = createHash("sha256").update(JSON.stringify(semHash)).digest("hex");
      if (hashRecalculado !== hash) {
        return { integro: false, primeiraViolacaoSeq: entrada.seq };
      }
      hashAnteriorEsperado = hash;
    }
    return { integro: true, totalEntradas: cadeia.length };
  }
}

export const auditLog = new AuditLog();

/**
 * Middleware que regista automaticamente toda a ação de escrita
 * (POST/PATCH/PUT/DELETE) bem-sucedida no log de auditoria — cobre a
 * exigência legal sem ter de instrumentar rota a rota manualmente.
 */
export function auditarEscritas(req, res, next) {
  const metodo = req.method.toUpperCase();
  if (metodo === "GET") return next();

  const jsonOriginal = res.json.bind(res);
  res.json = (corpo) => {
    if (res.statusCode < 400) {
      // Invalida o cache do tenant sempre que uma escrita é bem sucedida —
      // correção de dados tem prioridade sobre a otimização de cache; é
      // preferível um cache-miss extra a mostrar um resumo desatualizado
      // logo a seguir a uma alteração.
      cache.invalidarTenant(req.tenantId);
      auditLog.registar({
        tipo: "escrita",
        tenantId: req.tenantId,
        ip: req.ip,
        rota: req.originalUrl,
        autor: req.userId || "desconhecido",
        detalhes: { metodo, statusCode: res.statusCode },
      });
    }
    return jsonOriginal(corpo);
  };
  next();
}
