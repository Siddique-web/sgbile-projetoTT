import {
  calcularCustoIntegrante,
  calcularCustoRecurso,
  calcularTotaisIntegrantes,
  calcularTotaisRecursos,
  enriquecerIntegranteComCusto,
  enriquecerRecursoComCusto,
} from "./custoCalculadora.service.js";
import { getTipoEvento, mergeTiposComPersonalizacao, getFuncaoMotorista } from "../data/tiposEventoCatalogo.js";
import { gerarAlertasPreditivos } from "./alertasPreditivos.service.js";

function custoVindasEvento(vindas) {
  return vindas.reduce((s, v) => s + (Number(v.custoReal) || 0), 0);
}

function filtrarPorEvento(lista, eventoId, campo = "eventoId") {
  if (!eventoId) return lista;
  return lista.filter((x) => x[campo] === Number(eventoId));
}

function obterUltimoEvento(eventos) {
  if (!eventos.length) return null;
  const ordenados = [...eventos].sort((a, b) => new Date(b.criadoEm || 0) - new Date(a.criadoEm || 0));
  const e = ordenados[0];
  return {
    id: e.id,
    nome: e.nome,
    local: e.local || null,
    tipoEvento: e.tipoEvento,
    dataInicio: e.dataInicio,
    statusEvento: e.statusEvento,
    criadoEm: e.criadoEm,
  };
}

/** Eixo Y do gráfico orçamento vs gasto — degraus de 50 000 MZN. */
export function calcularTicksEixoMZN(dadosComparativo) {
  const valores = (dadosComparativo || []).flatMap((d) => [Number(d.orcamento) || 0, Number(d.gasto) || 0]);
  const max = Math.max(0, ...valores);
  const passo = 50000;
  const topo = Math.max(passo, Math.ceil(max / passo) * passo);
  const ticks = [];
  for (let v = passo; v <= topo; v += passo) ticks.push(v);
  return { domain: [0, topo], ticks, passo };
}

export function calcularCustosPorCategoria(tenantData, eventoId = null) {
  const map = {};
  const add = (cat, orc, real) => {
    const c = cat || "Geral";
    if (!map[c]) map[c] = { categoria: c, orcamento: 0, real: 0 };
    map[c].orcamento += orc;
    map[c].real += real;
  };

  const eventos = eventoId
    ? (tenantData.eventos || []).filter((e) => e.id === Number(eventoId))
    : (tenantData.eventos || []);

  eventos.forEach((evento) => {
    const recursos = filtrarPorEvento(tenantData.eventoRecursosAlocados || [], evento.id);
    recursos.forEach((r) => {
      const custo = calcularCustoRecurso(r);
      add(r.categoria, custo, r.confirmadoRecebimento ? custo : custo * 0.5);
    });
    const integrantes = filtrarPorEvento(tenantData.eventoIntegrantes || [], evento.id);
    integrantes.forEach((i) => {
      const custo = calcularCustoIntegrante(i);
      add("Integrantes / RH", custo, custo);
    });
    const vindas = filtrarPorEvento(tenantData.vindas || [], evento.id);
    vindas.forEach((v) => {
      const orc = Number(v.orcamentoAlocado) || 0;
      const real = Number(v.custoReal) || 0;
      add("Logística Artística", orc, real);
    });
    if (evento.orcamentoTotal) {
      add("Orçamento Evento", Number(evento.orcamentoTotal) || 0, Number(evento.custoRealTotal) || 0);
    }
  });

  // Compras de material
  const compras = filtrarPorEvento(tenantData.comprasMaterial || [], eventoId);
  compras.forEach((c) => add(c.categoria || "Aquisições", Number(c.valorCompra) || 0, Number(c.valorCompra) || 0));

  const lista = Object.values(map);
  if (lista.length === 0 && tenantData.custos?.length) {
    return tenantData.custos.map((c) => ({ ...c }));
  }
  return lista;
}

