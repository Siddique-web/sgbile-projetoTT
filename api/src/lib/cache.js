/**
 * Cache TTL em memória, por tenant. Suficiente para uma única instância do
 * servidor. Assim que houver múltiplas instâncias (necessário para alta
 * disponibilidade real), trocar por Redis (ioredis) mantendo exatamente a
 * mesma interface (get/set/invalidar) — nenhuma rota precisa de mudar.
 */
class CacheTTL {
  constructor() {
    this.armazenamento = new Map();
  }

  chave(tenantId, nome) {
    return `${tenantId}::${nome}`;
  }

  get(tenantId, nome) {
    const entrada = this.armazenamento.get(this.chave(tenantId, nome));
    if (!entrada) return undefined;
    if (Date.now() > entrada.expiraEm) {
      this.armazenamento.delete(this.chave(tenantId, nome));
      return undefined;
    }
    return entrada.valor;
  }

  set(tenantId, nome, valor, ttlMs = 30000) {
    this.armazenamento.set(this.chave(tenantId, nome), { valor, expiraEm: Date.now() + ttlMs });
  }

  /** Invalida uma entrada específica — chamar sempre que os dados subjacentes mudam (POST/PATCH/DELETE). */
  invalidar(tenantId, nome) {
    this.armazenamento.delete(this.chave(tenantId, nome));
  }

  /** Invalida todas as entradas de um tenant (ex: após uma operação em lote). */
  invalidarTenant(tenantId) {
    for (const chave of this.armazenamento.keys()) {
      if (chave.startsWith(`${tenantId}::`)) this.armazenamento.delete(chave);
    }
  }

  tamanho() {
    return this.armazenamento.size;
  }
}

export const cache = new CacheTTL();

/**
 * Middleware pronto a usar: cacheia a resposta JSON de uma rota GET por
 * `ttlMs`, com chave derivada do tenant + URL completa (inclui query
 * string, para não misturar respostas de filtros diferentes).
 *
 * Uso: router.get("/visao-geral", cacheResposta("bi:visao-geral", 20000), handler)
 */
export function cacheResposta(nomeBase, ttlMs = 30000) {
  return (req, res, next) => {
    const nome = `${nomeBase}?${req.originalUrl.split("?")[1] || ""}`;
    const cacheado = cache.get(req.tenantId, nome);
    if (cacheado !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cacheado);
    }
    const jsonOriginal = res.json.bind(res);
    res.json = (corpo) => {
      cache.set(req.tenantId, nome, corpo, ttlMs);
      res.setHeader("X-Cache", "MISS");
      return jsonOriginal(corpo);
    };
    next();
  };
}
