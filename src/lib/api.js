// Cliente HTTP simples para a API do SGBILE.
// Define VITE_API_URL no .env do frontend para apontar ao backend (ver backend/README).
// Por defeito assume http://localhost:4000.

import { authStore } from "./authStore.js";

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "/api" : "http://localhost:4000/api");
const TENANT_ID = import.meta.env.VITE_TENANT_ID || "nova-era";

// Dispara um evento global que o ToastProvider escuta para mostrar uma
// confirmação visual sempre que o utilizador realiza uma ação (POST/PATCH/
// PUT/DELETE) — sucesso ou erro. Centralizado aqui para não ter de instrumentar
// cada página/formulário individualmente.
function notificar(tipo, mensagem) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("sgbile-toast", { detail: { tipo, mensagem } }));
}

function notificarSessaoExpirada() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("sgbile-sessao-expirada"));
}

function mensagemSucessoPara(method) {
  if (method === "POST") return "Criado com sucesso.";
  if (method === "DELETE") return "Removido com sucesso.";
  return "Alterações guardadas com sucesso.";
}

function headersComAuth(extra = {}) {
  const token = authStore.getAccessToken();
  return {
    "Content-Type": "application/json",
    "x-tenant-id": TENANT_ID, // mantido para o modo demo (DEMO_SEM_AUTH=true no backend); ignorado quando há token válido
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

/** Tenta renovar o access token uma única vez usando o refresh token guardado. */
async function tentarRenovarToken() {
  const refreshToken = authStore.getRefreshToken();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const { accessToken } = await res.json();
    authStore.atualizarAccessToken(accessToken);
    return true;
  } catch {
    return false;
  }
}

async function request(path, options = {}, { _tentouRenovar = false } = {}) {
  const method = (options.method || "GET").toUpperCase();
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: headersComAuth(options.headers),
    });
  } catch (networkErr) {
    if (method !== "GET") notificar("erro", "Não foi possível ligar ao servidor. Verifica a tua ligação.");
    throw networkErr;
  }

  // Access token expirado a meio da sessão: tenta renovar silenciosamente
  // uma vez com o refresh token, e repete o pedido original — o
  // utilizador não deve ter de voltar a fazer login por causa de um
  // token de 8h ter expirado a meio de uma tarefa.
  if (res.status === 401 && !_tentouRenovar && path !== "/auth/login" && path !== "/auth/refresh") {
    const renovou = await tentarRenovarToken();
    if (renovou) return request(path, options, { _tentouRenovar: true });
    authStore.limparSessao();
    notificarSessaoExpirada();
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.message || body.error || `Erro ${res.status} em ${path}`);
    err.code = body.error;
    err.conflitos = body.conflitos;
    err.status = res.status;
    if (method !== "GET") notificar("erro", err.message);
    throw err;
  }

  if (method !== "GET") notificar("sucesso", mensagemSucessoPara(method));
  return res.json();
}