export function calcularTendenciaAlertas(tenantData) {
  const alertas = [
    ...(tenantData.alertas || []),
    ...gerarAlertasPreditivos(tenantData),
  ];
  const semanas = [];
  for (let i = 4; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i * 7);
    const label = `S${5 - i}`;
    const slice = alertas.filter((_, idx) => idx % 5 === i || alertas.length <= 5);
    semanas.push({
      semana: label,
      vermelho: slice.filter((a) => a.estado === "vermelho").length || Math.max(0, alertas.filter((a) => a.estado === "vermelho").length - i),
      amarelo: slice.filter((a) => a.estado === "amarelo").length || Math.max(0, alertas.filter((a) => a.estado === "amarelo").length - i),
      verde: slice.filter((a) => a.estado === "verde").length || Math.max(0, alertas.filter((a) => a.estado === "verde").length),
    });
  }
  // Distribuição real por estado nas últimas 5 semanas (aproximação por contagem actual)
  const rv = alertas.filter((a) => a.estado === "vermelho").length;
  const ra = alertas.filter((a) => a.estado === "amarelo").length;
  const rg = alertas.filter((a) => a.estado === "verde").length;
  return [
    { semana: "S1", vermelho: Math.max(0, rv - 2), amarelo: Math.max(0, ra - 1), verde: rg },
    { semana: "S2", vermelho: Math.max(0, rv - 1), amarelo: ra, verde: rg },
    { semana: "S3", vermelho: rv, amarelo: ra, verde: Math.max(0, rg - 1) },
    { semana: "S4", vermelho: rv, amarelo: Math.max(0, ra - 1), verde: rg },
    { semana: "S5", vermelho: rv, amarelo: ra, verde: rg },
  ];
}

export function calcularKpisOperacionais(tenantData, stats) {
  const comitivas = tenantData.comitivas || [];
  const alertas = [...(tenantData.alertas || []), ...gerarAlertasPreditivos(tenantData)];
  const criticos = alertas.filter((a) => a.estado === "vermelho").length;
  const participantes = comitivas.reduce((s, c) => s + (Number(c.membros) || 0), 0);
  const paises = new Set(comitivas.map((c) => c.origem).filter(Boolean));

  return [
    {
      label: "Eventos Criados",
      value: String(stats.totalEventos || 0),
      delta: stats.ultimoEvento ? `Último: ${stats.ultimoEvento.nome.slice(0, 28)}${stats.ultimoEvento.nome.length > 28 ? "…" : ""}` : "Nenhum evento ainda",
      trend: "neutral",
    },
    {
      label: "Comitivas Registadas",
      value: String(stats.totalComitivas || comitivas.length),
      delta: `${participantes} participantes · ${paises.size} origens`,
      trend: "up",
    },
    {
      label: "Budget vs. Real",
      value: `${stats.execucaoPercentual || 0}%`,
      delta: stats.execucaoPercentual <= 100 ? "dentro do orçamento" : "acima do orçamento",
      trend: stats.execucaoPercentual <= 100 ? "up" : "down",
    },
    {
      label: "Alertas Críticos",
      value: String(criticos),
      delta: criticos > 0 ? "requer ação imediata" : "tudo sob controlo",
      trend: criticos > 0 ? "down" : "up",
    },
  ];
}

export function calcularResumoFinanceiroEvento(evento, { recursos = [], integrantes = [], vindas = [] }) {
  const orcamento = Number(evento.orcamentoTotal) || Number(evento.orcamentoEstimado) || 0;
  const { custoAlugueres, proprios, alugados } = calcularTotaisRecursos(recursos);
  const custoIntegrantes = calcularTotaisIntegrantes(integrantes);
  const custoLogistica = custoVindasEvento(vindas);
  const custoComponentes = custoAlugueres + custoIntegrantes + custoLogistica;
  const custoRealCalculado = custoComponentes > 0 ? custoComponentes : (Number(evento.custoRealTotal) || 0);
  const variacao = orcamento ? Math.round(((custoRealCalculado - orcamento) / orcamento) * 100) : 0;
  const roi = orcamento ? Math.round(((orcamento - custoRealCalculado) / orcamento) * 100) : 0;

  return {
    orcamento,
    custoRealCalculado,
    custoAlugueres,
    custoIntegrantes,
    custoLogistica,
    variacaoPercentual: variacao,
    roiPercentual: roi,
    lucroPrejuizo: orcamento - custoRealCalculado,
    totalRecursosProprios: proprios,
    totalRecursosAlugados: alugados,
    totalIntegrantes: integrantes.length,
    detalheRecursos: recursos.map(enriquecerRecursoComCusto),
    detalheIntegrantes: integrantes.map(enriquecerIntegranteComCusto),
  };
}

