# SGBILE — Frontend (Dashboard)

Dashboard React + Vite + Tailwind CSS v4, com gráficos (Recharts) e ícones (Lucide). Totalmente responsivo (mobile, tablet, desktop).

## Instalação e arranque

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`.

## Build de produção

```bash
npm run build     # gera a pasta dist/
npm run preview   # pré-visualiza o build de produção
```

## Estrutura

```
src/
├── components/
│   ├── Sidebar.jsx       → navegação principal
│   ├── Topbar.jsx        → cabeçalho com tenant e evento ativo
│   ├── BriefingModal.jsx → pré-visualização e partilha do Plano de Acolhimento
│   └── ui.jsx            → Panel, KpiCard, StatusPill (semáforo) — peças reutilizáveis
├── pages/
│   ├── VisaoGeral.jsx    → resumo de todos os módulos com gráficos
│   ├── Eventos.jsx       → 🆕 Motor de Modelos: tipo de evento, checklist dinâmico, clonagem
│   ├── Artistas.jsx      → cadastro permanente, histórico de vindas, duplicar e gerar briefing
│   ├── Comitivas.jsx     → cadastro dinâmico de participantes
│   ├── Alertas.jsx       → painel de vistos/voos com semáforo
│   ├── Motoristas.jsx    → escala full-width, alocações por evento (sem mock PWA)
│   ├── BI.jsx            → 3 dashboards, dados API, filtros e exportação
│   ├── SuporteFeedback.jsx → chamados com conversas expandíveis
│   └── Modulos.jsx       → toggles sincronizados com `/api/tenant/uso`
├── data/mockData.js      → dados de demonstração (standalone, sem precisar do backend)
├── lib/
│   ├── api.js            → cliente HTTP para a API real (ver backend/)
│   ├── briefingPdf.js    → gera o PDF do Plano de Acolhimento no cliente (jsPDF)
│   └── biExport.js       → exportação Excel (SheetJS) e PDF Executivo (jsPDF) no cliente
└── index.css             → tokens de design (cores, tipografia) usados pelo Tailwind v4
```

## Funcionalidades-chave desta versão

### 🆕 Eventos — Motor de Modelos
Ao criar um evento, a primeira escolha é o **Tipo de Evento** (Show/Festival, Conferência de Imprensa, Workshop Corporativo, Evento Desportivo, Cultural). A interface adapta-se dinamicamente: mostra o foco logístico daquele tipo, sugere as categorias de recursos relevantes (ex: ambulâncias e cronómetros para desporto, backdrop e microfones para imprensa) e auto-popula o checklist do evento. Eventos do tipo Show/Cultural ficam visualmente marcados como tendo a logística artística ativa; os restantes ficam isolados desse fluxo. O botão **"Duplicar Evento"** clona o checklist completo, preservando as quantidades necessárias e reiniciando o que mudou com o tempo (datas, quantidades entregues, status do semáforo).

### Artistas — Cadastro Permanente + Histórico de Vindas
Separa o que **não muda** no artista (nome, restrições, contacto do manager) do que muda **a cada regresso** (voo, hotel, visto, datas). Procura um artista já cadastrado, vê o histórico de vindas anteriores filtrável por período, e usa o botão **"Duplicar Vinda"** para reaproveitar uma vinda antiga — os campos estáveis (hotel, motorista) ficam herdados, e os que mudam sempre (voo, visto, datas) reiniciam automaticamente para edição.

### Gerar Plano de Acolhimento Operacional
Na ficha de cada vinda, o botão **"Gerar Plano"** valida se voo, motorista e visto estão confirmados; se sim, gera um PDF compacto (`src/lib/briefingPdf.js`) com todos os blocos descritos no Plano de Projeto (chegada, hospedagem, cronograma de palco, restrições, contactos de emergência), pronto para descarregar ou partilhar diretamente no WhatsApp.

### BI com Filtros Temporais e Exportação
No topo do painel de BI, filtra por artista, evento, integrante e intervalo de datas — gráficos, KPIs e tabela reagem aos dados da API (`getVindas`, `getCustos`, `getFornecedores`, `getTenant`). Export Excel/PDF Executivo com os dados filtrados.

### Tenant Investimento Rego Services
Sidebar, rodapé e Topbar mostram **Investimento Rego Services** (IRS). O slug técnico do tenant demo continua `nova-era` (header `x-tenant-id` ou JWT).

## Ligar à API real

Copia `frontend/.env.example` para `.env`. As páginas principais já usam `src/lib/api.js`; `mockData.js` serve apenas como fallback offline.

## Sistema de design

A interface usa uma identidade visual própria de "torre de controlo de evento ao vivo":

- **Fundo grafite escuro** (`#0B0E14` / `#11151C`) com painéis em `#171C26`.
- **Dourado** (`#D9A441`) como cor de destaque — remete a iluminação de palco/evento.
- **Semáforo de estado** (verde/âmbar/vermelho) como elemento de assinatura, usado de forma consistente em alertas, comitivas, motoristas, riders e agora também no status de visto/operação das vindas.
- Tipografia: **Space Grotesk** (display) + **Inter** (corpo) + **JetBrains Mono** (números/dados tabulares).

Todos os tokens estão centralizados em `src/index.css` dentro do bloco `@theme`, para fácil customização por tenant no futuro (ex: white-label por organizador).

## Sistema de Temas DashBlue

O frontend inclui um **sistema de temas claro/escuro** inspirado no dashboard DashBlue (referência Horizon UI):

| Token | Tema claro | Tema escuro |
|---|---|---|
| Marca principal | `#4318FF` | `#D9A441` (dourado palco) |
| Fundo da página | `#F4F7FE` | `#0B0E14` |
| Cartões | `#FFFFFF` | `#151A23` |
| Sidebar | `#1B2559` | `#11151C` |
| Semáforo verde/âmbar/vermelho | `#05CD99` / `#FFB547` / `#EE5D50` | idêntico |

### Como funciona

- `src/context/ThemeContext.jsx` — estado `light` | `dark`, persistido em `localStorage` (`sgbile-theme`).
- `src/index.css` — variáveis CSS `--t-*` por tema, mapeadas para tokens Tailwind v4 via `@theme`.
- `Topbar.jsx` — botão de alternância de tema (ícone sol/lua).

Para personalizar por tenant, basta sobrescrever as variáveis `--t-brand`, `--t-page`, etc. no bloco `[data-theme="light"]` ou criar um terceiro tema com `[data-theme="tenant-x"]`.
