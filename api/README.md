# SGBILE — Backend (API)

API REST em Node.js + Express para **Investimento Rego Services (SGBILE)** — dados em memória organizados por tenant (simula isolamento multi-tenant).

## Instalação e arranque

```bash
npm install
npm run dev      # com nodemon (recarrega automaticamente)
# ou
npm start        # produção simples
```

Por defeito corre em `http://localhost:4000`. Para mudar a porta, copia `.env.example` para `.env` e ajusta `PORT`.

## Endpoints

Todas as rotas de negócio aceitam um header opcional `x-tenant-id` (por defeito `nova-era`). Em produção este valor viria de um claim no JWT autenticado, nunca de um parâmetro livre — ver `src/middleware/tenant.js`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | Verificação de disponibilidade |
| GET | `/api/tenant` | Dados do organizador e módulos ativos |
| PATCH | `/api/tenant/modulos` | Ativa/desativa um módulo `{ modulo, ativo }` |
| GET | `/api/comitivas` | Lista comitivas/participantes |
| GET | `/api/comitivas/:id` | Detalhe de uma comitiva |
| POST | `/api/comitivas` | Cria nova comitiva |
| GET | `/api/alertas?estado=&tipo=` | Lista alertas, com filtros opcionais |
| GET | `/api/alertas/resumo` | Contagem de alertas por estado (verde/amarelo/vermelho) |
| PATCH | `/api/alertas/:id` | Atualiza estado/prazo de um alerta |
| GET | `/api/motoristas` | Escala de motoristas do dia |
| PATCH | `/api/motoristas/:id/estado` | Atualiza estado de um transfer |
| GET | `/api/riders` | Checklist de riders |
| PATCH | `/api/riders/:id` | Fornecedor confirma/atualiza um item |
| GET | `/api/bi/custos` | Custos por categoria (budget vs. real) |
| GET | `/api/bi/resumo-financeiro` | Agregações financeiras calculadas no servidor |
| GET | `/api/bi/fornecedores` | Score de SLA por fornecedor |
| GET | `/api/bi/vindas-filtradas?artistaId=&dataInicio=&dataFim=` | Filtros Temporais Dinâmicos (secção 8.1) |
| GET | `/api/bi/historico-artista/:artistaId` | Evolução de custo/visto do artista ao longo das vindas |
| GET | `/api/bi/export/excel?artistaId=&dataInicio=&dataFim=` | Exporta `.xlsx` com os dados filtrados |
| GET | `/api/bi/export/pdf?artistaId=&dataInicio=&dataFim=` | Exporta PDF Executivo com os dados filtrados |
| **GET** | **`/api/artistas?busca=`** | **Lista/pesquisa artistas do cadastro permanente (autocomplete)** |
| **GET** | **`/api/artistas/:id`** | **Ficha completa do artista** |
| **POST** | **`/api/artistas`** | **Cria novo artista no cadastro permanente** |
| **PATCH** | **`/api/artistas/:id`** | **Atualiza dados do cadastro permanente** |
| **GET** | **`/api/artistas/:id/vindas?dataInicio=&dataFim=`** | **Histórico de vindas do artista, com filtro de período** |
| **GET** | **`/api/vindas?artistaId=&dataInicio=&dataFim=&status=`** | **Lista vindas (logística por evento), com filtros combináveis** |
| **GET** | **`/api/vindas/:id`** | **Detalhe completo de uma vinda (com artista e motorista)** |
| **POST** | **`/api/vindas`** | **Cria nova vinda vinculada a um `artistaId` existente** |
| **PATCH** | **`/api/vindas/:id`** | **Edita campos da vinda (voo, hotel, status, etc.)** |
| **POST** | **`/api/vindas/:id/duplicate`** | **"Duplicar Operação" — clona a vinda, herda hotel/motorista, reinicia voo/visto/datas** |
| **GET** | **`/api/vindas/:id/briefing/pdf?forcar=`** | **Gera o "Plano de Acolhimento Operacional" em PDF. Sem `forcar=true`, bloqueia (HTTP 412) se faltar voo, motorista ou visto validado** |
| 🆕 GET | `/api/eventos/tipos` | Catálogo de tipos de evento do Motor de Modelos (SHOW, CONFERENCIA_IMPRENSA, WORKSHOP_CORPORATIVO, WORKSHOP_DESPORTIVO, CULTURAL) |
| 🆕 GET | `/api/eventos?tipoEvento=&dataInicio=&dataFim=` | Lista eventos, com filtros opcionais |
| 🆕 GET | `/api/eventos/:id` | Detalhe do evento, com checklist de recursos e vindas de artista vinculadas |
| 🆕 POST | `/api/eventos` | Cria evento; auto-popula o checklist com recursos do catálogo cuja categoria bate com as sugeridas para o `tipoEvento` |
| 🆕 PATCH | `/api/eventos/:id` | Edita campos do evento |
| 🆕 POST | `/api/eventos/:id/clonar` | Clona o evento (qualquer tipo) e todo o checklist; reinicia datas, `quantidadeEntregue` e `statusSemaforo` |
| 🆕 GET | `/api/recursos?categoria=` | Catálogo de recursos/ferramentas do tenant |
| 🆕 POST | `/api/recursos` | Adiciona novo item ao catálogo |
| 🆕 POST | `/api/recursos/checklist/:eventoId` | Adiciona manualmente um recurso ao checklist de um evento |
| 🆕 PATCH | `/api/recursos/checklist/:itemId` | Atualiza quantidade entregue (recalcula o semáforo automaticamente) |
| 🆕 GET | `/api/bi/eventos-filtrados?tipoEvento=&dataInicio=&dataFim=&recursoId=` | Filtros SQL combinados: total gasto e taxa de conformidade média dos checklists do período |

