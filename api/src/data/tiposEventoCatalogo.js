/**
 * Motor de Modelos de Eventos — catálogo central do SGBILE.
 * Cada tipo define logística artística, categorias sugeridas e templates
 * inteligentes de materiais/integrantes para pré-popular eventos.
 */

const BASE_TIPOS = [
  {
    valor: "SHOW",
    label: "Show / Festival",
    sector: "Entretenimento",
    focoLogistico: "Logística Artística e Técnica",
    ativaLogisticaArtistica: true,
    categoriasRecursosSugeridas: ["Backline", "PA / Som", "Camarins", "Iluminação", "Segurança de Palco", "Transfers", "Consumíveis"],
    templatesMateriais: [
      { nomeItem: "Sistema PA Line Array", categoria: "PA / Som", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 45000, tempoAluguerDias: 3 },
      { nomeItem: "Backline completo", categoria: "Backline", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 28000, tempoAluguerDias: 2 },
      { nomeItem: "Kit camarim (água, toalhas)", categoria: "Camarins", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 8500, quantidadeNecessaria: 2 },
      { nomeItem: "Caixas de água", categoria: "Consumíveis", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 240, quantidadeNecessaria: 100 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Artista Principal", tipoIntegrante: "ARTISTA", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
      { funcaoNoEvento: "Roadie / Técnico de Palco", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Stage Manager", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
    ],
  },
  {
    valor: "CONFERENCIA_IMPRENSA",
    label: "Conferência de Imprensa",
    sector: "Institucional",
    focoLogistico: "Comunicação e Cronograma Rígido",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Backdrop", "Som / Microfones", "Gravação", "Catering", "Credenciamento"],
    templatesMateriais: [
      { nomeItem: "Backdrop patrocinadores", categoria: "Backdrop", tipoPropriedade: "PROPRIO", unidadeCobranca: "UNIDADE", quantidadeNecessaria: 1 },
      { nomeItem: "Microfones sem fios", categoria: "Som / Microfones", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 3500, tempoAluguerDias: 1, quantidadeNecessaria: 4 },
      { nomeItem: "Credenciais imprensa", categoria: "Credenciamento", tipoPropriedade: "PROPRIO", unidadeCobranca: "UNIDADE", quantidadeNecessaria: 50 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Porta-voz / MC", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
      { funcaoNoEvento: "Técnico de Som", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
    ],
  },
  {
    valor: "WORKSHOP_CORPORATIVO",
    label: "Workshop / Formação",
    sector: "Corporativo",
    focoLogistico: "Experiência do Utilizador e Educação",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Audiovisual", "Informática", "Credenciamento", "Material Impresso", "Mobiliário", "Consumíveis"],
    templatesMateriais: [
      { nomeItem: "Projetor multimédia", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 4500, tempoAluguerDias: 2 },
      { nomeItem: "Microfone de lapela", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 800, tempoAluguerDias: 2 },
      { nomeItem: "Mesas + cadeiras participantes", categoria: "Mobiliário", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 350, quantidadeNecessaria: 30 },
      { nomeItem: "Agendas, canetas, blocos", categoria: "Material Impresso", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 15, quantidadeNecessaria: 50 },
      { nomeItem: "Caixas de água + copos", categoria: "Consumíveis", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 120, quantidadeNecessaria: 20 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Formador / Palestrante", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Rececionista", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "HORA" },
      { funcaoNoEvento: "Técnico Audiovisual", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
    ],
  },
  {
    valor: "FEIRA_NEGOCIOS",
    label: "Feira de Negócios",
    sector: "Corporativo",
    focoLogistico: "Multi-espaço, Stands e Credenciamento em Massa",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Stands", "Audiovisual", "Credenciamento", "Energia", "Consumíveis", "Sinalização"],
    templatesMateriais: [
      { nomeItem: "Modulados de stand", categoria: "Stands", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 85000, tempoAluguerDias: 3 },
      { nomeItem: "Painel LED central", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 120000, tempoAluguerDias: 3 },
      { nomeItem: "Crachás + cordões", categoria: "Credenciamento", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 8, quantidadeNecessaria: 500 },
      { nomeItem: "Gerador alta capacidade", categoria: "Energia", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 35000, tempoAluguerDias: 3 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Coordenador de Pavilhão", tipoIntegrante: "FUNCIONARIO", tipoContrato: "FUNCIONARIO" },
      { funcaoNoEvento: "Hospedeira Credenciamento", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Segurança Privada", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "HORA" },
    ],
  },
  {
    valor: "PALESTRA_CONGRESSO",
    label: "Palestra / Congresso",
    sector: "Académico",
    focoLogistico: "Conteúdo, Protocolo e Tradução Simultânea",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Audiovisual", "Som / Microfones", "Mobiliário", "Credenciamento", "Material Impresso"],
    templatesMateriais: [
      { nomeItem: "Painel LED / projetor HD", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 18000, tempoAluguerDias: 2 },
      { nomeItem: "Cabine tradução simultânea", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 25000, tempoAluguerDias: 2 },
      { nomeItem: "Púlpito + poltronas debate", categoria: "Mobiliário", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 5000, tempoAluguerDias: 2 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Orador Principal", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
      { funcaoNoEvento: "Moderador / MC", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Intérprete", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "HORA" },
    ],
  },
  {
    valor: "LIVE_STREAMING",
    label: "Transmissão em Direto",
    sector: "Audiovisual",
    focoLogistico: "Rede, Régie e Redundância de Sinal",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Audiovisual", "Informática", "Iluminação", "Cenografia"],
    templatesMateriais: [
      { nomeItem: "Câmaras profissionais + tripés", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 22000, tempoAluguerDias: 1, quantidadeNecessaria: 3 },
      { nomeItem: "Switcher ATEM / vMix", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 8500, tempoAluguerDias: 1 },
      { nomeItem: "Link internet dedicado", categoria: "Informática", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 12000, tempoAluguerDias: 1 },
      { nomeItem: "Kit cablagem estruturada", categoria: "Informática", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 3500, quantidadeNecessaria: 1 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Realizador / Diretor Transmissão", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Operador de Câmara", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "HORA" },
      { funcaoNoEvento: "Community Manager", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "HORA" },
    ],
  },
  {
    valor: "TORNEIO_DESPORTIVO",
    label: "Torneio / Evento Desportivo",
    sector: "Desporto",
    focoLogistico: "Campo, Arbitragem, Saúde e Comitivas",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Infraestrutura de Pista", "Cronometragem", "Saúde / Emergência", "Premiação", "Hidratação"],
    templatesMateriais: [
      { nomeItem: "Balizas + redes regulamentares", categoria: "Infraestrutura de Pista", tipoPropriedade: "PROPRIO", unidadeCobranca: "UNIDADE", quantidadeNecessaria: 2 },
      { nomeItem: "Placar eletrónico", categoria: "Cronometragem", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 15000, tempoAluguerDias: 1 },
      { nomeItem: "Ambulância + equipa médica", categoria: "Saúde / Emergência", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 45000, tempoAluguerDias: 1 },
      { nomeItem: "Troféus / medalhas", categoria: "Premiação", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 850, quantidadeNecessaria: 20 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Árbitro Principal", tipoIntegrante: "ARBITRO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
      { funcaoNoEvento: "Delegado Oficial", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Equipa Médica", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
    ],
  },
  {
    valor: "JANTAR_GALA",
    label: "Jantar de Gala / Fim de Ano",
    sector: "Corporativo",
    focoLogistico: "Protocolo, Catering Premium e Entretenimento",
    ativaLogisticaArtistica: true,
    categoriasRecursosSugeridas: ["Mobiliário", "Iluminação", "Catering", "Audiovisual", "Decoracao"],
    templatesMateriais: [
      { nomeItem: "Mesas gala + cadeiras", categoria: "Mobiliário", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 450, quantidadeNecessaria: 25 },
      { nomeItem: "Iluminação cénica", categoria: "Iluminação", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 35000, tempoAluguerDias: 1 },
      { nomeItem: "DJ / Som ambiente", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 18000, tempoAluguerDias: 1 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "DJ / Artista", tipoIntegrante: "ARTISTA", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
      { funcaoNoEvento: "Mestre de Cerimónias", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
    ],
  },
  {
    valor: "ENCONTRO_DIRIGENTES",
    label: "Encontro de Dirigentes",
    sector: "Desporto Institucional",
    focoLogistico: "Confidencialidade, Protocolo VIP e Transporte Executivo",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Mobiliário", "Audiovisual", "Protocolo", "Catering"],
    templatesMateriais: [
      { nomeItem: "Mesa reuniões formato U", categoria: "Mobiliário", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 12000, tempoAluguerDias: 1 },
      { nomeItem: "Sistema votação eletrónica", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 25000, tempoAluguerDias: 1 },
      { nomeItem: "Bandeiras institucionais", categoria: "Protocolo", tipoPropriedade: "PROPRIO", unidadeCobranca: "UNIDADE", quantidadeNecessaria: 4 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Presidente / Dirigente", tipoIntegrante: "VIP", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
      { funcaoNoEvento: "Secretário / Redator Atas", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Segurança Discreta", tipoIntegrante: "STAFF", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "HORA" },
    ],
  },
  {
    valor: "CULTURAL",
    label: "Evento Cultural / Festival Cinema",
    sector: "Cultura",
    focoLogistico: "Logística Artística Leve e Patrimonial",
    ativaLogisticaArtistica: true,
    categoriasRecursosSugeridas: ["Exposição", "Som / Microfones", "Segurança", "Catering", "Audiovisual"],
    templatesMateriais: [
      { nomeItem: "Sistema projeção cinema", categoria: "Audiovisual", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 22000, tempoAluguerDias: 5 },
      { nomeItem: "Expositores / painéis", categoria: "Exposição", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 1200, quantidadeNecessaria: 10 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Realizador Convidado", tipoIntegrante: "ARTISTA", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "CACHEFIXO" },
      { funcaoNoEvento: "Curador", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
    ],
  },
  {
    valor: "WORKSHOP_DESPORTIVO",
    label: "Workshop Desportivo / Clínica",
    sector: "Desporto",
    focoLogistico: "Logística de Alta Performance e Saúde",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Saúde / Emergência", "Cronometragem", "Hidratação", "Infraestrutura de Pista"],
    templatesMateriais: [
      { nomeItem: "Kit hidratação atletas", categoria: "Hidratação", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 45, quantidadeNecessaria: 100 },
      { nomeItem: "Cones / material treino", categoria: "Infraestrutura de Pista", tipoPropriedade: "PROPRIO", unidadeCobranca: "UNIDADE", quantidadeNecessaria: 30 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Treinador Principal", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Fisioterapeuta", tipoIntegrante: "TECNICO", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "HORA" },
    ],
  },
  {
    valor: "TEAM_BUILDING",
    label: "Team Building / Retiro",
    sector: "Corporativo",
    focoLogistico: "Transporte em Massa e Actividades Cronometradas",
    ativaLogisticaArtistica: false,
    categoriasRecursosSugeridas: ["Mobiliário", "Consumíveis", "Audiovisual", "Transfers"],
    templatesMateriais: [
      { nomeItem: "Autocarro transfer equipa", categoria: "Transfers", tipoPropriedade: "ALUGADO", unidadeCobranca: "DIA", custoAluguerSugerido: 28000, tempoAluguerDias: 2 },
      { nomeItem: "Material dinâmicas de grupo", categoria: "Consumíveis", tipoPropriedade: "ALUGADO", unidadeCobranca: "UNIDADE", custoAluguerSugerido: 2500, quantidadeNecessaria: 1 },
    ],
    templatesIntegrantes: [
      { funcaoNoEvento: "Facilitador", tipoIntegrante: "PALESTRANTE", tipoContrato: "TEMPORARIO", modalidadeRemuneracao: "DIA" },
      { funcaoNoEvento: "Coordenador Logística", tipoIntegrante: "FUNCIONARIO", tipoContrato: "FUNCIONARIO" },
    ],
  },
];

export const TIPOS_INTEGRANTE_PADRAO = [
  "ARTISTA", "PALESTRANTE", "TECNICO", "STAFF", "FUNCIONARIO", "VIP",
  "CONVIDADO", "ARBITRO", "MOTORISTA", "FORNECEDOR", "STAKEHOLDER",
];

export const UNIDADES_COBRANCA = ["UNIDADE", "HORA", "DIA"];
export const MODALIDADES_REMUNERACAO = ["CACHEFIXO", "HORA", "DIA", "ALUGADO"];

// Catálogo de funções de transporte que um motorista pode desempenhar
// numa alocação a um evento — usado no cronograma, relatórios e nos
// alertas de atraso/conflito de escala.
export const FUNCOES_MOTORISTA = [
  { valor: "AEROPORTO_HOTEL", label: "Aeroporto → Hotel" },
  { valor: "HOTEL_ENSAIO", label: "Hotel → Ensaio/Soundcheck" },
  { valor: "ENSAIO_RESTAURANTE", label: "Ensaio → Restaurante" },
  { valor: "RESTAURANTE_RECINTO", label: "Restaurante → Recinto do Evento" },
  { valor: "HOTEL_RECINTO", label: "Hotel → Recinto do Evento" },
  { valor: "RECINTO_HOTEL", label: "Recinto → Hotel" },
  { valor: "HOTEL_AEROPORTO", label: "Hotel → Aeroporto" },
  { valor: "OUTRO", label: "Outra rota / transfer avulso" },
];

export const ESTADOS_VIAGEM_MOTORISTA = ["aguardando", "em_rota", "concluido", "atrasado"];

export function getFuncaoMotorista(valor) {
  return FUNCOES_MOTORISTA.find((f) => f.valor === valor) || null;
}

export const TIPOS_EVENTO = BASE_TIPOS;

export function getTipoEvento(valor) {
  return TIPOS_EVENTO.find((t) => t.valor === valor) || null;
}

export function getTemplateMateriais(tipoEvento, tenantCustom = []) {
  const base = getTipoEvento(tipoEvento)?.templatesMateriais || [];
  const custom = tenantCustom.filter((t) => !t.tipoEvento || t.tipoEvento === tipoEvento);
  return [...base, ...custom];
}

export function getTemplateIntegrantes(tipoEvento) {
  return getTipoEvento(tipoEvento)?.templatesIntegrantes || [];
}

export function mergeTiposComPersonalizacao(tenantData) {
  const custom = tenantData.catalogoPersonalizacao?.tiposEventoCustom || tenantData.tiposEventoCustom || [];
  return [...TIPOS_EVENTO, ...custom];
}
