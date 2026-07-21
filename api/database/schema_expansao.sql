-- SGBILE — Expansão ERP (MySQL 8.0 CE)
-- Executar após o schema base; adaptar tenant_id conforme multi-tenant existente.

ALTER TABLE eventos ADD COLUMN IF NOT EXISTS orcamento_estimado DECIMAL(14,2) DEFAULT 0 AFTER orcamento_total;

CREATE TABLE IF NOT EXISTS recursos_catalogo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome_item VARCHAR(255) NOT NULL,
  categoria VARCHAR(120) NOT NULL,
  stock_disponivel INT DEFAULT 0,
  INDEX idx_recursos_tenant (tenant_id)
);

CREATE TABLE IF NOT EXISTS evento_recursos_alocados (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  recurso_id INT NULL,
  nome_item VARCHAR(255) NOT NULL,
  categoria VARCHAR(120) NOT NULL,
  tipo_propriedade ENUM('PROPRIO', 'ALUGADO') NOT NULL DEFAULT 'PROPRIO',
  custo_aluguer DECIMAL(14,2) DEFAULT 0,
  tempo_aluguer_horas INT NULL,
  quantidade_necessaria INT DEFAULT 1,
  quantidade_entregue INT DEFAULT 0,
  confirmado_recebimento TINYINT(1) DEFAULT 0,
  data_entrega_prevista DATETIME NULL,
  status_semaforo VARCHAR(20) DEFAULT 'pendente',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  INDEX idx_era_evento (tenant_id, evento_id)
);

CREATE TABLE IF NOT EXISTS integrantes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  nome VARCHAR(255) NOT NULL,
  tipo_integrante VARCHAR(60) NOT NULL,
  nacionalidade VARCHAR(80),
  contacto VARCHAR(120),
  email VARCHAR(120),
  artista_id INT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_integrantes_tenant (tenant_id)
);

CREATE TABLE IF NOT EXISTS evento_integrantes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  integrante_id INT NOT NULL,
  funcao_no_evento VARCHAR(120),
  tipo_contrato ENUM('FUNCIONARIO', 'TEMPORARIO') DEFAULT 'TEMPORARIO',
  valor_a_receber DECIMAL(14,2) DEFAULT 0,
  comitiva_id INT NULL,
  descricao_trabalho TEXT,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  FOREIGN KEY (integrante_id) REFERENCES integrantes(id),
  FOREIGN KEY (comitiva_id) REFERENCES comitivas(id),
  INDEX idx_ei_evento (tenant_id, evento_id)
);

CREATE TABLE IF NOT EXISTS evento_motoristas_viaturas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  evento_id INT NOT NULL,
  motorista_id INT NOT NULL,
  marca VARCHAR(80),
  modelo VARCHAR(80),
  cor VARCHAR(40),
  matricula VARCHAR(20),
  hora_recolha DATETIME NULL,
  local_recolha VARCHAR(255),
  observacoes TEXT,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  FOREIGN KEY (motorista_id) REFERENCES motoristas(id),
  INDEX idx_emv_evento (tenant_id, evento_id)
);