| GET | `/api/notificacoes` | Notificações agregadas (materiais pendentes, prazos 72h, semáforo) |
| POST | `/api/comitivas/:id/confirmar` | Confirma comitiva e regista vinda do artista |
| GET | `/api/artistas/paises` | Lista países África/Europa para cadastro |
| GET/POST | `/api/artistas/hoteis` | Catálogo de hotéis |
| POST | `/api/artistas/:id/vindas/:vindaId/confirmar-chegada` | Confirma chegada do artista |
| GET | `/api/eventos/:id/cronograma/export/excel` | Exporta cronograma do evento em Excel |
| GET | `/api/eventos/:id/cronograma/export/pdf` | Exporta cronograma do evento em PDF |
| GET | `/api/eventos/estatisticas/visao-geral` | Estatísticas BI com empresas parceiras |

## Sistema de Temas DashBlue (frontend)

O dashboard React consome tokens CSS definidos em `frontend/src/index.css`. O backend não gere temas — apenas serve dados JSON. A documentação completa do sistema de temas está em `frontend/README.md` (secção **Sistema de Temas DashBlue**).

## Exemplo rápido

```bash
curl http://localhost:4000/api/tenant
curl "http://localhost:4000/api/alertas?estado=vermelho"
curl -X PATCH http://localhost:4000/api/motoristas/1/estado \
  -H "Content-Type: application/json" \
  -d '{"estado":"em_rota"}'

# Buscar artista já cadastrado (autocomplete)
curl "http://localhost:4000/api/artistas?busca=kalema"

# Duplicar a última vinda de um artista (clonagem)
curl -X POST http://localhost:4000/api/vindas/1/duplicate

# Gerar o Briefing PDF de uma vinda (falha com 412 se faltarem dados)
curl http://localhost:4000/api/vindas/1/briefing/pdf -o briefing.pdf

# Exportar o relatório de BI filtrado por artista e período
curl "http://localhost:4000/api/bi/export/excel?artistaId=1&dataInicio=2026-01-01&dataFim=2026-12-31" -o relatorio.xlsx

# Motor de Modelos: criar um evento desportivo (auto-popula o checklist
# com recursos de hidratação, saúde, cronometragem e premiação)
curl -X POST http://localhost:4000/api/eventos -H "Content-Type: application/json" \
  -d '{"nome":"Corrida da Beira 2026","tipoEvento":"WORKSHOP_DESPORTIVO","local":"Marginal da Beira"}'

# Clonar um evento com todo o seu checklist (datas/status reiniciados)
curl -X POST http://localhost:4000/api/eventos/1/clonar

# Filtros SQL combinados: total gasto e conformidade de checklist por tipo de evento
curl "http://localhost:4000/api/bi/eventos-filtrados?tipoEvento=SHOW&dataInicio=2026-01-01"
```

## Estrutura

```
src/
├── server.js              → ponto de entrada Express
├── middleware/tenant.js   → resolução e isolamento de tenant
├── data/db.js             → "base de dados" em memória por tenant (eventos + artistas + vindas + recursos)
├── services/
│   ├── briefingPdf.service.js     → gera o Plano de Acolhimento Operacional (PDFKit)
│   ├── excelExport.service.js     → exportação .xlsx do motor de BI (ExcelJS)
│   └── pdfExecutivo.service.js    → exportação do Relatório Executivo (PDFKit)
└── routes/
    ├── eventos.routes.js   → 🆕 Motor de Modelos: CRUD de eventos + clonagem
    ├── recursos.routes.js  → 🆕 catálogo de recursos/ferramentas + checklist (pivot)
    └── ...                → uma rota por módulo de negócio
```

> **Nota de engenharia — duas implementações documentadas**: o Plano de Projeto descreve a arquitetura de produção em **Java Spring Boot 3.x** para o Core (eventos, artistas, isolamento multi-tenant) e **Python FastAPI** para o BI Service (secções 7.2, 9.3 e 9.4 incluem os exemplos completos de `EventoService`, `EventoController`, a lógica de clonagem em Spring Data JPA, e a query SQL pura de filtros combinados). Este protótipo (`backend/`) implementa a mesma lógica de negócio em Node.js/Express para entregar um sistema imediatamente executável — os contratos de rota (paths, métodos, payloads) foram desenhados para serem idênticos aos da arquitetura Java/Python descrita no plano, permitindo migrar a implementação sem alterar o frontend.

Este backend é um protótipo de demonstração. Para produção, substituir `data/db.js` por MySQL 8.0 / PostgreSQL com Row-Level Security (ver secções 2.4, 6.2 e 9.2 do Plano de Projeto) e adicionar autenticação JWT real.
