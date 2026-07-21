# SGBILE — Sistema de Gestão e Business Intelligence para Logística de Eventos

Protótipo funcional de SaaS B2B multi-tenant para gestão de logística de eventos, hospitalidade, logística artística e business intelligence. Cobre shows, conferências de imprensa, workshops corporativos, eventos desportivos e culturais.

**Empresa responsável:** Investimento Rego Services (IRS). O tenant demo `nova-era` usa dados inspirados em produções da Beira (referência histórica Nova Era); a marca visível no painel é **Investimento Rego Services**.

Este repositório contém:

```
sgbile/
├── frontend/   → Dashboard React + Vite + Tailwind CSS (com gráficos, responsivo)
└── backend/    → API REST Node.js + Express (dados mock, multi-tenant)
```

## Visão geral dos módulos implementados

| Módulo | Onde está |
|---|---|
| **Eventos — Motor de Modelos (5 tipos de evento)** | `frontend/src/pages/Eventos.jsx` + `backend/src/routes/eventos.routes.js` |
| **Catálogo de Recursos / Checklist Dinâmico** | `backend/src/routes/recursos.routes.js` |
| **Clonar Evento (com checklist)** | `backend/src/routes/eventos.routes.js` (`POST /:id/clonar`) |
| Cadastro Dinâmico de Comitivas | `frontend/src/pages/Comitivas.jsx` + `backend/src/routes/comitivas.routes.js` |
| Artistas (Cadastro Permanente + Histórico de Vindas) | `frontend/src/pages/Artistas.jsx` + `backend/src/routes/artistas.routes.js` |
| Vindas — Duplicar Operação (Clonagem) | `backend/src/routes/vindas.routes.js` (`POST /:id/duplicate`) |
| Briefing de Acolhimento Automático (PDF) | `frontend/src/lib/briefingPdf.js` + `backend/src/services/briefingPdf.service.js` |
| Painel de Alertas (Vistos/Voos) | `frontend/src/pages/Alertas.jsx` + `backend/src/routes/alertas.routes.js` |
| Escala de Motoristas | `frontend/src/pages/Motoristas.jsx` + `backend/src/routes/motoristas.routes.js` |
| Riders & Checklist | `frontend/src/pages/Riders.jsx` + `backend/src/routes/riders.routes.js` |
| Motor de BI com Filtros Temporais, por Artista e por Evento | `frontend/src/pages/BI.jsx` + `backend/src/routes/bi.routes.js` |
| Exportação Excel / PDF Executivo | `frontend/src/lib/biExport.js` + `backend/src/services/excelExport.service.js` / `pdfExecutivo.service.js` |
| Configuração de Módulos (multi-tenant) | `frontend/src/pages/Modulos.jsx` + `backend/src/routes/tenant.routes.js` |
| Compras de Material por Evento | `backend/src/routes/eventos_expansao.routes.js` + BI (`/api/bi/compras-material`) |
| Suporte & Feedback (conversas) | `frontend/src/pages/SuporteFeedback.jsx` + `backend/src/routes/suporte.routes.js` |

## Novidades desta versão (v5.0 — Dados reais & IRS)

- **Visão Geral dinâmica**: banner com o **último evento criado**, estatísticas globais de todos os eventos, filtro por evento, export Excel/PDF e gráfico orçamento vs. gasto com eixo Y em degraus de **50 000 MZN**.
- **Dados 100% via API**: páginas principais (Visão Geral, Alertas, BI, Comitivas, Artistas, Motoristas, Configurações) consomem `src/lib/api.js` com fallback offline em `mockData.js`.
- **Alertas acionáveis**: botões para confirmar chegada, visto, recebimento de material, viagem de motorista, etc. (`POST /api/alertas/resolver`).
- **Artistas**: campos completos de visto/viagem editáveis, badge **Não chegou** quando chegada não confirmada, estatísticas por artista/evento.
- **Comitivas**: modal de confirmação com associação opcional a artista; botão gold visível.
- **BI**: custos, fornecedores, vindas e tenant carregados da API; filtros reactivos; compras de material no dashboard de infraestrutura.
- **Rebrand**: Investimento Rego Services em Sidebar, rodapé, Topbar e templates de exportação.
- **Toasts globais** após POST/PATCH/DELETE via `ToastContext` + `api.js`.

