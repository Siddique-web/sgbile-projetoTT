// SGBILE — "base de dados" em memória, organizada por tenant_id.
// Em produção isto seria substituído por MySQL 8.0 / PostgreSQL com
// isolamento multi-tenant (ver Plano de Projeto, secções 2.4 e 5).
//
// Modelo de dados v2.0: separa o Cadastro Permanente do Artista (tabela
// `artistas`) da Vinda Específica (tabela `vindas`) — ver Plano de
// Projeto, secção 6. Um artista pode ter várias vindas ao longo do tempo.
//
// Modelo de dados v3.0 (SGBILE): introduz o Motor de Modelos de Eventos
// — ver Plano de Projeto, secção 9.

import {
  TIPOS_EVENTO,
  TIPOS_INTEGRANTE_PADRAO,
  UNIDADES_COBRANCA,
  MODALIDADES_REMUNERACAO,
} from "./tiposEventoCatalogo.js";

export { TIPOS_EVENTO, TIPOS_INTEGRANTE_PADRAO, UNIDADES_COBRANCA, MODALIDADES_REMUNERACAO };

const db = {
  "nova-era": {
    tenant: {
      id: "nova-era",
      nome: "Investimento Rego Services",
      plano: "pro_bi",
      eventoAtivo: "Festival Sons da Beira 2026",
      cidade: "Beira, Moçambique",
      logoUrl: null,
      modulosAtivos: [
        "comitivas", "alertas", "motoristas_pwa", "riders", "bi", "artistas", "eventos",
      ],
      contactosEmergencia: {
        diretorProducao: { nome: "Eduardo Macamo", telefone: "+258 84 123 4567" },
        coordenadorLogistica: { nome: "Ana Mucavel", telefone: "+258 82 765 4321" },
        hospitalReferencia: { nome: "Hospital Central da Beira", telefone: "+258 23 323 660" },
      },
    },

    // ---------- Configurações do Tenant (menu Configurações / Módulos) ----------
    config: {
      alertas: {
        margemDiasMateriais: 3,
        margemDiasArtista: 3,
        margemDiasParceiroFinanceiro: 7,
      },
      guardrails: {
        limitePassageirosPorComitiva: 12,
        limiteMotoristasCadastro: 50,
        janelaTransicaoSegundos: 7200,
        intervaloMinimoAlocacaoSegundos: 14400,
      },
      seguranca: {
        retencaoDiasAnexos: 30,
        forcaCriptografia: "AES-256-GCM",
        rotacaoAutomaticaChaves: true,
        rateLimitTentativasLogin: 5,
        bloqueioIpMinutos: 15,
      },
      featureToggles: {
        artistasInternacionais: true,
        coBranding: true,
        biAvancado: true,
        pwaMotoristas: true,
      },
      compliance: {
        bannerCookiesAtivo: true,
        expurgoAutomaticoAnexos: true,
      },
      integracoes: {
        smsWhatsapp: { provider: "", apiKey: "", numeroRemetente: "", ativo: false },
        exportTemplates: {
          logoUrl: null,
          cabecalhoPadrao: "SGBILE — Investimento Rego Services",
          assinaturaInstitucional: "Gerado automaticamente pelo SGBILE · Investimento Rego Services, Beira",
        },
      },
    },

    quotas: {
      relatoriosExportadosPdf: 18,
      relatoriosExportadosExcel: 11,
      espacoAnexosUsadoMB: 342,
      espacoAnexosLimiteMB: 2048,
    },

    // ---------- Utilizadores com credenciais (autenticação real) ----------
    // Senha em claro NUNCA é armazenada — apenas o hash scrypt (ver
    // backend/src/lib/password.js). Para gerar um novo hash:
    //   node --input-type=module -e "import{hashPassword}from './src/lib/password.js';console.log(hashPassword('a-tua-senha'))"
    // Credenciais de demonstração (ambiente local apenas):
    //   sgbile@adminirs.com  / 4ugu$t0reg0        (papel: admin)
    //   ana@novaera.co.mz    / AnaLogistica2026!  (papel: coordenador)
    usuarios: [
      {
        id: 1,
        nome: "Administrador SGBILE",
        email: "sgbile@adminirs.com",
        role: "admin",
        senhaHash: "scrypt$fe9565da07de1b83cc6e62fbee6ad996$9bd310c3e68168f68027187bc8a9fb2d83709a030cfc4b42d84de182ae373eab209ff8f007f1496555b99ff620ca364ffae367b22e6834df7ca9c4567d2659c0",
      },
      {
        id: 2,
        nome: "Ana Mucavel",
        email: "ana@novaera.co.mz",
        role: "coordenador",
        senhaHash: "scrypt$5dcb7ece69983de1cce10ae441c48672$6f92cce40fe48bdd80ed2c3eadccfbd15c9dfd8a4bb2a7d6f428a20d0dea4d7ca239b6259200924323f452d2c8b4c3ba1831e3a32d5486a705c43a35525e3c63",
      },
    ],

    // ---------- Suporte & Feedback ----------
    // tipoFluxo: "SUPORTE" (bug/dúvida operacional) | "FEEDBACK" (sugestão/roadmap)
    // Ver backend/src/routes/suporte.routes.js e backend/database/suporte_schema.sql
    suporteTickets: [],
    suporteMensagens: [],
    suporteVotos: [],

    // ---------- Consentimentos de cookies/privacidade (Lei nº 3/2017 +
    // futura Lei de Proteção de Dados Pessoais) ----------
    consentimentosPrivacidade: [],
    solicitacoesTitularDados: [],

    usuariosConectados: [
      { id: 1, nome: "Eduardo Macamo", papel: "Diretor de Produção", conectadoEm: "2026-07-04T07:40:00Z" },
      { id: 2, nome: "Ana Mucavel", papel: "Coordenadora de Logística", conectadoEm: "2026-07-04T08:05:00Z" },
      { id: 3, nome: "Videomaker — Nelson Chindja", papel: "Produção de Conteúdo", conectadoEm: "2026-07-04T09:15:00Z" },
    ],

    logsAtividade: [
      { id: 1, autor: "Eduardo Macamo", acao: "Ativou o módulo Business Intelligence", criadoEm: "2026-06-20T10:00:00Z" },
      { id: 2, autor: "Ana Mucavel", acao: "Atualizou a janela de transição de estado para 7200s", criadoEm: "2026-06-25T14:30:00Z" },
      { id: 3, autor: "Sistema", acao: "Rotação automática de chaves de criptografia executada", criadoEm: "2026-07-01T00:00:00Z" },
    ],

    // ---------- Parcerias / Consórcios por evento (Co-Branding) ----------
    eventoParceiros: [
      { id: 1, eventoId: 1, empresaParceira: "ProSound Beira", percentualSplit: 30, relatorioSubmetido: true, dataLimiteSubmissao: "2026-07-10", submetidoEm: "2026-06-28T09:00:00Z" },
      { id: 2, eventoId: 1, empresaParceira: "Transfers Maputo-Beira", percentualSplit: 15, relatorioSubmetido: false, dataLimiteSubmissao: "2026-07-09", submetidoEm: null },
    ],

    catalogoPersonalizacao: {
      categoriasRecursosCustom: ["Consumíveis", "Mobiliário", "Stands", "Cenografia", "Decoracao", "Protocolo"],
      tiposIntegranteCustom: [],
      itensTemplateCustom: [],
      tiposEventoCustom: [],
    },

    // ---------- Eventos (Motor de Modelos — secção 9) ----------
    eventos: [
      {
        id: 1,
        nome: "Festival Sons da Beira 2026",
        tipoEvento: "SHOW",
        local: "Recinto Multiusos da Beira",
        dataInicio: "2026-07-12",
        dataFim: "2026-07-14",
        orcamentoTotal: 2040000,
        custoRealTotal: 1949000,
        statusEvento: "em_curso",
        empresasParceiras: ["ProSound Beira", "Transfers Maputo-Beira"],
        criadoEm: "2026-04-01T08:00:00Z",
      },
      {
        id: 2,
        nome: "Conferência de Imprensa — Anúncio do Cartaz 2026",
        tipoEvento: "CONFERENCIA_IMPRENSA",
        local: "Hotel Tivoli Beira — Sala Tivoli I",
        dataInicio: "2026-05-20",
        dataFim: "2026-05-20",
        orcamentoTotal: 85000,
        custoRealTotal: 79500,
        statusEvento: "concluido",
        criadoEm: "2026-04-20T08:00:00Z",
      },
      {
        id: 3,
        nome: "Workshop Corporativo — Gestão de Eventos 2026",
        tipoEvento: "WORKSHOP_CORPORATIVO",
        local: "Centro de Conferências da Beira",
        dataInicio: "2026-08-04",
        dataFim: "2026-08-05",
        orcamentoTotal: 120000,
        custoRealTotal: 0,
        statusEvento: "planeamento",
        criadoEm: "2026-06-10T08:00:00Z",
      },
    ],

    // ---------- Catálogo de Recursos/Ferramentas (recursos_ferramentas) ----------
    recursosFerramentas: [
      { id: 1, nomeItem: "Backdrop com marcas dos patrocinadores", categoria: "Backdrop", stockDisponivel: 3 },
      { id: 2, nomeItem: "Microfone de lapela sem fios", categoria: "Som / Microfones", stockDisponivel: 12 },
      { id: 3, nomeItem: "Gravador de áudio digital", categoria: "Gravação", stockDisponivel: 6 },
      { id: 4, nomeItem: "Kit de Coffee Break (20 pax)", categoria: "Catering", stockDisponivel: 10 },
      { id: 5, nomeItem: "Credencial de imprensa (cartão + cordão)", categoria: "Credenciamento", stockDisponivel: 150 },
      { id: 6, nomeItem: "Backline completo (bateria + amplificadores)", categoria: "Backline", stockDisponivel: 2 },
      { id: 7, nomeItem: "Sistema PA (line array)", categoria: "PA / Som", stockDisponivel: 2 },
      { id: 8, nomeItem: "Painel de iluminação LED (moving heads)", categoria: "Iluminação", stockDisponivel: 24 },
      { id: 9, nomeItem: "Projetor full HD 5000 lumens", categoria: "Audiovisual", stockDisponivel: 5 },
      { id: 10, nomeItem: "Crachá com QR Code", categoria: "Credenciamento", stockDisponivel: 300 },
      { id: 11, nomeItem: "Kit de hidratação (eletrólitos + água)", categoria: "Hidratação", stockDisponivel: 200 },
      { id: 12, nomeItem: "Ambulância de apoio com equipa médica", categoria: "Saúde / Emergência", stockDisponivel: 2 },
      { id: 13, nomeItem: "Cronómetro oficial de prova", categoria: "Cronometragem", stockDisponivel: 4 },
      { id: 14, nomeItem: "Troféu / Medalha de pódio", categoria: "Premiação", stockDisponivel: 50 },
    ],

    // ---------- Checklist Evento x Recursos (pivot) ----------
    checklistEventoRecursos: [
      // Evento 1 — Festival Sons da Beira 2026 (SHOW)
      { id: 1, eventoId: 1, recursoId: 6, quantidadeNecessaria: 1, quantidadeEntregue: 1, statusSemaforo: "verde" },
      { id: 2, eventoId: 1, recursoId: 7, quantidadeNecessaria: 2, quantidadeEntregue: 1, statusSemaforo: "amarelo" },
      { id: 3, eventoId: 1, recursoId: 8, quantidadeNecessaria: 12, quantidadeEntregue: 0, statusSemaforo: "vermelho" },
      // Evento 2 — Conferência de Imprensa (CONFERENCIA_IMPRENSA)
      { id: 4, eventoId: 2, recursoId: 1, quantidadeNecessaria: 1, quantidadeEntregue: 1, statusSemaforo: "verde" },
      { id: 5, eventoId: 2, recursoId: 2, quantidadeNecessaria: 4, quantidadeEntregue: 4, statusSemaforo: "verde" },
      { id: 6, eventoId: 2, recursoId: 3, quantidadeNecessaria: 2, quantidadeEntregue: 2, statusSemaforo: "verde" },
      { id: 7, eventoId: 2, recursoId: 4, quantidadeNecessaria: 1, quantidadeEntregue: 1, statusSemaforo: "verde" },
      { id: 8, eventoId: 2, recursoId: 5, quantidadeNecessaria: 35, quantidadeEntregue: 35, statusSemaforo: "verde" },
      // Evento 3 — Workshop Corporativo (WORKSHOP_CORPORATIVO)
      { id: 9, eventoId: 3, recursoId: 9, quantidadeNecessaria: 2, quantidadeEntregue: 0, statusSemaforo: "pendente" },
      { id: 10, eventoId: 3, recursoId: 10, quantidadeNecessaria: 60, quantidadeEntregue: 0, statusSemaforo: "pendente" },
    ],

    // ---------- Cadastro Permanente de Artistas (não muda fácil) ----------
    artistas: [
      {
        id: 1,
        nome: "Banda Kalema",
        nacionalidade: "Angola",
        genero: "Grupo",
        tipoParticipante: "Artista Principal",
        contactoManager: "+244 923 456 789 (Pedro Neto)",
        restricoesAlimentares: "1x alergia a marisco, 2x veganos",
        dadosMedicosRestricoes: "Nenhuma condição médica registada",
        atributosDinamicos: { instrumentoPrincipal: "Guitarra e voz", membrosBanda: 8 },
        criadoEm: "2024-03-10T10:00:00Z",
      },
      {
        id: 2,
        nome: "DJ Tropikalia",
        nacionalidade: "Moçambique",
        genero: "Individual",
        tipoParticipante: "Artista de Abertura",
        contactoManager: "+258 84 222 3344 (Sara Nhantumbo)",
        restricoesAlimentares: "Sem restrições",
        dadosMedicosRestricoes: "Nenhuma condição médica registada",
        atributosDinamicos: { instrumentoPrincipal: "DJ / Produção Eletrónica" },
        criadoEm: "2025-01-15T09:00:00Z",
      },
      {
        id: 3,
        nome: "Coro Gospel Beira",
        nacionalidade: "Moçambique",
        genero: "Grupo",
        tipoParticipante: "Artista",
        contactoManager: "+258 84 999 1122 (Pastor Joaquim)",
        restricoesAlimentares: "3x vegetarianos",
        dadosMedicosRestricoes: "1x necessidade de acesso para mobilidade reduzida",
        atributosDinamicos: { instrumentoPrincipal: "Coral" },
        criadoEm: "2026-06-29T10:42:00Z",
      },
    ],

    // ---------- Vindas (histórico logístico por artista, 1:N) ----------
    vindas: [
      {
        id: 1,
        artistaId: 1,
        eventoId: 1,
        eventoNome: "Festival Sons da Beira 2026",
        dataShow: "2026-07-13",
        horaShow: "21:30",
        vooChegadaNumero: "TAAG 802",
        vooChegadaData: "2026-07-12T14:20:00Z",
        vooPartidaNumero: "TAAG 805",
        vooPartidaData: "2026-07-14T07:00:00Z",
        statusVisto: "vermelho",
        vistoValidade: "2026-06-30",
        hotelNome: "Hotel Tivoli Beira",
        quartosSingle: 2,
        quartosDuplos: 3,
        hotelCheckin: "2026-07-12",
        hotelCheckout: "2026-07-14",
        motoristaId: 1,
        orcamentoAlocado: 180000,
        custoReal: 172000,
        statusOperacao: "em_curso",
        soundcheckInicio: "17:00",
        soundcheckFim: "18:30",
        saidaHotelEnsaio: "16:15",
        riderStatus: "em_preparacao",
        artistaConfirmadoChegada: false,
        trazBanda: true,
        materiaisTrazidos: "Backline parcial — 2 amplificadores",
        horaMotoristaHotel: "2026-07-12T16:15:00Z",
        cronogramaArtista: [
          { hora: "14:20", atividade: "Recepção com comitiva no aeroporto" },
          { hora: "15:30", atividade: "Check-in no hotel" },
          { hora: "16:15", atividade: "Saída do hotel para ensaio" },
          { hora: "17:00", atividade: "Soundcheck" },
          { hora: "19:00", atividade: "Refeição" },
          { hora: "21:30", atividade: "Show principal" },
        ],
        criadoEm: "2026-05-02T08:00:00Z",
      },
      {
        id: 2,
        artistaId: 1,
        eventoId: null,
        eventoNome: "Festival Sons da Beira 2025",
        dataShow: "2025-07-20",
        horaShow: "21:00",
        vooChegadaNumero: "TAAG 612",
        vooChegadaData: "2025-07-19T13:10:00Z",
        vooPartidaNumero: "TAAG 615",
        vooPartidaData: "2025-07-21T08:00:00Z",
        statusVisto: "verde",
        vistoValidade: "2025-08-30",
        hotelNome: "Hotel Tivoli Beira",
        quartosSingle: 2,
        quartosDuplos: 3,
        hotelCheckin: "2025-07-19",
        hotelCheckout: "2025-07-21",
        motoristaId: 1,
        orcamentoAlocado: 160000,
        custoReal: 158500,
        statusOperacao: "concluido",
        soundcheckInicio: "16:30",
        soundcheckFim: "18:00",
        saidaHotelEnsaio: "15:45",
        riderStatus: "confirmado",
        criadoEm: "2025-05-01T08:00:00Z",
      },
      {
        id: 3,
        artistaId: 2,
        eventoId: 1,
        eventoNome: "Festival Sons da Beira 2026",
        dataShow: "2026-07-12",
        horaShow: "19:00",
        vooChegadaNumero: "LAM 142",
        vooChegadaData: "2026-07-12T09:10:00Z",
        vooPartidaNumero: "LAM 145",
        vooPartidaData: "2026-07-13T10:00:00Z",
        statusVisto: "amarelo",
        vistoValidade: "2026-07-04",
        hotelNome: "Hotel Beira Sol",
        quartosSingle: 1,
        quartosDuplos: 0,
        hotelCheckin: "2026-07-12",
        hotelCheckout: "2026-07-13",
        motoristaId: 2,
        orcamentoAlocado: 45000,
        custoReal: 41000,
        statusOperacao: "planeamento",
        soundcheckInicio: "15:00",
        soundcheckFim: "15:45",
        saidaHotelEnsaio: "14:30",
        riderStatus: "confirmado",
        criadoEm: "2026-06-01T08:00:00Z",
      },
    ],

    comitivas: [
      { id: 1, nome: "Banda Kalema", origem: "Angola", membros: 8, tipo: "Artista Principal", estado: "atencao", chegada: "2026-07-12T14:20:00Z", eventoId: 1, horaChegadaPrevista: "2026-07-12T14:20:00Z", origemViagem: "Luanda, Angola", papeis: ["Artista", "Manager", "Técnico de Som"], stakeholders: ["Videomaker", "Fotógrafo"], confirmada: false, minutosEsperaAeroporto: 38 },
      { id: 2, nome: "DJ Tropikalia", origem: "Moçambique", membros: 2, tipo: "Artista de Abertura", estado: "ok", chegada: "2026-07-12T09:10:00Z", eventoId: 1, horaChegadaPrevista: "2026-07-12T09:10:00Z", origemViagem: "Maputo", papeis: ["DJ", "Assistente"], stakeholders: [], confirmada: true, minutosEsperaAeroporto: 12 },
      { id: 3, nome: "Delegação Angola (Imprensa)", origem: "Angola", membros: 5, tipo: "Imprensa", estado: "critico", chegada: "2026-07-12T18:00:00Z", eventoId: 1, confirmada: false, minutosEsperaAeroporto: 54 },
      { id: 4, nome: "Equipa Técnica Som", origem: "África do Sul", membros: 6, tipo: "Técnica", estado: "ok", chegada: "2026-07-11T22:00:00Z", eventoId: 1, confirmada: false, minutosEsperaAeroporto: 22 },
      { id: 5, nome: "Painel Conferência B2B", origem: "Moçambique", membros: 4, tipo: "Palestrante", estado: "ok", chegada: "2026-07-13T08:30:00Z", eventoId: 2, confirmada: false, minutosEsperaAeroporto: 15 },
    ],
    alertas: [
      { id: 1, tipo: "Visto", comitivaId: 1, item: "Visto de trabalho — 2 membros", estado: "vermelho", prazo: "2026-06-30", responsavel: "Ana Mucavel" },
      { id: 2, tipo: "Voo", comitivaId: 3, item: "TAAG 802 — atraso confirmado", estado: "vermelho", prazo: "2026-06-29", responsavel: "Equipa Transfers" },
      { id: 3, tipo: "Visto", comitivaId: 2, item: "Renovação de visto turístico", estado: "amarelo", prazo: "2026-07-04", responsavel: "Ana Mucavel" },
      { id: 4, tipo: "Catering", comitivaId: 1, item: "Confirmação de fornecedor pendente", estado: "amarelo", prazo: "2026-07-03", responsavel: "Hospitality Beira Lda" },
      { id: 5, tipo: "Documento", comitivaId: 4, item: "Seguro de equipamento", estado: "verde", prazo: "2026-07-17", responsavel: "Producao Tecnica" },
      { id: 6, tipo: "Voo", comitivaId: 1, item: "Confirmação de bagagem extra (instrumentos)", estado: "verde", prazo: "2026-07-11", responsavel: "Equipa Transfers" },
    ],
    motoristas: [
      { id: 1, nome: "Carlos Sitole", veiculo: "Van — MZ-12-AB", veiculoPadrao: "MZ-12-AB", cartaConducao: "B/C — válida até 2028", contacto: "+258 84 111 2233", email: "carlos.sitole@transfers.co.mz", transfers: 4, proximos: "Aeroporto → Hotel Tivoli", estado: "em_rota" },
      { id: 2, nome: "Fátima Bila", veiculo: "Sedan — MZ-44-CD", veiculoPadrao: "MZ-44-CD", cartaConducao: "B — válida até 2027", contacto: "+258 84 333 4455", email: "fatima.bila@transfers.co.mz", transfers: 2, proximos: "Hotel → Recinto do Evento", estado: "aguardando" },
      { id: 3, nome: "Júlio Mahumane", veiculo: "Van — MZ-09-EF", veiculoPadrao: "MZ-09-EF", cartaConducao: "B/C — válida até 2029", contacto: "+258 84 555 6677", email: "julio.m@transfers.co.mz", transfers: 3, proximos: "Aeroporto → Hotel Beira Sol", estado: "atraso" },
    ],

    // ---------- Integrantes (abstração: artistas, staff, convidados, stakeholders) ----------
    integrantes: [
      { id: 1, nome: "Banda Kalema", tipoIntegrante: "ARTISTA", nacionalidade: "Angola", contacto: "+244 923 456 789 (Pedro Neto)", email: "", descricao: "Artista principal", artistaId: 1, criadoEm: "2024-03-10T10:00:00Z" },
      { id: 2, nome: "DJ Tropikalia", tipoIntegrante: "ARTISTA", nacionalidade: "Moçambique", contacto: "+258 84 222 3344 (Sara Nhantumbo)", email: "", descricao: "Artista de abertura", artistaId: 2, criadoEm: "2025-01-15T09:00:00Z" },
      { id: 3, nome: "Coro Gospel Beira", tipoIntegrante: "ARTISTA", nacionalidade: "Moçambique", contacto: "+258 84 999 1122 (Pastor Joaquim)", email: "", descricao: "Coral convidado", artistaId: 3, criadoEm: "2026-06-29T10:42:00Z" },
      { id: 4, nome: "Eduardo Macamo", tipoIntegrante: "FUNCIONARIO", nacionalidade: "Moçambique", contacto: "+258 84 123 4567", email: "eduardo@novaera.co.mz", descricao: "Diretor de produção", artistaId: null, criadoEm: "2024-01-01T08:00:00Z" },
      { id: 5, nome: "Dr. Amílcar Santos", tipoIntegrante: "PALESTRANTE", nacionalidade: "Portugal", contacto: "+351 912 000 111", email: "amilcar@consulting.pt", descricao: "Keynote workshop corporativo", artistaId: null, criadoEm: "2026-05-01T08:00:00Z" },
    ],

    // ---------- Pivot evento × integrantes (RH / cachets) ----------
    eventoIntegrantes: [
      { id: 1, eventoId: 1, integranteId: 1, funcaoNoEvento: "Artista Principal", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO", valorUnitario: 85000, valorAReceber: 85000, comitivaId: 1, descricaoTrabalho: "Show principal — 13 Jul, 21:30", criadoEm: "2026-05-02T08:00:00Z" },
      { id: 2, eventoId: 1, integranteId: 2, funcaoNoEvento: "Artista de Abertura", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO", valorUnitario: 25000, valorAReceber: 25000, comitivaId: 2, descricaoTrabalho: "Set de 45 min — 12 Jul", criadoEm: "2026-06-01T08:00:00Z" },
      { id: 3, eventoId: 3, integranteId: 5, funcaoNoEvento: "Palestrante Principal", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA", valorUnitario: 7500, valorAReceber: 15000, tempoDias: 2, comitivaId: null, descricaoTrabalho: "Workshop de 2 dias — gestão de eventos", criadoEm: "2026-06-10T08:00:00Z" },
    ],

    // ---------- Materiais / ferramentas alocados por evento (próprio vs alugado) ----------
    eventoRecursosAlocados: [
      { id: 101, eventoId: 1, recursoId: 7, nomeItem: "Sistema PA (line array)", categoria: "PA / Som", tipoPropriedade: "ALUGADO", orcamentoUnitario: 45000, custoAluguer: 45000, unidadeCobranca: "DIA", tempoAluguerDias: 3, tempoAluguerHoras: 72, quantidadeNecessaria: 2, quantidadeEntregue: 1, confirmadoRecebimento: false, dataEntregaPrevista: "2026-07-11T08:00:00Z", statusSemaforo: "amarelo", incidente: false, criadoEm: "2026-06-01T08:00:00Z" },
      { id: 102, eventoId: 1, recursoId: null, nomeItem: "Caixas de água (50 un)", categoria: "Consumíveis", tipoPropriedade: "ALUGADO", orcamentoUnitario: 240, custoAluguer: 240, unidadeCobranca: "UNIDADE", tempoAluguerHoras: 48, quantidadeNecessaria: 50, quantidadeEntregue: 50, confirmadoRecebimento: true, dataEntregaPrevista: "2026-07-12T07:00:00Z", statusSemaforo: "verde", incidente: false, criadoEm: "2026-06-05T08:00:00Z" },
      { id: 103, eventoId: 1, recursoId: null, nomeItem: "Mesas de catering (20 un)", categoria: "Mobiliário", tipoPropriedade: "PROPRIO", custoAluguer: 0, tempoAluguerHoras: null, quantidadeNecessaria: 20, quantidadeEntregue: 20, confirmadoRecebimento: true, dataEntregaPrevista: "2026-07-12T06:00:00Z", statusSemaforo: "verde", incidente: false, criadoEm: "2026-06-05T08:00:00Z" },
      { id: 104, eventoId: 1, recursoId: null, nomeItem: "Câmaras de filmagem (3 un)", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", custoAluguer: 8500, tempoAluguerHoras: 96, quantidadeNecessaria: 3, quantidadeEntregue: 0, confirmadoRecebimento: false, dataEntregaPrevista: "2026-07-12T09:00:00Z", statusSemaforo: "pendente", incidente: true, criadoEm: "2026-06-08T08:00:00Z" },
      { id: 105, eventoId: 2, recursoId: 1, nomeItem: "Backdrop com marcas dos patrocinadores", categoria: "Backdrop", tipoPropriedade: "PROPRIO", custoAluguer: 0, tempoAluguerHoras: null, quantidadeNecessaria: 1, quantidadeEntregue: 1, confirmadoRecebimento: true, dataEntregaPrevista: "2026-05-20T07:00:00Z", statusSemaforo: "verde", incidente: false, criadoEm: "2026-05-15T08:00:00Z" },
      { id: 106, eventoId: 2, recursoId: null, nomeItem: "Canetas e blocos de notas (100 kits)", categoria: "Material Impresso", tipoPropriedade: "ALUGADO", custoAluguer: 15, tempoAluguerHoras: 24, quantidadeNecessaria: 100, quantidadeEntregue: 100, confirmadoRecebimento: true, dataEntregaPrevista: "2026-05-20T06:30:00Z", statusSemaforo: "verde", incidente: false, criadoEm: "2026-05-15T08:00:00Z" },
    ],

    // ---------- Motoristas alocados por evento (viatura específica do dia + função) ----------
    eventoMotoristasAlocacao: [
      { id: 1, eventoId: 1, motoristaId: 1, artistaId: 1, integranteId: 1, funcao: "AEROPORTO_HOTEL", marca: "Toyota", modelo: "Hiace", cor: "Branco", matricula: "MZ-12-AB", horaRecolha: "2026-07-12T14:00:00Z", horaChegadaReal: null, statusViagem: "aguardando", localRecolha: "Aeroporto da Beira — Terminal Internacional", observacoes: "Recolha Banda Kalema (8 pax + bagagem instrumentos)", criadoEm: "2026-06-01T08:00:00Z" },
      { id: 2, eventoId: 1, motoristaId: 2, artistaId: 2, integranteId: 2, funcao: "AEROPORTO_HOTEL", marca: "Toyota", modelo: "Corolla", cor: "Prata", matricula: "MZ-44-CD", horaRecolha: "2026-07-12T08:30:00Z", horaChegadaReal: "2026-07-12T09:10:00Z", statusViagem: "concluido", localRecolha: "Aeroporto da Beira", observacoes: "Recolha DJ Tropikalia", criadoEm: "2026-06-01T08:00:00Z" },
      { id: 3, eventoId: 1, motoristaId: 3, artistaId: null, integranteId: null, funcao: "AEROPORTO_HOTEL", marca: "Mercedes", modelo: "Sprinter", cor: "Azul", matricula: "MZ-09-EF", horaRecolha: "2026-07-12T17:30:00Z", horaChegadaReal: null, statusViagem: "aguardando", localRecolha: "Aeroporto da Beira", observacoes: "Delegação imprensa Angola", criadoEm: "2026-06-02T08:00:00Z" },
    ],
    riders: [
      { id: 1, categoria: "Camarim — Palco Principal", item: "Frigorífico abastecido (água, sumos naturais)", fornecedor: "Hospitality Beira Lda", estado: "confirmado" },
      { id: 2, categoria: "Camarim — Palco Principal", item: "Toalhas brancas (x12)", fornecedor: "Hospitality Beira Lda", estado: "confirmado" },
      { id: 3, categoria: "Equipamento Técnico", item: "Consola digital 32 canais", fornecedor: "ProSound Beira", estado: "em_preparacao" },
      { id: 4, categoria: "Equipamento Técnico", item: "Monitor de palco (x6)", fornecedor: "ProSound Beira", estado: "pendente" },
      { id: 5, categoria: "Catering", item: "Refeição vegetariana (8 pax)", fornecedor: "Sabores da Beira", estado: "confirmado" },
      { id: 6, categoria: "Catering", item: "Refeição sem gluten (3 pax)", fornecedor: "Sabores da Beira", estado: "pendente" },
    ],
    custos: [
      { categoria: "Transfers", orcamento: 420000, real: 398000 },
      { categoria: "Catering", orcamento: 310000, real: 335000 },
      { categoria: "Hospedagem", orcamento: 680000, real: 654000 },
      { categoria: "Equip. Técnico", orcamento: 540000, real: 512000 },
      { categoria: "Documentação", orcamento: 90000, real: 76000 },
    ],
    fornecedores: [
      { nome: "Hospitality Beira Lda", categoria: "Catering & Camarim", slaScore: 96 },
      { nome: "ProSound Beira", categoria: "Equipamento Técnico", slaScore: 88 },
      { nome: "Sabores da Beira", categoria: "Catering", slaScore: 91 },
      { nome: "Transfers Maputo-Beira", categoria: "Logística de Transporte", slaScore: 79 },
    ],

    hoteis: [
      { id: 1, nome: "Hotel Tivoli Beira", localizacao: "Av. Martires da Revolução, Beira", contacto: "+258 23 322 100" },
      { id: 2, nome: "Hotel Beira Sol", localizacao: "Marginal da Beira", contacto: "+258 23 320 555" },
      { id: 3, nome: "Pensão Central Beira", localizacao: "Baixa da Beira", contacto: "+258 84 000 1111" },
    ],

    // ---------- Histórico de Compras de Material ----------
    // Registo permanente de aquisições feitas para um evento específico
    // (quando um material não existe no catálogo/stock e a empresa decide
    // comprá-lo). O material comprado é automaticamente adicionado/reforçado
    // no catálogo (recursosFerramentas) para poder ser reutilizado noutros
    // eventos — cada linha aqui é a "prova" de quanto foi gasto e para qual
    // evento, consultável a partir do BI de Infraestrutura.
    comprasMaterial: [],
  },
};

export default db;
