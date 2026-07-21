/**
 * Circuit Breaker genérico (padrão clássico de 3 estados: FECHADO → ABERTO
 * → MEIO-ABERTO). Protege operações pesadas (exportação Excel/PDF,
 * processamento de CSV em lote) para que uma falha ou lentidão nessa
 * operação não derrube o servidor inteiro nem encadeie timeouts em cascata.
 *
 * FECHADO: tudo normal, os pedidos passam.
 * ABERTO: falhas a mais recentemente → rejeita pedidos imediatamente
 *         (fail-fast) e devolve o fallback, sem sequer tentar a operação.
 * MEIO-ABERTO: passado o tempo de reset, deixa passar 1 pedido de teste;
 *         se funcionar, fecha o circuito; se falhar, reabre.
 */
const ESTADOS = { FECHADO: "FECHADO", ABERTO: "ABERTO", MEIO_ABERTO: "MEIO_ABERTO" };

export class CircuitBreaker {
  /**
   * @param {object} opcoes
   * @param {number} opcoes.limiteFalhas       Falhas consecutivas até abrir o circuito.
   * @param {number} opcoes.tempoResetMs       Tempo em ABERTO antes de tentar MEIO_ABERTO.
   * @param {number} opcoes.timeoutOperacaoMs  Timeout máximo da própria operação.
   * @param {string} opcoes.nome               Nome para logs/métricas.
   */
  constructor({ limiteFalhas = 5, tempoResetMs = 30000, timeoutOperacaoMs = 15000, nome = "operacao" } = {}) {
    this.limiteFalhas = limiteFalhas;
    this.tempoResetMs = tempoResetMs;
    this.timeoutOperacaoMs = timeoutOperacaoMs;
    this.nome = nome;
    this.estado = ESTADOS.FECHADO;
    this.falhasConsecutivas = 0;
    this.proximaTentativaEm = 0;
    this.metrica = { totalChamadas: 0, totalFalhas: 0, totalFallback: 0, aberturas: 0 };
  }

  async _comTimeout(fn) {
    return Promise.race([
      fn(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout de ${this.timeoutOperacaoMs}ms excedido em '${this.nome}'`)), this.timeoutOperacaoMs)
      ),
    ]);
  }

  /**
   * @param {Function} operacao  Função assíncrona a proteger.
   * @param {Function} [fallback] Chamada quando o circuito está ABERTO ou a operação falha.
   */
  async executar(operacao, fallback) {
    this.metrica.totalChamadas += 1;

    if (this.estado === ESTADOS.ABERTO) {
      if (Date.now() < this.proximaTentativaEm) {
        this.metrica.totalFallback += 1;
        return this._fallback(fallback, new Error(`Circuito '${this.nome}' ABERTO — a servir fallback degradado.`));
      }
      this.estado = ESTADOS.MEIO_ABERTO;
      console.warn(`🟡 Circuit breaker '${this.nome}': a testar recuperação (MEIO_ABERTO).`);
    }

    try {
      const resultado = await this._comTimeout(operacao);
      if (this.estado === ESTADOS.MEIO_ABERTO) {
        console.log(`🟢 Circuit breaker '${this.nome}': recuperado, a fechar circuito.`);
      }
      this.estado = ESTADOS.FECHADO;
      this.falhasConsecutivas = 0;
      return resultado;
    } catch (err) {
      this.falhasConsecutivas += 1;
      this.metrica.totalFalhas += 1;
      console.error(`🔴 Circuit breaker '${this.nome}': falha ${this.falhasConsecutivas}/${this.limiteFalhas} — ${err.message}`);

      if (this.falhasConsecutivas >= this.limiteFalhas) {
        this.estado = ESTADOS.ABERTO;
        this.proximaTentativaEm = Date.now() + this.tempoResetMs;
        this.metrica.aberturas += 1;
        console.error(`⛔ Circuit breaker '${this.nome}': ABERTO por ${this.tempoResetMs}ms — a proteger o resto do sistema.`);
      }

      this.metrica.totalFallback += 1;
      return this._fallback(fallback, err);
    }
  }

  async _fallback(fallback, err) {
    if (typeof fallback === "function") return fallback(err);
    throw err;
  }

  status() {
    return { nome: this.nome, estado: this.estado, ...this.metrica };
  }
}