## Novidades v3.0 — Evolução SGBILE (histórico)

- **Motor de Modelos de Eventos**: ao criar um evento, escolhe-se primeiro o **Tipo de Evento** (Show/Festival, Conferência de Imprensa, Workshop Corporativo, Evento Desportivo, Cultural). O sistema adapta dinamicamente o foco logístico e sugere automaticamente o checklist de recursos relevante — sem mostrar campos artísticos a uma conferência de imprensa, nem campos de saúde/cronometragem a um show.
- **Catálogo de Recursos/Ferramentas + Checklist por Evento**: backdrop, microfones, PA, backline, projetores, ambulâncias, cronómetros, troféus — tudo num catálogo reutilizável entre eventos, com pivot evento↔recurso e semáforo de conformidade (pendente/parcial/em falta/completo).
- **Isolamento entre Lógica Artística e Logística Genérica**: eventos do tipo `SHOW` e `CULTURAL` ativam o módulo de Artistas/Vindas; os restantes tipos ficam isolados desse fluxo, sem quebrar nem exigir dados que não fazem sentido para aquele evento.
- **Clonar Evento (com Checklist)**: além da clonagem de vindas de artista (v2.0), agora qualquer evento — de qualquer tipo — pode ser duplicado, levando consigo todo o checklist de recursos, com quantidades necessárias preservadas e quantidades entregues/status reiniciados.
- **Filtros Combinados de BI por Evento**: o painel de BI ganha um endpoint que filtra por tipo de evento, intervalo de datas e recurso específico simultaneamente, devolvendo total gasto e taxa de conformidade média dos checklists do período.
- 100% da lógica de logística artística da v2.0 (Artistas, Vindas, Briefing, Duplicar Vinda) permanece intacta e a funcionar exatamente como antes.

## Como abrir no VS Code

1. Extrai o ficheiro `.zip` e abre a pasta `sgbile` no VS Code (`Ficheiro → Abrir Pasta`).
2. Abre **dois terminais** integrados (`Terminal → Novo Terminal`, depois clica no `+` para abrir um segundo).

**Terminal 1 — Backend:**
```bash
cd backend
npm install
npm run dev
```
A API arranca em `http://localhost:4000`.

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install
npm run dev
```
O dashboard arranca em `http://localhost:5173` — abre esse endereço no navegador.

> O frontend já vem com dados de demonstração embutidos (`src/data/mockData.js`), por isso **funciona mesmo sem o backend ligado** — incluindo o Motor de Modelos de Eventos, a geração do Briefing PDF e a exportação Excel/PDF Executivo, que têm implementações próprias no cliente. Para ligar à API real, copia `frontend/.env.example` para `frontend/.env` e troca os imports de `data/mockData.js` pelas funções já prontas em `src/lib/api.js`.

## Modelo de Dados (MySQL Workbench 8.0 CE)

**Script único e completo**: `backend/database/00_setup_completo.sql` — cria a base `sgbile`, as 30 tabelas (core + expansão ERP + Suporte & Feedback + índices) e semeia o tenant `nova-era` com os 2 utilizadores reais e dados de exemplo. Corre este ficheiro inteiro no MySQL Workbench (Ctrl+Shift+Enter) — é o único que precisas de correr; os ficheiros `schema_expansao.sql`, `indices_performance.sql` e `suporte_schema.sql` estão mantidos só por referência histórica (o conteúdo deles já está incluído no script único).

Ligação usada no `backend/.env`: `localhost:3306`, user `root`.