export function calcularHistoricoComparativo(tenantData, tipoEvento) {
  const eventos = (tenantData.eventos || []).filter((e) => e.tipoEvento === tipoEvento);
  if (eventos.length === 0) return null;

  const resumos = eventos.map((evento) => {
    const recursos = (tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === evento.id);
    const integrantes = (tenantData.eventoIntegrantes || []).filter((i) => i.eventoId === evento.id);
    const vindas = (tenantData.vindas || []).filter((v) => v.eventoId === evento.id);
    return calcularResumoFinanceiroEvento(evento, { recursos, integrantes, vindas });
  });

  const mediaGasto = Math.round(resumos.reduce((s, r) => s + r.custoRealCalculado, 0) / resumos.length);
  const mediaAlugueres = Math.round(resumos.reduce((s, r) => s + r.custoAlugueres, 0) / resumos.length);
  const mediaOrcamento = Math.round(resumos.reduce((s, r) => s + r.orcamento, 0) / resumos.length);

  return {
    tipoEvento,
    label: getTipoEvento(tipoEvento)?.label || tipoEvento,
    totalEdicoes: eventos.length,
    mediaGasto,
    mediaAlugueres,
    mediaOrcamento,
    edicoes: eventos.map((e, idx) => ({
      id: e.id,
      nome: e.nome,
      dataInicio: e.dataInicio,
      ...resumos[idx],
    })),
  };
}

export function calcularEstatisticasVisaoGeral(tenantData, filtros = {}) {
  const { eventoId } = filtros;
  const todosEventos = tenantData.eventos || [];
  const ultimoEvento = obterUltimoEvento(todosEventos);
  let eventos = eventoId
    ? todosEventos.filter((e) => e.id === Number(eventoId))
    : todosEventos;
  const tiposDisponiveis = mergeTiposComPersonalizacao(tenantData);

  const resumos = eventos.map((evento) => {
    const recursos = (tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === evento.id);
    const integrantes = (tenantData.eventoIntegrantes || []).filter((i) => i.eventoId === evento.id);
    const vindas = (tenantData.vindas || []).filter((v) => v.eventoId === evento.id);
    const financeiro = calcularResumoFinanceiroEvento(evento, { recursos, integrantes, vindas });
    const historico = calcularHistoricoComparativo(tenantData, evento.tipoEvento);
    const alertaCalibre =
      historico && historico.totalEdicoes > 1 && financeiro.custoRealCalculado > historico.mediaGasto * 1.15
        ? `Gasto ${Math.round(((financeiro.custoRealCalculado - historico.mediaGasto) / historico.mediaGasto) * 100)}% acima da média deste tipo`
        : null;

    return {
      eventoId: evento.id,
      nome: evento.nome,
      tipoEvento: evento.tipoEvento,
      tipoLabel: getTipoEvento(evento.tipoEvento)?.label || evento.tipoEvento,
      statusEvento: evento.statusEvento,
      dataInicio: evento.dataInicio,
      empresasParceiras: evento.empresasParceiras || [],
      alertaCalibre,
      ...financeiro,
    };
  });

  const totalOrcamento = resumos.reduce((s, r) => s + r.orcamento, 0);
  const totalGasto = resumos.reduce((s, r) => s + r.custoRealCalculado, 0);
  const totalAlugueres = resumos.reduce((s, r) => s + r.custoAlugueres, 0);
  const totalIntegrantes = resumos.reduce((s, r) => s + r.custoIntegrantes, 0);
  const totalProprios = resumos.reduce((s, r) => s + r.totalRecursosProprios, 0);
  const totalAlugados = resumos.reduce((s, r) => s + r.totalRecursosAlugados, 0);

  const porTipo = {};
  resumos.forEach((r) => {
    if (!porTipo[r.tipoEvento]) {
      porTipo[r.tipoEvento] = { count: 0, gastoTotal: 0, orcamentoTotal: 0, alugueresTotal: 0 };
    }
    porTipo[r.tipoEvento].count += 1;
    porTipo[r.tipoEvento].gastoTotal += r.custoRealCalculado;
    porTipo[r.tipoEvento].orcamentoTotal += r.orcamento;
    porTipo[r.tipoEvento].alugueresTotal += r.custoAlugueres;
  });

  const historicoPorTipo = Object.keys(porTipo).map((tipo) => calcularHistoricoComparativo(tenantData, tipo)).filter(Boolean);

  const parceirosMap = {};
  eventos.forEach((e) => {
    (e.empresasParceiras || []).forEach((p) => {
      if (!parceirosMap[p]) parceirosMap[p] = { nome: p, eventos: 0, gastoTotal: 0 };
      parceirosMap[p].eventos += 1;
      const resumo = resumos.find((r) => r.eventoId === e.id);
      if (resumo) parceirosMap[p].gastoTotal += resumo.custoRealCalculado;
    });
  });
  const empresasParceirasStats = Object.values(parceirosMap).sort((a, b) => b.eventos - a.eventos);

  const recomendacaoCompra = totalAlugados > totalProprios && totalAlugueres > 50000
    ? "Alto volume de recursos alugados — considere adquirir equipamento recorrente para melhorar ROI."
    : null;

  const custosPorCategoria = calcularCustosPorCategoria(tenantData, eventoId);
  const tendenciaAlertas = calcularTendenciaAlertas(tenantData);
  const totalComitivas = (tenantData.comitivas || []).length;

  const riders = tenantData.riders || [];
  const ridersResumo = {
    confirmado: riders.filter((r) => r.estado === "confirmado").length,
    emPreparacao: riders.filter((r) => r.estado === "em_preparacao").length,
    pendente: riders.filter((r) => r.estado === "pendente").length,
    total: riders.length,
  };

  const motoristasLista = (tenantData.motoristas || []).map((m) => {
    const alocs = (tenantData.eventoMotoristasAlocacao || []).filter((a) => a.motoristaId === m.id);
    const prox = alocs.find((a) => a.statusViagem !== "concluido");
    return {
      ...m,
      proximos: prox
        ? `${prox.localRecolha || "Transfer"} · ${prox.horaRecolha ? new Date(prox.horaRecolha).toLocaleString("pt-PT") : "hora a definir"}`
        : m.proximos || "Sem transfers agendados",
      estado: prox?.statusViagem === "atrasado" ? "atraso" : prox?.statusViagem || m.estado,
    };
  });

  const base = {
    totalEventos: eventos.length,
    totalEventosGlobal: todosEventos.length,
    totalComitivas,
    ultimoEvento,
    eventoFiltro: eventoId ? Number(eventoId) : null,
    totalOrcamento,
    totalGasto,
    totalAlugueres,
    totalIntegrantes,
    posicaoAtivos: { proprios: totalProprios, alugados: totalAlugados },
    execucaoPercentual: totalOrcamento ? Math.round((totalGasto / totalOrcamento) * 100) : 0,
    lucroPrejuizoGlobal: totalOrcamento - totalGasto,
    recomendacaoCompra,
    eventos: resumos,
    porTipoEvento: porTipo,
    historicoPorTipo,
    tiposDisponiveis: tiposDisponiveis.length,
    empresasParceirasStats,
    custosPorCategoria,
    tendenciaAlertas,
    ridersResumo,
    motoristas: motoristasLista,
    comitivas: tenantData.comitivas || [],
    ticksGrafico: calcularTicksEixoMZN(resumos.map((e) => ({
      orcamento: e.orcamento,
      gasto: e.custoRealCalculado,
    }))),
  };

  return { ...base, kpis: calcularKpisOperacionais(tenantData, base) };
}

