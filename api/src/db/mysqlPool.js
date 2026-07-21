import mysql from "mysql2/promise";

/**
 * Pool de ligações MySQL 8.0 CE, pronto para a migração do armazenamento em
 * memória (`data/db.js`) descrita no README ("Próximos passos"). Este
 * ficheiro NÃO está ainda ligado às rotas — é a fundação. Migrar rota a
 * rota (começar por `eventos` e `checklistEventoRecursos`, que já têm o
 * schema em `database/schema_expansao.sql`) é o passo seguinte, e deve ser
 * feito com testes, não tudo de uma vez.
 *
 * Porquê pool e não uma ligação única: sob carga concorrente (vários
 * pedidos simultâneos, ex: vários coordenadores a editar checklists ao
 * mesmo tempo), uma única ligação serializa tudo. O pool reutiliza um
 * número limitado de ligações, evitando tanto o esgotamento de memória
 * (ligações a mais) como a serialização (ligações a menos).
 */
function criarPool({ leitura = false } = {}) {
  const hostEnv = leitura ? "MYSQL_READ_HOST" : "MYSQL_HOST";
  return mysql.createPool({
    host: process.env[hostEnv] || process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER || "sgbile_app",
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE || "sgbile",

    // ---------- Tolerância a falhas ----------
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_POOL_SIZE) || 10,
    maxIdle: Number(process.env.MYSQL_POOL_MAX_IDLE) || 10,
    idleTimeout: 60000, // fecha ligações ociosas há mais de 60s
    queueLimit: 50, // acima disto, rejeita imediatamente em vez de acumular pedidos indefinidamente
    connectTimeout: 10000, // 10s para estabelecer ligação antes de desistir

    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,

    // Datas como strings ISO simples evitam problemas de fuso-horário
    // silenciosos entre Node e MySQL.
    dateStrings: true,

    // mysql2 já reconecta automaticamente ligações individuais do pool após
    // quebra de rede/queda de energia — não é preciso lógica manual de
    // retry aqui; o que precisamos é de captar o erro e não deixar o
    // processo Node abaixo por causa disso (ver listener 'error' abaixo).
  });
}

export const poolEscrita = criarPool({ leitura: false });
// Réplica de leitura (opcional): se MYSQL_READ_HOST não estiver definida,
// cai automaticamente para o mesmo host de escrita — a app funciona sem
// réplica configurada, mas já está pronta para balancear leitura/escrita
// assim que uma réplica existir.
export const poolLeitura = process.env.MYSQL_READ_HOST ? criarPool({ leitura: true }) : poolEscrita;

for (const [nome, pool] of [["escrita", poolEscrita], ["leitura", poolLeitura]]) {
  pool.on("error", (err) => {
    console.error(`🔴 Erro no pool MySQL (${nome}):`, err.code || err.message);
    // ER_CON_COUNT_ERROR, PROTOCOL_CONNECTION_LOST, ECONNRESET, etc. — o
    // mysql2 volta a colocar uma ligação saudável no pool no próximo
    // pedido; aqui só garantimos visibilidade no log/monitorização.
  });
}

/**
 * Ping ativo usado pelo health check — mede latência real, não apenas se
 * o pool "existe".
 */
export async function pingBaseDados(pool = poolLeitura) {
  const inicio = performance.now();
  try {
    await pool.query("SELECT 1");
    return { ok: true, latenciaMs: Math.round(performance.now() - inicio) };
  } catch (err) {
    return { ok: false, latenciaMs: Math.round(performance.now() - inicio), erro: err.code || err.message };
  }
}

/**
 * Wrapper simples para query parametrizada — nunca concatenar strings SQL.
 * `sql` usa placeholders `?`, `params` é o array de valores.
 */
export async function query(sql, params = [], { escrita = false } = {}) {
  const pool = escrita ? poolEscrita : poolLeitura;
  const [linhas] = await pool.execute(sql, params);
  return linhas;
}
