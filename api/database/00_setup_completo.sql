-- =====================================================================
-- SGBILE — Script de configuração completo para MySQL 8.0 CE
-- Ligação alvo: localhost:3306, user: root
-- Corre este ficheiro INTEIRO, de cima a baixo, no MySQL Workbench
-- (Query > Execute (All or Selection) / Ctrl+Shift+Enter).
--
-- Este script:
--   1. Cria a base de dados `defaultdb`.
--   2. Cria TODAS as tabelas base (tenants, eventos, artistas, vindas,
--      comitivas, motoristas, riders, etc.) — não existiam ainda como
--      SQL, só como dados em memória em backend/src/data/db.js.
--   3. Aplica a expansão ERP (recursos alocados, integrantes, RH),
--      o módulo de Suporte & Feedback, e os índices de performance —
--      o mesmo conteúdo de schema_expansao.sql / suporte_schema.sql /
--      indices_performance.sql, consolidado aqui para correres tudo de
--      uma vez só.
--   4. Semeia (INSERT) o tenant de demonstração `nova-era` com os dois
--      utilizadores reais (mesmos hashes scrypt já usados no backend) e
--      os eventos/artistas de exemplo, para o SaaS não abrir vazio.
--
-- Depois de correr isto, edita backend/.env (não o .env.example) com:
--   MYSQL_HOST=localhost
--   MYSQL_PORT=3306
--   MYSQL_USER=root
--   MYSQL_PASSWORD=12345
--   MYSQL_DATABASE=defaultdb
-- =====================================================================

CREATE DATABASE IF NOT EXISTS defaultdb CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE defaultdb;

-- =====================================================================
-- 1. TENANTS E CONFIGURAÇÃO
-- =====================================================================