export const api = {
  // ---- Autenticação ----
  login: async (email, senha, tenantId) => {
    const dados = await request("/auth/login", { method: "POST", body: JSON.stringify({ email, senha, tenantId }) });
    authStore.guardarSessao(dados);
    return dados;
  },
  logout: () => authStore.limparSessao(),

  getTenant: () => request("/tenant"),
  toggleModulo: (modulo, ativo) =>
    request("/tenant/modulos", { method: "PATCH", body: JSON.stringify({ modulo, ativo }) }),

  getComitivas: () => request("/comitivas"),
  criarComitiva: (data) => request("/comitivas", { method: "POST", body: JSON.stringify(data) }),
  confirmarComitiva: (id, data) => request(`/comitivas/${id}/confirmar`, { method: "POST", body: JSON.stringify(data) }),

  getNotificacoes: () => request("/notificacoes"),

  getAlertas: (filtros = {}) => {
    const params = new URLSearchParams(filtros).toString();
    return request(`/alertas${params ? `?${params}` : ""}`);
  },
  getResumoAlertas: () => request("/alertas/resumo"),
  resolverAlerta: (data) => request("/alertas/resolver", { method: "POST", body: JSON.stringify(data) }),
  atualizarAlerta: (id, data) => request(`/alertas/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  getMotoristas: () => request("/motoristas"),
  getMotorista: (id) => request(`/motoristas/${id}`),
  criarMotorista: (data) => request("/motoristas", { method: "POST", body: JSON.stringify(data) }),
  atualizarMotorista: (id, data) => request(`/motoristas/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  atualizarEstadoMotorista: (id, estado) =>
    request(`/motoristas/${id}/estado`, { method: "PATCH", body: JSON.stringify({ estado }) }),

  getRiders: () => request("/riders"),
  atualizarRider: (id, estado) =>
    request(`/riders/${id}`, { method: "PATCH", body: JSON.stringify({ estado }) }),

  getCustos: (eventoId) => request(`/bi/custos${eventoId ? `?eventoId=${eventoId}` : ""}`),
  getResumoFinanceiro: () => request("/bi/resumo-financeiro"),
  getFornecedores: () => request("/bi/fornecedores"),
  getHistoricoArtista: (artistaId) => request(`/bi/historico-artista/${artistaId}`),

  // ---- Cadastro Inteligente de Artistas (Plano de Projeto, secção 6) ----
  getArtistas: (busca) => request(`/artistas${busca ? `?busca=${encodeURIComponent(busca)}` : ""}`),
  getPaisesArtista: () => request("/artistas/paises"),
  getHoteis: () => request("/artistas/hoteis"),
  criarHotel: (data) => request("/artistas/hoteis", { method: "POST", body: JSON.stringify(data) }),
  getArtista: (id) => request(`/artistas/${id}`),
  criarArtista: (data) => request("/artistas", { method: "POST", body: JSON.stringify(data) }),
  atualizarArtista: (id, data) => request(`/artistas/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  getVindasDoArtista: (id, filtros = {}) => {
    const params = new URLSearchParams(filtros).toString();
    return request(`/artistas/${id}/vindas${params ? `?${params}` : ""}`);
  },
  getCronogramaArtista: (artistaId, vindaId) => request(`/artistas/${artistaId}/cronograma/${vindaId}`),
  atualizarCronogramaArtista: (artistaId, vindaId, cronograma) =>
    request(`/artistas/${artistaId}/vindas/${vindaId}/cronograma`, { method: "PUT", body: JSON.stringify({ cronograma }) }),
  confirmarChegadaArtista: (artistaId, vindaId, confirmado = true) =>
    request(`/artistas/${artistaId}/vindas/${vindaId}/confirmar-chegada`, { method: "POST", body: JSON.stringify({ confirmado }) }),

  // ---- Vindas / Logística por evento (clonagem + briefing) ----
  getVindas: (filtros = {}) => {
    const params = new URLSearchParams(filtros).toString();
    return request(`/vindas${params ? `?${params}` : ""}`);
  },
  getVinda: (id) => request(`/vindas/${id}`),
  criarVinda: (data) => request("/vindas", { method: "POST", body: JSON.stringify(data) }),
  atualizarVinda: (id, data) => request(`/vindas/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  duplicarVinda: (id) => request(`/vindas/${id}/duplicate`, { method: "POST" }),
  getBriefingPdfUrl: (id, { forcar = false } = {}) =>
    `${BASE_URL}/vindas/${id}/briefing/pdf${forcar ? "?forcar=true" : ""}`,

  // ---- Exportação (Plano de Projeto, secção 8.3) ----
  getExportExcelUrl: (filtros = {}) => `${BASE_URL}/bi/export/excel?${new URLSearchParams(filtros).toString()}`,
  getExportPdfUrl: (filtros = {}) => `${BASE_URL}/bi/export/pdf?${new URLSearchParams(filtros).toString()}`,

  // ---- Motor de Modelos de Eventos (Plano de Projeto, secção 9) ----
  getTiposEvento: () => request("/eventos/tipos"),
  getEventos: (filtros = {}) => {
    const params = new URLSearchParams(filtros).toString();
    return request(`/eventos${params ? `?${params}` : ""}`);
  },
  getEvento: (id) => request(`/eventos/${id}`),
  criarEvento: (data) => request("/eventos", { method: "POST", body: JSON.stringify(data) }),
  atualizarEvento: (id, data) => request(`/eventos/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  clonarEvento: (id) => request(`/eventos/${id}/clonar`, { method: "POST" }),

  // ---- Catálogo de Recursos / Checklist (pivot) ----
  getRecursos: (categoria) => request(`/recursos${categoria ? `?categoria=${encodeURIComponent(categoria)}` : ""}`),
  criarRecurso: (data) => request("/recursos", { method: "POST", body: JSON.stringify(data) }),
  adicionarItemChecklist: (eventoId, data) =>
    request(`/recursos/checklist/${eventoId}`, { method: "POST", body: JSON.stringify(data) }),
  atualizarItemChecklist: (itemId, data) =>
    request(`/recursos/checklist/${itemId}`, { method: "PATCH", body: JSON.stringify(data) }),

  // ---- Filtros Combinados de BI por Evento (Plano de Projeto, secção 9.4) ----
  getEventosFiltrados: (filtros = {}) => {
    const params = new URLSearchParams(filtros).toString();
    return request(`/bi/eventos-filtrados${params ? `?${params}` : ""}`);
  },

  // ---- Expansão ERP: Integrantes, Recursos alocados, Motoristas por evento ----
  getIntegrantes: (busca) => request(`/integrantes${busca ? `?busca=${encodeURIComponent(busca)}` : ""}`),
  criarIntegrante: (data) => request("/integrantes", { method: "POST", body: JSON.stringify(data) }),
  atualizarIntegrante: (id, data) => request(`/integrantes/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  getEstatisticasVisaoGeral: (filtros = {}) => {
    const qs = new URLSearchParams(filtros).toString();
    return request(`/eventos/estatisticas/visao-geral${qs ? `?${qs}` : ""}`);
  },
  getResumoFinanceiroEvento: (eventoId) => request(`/eventos/${eventoId}/resumo-financeiro`),
  getCronogramaEvento: (eventoId) => request(`/eventos/${eventoId}/cronograma`),
  getComitivasEvento: (eventoId) => request(`/eventos/${eventoId}/comitivas`),
  getExportCronogramaExcelUrl: (eventoId) => `${BASE_URL}/eventos/${eventoId}/cronograma/export/excel`,
  getExportCronogramaPdfUrl: (eventoId) => `${BASE_URL}/eventos/${eventoId}/cronograma/export/pdf`,

  getRecursosAlocadosEvento: (eventoId) => request(`/eventos/${eventoId}/recursos-alocados`),
  adicionarRecursosEvento: (eventoId, data) =>
    request(`/eventos/${eventoId}/recursos`, { method: "POST", body: JSON.stringify(data) }),
  comprarMaterialEvento: (eventoId, data) =>
    request(`/eventos/${eventoId}/recursos/comprar`, { method: "POST", body: JSON.stringify(data) }),
  getHistoricoComprasMaterial: (filtros = {}) => {
    const qs = new URLSearchParams(filtros).toString();
    return request(`/recursos/compras${qs ? `?${qs}` : ""}`);
  },
  getBiComprasMaterial: (filtros = {}) => {
    const qs = new URLSearchParams(filtros).toString();
    return request(`/bi/compras-material${qs ? `?${qs}` : ""}`);
  },
  confirmarRecebimentoRecurso: (alocacaoId, data) =>
    request(`/eventos/recursos/confirmar-recebimento/${alocacaoId}`, { method: "PUT", body: JSON.stringify(data) }),
  atualizarRecursoAlocado: (alocacaoId, data) =>
    request(`/eventos/recursos/${alocacaoId}`, { method: "PATCH", body: JSON.stringify(data) }),

  getIntegrantesEvento: (eventoId) => request(`/eventos/${eventoId}/integrantes`),
  associarIntegranteEvento: (eventoId, data) =>
    request(`/eventos/${eventoId}/integrantes`, { method: "POST", body: JSON.stringify(data) }),
  removerIntegranteEvento: (eventoId, alocacaoId) =>
    request(`/eventos/${eventoId}/integrantes/${alocacaoId}`, { method: "DELETE" }),

  getMotoristasEvento: (eventoId) => request(`/eventos/${eventoId}/motoristas`),
  alocarMotoristaEvento: (eventoId, data) =>
    request(`/eventos/${eventoId}/motoristas`, { method: "POST", body: JSON.stringify(data) }),
  removerMotoristaEvento: (eventoId, alocacaoId) =>
    request(`/eventos/${eventoId}/motoristas/${alocacaoId}`, { method: "DELETE" }),

  // ---- Catálogo & Motor de Modelos expandido ----
  getCatalogo: () => request("/catalogo"),
  getTemplateEvento: (tipoEvento) => request(`/eventos/templates/${tipoEvento}`),
  aplicarTemplateEvento: (eventoId) =>
    request(`/eventos/${eventoId}/aplicar-template`, { method: "POST", body: JSON.stringify({}) }),
  getExportInteligenciaExcelUrl: () => `${BASE_URL}/eventos/export/inteligencia/excel`,
  getExportInteligenciaPdfUrl: () => `${BASE_URL}/eventos/export/inteligencia/pdf`,
  getExportEventoExcelUrl: (eventoId) => `${BASE_URL}/eventos/${eventoId}/export/excel`,
  getExportEventoPdfUrl: (eventoId) => `${BASE_URL}/eventos/${eventoId}/export/pdf`,

  /** Descarrega ficheiro da API (inclui token de autenticação). */
  downloadFile: async (url, filename) => {
    try {
      const res = await fetch(url, { headers: headersComAuth() });
      if (!res.ok) throw new Error(`Erro ao exportar (${res.status})`);
      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      link.click();
      URL.revokeObjectURL(link.href);
      notificar("sucesso", `"${filename}" exportado com sucesso.`);
    } catch (err) {
      notificar("erro", err.message || "Falha ao exportar ficheiro.");
      throw err;
    }
  },

  // ---- Menu Configurações (feature toggles, guardrails, segurança, integrações) ----
  getConfiguracoes: () => request("/tenant/configuracoes"),
  atualizarConfiguracoes: (patch) => request("/tenant/configuracoes", { method: "PATCH", body: JSON.stringify(patch) }),
  getUsoTenant: () => request("/tenant/uso"),
  getLogsTenant: () => request("/tenant/logs"),

  // ---- BI Financeiro & Consórcios ----
  getBiParcerias: (filtros = {}) => request(`/bi/parcerias${new URLSearchParams(filtros).toString() ? `?${new URLSearchParams(filtros).toString()}` : ""}`),
  getParceirosEvento: (eventoId) => request(`/bi/parcerias/${eventoId}`),
  atualizarParceiroEvento: (id, data) => request(`/bi/parcerias/item/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  // ---- BI de Infraestrutura & Hotéis ----
  getBiHoteis: (filtros = {}) => request(`/bi/hoteis${new URLSearchParams(filtros).toString() ? `?${new URLSearchParams(filtros).toString()}` : ""}`),
  getBiInventario: () => request("/bi/inventario"),

  // ---- BI de Performance ----
  getBiArtistasRoi: (filtros = {}) => request(`/bi/artistas-roi${new URLSearchParams(filtros).toString() ? `?${new URLSearchParams(filtros).toString()}` : ""}`),
  getBiGargalos: () => request("/bi/gargalos"),

  // ---- Privacidade / Proteção de Dados (Lei nº 3/2017 + Lei de Proteção de Dados Pessoais) ----
  registarConsentimento: (categorias) => request("/privacidade/consentimento", { method: "POST", body: JSON.stringify({ categorias }) }),
  getUltimoConsentimento: () => request("/privacidade/consentimento/ultimo"),
  solicitarDireitoTitular: (data) => request("/privacidade/solicitacoes", { method: "POST", body: JSON.stringify(data) }),

  // ---- Motoristas: alertas preditivos e status de viagem em tempo real ----
  getAlertasPreditivos: () => request("/alertas/preditivos"),
  atualizarStatusViagemMotorista: (eventoId, alocacaoId, data) =>
    request(`/eventos/${eventoId}/motoristas/${alocacaoId}/status`, { method: "PATCH", body: JSON.stringify(data) }),

  // ---- Suporte & Feedback ----
  criarChamadoSuporte: (data) => request("/suporte/tickets", { method: "POST", body: JSON.stringify({ tipoFluxo: "SUPORTE", ...data }) }),
  criarFeedback: (data) => request("/suporte/tickets", { method: "POST", body: JSON.stringify({ tipoFluxo: "FEEDBACK", ...data }) }),
  getMeusChamados: () => request("/suporte/tickets/meus"),
  getChamado: (id) => request(`/suporte/tickets/${id}`),
  enviarMensagemChamado: (id, mensagem) => request(`/suporte/tickets/${id}/mensagens`, { method: "POST", body: JSON.stringify({ mensagem }) }),
  getRoadmapPublico: () => request("/suporte/roadmap"),
  votarIdeiaRoadmap: (id) => request(`/suporte/roadmap/${id}/votar`, { method: "POST" }),
  getTodosChamadosAdmin: () => request("/suporte/admin/tickets"),
  atualizarStatusChamado: (id, status) => request(`/suporte/admin/tickets/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
};

/** Regista/remove um listener para os toasts globais disparados pela API. */
export function onApiToast(handler) {
  const listener = (e) => handler(e.detail);
  window.addEventListener("sgbile-toast", listener);
  return () => window.removeEventListener("sgbile-toast", listener);
}

export { BASE_URL, TENANT_ID };