**Estado atual, para seres honesto contigo mesmo ao testar**: o pool MySQL (`backend/src/db/mysqlPool.js`) já liga à base de dados e alimenta o `/api/health` com latência real — mas as rotas de negócio (eventos, comitivas, artistas, etc.) **ainda leem do armazenamento em memória** (`backend/src/data/db.js`), não da tabela MySQL. Migrar rota a rota para usar `mysqlPool.js` em vez do array em memória é o próximo passo grande (ver "O que ainda falta").

- **Secção 6.2 do Plano de Projeto** — `artistas` (cadastro permanente) e `vindas` (1:N, logística artística por evento).
- **Secção 9.2** — `eventos` (com `tipo_evento` ENUM), `recursos_ferramentas` (catálogo) e `checklist_evento_recursos` (pivot evento↔recurso).

Nenhuma tabela de logística artística foi alterada de forma destrutiva ao introduzir o Motor de Modelos — a expansão é estritamente aditiva.

## Extensões recomendadas no VS Code

- **ES7+ React/Redux/React-Native snippets**
- **Tailwind CSS IntelliSense**
- **ESLint**
- **Prettier**

## Segurança, Resiliência e Conformidade Legal (v4.0)

Esta versão fecha as lacunas críticas identificadas na análise de arquitetura e implementa o pacote de SecOps/DevOps/conformidade legal para Moçambique.

### Como arrancar agora (mudou!)

```bash
cd backend
cp .env.example .env      # gerar JWT_SECRET e FIELD_ENCRYPTION_KEY com: openssl rand -hex 32
npm install                # instala helmet, express-rate-limit, zod, mysql2, fast-csv
npm run dev

cd ../frontend
cp .env.example .env
npm install
npm run dev
```

Credenciais de demonstração (tenant `nova-era`):
- `sgbile@adminirs.com` / `4ugu$t0reg0` — papel **admin**
- `ana@novaera.co.mz` / `AnaLogistica2026!` — papel **coordenador**

Se preferires continuar sem login enquanto testas (comportamento antigo, baseado em header), define `DEMO_SEM_AUTH=true` no `.env` do backend — nunca em produção.

### 1. Segurança defensiva (SecOps)
- **Autenticação JWT real** (`backend/src/lib/jwt.js`, `middleware/auth.js`, `routes/auth.routes.js`) — o tenant e o papel do utilizador vêm de um token assinado, não de um header livre.
- **RBAC** (`requireRole`) em ações destrutivas/sensíveis (remoção de integrantes/motoristas de um evento, alteração de módulos e configurações do tenant).
- **Rate limiting por tenant+IP** (`middleware/rateLimiter.js`) — limites diferentes para login, escrita, exportação e leitura.
- **Helmet + CSP rígida** e **sanitização contra XSS/SQLi** (`middleware/security.js`).
- **Validação de schema com Zod** (`middleware/validate.js`) — a caminho de substituir os `if (!campo)` manuais rota a rota.
- **Cifragem de campo (AES-256-GCM)** para dados sensíveis em repouso (`lib/crypto.js`) e **hashing de senhas com scrypt** (`lib/password.js`) — ambos usando `node:crypto` nativo.
- **Log de auditoria imutável (hash-chained)** (`middleware/auditLog.js`) — prova de conformidade perante o INTIC/futura autoridade de proteção de dados.

### 2. Tolerância a falhas e performance
- **Circuit breaker** nos serviços de exportação Excel/PDF (`lib/circuitBreaker.js`) — falha rápido e degrada graciosamente sob sobrecarga.
- **Pool MySQL 8.0 com failover** (`db/mysqlPool.js`) — fundação pronta para a migração da BD em memória; ainda não ligado às rotas.
- **Streaming de CSV com backpressure** via `fast-csv` (`services/csvStream.service.js`) — importação/exportação de grandes volumes sem estourar a RAM.
- **Cache TTL em memória** (`lib/cache.js`) na rota de resumo financeiro do BI, invalidado automaticamente a cada escrita.
- **Índices compostos** para as queries de BI (`database/indices_performance.sql`).

