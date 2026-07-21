// SGBILE — dados de demonstração (mock)
// Num ambiente real, isto viria da API REST do backend (ver /backend).

export const tenant = {
  name: "Investimento Rego Services",
  plan: "Pro + BI",
  eventoAtivo: "Festival Sons da Beira 2026",
  cidade: "Beira, Moçambique",
  contactosEmergencia: {
    diretorProducao: { nome: "Eduardo Macamo", telefone: "+258 84 123 4567" },
    coordenadorLogistica: { nome: "Ana Mucavel", telefone: "+258 82 765 4321" },
    hospitalReferencia: { nome: "Hospital Central da Beira", telefone: "+258 23 323 660" },
  },
};

// ---------- Motor de Modelos de Eventos (Plano de Projeto, secção 9) ----------
// Cada tipo de evento determina se a logística artística (artistas/vindas)
// fica ativa e que categorias de recursos são sugeridas no checklist.
export const tiposEvento = [
  {
    valor: "SHOW",
    label: "Show / Festival",
    focoLogistico: "Logística Artística e Técnica",
    ativaLogisticaArtistica: true,
    categoriasRecursosSugeridas: ["Backline", "PA / Som", "Camarins", "Iluminação", "Segurança de Palco", "Transfers"],
  },
  {
    valor: "CONFERENCIA_IMPRENSA",
    label: "Conferência de Imprensa",
    focoLogistico: "Comunicação e Cronograma Rígido",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Backdrop", "Som / Microfones", "Gravação", "Catering", "Credenciamento"],
  },
  {
    valor: "WORKSHOP_CORPORATIVO",
    label: "Workshop Corporativo",
    focoLogistico: "Experiência do Utilizador e Educação",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Audiovisual", "Informática", "Credenciamento", "Material Impresso", "Kits de Boas-Vindas"],
  },
  {
    valor: "WORKSHOP_DESPORTIVO",
    label: "Evento Desportivo",
    focoLogistico: "Logística de Alta Performance e Saúde",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Saúde / Emergência", "Cronometragem", "Hidratação", "Arbitragem", "Premiação", "Infraestrutura de Pista"],
  },
  {
    valor: "CULTURAL",
    label: "Evento Cultural",
    focoLogistico: "Logística Artística Leve e Patrimonial",
    ativaLogisticaArtistica: true,
    categoriasRecursosSugeridas: ["Exposição", "Som / Microfones", "Segurança", "Catering"],
  },
];

export const eventos = [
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
  },
];

export const recursosFerramentas = [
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
];

export const checklistEventoRecursos = [
  { id: 1, eventoId: 1, recursoId: 6, quantidadeNecessaria: 1, quantidadeEntregue: 1, statusSemaforo: "verde" },
  { id: 2, eventoId: 1, recursoId: 7, quantidadeNecessaria: 2, quantidadeEntregue: 1, statusSemaforo: "amarelo" },
  { id: 3, eventoId: 1, recursoId: 8, quantidadeNecessaria: 12, quantidadeEntregue: 0, statusSemaforo: "vermelho" },
  { id: 4, eventoId: 2, recursoId: 1, quantidadeNecessaria: 1, quantidadeEntregue: 1, statusSemaforo: "verde" },
  { id: 5, eventoId: 2, recursoId: 2, quantidadeNecessaria: 4, quantidadeEntregue: 4, statusSemaforo: "verde" },
  { id: 6, eventoId: 2, recursoId: 3, quantidadeNecessaria: 2, quantidadeEntregue: 2, statusSemaforo: "verde" },
  { id: 7, eventoId: 2, recursoId: 4, quantidadeNecessaria: 1, quantidadeEntregue: 1, statusSemaforo: "verde" },
  { id: 8, eventoId: 2, recursoId: 5, quantidadeNecessaria: 35, quantidadeEntregue: 35, statusSemaforo: "verde" },
  { id: 9, eventoId: 3, recursoId: 9, quantidadeNecessaria: 2, quantidadeEntregue: 0, statusSemaforo: "pendente" },
  { id: 10, eventoId: 3, recursoId: 10, quantidadeNecessaria: 60, quantidadeEntregue: 0, statusSemaforo: "pendente" },
];

