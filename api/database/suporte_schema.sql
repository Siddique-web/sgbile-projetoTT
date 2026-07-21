-- SGBILE — Módulo "Suporte & Feedback" (MySQL 8.0 CE)
-- Separa deliberadamente o fluxo de Suporte Técnico (bug/dúvida) do fluxo
-- de Feedback/Roadmap (sugestão comercial) — ver nota de arquitetura no
-- topo de backend/src/routes/suporte.routes.js.

CREATE TABLE IF NOT EXISTS suporte_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(50) NOT NULL,
    usuario_id INT NOT NULL,
    usuario_nome VARCHAR(150) NOT NULL,
    tipo_fluxo ENUM('SUPORTE', 'FEEDBACK') NOT NULL,
    categoria ENUM('ERRO', 'DUVIDA', 'FINANCEIRO', 'SUGESTAO', 'ROADMAP') NOT NULL,
    urgencia ENUM('BAIXA', 'MEDIA', 'ALTA') DEFAULT 'BAIXA', -- só relevante para tipo_fluxo=SUPORTE
    modulo_afetado VARCHAR(80) DEFAULT NULL, -- só relevante para tipo_fluxo=FEEDBACK (Eventos, Motoristas, BI, ...)
    assunto VARCHAR(150) NOT NULL,
    descricao TEXT NOT NULL,
    contexto_tecnico JSON DEFAULT NULL, -- browser, ecrã atual, versão — anexado automaticamente pelo frontend
    publico BOOLEAN DEFAULT FALSE, -- feedback tornado visível no roadmap para outros tenants
    votos_comunidade INT DEFAULT 0,
    status ENUM('NOVO', 'EM_ANALISE', 'RESPONDIDO', 'RESOLVIDO') DEFAULT 'NOVO',
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_tenant_fluxo (tenant_id, tipo_fluxo),
    INDEX idx_status_criacao (status, data_criacao),
    INDEX idx_publico_votos (publico, votos_comunidade) -- roadmap ordenado por popularidade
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

-- Um voto por utilizador por ticket — impede um único utilizador de
-- inflacionar `votos_comunidade` votando várias vezes na mesma ideia.
CREATE TABLE IF NOT EXISTS suporte_votos (
    ticket_id INT NOT NULL,
    tenant_id VARCHAR(50) NOT NULL,
    usuario_id INT NOT NULL,
    data_voto TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ticket_id, tenant_id, usuario_id),
    FOREIGN KEY (ticket_id) REFERENCES suporte_tickets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