### 3. Monitorização
- **`GET /api/health`** — latência real da BD, event loop lag, CPU, memória, sistema de ficheiros e estado dos circuit breakers, com status `saudavel` / `degradado` / `critico`.

### 4. Conformidade legal (Moçambique)
- **Banner de consentimento de cookies** granular (essenciais/analíticos/marketing) — `components/CookieConsent.jsx`.
- **Páginas de Política de Cookies, Política de Privacidade e Termos de Uso** (`pages/Legal.jsx`), com formulário de exercício de direitos do titular dos dados (acesso, retificação, eliminação, portabilidade).
- **Backend de privacidade** (`routes/privacidade.routes.js`) — regista consentimentos e solicitações, com fila de gestão para admin/coordenador.

### O que ainda falta (seguinte prioridade honesta)
- Ligar de facto o `mysqlPool.js` às rotas (a BD continua em memória — reinício apaga tudo).
- Trocar o rate limiter e o cache em memória por Redis assim que houver mais do que uma instância do servidor.
- Rate-limit store partilhado e refresh token em cookie httpOnly (hoje em localStorage).

### 5. Módulo "Suporte & Feedback" (novo)
- **Menu próprio** na Sidebar, com dois fluxos deliberadamente separados: **Suporte** (erro/dúvida/financeiro, com urgência e contexto técnico anexado automaticamente) e **Feedback** (sugestão, com opção de tornar pública no Roadmap).
- **Roadmap da comunidade** — ideias públicas de todos os tenants, ordenadas por votos, com 1 voto por utilizador por ideia.
- **Notificações automáticas** — `services/emailNotificacao.service.js` (Nodemailer, HTML) e `services/smsNotificacao.service.js` (pronto para Twilio) para bugs críticos (`ERRO` + urgência `ALTA`). Sem SMTP/Twilio configurados no `.env`, ambos ficam registados no log do servidor em vez de falhar — o ticket é sempre guardado.
- **Rate limit dedicado**: 3 chamados novos por hora por utilizador (`limitarSuporte`).
- **Painel do founder**: `GET /api/suporte/admin/tickets` (todos os tenants) e `PATCH /api/suporte/admin/tickets/:id/status`, restritos a `admin`/`coordenador`.
- Configura `FOUNDER_EMAIL`, `FOUNDER_PHONE`, `SMTP_*` e `TWILIO_*` no `.env` do backend para ligar os envios reais.

## Próximos passos sugeridos

- Substituir o armazenamento em memória do backend (`backend/src/data/db.js`) por MySQL 8.0 / PostgreSQL com Row-Level Security, conforme descrito no Plano de Projeto (secções 2.4, 6.2 e 9.2).
- Implementar autenticação real (JWT com claims `tenant_id`, `roles`, `user_id` — ver secção 5.2).
- Migrar o Core de eventos/artistas para Java Spring Boot 3.x (ver os exemplos de `EventoService`, `EventoController` e a lógica de clonagem em Spring Data JPA documentados na secção 9.3/9.4 do Plano de Projeto), mantendo o BI Service em Python (FastAPI) como camada de analytics, conforme a arquitetura original.
- Construir a PWA de motoristas como aplicação própria (offline-first com Service Workers), separada do dashboard admin.
- Adicionar fila de mensagens (RabbitMQ) para alertas e notificações de alteração de voo, com retries e exponential backoff.
- Integração real com a WhatsApp Business API para o disparo direto do Briefing.

Consulta o documento **`SGBILE_Plano_de_Projeto.docx`** para a análise de requisitos completa, arquitetura técnica, cronograma, modelo de negócio e a evolução completa para o Motor de Modelos de Eventos (9 secções, incluindo DDL MySQL e código Java Spring Boot/JPA).

