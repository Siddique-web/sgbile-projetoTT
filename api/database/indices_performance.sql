-- SGBILE — Índices de performance para o motor de BI (MySQL 8.0 CE)
-- Objetivo: consultas com múltiplos LEFT JOIN + agrupamento temporal
-- (evento x recurso x período) sem full table scan.
--
-- Regra usada: a coluna mais seletiva e mais usada em WHERE/JOIN vem
-- primeiro no índice composto; tenant_id lidera sempre, porque toda a
-- query de produção filtra por tenant primeiro (isolamento multi-tenant).

-- ---------- eventos ----------
-- Cobre: listagens/filtros por tenant + tipo de evento + intervalo de datas
-- (a query mais comum do BI: "todos os eventos do tipo X entre A e B").
CREATE INDEX idx_eventos_tenant_tipo_data
  ON eventos (tenant_id, tipo_evento, data_inicio);

CREATE INDEX idx_eventos_tenant_status
  ON eventos (tenant_id, status_evento);

-- ---------- evento_recursos_alocados ----------
-- Cobre: JOIN evento->recursos + filtro por conformidade (semáforo) usado
-- no cálculo de "taxa de conformidade média do período".
CREATE INDEX idx_era_tenant_evento_status
  ON evento_recursos_alocados (tenant_id, evento_id, status_semaforo);

CREATE INDEX idx_era_tenant_categoria
  ON evento_recursos_alocados (tenant_id, categoria);

-- ---------- evento_integrantes ----------
-- Cobre: JOIN evento->integrantes agrupado por comitiva/tipo de contrato
-- (custos de mão-de-obra por evento).
CREATE INDEX idx_ei_tenant_evento_comitiva
  ON evento_integrantes (tenant_id, evento_id, comitiva_id);

CREATE INDEX idx_ei_tenant_tipo_contrato
  ON evento_integrantes (tenant_id, tipo_contrato);

-- ---------- Notas ----------
-- 1. Rodar `EXPLAIN ANALYZE` nas queries reais do BI antes/depois destes
--    índices para confirmar que o planeador de queries está de facto a
--    escolhê-los (às vezes o MySQL prefere um full scan em tabelas
--    pequenas — isso é normal e não é motivo de alarme).
-- 2. Cada índice adicional acelera leitura mas encarece escrita
--    (INSERT/UPDATE mantêm o índice atualizado). Para tabelas com muita
--    escrita e pouca leitura, reconsiderar antes de indexar tudo.
-- 3. Para consultas de agregação pesada e repetida (ex: dashboard de BI
--    executivo), a camada de cache em `backend/src/lib/cache.js` reduz a
--    carga na BD mais do que qualquer índice — usar as duas técnicas
--    em conjunto, não uma em vez da outra.