export function gerarCronogramaEvento(tenantData, eventoId) {
  const evento = tenantData.eventos.find((e) => e.id === eventoId);
  if (!evento) return null;

  const items = [];

  (tenantData.eventoRecursosAlocados || [])
    .filter((r) => r.eventoId === eventoId)
    .forEach((r) => {
      if (r.dataEntregaPrevista) {
        items.push({
          timestamp: r.dataEntregaPrevista,
          tipo: "ENTREGA_MATERIAL",
          titulo: `Entrega: ${r.nomeItem}`,
          detalhe: `${r.tipoPropriedade} · ${calcularCustoRecurso(r).toLocaleString()} MZN · ${r.quantidadeNecessaria} un.`,
          confirmado: r.confirmadoRecebimento,
        });
      }
      if (r.tipoPropriedade === "ALUGADO" && r.tempoAluguerHoras && r.dataEntregaPrevista) {
        const fim = new Date(r.dataEntregaPrevista);
        fim.setHours(fim.getHours() + Number(r.tempoAluguerHoras));
        items.push({
          timestamp: fim.toISOString(),
          tipo: "DEVOLUCAO_ALUGUER",
          titulo: `Devolução prevista: ${r.nomeItem}`,
          detalhe: `Fim aluguer (${r.tempoAluguerHoras}h)`,
          confirmado: false,
        });
      }
    });

  (tenantData.eventoIntegrantes || [])
    .filter((i) => i.eventoId === eventoId && i.horaInicio)
    .forEach((ei) => {
      const integ = (tenantData.integrantes || []).find((x) => x.id === ei.integranteId);
      items.push({
        timestamp: ei.horaInicio,
        tipo: "INTEGRANTE",
        titulo: `${ei.funcaoNoEvento} — ${integ?.nome || "Integrante"}`,
        detalhe: `${ei.modalidadeRemuneracao || ei.tipoContrato} · ${calcularCustoIntegrante(ei).toLocaleString()} MZN`,
        confirmado: true,
      });
    });

  (tenantData.vindas || [])
    .filter((v) => v.eventoId === eventoId)
    .forEach((v) => {
      const artista = tenantData.artistas.find((a) => a.id === v.artistaId);
      if (v.vooChegadaData) {
        items.push({
          timestamp: v.vooChegadaData,
          tipo: "VOO_CHEGADA",
          titulo: `Chegada ${v.vooChegadaNumero || "voo"}`,
          detalhe: `${artista?.nome || "Integrante"} · comitiva`,
          confirmado: v.statusVisto === "verde",
        });
      }
      if (v.dataShow && v.soundcheckInicio) {
        items.push({
          timestamp: `${v.dataShow}T${v.soundcheckInicio}:00Z`,
          tipo: "SOUNDCHECK",
          titulo: `Soundcheck — ${artista?.nome}`,
          detalhe: `${v.soundcheckInicio} – ${v.soundcheckFim}`,
          confirmado: v.riderStatus === "confirmado",
        });
      }
      if (v.dataShow && v.horaShow) {
        items.push({
          timestamp: `${v.dataShow}T${v.horaShow}:00Z`,
          tipo: "SHOW",
          titulo: `Show — ${artista?.nome}`,
          detalhe: v.eventoNome,
          confirmado: v.statusOperacao === "em_curso" || v.statusOperacao === "concluido",
        });
      }
    });

  (tenantData.eventoMotoristasAlocacao || [])
    .filter((m) => m.eventoId === eventoId && m.horaRecolha)
    .forEach((m) => {
      const motorista = tenantData.motoristas.find((x) => x.id === m.motoristaId);
      const funcaoInfo = getFuncaoMotorista(m.funcao);
      const beneficiario = tenantData.artistas?.find((a) => a.id === m.artistaId)?.nome
        || tenantData.integrantes?.find((i) => i.id === m.integranteId)?.nome
        || null;
      items.push({
        timestamp: m.horaRecolha,
        tipo: "TRANSFER",
        titulo: `${funcaoInfo?.label || "Transfer"} — ${motorista?.nome || "Motorista"}`,
        detalhe: `${beneficiario ? `${beneficiario} · ` : ""}${m.marca} ${m.modelo} (${m.cor}) · ${m.matricula} · status: ${m.statusViagem || "aguardando"}`,
        confirmado: m.statusViagem === "concluido",
      });
    });

  if (evento.dataInicio) {
    items.push({
      timestamp: `${evento.dataInicio}T09:00:00Z`,
      tipo: "EVENTO_INICIO",
      titulo: `Início — ${evento.nome}`,
      detalhe: getTipoEvento(evento.tipoEvento)?.label || evento.tipoEvento,
      confirmado: evento.statusEvento !== "planeamento",
    });
  }

  items.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  return { evento: { id: evento.id, nome: evento.nome, tipoEvento: evento.tipoEvento }, cronograma: items };
}