// ---------- Cadastro Permanente de Artistas (não muda fácil) ----------
export const artistas = [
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
  },
];

// ---------- Vindas (histórico logístico por artista, 1:N) ----------
export const vindas = [
  {
    id: 1,
    artistaId: 1,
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
  },
  {
    id: 2,
    artistaId: 1,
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
  },
  {
    id: 3,
    artistaId: 2,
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
  },
];

export const kpis = [
  { label: "Comitivas Ativas", value: "14", delta: "+2 esta semana", trend: "up" },
  { label: "Participantes", value: "187", delta: "23 países", trend: "neutral" },
  { label: "Budget vs. Real", value: "94%", delta: "dentro do orçamento", trend: "up" },
  { label: "Alertas Críticos", value: "3", delta: "requer ação hoje", trend: "down" },
];

export const alertas = [
  { id: 1, tipo: "Visto", comitiva: "Banda Kalema (Angola)", item: "Visto de trabalho — 2 membros", estado: "vermelho", prazo: "Expira em 1 dia", responsavel: "Ana Mucavel" },
  { id: 2, tipo: "Voo", comitiva: "Delegação Angola", item: "TAAG 802 — atraso confirmado", estado: "vermelho", prazo: "Chegada +3h40", responsavel: "Equipa Transfers" },
  { id: 3, tipo: "Visto", comitiva: "DJ Tropikalia", item: "Renovação de visto turístico", estado: "amarelo", prazo: "5 dias restantes", responsavel: "Ana Mucavel" },
  { id: 4, tipo: "Catering", comitiva: "Palco Principal — Camarim A", item: "Confirmação de fornecedor pendente", estado: "amarelo", prazo: "4 dias restantes", responsavel: "Hospitality Beira Lda" },
  { id: 5, tipo: "Documento", comitiva: "Equipa Técnica Som", item: "Seguro de equipamento", estado: "verde", prazo: "18 dias restantes", responsavel: "Producao Tecnica" },
  { id: 6, tipo: "Voo", comitiva: "Banda Kalema (Angola)", item: "Confirmação de bagagem extra (instrumentos)", estado: "verde", prazo: "12 dias restantes", responsavel: "Equipa Transfers" },
];

export const comitivas = [
  { id: 1, eventoId: 1, nome: "Banda Kalema", origem: "Angola", origemViagem: "Luanda", membros: 8, tipo: "Artista Principal", estado: "atencao", chegada: "12 Jul, 14:20", papeis: ["vocal", "instrumentos"], stakeholders: ["manager"], confirmada: false },
  { id: 2, eventoId: 1, nome: "DJ Tropikalia", origem: "Moçambique", membros: 2, tipo: "Artista de Abertura", estado: "ok", chegada: "12 Jul, 09:10", confirmada: true },
  { id: 3, eventoId: 1, nome: "Delegação Angola (Imprensa)", origem: "Angola", membros: 5, tipo: "Imprensa", estado: "critico", chegada: "12 Jul, 18:00", confirmada: false },
  { id: 4, eventoId: 1, nome: "Equipa Técnica Som", origem: "África do Sul", membros: 6, tipo: "Técnica", estado: "ok", chegada: "11 Jul, 22:00", confirmada: false },
  { id: 5, eventoId: 2, nome: "Painel Conferência B2B", origem: "Moçambique", membros: 4, tipo: "Palestrante", estado: "ok", chegada: "13 Jul, 08:30", confirmada: false },
];

