/**
 * BI Analítico — cruza histórico de transações, recursos, finanças e
 * parcerias para extrair padrões, custos ocultos e indicadores
 * estruturados para os 3 dashboards do menu Business Intelligence:
 *   - Financeiro & Consórcios
 *   - Infraestrutura & Hotéis
 *   - Performance
 */

import { calcularCustoRecurso, calcularCustoIntegrante } from "./custoCalculadora.service.js";

function aplicarFiltroEventoIntegrante(tenantData, { eventoId, integranteId, artistaId }) {
  let eventoIds = null;
  if (eventoId) eventoIds = new Set([Number(eventoId)]);

  if (integranteId) {
    const integ = tenantData.integrantes?.find((i) => i.id === Number(integranteId));
    const idsDoIntegrante = new Set(
      (tenantData.eventoIntegrantes || []).filter((ei) => ei.integranteId === Number(integranteId)).map((ei) => ei.eventoId)
    );
    // Se o integrante também é um artista com vindas próprias, soma esses eventos.
    if (integ?.artistaId) {
      (tenantData.vindas || []).filter((v) => v.artistaId === integ.artistaId && v.eventoId).forEach((v) => idsDoIntegrante.add(v.eventoId));
    }
    eventoIds = eventoIds ? new Set([...eventoIds].filter((id) => idsDoIntegrante.has(id))) : idsDoIntegrante;
  }

  if (artistaId) {
    const idsDoArtista = new Set((tenantData.vindas || []).filter((v) => v.artistaId === Number(artistaId) && v.eventoId).map((v) => v.eventoId));
    eventoIds = eventoIds ? new Set([...eventoIds].filter((id) => idsDoArtista.has(id))) : idsDoArtista;
  }

  return eventoIds; // null = sem filtro (todos os eventos)
}

// ---------- 1. Análise Financeira de Parcerias (Co-Branding Split) ----------
export function calcularMargemParceiros(tenantData, filtros = {}) {
  const eventoIds = aplicarFiltroEventoIntegrante(tenantData, filtros);
  const eventos = (tenantData.eventos || []).filter((e) => !eventoIds || eventoIds.has(e.id));

  const mapa = {};
  (tenantData.eventoParceiros || [])
    .filter((p) => !eventoIds || eventoIds.has(p.eventoId))
    .forEach((p) => {
      const evento = eventos.find((e) => e.id === p.eventoId) || tenantData.eventos.find((e) => e.id === p.eventoId);
      if (!evento) return;
      if (!mapa[p.empresaParceira]) {
        mapa[p.empresaParceira] = { nome: p.empresaParceira, eventos: 0, custoAtribuido: 0, custoTotalEventos: 0, relatoriosPendentes: 0 };
      }
      const custoEvento = Number(evento.custoRealTotal) || 0;
      const quota = custoEvento * (Number(p.percentualSplit) || 0) / 100;
      mapa[p.empresaParceira].eventos += 1;
      mapa[p.empresaParceira].custoAtribuido += quota;
      mapa[p.empresaParceira].custoTotalEventos += custoEvento;
      if (!p.relatorioSubmetido) mapa[p.empresaParceira].relatoriosPendentes += 1;
    });

  // Inclui também as `empresasParceiras` (string[]) legadas, sem split percentual definido
  eventos.forEach((e) => {
    (e.empresasParceiras || []).forEach((nome) => {
      if (mapa[nome]) return; // já contabilizado via eventoParceiros
      mapa[nome] = mapa[nome] || { nome, eventos: 0, custoAtribuido: 0, custoTotalEventos: 0, relatoriosPendentes: 0 };
      mapa[nome].eventos += 1;
      mapa[nome].custoTotalEventos += Number(e.custoRealTotal) || 0;
    });
  });

  const parceiros = Object.values(mapa).map((p) => ({
    ...p,
    saldoLiquido: p.custoTotalEventos - p.custoAtribuido,
    margemPercentual: p.custoTotalEventos ? Math.round((p.custoAtribuido / p.custoTotalEventos) * 100) : 0,
  }));

  return { parceiros: parceiros.sort((a, b) => b.custoAtribuido - a.custoAtribuido) };
}