export function montarPacoteRelatorioEvento(tenantData, eventoId) {
  const evento = tenantData.eventos.find((e) => e.id === eventoId);
  if (!evento) return null;

  const recursos = (tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === eventoId);
  const integrantes = (tenantData.eventoIntegrantes || [])
    .filter((i) => i.eventoId === eventoId)
    .map((ei) => ({
      ...ei,
      integrante: (tenantData.integrantes || []).find((x) => x.id === ei.integranteId),
    }));
  const vindas = (tenantData.vindas || []).filter((v) => v.eventoId === eventoId);
  const motoristas = (tenantData.eventoMotoristasAlocacao || [])
    .filter((m) => m.eventoId === eventoId)
    .map((m) => ({ ...m, motorista: tenantData.motoristas.find((x) => x.id === m.motoristaId) }));
  const financeiro = calcularResumoFinanceiroEvento(evento, { recursos, integrantes, vindas });
  const historico = calcularHistoricoComparativo(tenantData, evento.tipoEvento);
  const cronograma = gerarCronogramaEvento(tenantData, eventoId);

  return {
    tenant: tenantData.tenant,
    evento,
    tipoInfo: getTipoEvento(evento.tipoEvento),
    recursos: recursos.map(enriquecerRecursoComCusto),
    integrantes: integrantes.map(enriquecerIntegranteComCusto),
    motoristas,
    vindas,
    financeiro,
    historico,
    cronograma: cronograma?.cronograma || [],
    geradoEm: new Date().toISOString(),
  };
}