export const motoristas = [
  { id: 1, nome: "Carlos Sitole", veiculo: "Van — MZ-12-AB", transfers: 4, proximos: "Aeroporto → Hotel Tivoli", estado: "em_rota" },
  { id: 2, nome: "Fátima Bila", veiculo: "Sedan — MZ-44-CD", transfers: 2, proximos: "Hotel → Recinto do Evento", estado: "aguardando" },
  { id: 3, nome: "Júlio Mahumane", veiculo: "Van — MZ-09-EF", transfers: 3, proximos: "Aeroporto → Hotel Beira Sol", estado: "atraso" },
];

export const riderChecklist = [
  { categoria: "Camarim — Palco Principal", item: "Frigorífico abastecido (água, sumos naturais)", fornecedor: "Hospitality Beira Lda", estado: "confirmado" },
  { categoria: "Camarim — Palco Principal", item: "Toalhas brancas (x12)", fornecedor: "Hospitality Beira Lda", estado: "confirmado" },
  { categoria: "Equipamento Técnico", item: "Consola digital 32 canais", fornecedor: "ProSound Beira", estado: "em_preparacao" },
  { categoria: "Equipamento Técnico", item: "Monitor de palco (x6)", fornecedor: "ProSound Beira", estado: "pendente" },
  { categoria: "Catering", item: "Refeição vegetariana (8 pax)", fornecedor: "Sabores da Beira", estado: "confirmado" },
  { categoria: "Catering", item: "Refeição sem gluten (3 pax)", fornecedor: "Sabores da Beira", estado: "pendente" },
];

export const custosPorCategoria = [
  { categoria: "Transfers", orcamento: 420000, real: 398000 },
  { categoria: "Catering", orcamento: 310000, real: 335000 },
  { categoria: "Hospedagem", orcamento: 680000, real: 654000 },
  { categoria: "Equip. Técnico", orcamento: 540000, real: 512000 },
  { categoria: "Documentação", orcamento: 90000, real: 76000 },
];

export const tendenciaAlertas = [
  { semana: "S1", verde: 22, amarelo: 6, vermelho: 1 },
  { semana: "S2", verde: 25, amarelo: 8, vermelho: 2 },
  { semana: "S3", verde: 20, amarelo: 10, vermelho: 2 },
  { semana: "S4", verde: 18, amarelo: 7, vermelho: 3 },
  { semana: "S5 (atual)", verde: 16, amarelo: 5, vermelho: 3 },
];

export const fornecedores = [
  { nome: "Hospitality Beira Lda", categoria: "Catering & Camarim", slaScore: 96 },
  { nome: "ProSound Beira", categoria: "Equipamento Técnico", slaScore: 88 },
  { nome: "Sabores da Beira", categoria: "Catering", slaScore: 91 },
  { nome: "Transfers Maputo-Beira", categoria: "Logística de Transporte", slaScore: 79 },
];

export const tempoEsperaAeroporto = [
  { comitiva: "Kalema", minutos: 38 },
  { comitiva: "Tropikalia", minutos: 12 },
  { comitiva: "Imprensa AO", minutos: 54 },
  { comitiva: "Som Técnico", minutos: 22 },
  { comitiva: "Painel B2B", minutos: 15 },
];

export const modulosDisponiveis = [
  { nome: "Cadastro de Comitivas", ativo: true, descricao: "Participantes, documentos e restrições" },
  { nome: "Alertas de Vistos e Voos", ativo: true, descricao: "Semáforo de risco em tempo real" },
  { nome: "PWA de Motoristas", ativo: true, descricao: "Escala, funções e transfers offline-first" },
  { nome: "Artistas Internacionais", ativo: true, descricao: "Passaportes, vistos e comitivas de artistas estrangeiros" },
  { nome: "Co-Branding / Parcerias", ativo: true, descricao: "Eventos em consórcio e divisão de custos" },
  { nome: "Motor de BI", ativo: true, descricao: "Custos, SLA e relatórios preditivos" },
  { nome: "Bilhética", ativo: false, descricao: "Venda e validação de bilhetes" },
  { nome: "Credenciamento", ativo: false, descricao: "Impressão de crachás e acessos" },
  { nome: "Patrocínios", ativo: false, descricao: "Gestão de ativos de patrocinadores" },
];