CREATE TABLE IF NOT EXISTS tenants (
  id VARCHAR(64) PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  plano VARCHAR(60) DEFAULT 'basico',
  evento_ativo VARCHAR(200) DEFAULT NULL,
  cidade VARCHAR(150) DEFAULT NULL,
  logo_url VARCHAR(255) DEFAULT NULL,
  modulos_ativos JSON DEFAULT NULL,
  contactos_emergencia JSON DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tenant_config (
  tenant_id VARCHAR(64) PRIMARY KEY,
  config_json JSON NOT NULL,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tenant_quotas (
  tenant_id VARCHAR(64) PRIMARY KEY,
  relatorios_exportados_pdf INT DEFAULT 0,
  relatorios_exportados_excel INT DEFAULT 0,
  espaco_anexos_usado_mb INT DEFAULT 0,
  espaco_anexos_limite_mb INT DEFAULT 2048,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalogo_personalizacao (
  tenant_id VARCHAR(64) PRIMARY KEY,
  categorias_recursos_custom JSON DEFAULT NULL,
  tipos_integrante_custom JSON DEFAULT NULL,
  itens_template_custom JSON DEFAULT NULL,
  tipos_evento_custom JSON DEFAULT NULL,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 2. UTILIZADORES / AUTENTICAÇÃO
-- =====================================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  role ENUM('admin', 'coordenador', 'operacional', 'leitura') NOT NULL DEFAULT 'operacional',
  senha_hash VARCHAR(255) NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_usuarios_tenant_email (tenant_id, email),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuarios_conectados (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(150) NOT NULL,
  papel VARCHAR(120) DEFAULT NULL,
  conectado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS logs_atividade (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  autor VARCHAR(150) NOT NULL,
  acao VARCHAR(255) NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_tenant_data (tenant_id, criado_em),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 3. EVENTOS (Motor de Modelos)
-- =====================================================================

CREATE TABLE IF NOT EXISTS eventos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(200) NOT NULL,
  tipo_evento VARCHAR(60) NOT NULL,
  local VARCHAR(255) DEFAULT NULL,
  data_inicio DATE DEFAULT NULL,
  data_fim DATE DEFAULT NULL,
  orcamento_total DECIMAL(14,2) DEFAULT 0,
  custo_real_total DECIMAL(14,2) DEFAULT 0,
  status_evento ENUM('planeamento','confirmado','em_curso','concluido','cancelado') DEFAULT 'planeamento',
  empresas_parceiras JSON DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_eventos_tenant_tipo (tenant_id, tipo_evento),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evento_parceiros (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  empresa_parceira VARCHAR(200) NOT NULL,
  percentual_split DECIMAL(5,2) DEFAULT 0,
  relatorio_submetido TINYINT(1) DEFAULT 0,
  data_limite_submissao DATE DEFAULT NULL,
  submetido_em TIMESTAMP NULL DEFAULT NULL,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  INDEX idx_ep_evento (tenant_id, evento_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 4. ARTISTAS (cadastro permanente) E VINDAS (logística por evento)
-- =====================================================================

CREATE TABLE IF NOT EXISTS artistas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(200) NOT NULL,
  nacionalidade VARCHAR(80) DEFAULT NULL,
  genero VARCHAR(40) DEFAULT NULL,
  tipo_participante VARCHAR(80) DEFAULT NULL,
  contacto_manager VARCHAR(150) DEFAULT NULL,
  restricoes_alimentares TEXT DEFAULT NULL,
  dados_medicos_restricoes TEXT DEFAULT NULL,
  atributos_dinamicos JSON DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_artistas_tenant (tenant_id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vindas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  artista_id INT NOT NULL,
  evento_id INT DEFAULT NULL,
  evento_nome VARCHAR(200) DEFAULT NULL,
  data_show DATE DEFAULT NULL,
  hora_show TIME DEFAULT NULL,
  voo_chegada_numero VARCHAR(40) DEFAULT NULL,
  voo_chegada_data DATETIME DEFAULT NULL,
  voo_partida_numero VARCHAR(40) DEFAULT NULL,
  voo_partida_data DATETIME DEFAULT NULL,
  status_visto ENUM('verde','amarelo','vermelho') DEFAULT 'verde',
  visto_validade DATE DEFAULT NULL,
  hotel_nome VARCHAR(150) DEFAULT NULL,
  quartos_single INT DEFAULT 0,
  quartos_duplos INT DEFAULT 0,
  hotel_checkin DATE DEFAULT NULL,
  hotel_checkout DATE DEFAULT NULL,
  motorista_id INT DEFAULT NULL,
  orcamento_alocado DECIMAL(14,2) DEFAULT 0,
  custo_real DECIMAL(14,2) DEFAULT 0,
  status_operacao ENUM('planeamento','em_curso','concluido') DEFAULT 'planeamento',
  soundcheck_inicio TIME DEFAULT NULL,
  soundcheck_fim TIME DEFAULT NULL,
  saida_hotel_ensaio TIME DEFAULT NULL,
  rider_status VARCHAR(40) DEFAULT NULL,
  artista_confirmado_chegada TINYINT(1) DEFAULT 0,
  traz_banda TINYINT(1) DEFAULT 0,
  materiais_trazidos TEXT DEFAULT NULL,
  hora_motorista_hotel DATETIME DEFAULT NULL,
  cronograma_artista JSON DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (artista_id) REFERENCES artistas(id) ON DELETE CASCADE,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE SET NULL,
  INDEX idx_vindas_tenant_artista (tenant_id, artista_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 5. COMITIVAS, ALERTAS, MOTORISTAS, RIDERS
-- =====================================================================

CREATE TABLE IF NOT EXISTS comitivas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(200) NOT NULL,
  origem VARCHAR(150) DEFAULT NULL,
  membros INT DEFAULT 1,
  tipo VARCHAR(80) DEFAULT NULL,
  estado ENUM('ok','atencao','critico') DEFAULT 'ok',
  chegada DATETIME DEFAULT NULL,
  evento_id INT DEFAULT NULL,
  hora_chegada_prevista DATETIME DEFAULT NULL,
  origem_viagem VARCHAR(200) DEFAULT NULL,
  papeis JSON DEFAULT NULL,
  stakeholders JSON DEFAULT NULL,
  confirmada TINYINT(1) DEFAULT 0,
  descricao TEXT DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE SET NULL,
  INDEX idx_comitivas_tenant_evento (tenant_id, evento_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alertas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  tipo VARCHAR(60) NOT NULL,
  comitiva_id INT DEFAULT NULL,
  item VARCHAR(255) NOT NULL,
  estado ENUM('verde','amarelo','vermelho') DEFAULT 'verde',
  prazo DATE DEFAULT NULL,
  responsavel VARCHAR(150) DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (comitiva_id) REFERENCES comitivas(id) ON DELETE SET NULL,
  INDEX idx_alertas_tenant_estado (tenant_id, estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS motoristas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(150) NOT NULL,
  veiculo VARCHAR(120) DEFAULT NULL,
  veiculo_padrao VARCHAR(40) DEFAULT NULL,
  carta_conducao VARCHAR(120) DEFAULT NULL,
  contacto VARCHAR(60) DEFAULT NULL,
  email VARCHAR(150) DEFAULT NULL,
  transfers INT DEFAULT 0,
  proximos VARCHAR(255) DEFAULT NULL,
  estado ENUM('aguardando','em_rota','atraso','concluido') DEFAULT 'aguardando',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_motoristas_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS riders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  categoria VARCHAR(120) NOT NULL,
  item VARCHAR(255) NOT NULL,
  fornecedor VARCHAR(150) DEFAULT NULL,
  estado ENUM('pendente','em_preparacao','confirmado') DEFAULT 'pendente',
  INDEX idx_riders_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 6. FINANCEIRO / FORNECEDORES / HOTÉIS / CATÁLOGO
-- =====================================================================

CREATE TABLE IF NOT EXISTS custos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  categoria VARCHAR(120) NOT NULL,
  orcamento DECIMAL(14,2) DEFAULT 0,
  real_gasto DECIMAL(14,2) DEFAULT 0,
  INDEX idx_custos_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fornecedores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(200) NOT NULL,
  categoria VARCHAR(120) DEFAULT NULL,
  sla_score INT DEFAULT 0,
  INDEX idx_fornecedores_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hoteis (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(150) NOT NULL,
  localizacao VARCHAR(255) DEFAULT NULL,
  contacto VARCHAR(60) DEFAULT NULL,
  INDEX idx_hoteis_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recursos_ferramentas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome_item VARCHAR(255) NOT NULL,
  categoria VARCHAR(120) NOT NULL,
  stock_disponivel INT DEFAULT 0,
  INDEX idx_recursos_ferramentas_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS checklist_evento_recursos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  recurso_id INT NOT NULL,
  quantidade_necessaria INT DEFAULT 1,
  quantidade_entregue INT DEFAULT 0,
  status_semaforo ENUM('verde','amarelo','vermelho','pendente') DEFAULT 'pendente',
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  FOREIGN KEY (recurso_id) REFERENCES recursos_ferramentas(id),
  INDEX idx_cer_evento (tenant_id, evento_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 7. PRIVACIDADE / PROTEÇÃO DE DADOS
-- =====================================================================

CREATE TABLE IF NOT EXISTS consentimentos_privacidade (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  usuario_id INT DEFAULT NULL,
  ip VARCHAR(64) DEFAULT NULL,
  categorias JSON NOT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_consentimentos_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS solicitacoes_titular_dados (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  tipo ENUM('acesso','retificacao','eliminacao','portabilidade') NOT NULL,
  email_titular VARCHAR(150) NOT NULL,
  detalhes TEXT DEFAULT NULL,
  status ENUM('pendente','em_analise','concluido','recusado') DEFAULT 'pendente',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_solicitacoes_tenant_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 8. EXPANSÃO ERP (mesmo conteúdo de schema_expansao.sql)
-- =====================================================================

CREATE TABLE IF NOT EXISTS recursos_catalogo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome_item VARCHAR(255) NOT NULL,
  categoria VARCHAR(120) NOT NULL,
  stock_disponivel INT DEFAULT 0,
  INDEX idx_recursos_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evento_recursos_alocados (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  recurso_id INT NULL,
  nome_item VARCHAR(255) NOT NULL,
  categoria VARCHAR(120) NOT NULL,
  tipo_propriedade ENUM('PROPRIO', 'ALUGADO') NOT NULL DEFAULT 'PROPRIO',
  orcamento_unitario DECIMAL(14,2) DEFAULT 0,
  custo_aluguer DECIMAL(14,2) DEFAULT 0,
  unidade_cobranca VARCHAR(20) DEFAULT NULL,
  tempo_aluguer_horas INT NULL,
  tempo_aluguer_dias INT NULL,
  quantidade_necessaria INT DEFAULT 1,
  quantidade_entregue INT DEFAULT 0,
  confirmado_recebimento TINYINT(1) DEFAULT 0,
  data_entrega_prevista DATETIME NULL,
  status_semaforo VARCHAR(20) DEFAULT 'pendente',
  incidente TINYINT(1) DEFAULT 0,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  INDEX idx_era_evento (tenant_id, evento_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS integrantes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(255) NOT NULL,
  tipo_integrante VARCHAR(60) NOT NULL,
  nacionalidade VARCHAR(80),
  contacto VARCHAR(120),
  email VARCHAR(120),
  descricao VARCHAR(255) DEFAULT NULL,
  artista_id INT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (artista_id) REFERENCES artistas(id) ON DELETE SET NULL,
  INDEX idx_integrantes_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evento_integrantes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  integrante_id INT NOT NULL,
  funcao_no_evento VARCHAR(120),
  tipo_contrato ENUM('FUNCIONARIO', 'TEMPORARIO') DEFAULT 'TEMPORARIO',
  modalidade_remuneracao VARCHAR(40) DEFAULT NULL,
  valor_unitario DECIMAL(14,2) DEFAULT 0,
  valor_a_receber DECIMAL(14,2) DEFAULT 0,
  tempo_dias INT DEFAULT NULL,
  comitiva_id INT NULL,
  descricao_trabalho TEXT,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  FOREIGN KEY (integrante_id) REFERENCES integrantes(id),
  FOREIGN KEY (comitiva_id) REFERENCES comitivas(id),
  INDEX idx_ei_evento (tenant_id, evento_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evento_motoristas_viaturas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  motorista_id INT NOT NULL,
  artista_id INT NULL,
  integrante_id INT NULL,
  funcao VARCHAR(60) DEFAULT NULL,
  marca VARCHAR(80),
  modelo VARCHAR(80),
  cor VARCHAR(40),
  matricula VARCHAR(20),
  hora_recolha DATETIME NULL,
  hora_chegada_real DATETIME NULL,
  status_viagem ENUM('aguardando','em_rota','concluido','atraso') DEFAULT 'aguardando',
  local_recolha VARCHAR(255),
  observacoes TEXT,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  FOREIGN KEY (motorista_id) REFERENCES motoristas(id),
  INDEX idx_emv_evento (tenant_id, evento_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 9. SUPORTE & FEEDBACK (mesmo conteúdo de suporte_schema.sql)
-- =====================================================================

CREATE TABLE IF NOT EXISTS suporte_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    usuario_id INT NOT NULL,
    usuario_nome VARCHAR(150) NOT NULL,
    tipo_fluxo ENUM('SUPORTE', 'FEEDBACK') NOT NULL,
    categoria ENUM('ERRO', 'DUVIDA', 'FINANCEIRO', 'SUGESTAO', 'ROADMAP') NOT NULL,
    urgencia ENUM('BAIXA', 'MEDIA', 'ALTA') DEFAULT 'BAIXA',
    modulo_afetado VARCHAR(80) DEFAULT NULL,
    assunto VARCHAR(150) NOT NULL,
    descricao TEXT NOT NULL,
    contexto_tecnico JSON DEFAULT NULL,
    publico BOOLEAN DEFAULT FALSE,
    votos_comunidade INT DEFAULT 0,
    status ENUM('NOVO', 'EM_ANALISE', 'RESPONDIDO', 'RESOLVIDO') DEFAULT 'NOVO',
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tenant_fluxo (tenant_id, tipo_fluxo),
    INDEX idx_status_criacao (status, data_criacao),
    INDEX idx_publico_votos (publico, votos_comunidade)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS suporte_mensagens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    remetente ENUM('CLIENTE', 'FUNDADOR') NOT NULL,
    mensagem TEXT NOT NULL,
    anexo_url VARCHAR(255) DEFAULT NULL,
    data_envio TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES suporte_tickets(id) ON DELETE CASCADE,
    INDEX idx_ticket_data (ticket_id, data_envio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS suporte_votos (
    ticket_id INT NOT NULL,
    tenant_id VARCHAR(64) NOT NULL,
    usuario_id INT NOT NULL,
    data_voto TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ticket_id, tenant_id, usuario_id),
    FOREIGN KEY (ticket_id) REFERENCES suporte_tickets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 10. ÍNDICES DE PERFORMANCE (mesmo conteúdo de indices_performance.sql)
-- =====================================================================

CREATE INDEX idx_eventos_tenant_tipo_data ON eventos (tenant_id, tipo_evento, data_inicio);
CREATE INDEX idx_eventos_tenant_status ON eventos (tenant_id, status_evento);
CREATE INDEX idx_era_tenant_evento_status ON evento_recursos_alocados (tenant_id, evento_id, status_semaforo);
CREATE INDEX idx_era_tenant_categoria ON evento_recursos_alocados (tenant_id, categoria);
CREATE INDEX idx_ei_tenant_evento_comitiva ON evento_integrantes (tenant_id, evento_id, comitiva_id);
CREATE INDEX idx_ei_tenant_tipo_contrato ON evento_integrantes (tenant_id, tipo_contrato);

-- =====================================================================
-- 11. SEED DATA — tenant de demonstração `nova-era`
-- =====================================================================

INSERT INTO tenants (id, nome, plano, evento_ativo, cidade, modulos_ativos, contactos_emergencia)
VALUES (
  'nova-era', 'Nova Era', 'pro_bi', 'Festival Sons da Beira 2026', 'Beira, Moçambique',
  JSON_ARRAY('comitivas','alertas','motoristas_pwa','riders','bi','artistas','eventos'),
  JSON_OBJECT(
    'diretorProducao', JSON_OBJECT('nome','Eduardo Macamo','telefone','+258 84 123 4567'),
    'coordenadorLogistica', JSON_OBJECT('nome','Ana Mucavel','telefone','+258 82 765 4321'),
    'hospitalReferencia', JSON_OBJECT('nome','Hospital Central da Beira','telefone','+258 23 323 660')
  )
) ON DUPLICATE KEY UPDATE nome = VALUES(nome);

INSERT INTO tenant_quotas (tenant_id, relatorios_exportados_pdf, relatorios_exportados_excel, espaco_anexos_usado_mb, espaco_anexos_limite_mb)
VALUES ('nova-era', 18, 11, 342, 2048)
ON DUPLICATE KEY UPDATE tenant_id = VALUES(tenant_id);

-- Credenciais reais (mesmos hashes scrypt usados no backend em memória):
--   sgbile@adminirs.com / 4ugu$t0reg0        (admin)
--   ana@novaera.co.mz   / AnaLogistica2026!  (coordenador)
INSERT INTO usuarios (id, tenant_id, nome, email, role, senha_hash) VALUES
  (1, 'nova-era', 'Administrador SGBILE', 'sgbile@adminirs.com', 'admin',
   'scrypt$fe9565da07de1b83cc6e62fbee6ad996$9bd310c3e68168f68027187bc8a9fb2d83709a030cfc4b42d84de182ae373eab209ff8f007f1496555b99ff620ca364ffae367b22e6834df7ca9c4567d2659c0'),
  (2, 'nova-era', 'Ana Mucavel', 'ana@novaera.co.mz', 'coordenador',
   'scrypt$5dcb7ece69983de1cce10ae441c48672$6f92cce40fe48bdd80ed2c3eadccfbd15c9dfd8a4bb2a7d6f428a20d0dea4d7ca239b6259200924323f452d2c8b4c3ba1831e3a32d5486a705c43a35525e3c63')
ON DUPLICATE KEY UPDATE nome = VALUES(nome), senha_hash = VALUES(senha_hash);

INSERT INTO eventos (id, tenant_id, nome, tipo_evento, local, data_inicio, data_fim, orcamento_total, custo_real_total, status_evento, empresas_parceiras) VALUES
  (1, 'nova-era', 'Festival Sons da Beira 2026', 'SHOW', 'Recinto Multiusos da Beira', '2026-07-12', '2026-07-14', 2040000, 1949000, 'em_curso', JSON_ARRAY('ProSound Beira','Transfers Maputo-Beira')),
  (2, 'nova-era', 'Conferência de Imprensa — Anúncio do Cartaz 2026', 'CONFERENCIA_IMPRENSA', 'Hotel Tivoli Beira — Sala Tivoli I', '2026-05-20', '2026-05-20', 85000, 79500, 'concluido', NULL),
  (3, 'nova-era', 'Workshop Corporativo — Gestão de Eventos 2026', 'WORKSHOP_CORPORATIVO', 'Centro de Conferências da Beira', '2026-08-04', '2026-08-05', 120000, 0, 'planeamento', NULL)
ON DUPLICATE KEY UPDATE nome = VALUES(nome);

INSERT INTO artistas (id, tenant_id, nome, nacionalidade, genero, tipo_participante, contacto_manager, restricoes_alimentares, dados_medicos_restricoes, atributos_dinamicos) VALUES
  (1, 'nova-era', 'Banda Kalema', 'Angola', 'Grupo', 'Artista Principal', '+244 923 456 789 (Pedro Neto)', '1x alergia a marisco, 2x veganos', 'Nenhuma condição médica registada', JSON_OBJECT('instrumentoPrincipal','Guitarra e voz','membrosBanda',8)),
  (2, 'nova-era', 'DJ Tropikalia', 'Moçambique', 'Individual', 'Artista de Abertura', '+258 84 222 3344 (Sara Nhantumbo)', 'Sem restrições', 'Nenhuma condição médica registada', JSON_OBJECT('instrumentoPrincipal','DJ / Produção Eletrónica')),
  (3, 'nova-era', 'Coro Gospel Beira', 'Moçambique', 'Grupo', 'Artista', '+258 84 999 1122 (Pastor Joaquim)', '3x vegetarianos', '1x necessidade de acesso para mobilidade reduzida', JSON_OBJECT('instrumentoPrincipal','Coral'))
ON DUPLICATE KEY UPDATE nome = VALUES(nome);

INSERT INTO comitivas (id, tenant_id, nome, origem, membros, tipo, estado, chegada, evento_id, hora_chegada_prevista, origem_viagem, papeis, stakeholders, confirmada) VALUES
  (1, 'nova-era', 'Banda Kalema', 'Angola', 8, 'Artista Principal', 'atencao', '2026-07-12 14:20:00', 1, '2026-07-12 14:20:00', 'Luanda, Angola', JSON_ARRAY('Artista','Manager','Técnico de Som'), JSON_ARRAY('Videomaker','Fotógrafo'), 0),
  (2, 'nova-era', 'DJ Tropikalia', 'Moçambique', 2, 'Artista de Abertura', 'ok', '2026-07-12 09:10:00', 1, '2026-07-12 09:10:00', 'Maputo', JSON_ARRAY('DJ','Assistente'), JSON_ARRAY(), 1),
  (3, 'nova-era', 'Delegação Angola (Imprensa)', 'Angola', 5, 'Imprensa', 'critico', '2026-07-12 18:00:00', 1, NULL, NULL, JSON_ARRAY(), JSON_ARRAY(), 0),
  (4, 'nova-era', 'Equipa Técnica Som', 'África do Sul', 6, 'Técnica', 'ok', '2026-07-11 22:00:00', 1, NULL, NULL, JSON_ARRAY(), JSON_ARRAY(), 0),
  (5, 'nova-era', 'Painel Conferência B2B', 'Moçambique', 4, 'Palestrante', 'ok', '2026-07-13 08:30:00', 2, NULL, NULL, JSON_ARRAY(), JSON_ARRAY(), 0)
ON DUPLICATE KEY UPDATE nome = VALUES(nome);

INSERT INTO motoristas (id, tenant_id, nome, veiculo, veiculo_padrao, carta_conducao, contacto, email, transfers, proximos, estado) VALUES
  (1, 'nova-era', 'Carlos Sitole', 'Van — MZ-12-AB', 'MZ-12-AB', 'B/C — válida até 2028', '+258 84 111 2233', 'carlos.sitole@transfers.co.mz', 4, 'Aeroporto → Hotel Tivoli', 'em_rota'),
  (2, 'nova-era', 'Fátima Bila', 'Sedan — MZ-44-CD', 'MZ-44-CD', 'B — válida até 2027', '+258 84 333 4455', 'fatima.bila@transfers.co.mz', 2, 'Hotel → Recinto do Evento', 'aguardando'),
  (3, 'nova-era', 'Júlio Mahumane', 'Van — MZ-09-EF', 'MZ-09-EF', 'B/C — válida até 2029', '+258 84 555 6677', 'julio.m@transfers.co.mz', 3, 'Aeroporto → Hotel Beira Sol', 'atraso')
ON DUPLICATE KEY UPDATE nome = VALUES(nome);

INSERT INTO custos (tenant_id, categoria, orcamento, real_gasto) VALUES
  ('nova-era', 'Transfers', 420000, 398000),
  ('nova-era', 'Catering', 310000, 335000),
  ('nova-era', 'Hospedagem', 680000, 654000),
  ('nova-era', 'Equip. Técnico', 540000, 512000),
  ('nova-era', 'Documentação', 90000, 76000);

INSERT INTO fornecedores (tenant_id, nome, categoria, sla_score) VALUES
  ('nova-era', 'Hospitality Beira Lda', 'Catering & Camarim', 96),
  ('nova-era', 'ProSound Beira', 'Equipamento Técnico', 88),
  ('nova-era', 'Sabores da Beira', 'Catering', 91),
  ('nova-era', 'Transfers Maputo-Beira', 'Logística de Transporte', 79);

INSERT INTO hoteis (tenant_id, nome, localizacao, contacto) VALUES
  ('nova-era', 'Hotel Tivoli Beira', 'Av. Martires da Revolução, Beira', '+258 23 322 100'),
  ('nova-era', 'Hotel Beira Sol', 'Marginal da Beira', '+258 23 320 555'),
  ('nova-era', 'Pensão Central Beira', 'Baixa da Beira', '+258 84 000 1111');

INSERT INTO riders (tenant_id, categoria, item, fornecedor, estado) VALUES
  ('nova-era', 'Camarim — Palco Principal', 'Frigorífico abastecido (água, sumos naturais)', 'Hospitality Beira Lda', 'confirmado'),
  ('nova-era', 'Camarim — Palco Principal', 'Toalhas brancas (x12)', 'Hospitality Beira Lda', 'confirmado'),
  ('nova-era', 'Equipamento Técnico', 'Consola digital 32 canais', 'ProSound Beira', 'em_preparacao'),
  ('nova-era', 'Equipamento Técnico', 'Monitor de palco (x6)', 'ProSound Beira', 'pendente'),
  ('nova-era', 'Catering', 'Refeição vegetariana (8 pax)', 'Sabores da Beira', 'confirmado'),
  ('nova-era', 'Catering', 'Refeição sem gluten (3 pax)', 'Sabores da Beira', 'pendente');

-- =====================================================================
-- FIM — confirma no painel esquerdo do Workbench que a base `sgbile`
-- agora tem as tabelas todas, e que `SELECT * FROM usuarios;` devolve
-- os 2 utilizadores de demonstração.
-- =====================================================================