// ---------- 2. Matriz de Eficiência de Alojamento (BI de Hotéis) ----------
export function calcularMatrizHoteis(tenantData, filtros = {}) {
  const eventoIds = aplicarFiltroEventoIntegrante(tenantData, filtros);
  const vindas = (tenantData.vindas || []).filter((v) => v.hotelNome && (!eventoIds || eventoIds.has(v.eventoId)));

  const mapa = {};
  vindas.forEach((v) => {
    if (!mapa[v.hotelNome]) {
      mapa[v.hotelNome] = { hotel: v.hotelNome, artistasHospedados: 0, quartosTotal: 0, gastoAcumulado: 0, eventosAtivos: new Set() };
    }
    mapa[v.hotelNome].artistasHospedados += 1;
    mapa[v.hotelNome].quartosTotal += (Number(v.quartosSingle) || 0) + (Number(v.quartosDuplos) || 0);
    mapa[v.hotelNome].gastoAcumulado += Number(v.custoReal) || 0;
    if (v.eventoId) mapa[v.hotelNome].eventosAtivos.add(v.eventoId);
  });

  const hoteis = Object.values(mapa).map((h) => ({
    hotel: h.hotel,
    artistasHospedados: h.artistasHospedados,
    quartosTotal: h.quartosTotal,
    gastoAcumulado: h.gastoAcumulado,
    eventosAtivos: h.eventosAtivos.size,
    ticketMedioPorArtista: h.artistasHospedados ? Math.round(h.gastoAcumulado / h.artistasHospedados) : 0,
    recomendacaoNegociacao:
      h.artistasHospedados >= 10
        ? `Já hospedámos ${h.artistasHospedados} artistas neste hotel — negociar tarifa corporativa (≈20% de desconto) para o próximo evento.`
        : null,
  }));

  return { hoteis: hoteis.sort((a, b) => b.gastoAcumulado - a.gastoAcumulado), catalogoHoteis: tenantData.hoteis || [] };
}

// ---------- 3. Indicador de Retorno sobre Artistas (ROI de Atração) ----------
export function calcularRoiArtistas(tenantData, filtros = {}) {
  let artistas = tenantData.artistas || [];
  if (filtros.artistaId) artistas = artistas.filter((a) => a.id === Number(filtros.artistaId));

  const resultado = artistas.map((artista) => {
    const vindas = (tenantData.vindas || []).filter((v) => v.artistaId === artista.id);
    const total = vindas.length;
    const confirmadas = vindas.filter((v) => v.artistaConfirmadoChegada || v.statusOperacao === "concluido").length;
    const custoMedio = total ? Math.round(vindas.reduce((s, v) => s + (Number(v.custoReal) || 0), 0) / total) : 0;
    const tamanhoComitivaMedio = (() => {
      const comitivas = (tenantData.comitivas || []).filter((c) => vindas.some((v) => v.eventoId === c.eventoId) && c.nome === artista.nome);
      if (!comitivas.length) return artista.atributosDinamicos?.membrosBanda || null;
      return Math.round(comitivas.reduce((s, c) => s + (c.membros || 0), 0) / comitivas.length);
    })();

    return {
      artistaId: artista.id,
      nome: artista.nome,
      nacionalidade: artista.nacionalidade,
      totalConvocatorias: total,
      totalConfirmadas: confirmadas,
      taxaAssiduidadePercentual: total ? Math.round((confirmadas / total) * 100) : null,
      custoLogisticoMedio: custoMedio,
      tamanhoComitivaMedio,
      frequenciaContratacao: total,
    };
  });

  return { artistas: resultado.sort((a, b) => b.frequenciaContratacao - a.frequenciaContratacao) };
}

// ---------- 4b. Histórico de Compras de Material (aquisições para eventos) ----------
// Usado no BI de Infraestrutura para responder exatamente ao que a
// direção precisa de ver "noutro lugar": quanto se gastou, em que
// material, para qual evento — agregado por categoria e por evento, com a
// lista completa e enriquecida para consulta linha a linha.
export function calcularComprasMaterial(tenantData, filtros = {}) {
  let compras = tenantData.comprasMaterial || [];
  if (filtros.eventoId) compras = compras.filter((c) => c.eventoId === Number(filtros.eventoId));

  const enriquecidas = compras.map((c) => ({
    ...c,
    eventoNome: tenantData.eventos.find((e) => e.id === c.eventoId)?.nome || "Evento removido",
  }));

  const totalGasto = enriquecidas.reduce((s, c) => s + (Number(c.valorCompra) || 0), 0);

  const porCategoria = {};
  enriquecidas.forEach((c) => {
    porCategoria[c.categoria] = (porCategoria[c.categoria] || 0) + (Number(c.valorCompra) || 0);
  });

  return {
    totalGasto,
    totalCompras: enriquecidas.length,
    porCategoria: Object.entries(porCategoria).map(([categoria, valor]) => ({ categoria, valor })),
    compras: enriquecidas.sort((a, b) => new Date(b.dataCompra) - new Date(a.dataCompra)),
  };
}

// ---------- 4. BI de Inventário e Gestão de Danos ----------
export function calcularInventario(tenantData) {
  const catalogo = tenantData.recursosFerramentas || [];
  const alocados = [...(tenantData.eventoRecursosAlocados || []), ...(tenantData.checklistEventoRecursos || [])];

  const porRecurso = catalogo.map((r) => {
    const usos = alocados.filter((a) => a.recursoId === r.id);
    const pendentes = usos.filter((a) => a.statusSemaforo === "pendente" || a.statusSemaforo === "vermelho");
    const incidentes = usos.filter((a) => a.incidente).length;
    return {
      recursoId: r.id,
      nomeItem: r.nomeItem,
      categoria: r.categoria,
      stockDisponivel: r.stockDisponivel,
      vezesAlocado: usos.length,
      taxaOcupacaoPercentual: r.stockDisponivel ? Math.min(100, Math.round((usos.length / r.stockDisponivel) * 100)) : null,
      vezesPendente: pendentes.length,
      incidentes,
      indiceFiabilidade: usos.length ? Math.round(((usos.length - pendentes.length - incidentes) / usos.length) * 100) : null,
    };
  });

  const ociosos = porRecurso.filter((r) => r.vezesAlocado === 0);
  const maisProblematicos = [...porRecurso].filter((r) => r.vezesAlocado > 0).sort((a, b) => (a.indiceFiabilidade ?? 100) - (b.indiceFiabilidade ?? 100)).slice(0, 5);

  return { porRecurso, ociosos, maisProblematicos };
}

// ---------- 5. Gargalos do Cronograma ----------
export function calcularGargalos(tenantData) {
  const transfers = (tenantData.eventoMotoristasAlocacao || []).filter((m) => m.horaRecolha);
  const comAtraso = transfers.filter((m) => m.horaChegadaReal);
  const atrasosMin = comAtraso.map((m) => Math.round((new Date(m.horaChegadaReal) - new Date(m.horaRecolha)) / 60000));
  const mediaAtrasoMinutos = atrasosMin.length ? Math.round(atrasosMin.reduce((s, v) => s + v, 0) / atrasosMin.length) : 0;

  const eventos = tenantData.eventos || [];
  const eventosLentos = eventos
    .filter((e) => e.criadoEm && e.dataInicio)
    .map((e) => {
      const criado = new Date(e.criadoEm);
      const inicio = new Date(`${e.dataInicio}T00:00:00`);
      const diasPlaneamento = Math.round((inicio.getTime() - criado.getTime()) / 86400000);
      const checklist = (tenantData.checklistEventoRecursos || []).filter((c) => c.eventoId === e.id);
      const naoConcluidos = checklist.filter((c) => c.statusSemaforo !== "verde").length;
      return { eventoId: e.id, nome: e.nome, diasPlaneamento, itensChecklistPendentes: naoConcluidos, statusEvento: e.statusEvento };
    })
    .sort((a, b) => a.diasPlaneamento - b.diasPlaneamento);

  return {
    mediaAtrasoMinutosRecolha: mediaAtrasoMinutos,
    amostraTransfers: comAtraso.length,
    eventosPorAntecedenciaPlaneamento: eventosLentos,
    alertaAntecedenciaInsuficiente: eventosLentos.filter((e) => e.diasPlaneamento < 14 && e.itensChecklistPendentes > 0),
  };
}
