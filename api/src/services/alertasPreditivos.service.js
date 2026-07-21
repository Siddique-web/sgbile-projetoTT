/**
 * Motor de Alertas Preditivos do SGBILE.
 *
 * Antecipa falhas logísticas e operacionais antes que afetem os eventos,
 * cruzando prazos, escalas e divergências de recebimento. As margens de
 * tempo (dias/segundos) são configuráveis por tenant em `tenantData.config`
 * (ver menu Configurações) — nunca fixas no código.
 *
 * Categorias (mapeiam para as secções pedidas no briefing de produto):
 *  1. prazo_critico       — Regra dos 3 dias (materiais / artistas estrangeiros)
 *  2. conflito_escala     — Smart Calendar: motoristas/viaturas e equipamentos
 *  3. operacao_tempo_real — atrasos de recolha e divergências de recebimento
 *  4. governacao          — edição única de clones e pendências de parceiros
 */

const SEG_POR_DIA = 86400;

function diasAte(dataISO) {
  if (!dataISO) return Infinity;
  const alvo = new Date(`${dataISO}T00:00:00`);
  if (Number.isNaN(alvo.getTime())) return Infinity;
  return (alvo.getTime() - Date.now()) / 1000 / SEG_POR_DIA;
}

function segundosAte(iso) {
  if (!iso) return Infinity;
  const alvo = new Date(iso);
  if (Number.isNaN(alvo.getTime())) return Infinity;
  return (alvo.getTime() - Date.now()) / 1000;
}

function getConfig(tenantData) {
  const cfg = tenantData.config || {};
  return {
    margemDiasMateriais: cfg.alertas?.margemDiasMateriais ?? 3,
    margemDiasArtista: cfg.alertas?.margemDiasArtista ?? 3,
    margemDiasParceiroFinanceiro: cfg.alertas?.margemDiasParceiroFinanceiro ?? 7,
    intervaloMinimoAlocacaoSegundos: cfg.guardrails?.intervaloMinimoAlocacaoSegundos ?? 14400,
  };
}

function janelaEvento(evento) {
  if (!evento?.dataInicio) return null;
  const inicio = new Date(`${evento.dataInicio}T00:00:00`);
  const fimDia = evento.dataFim || evento.dataInicio;
  const fim = new Date(`${fimDia}T23:59:59`);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) return null;
  return { inicio, fim };
}

function sobrepoemComIntervalo(a, b, intervaloMs) {
  if (!a || !b) return false;
  const gapAntes = b.inicio.getTime() - a.fim.getTime();
  const gapDepois = a.inicio.getTime() - b.fim.getTime();
  if (gapAntes >= 0 && gapAntes < intervaloMs) return true;
  if (gapDepois >= 0 && gapDepois < intervaloMs) return true;
  return a.inicio <= b.fim && b.inicio <= a.fim;
}

let _seq = 900000; // espaço de IDs alto para nunca colidir com alertas manuais
function novoId() {
  _seq += 1;
  return _seq;
}

export function gerarAlertasPreditivos(tenantData) {
  const cfg = getConfig(tenantData);
  const alertas = [];
  const push = (a) => alertas.push({ id: novoId(), origem: "preditivo", estado: "vermelho", criadoEm: new Date().toISOString(), ...a });

  const eventos = tenantData.eventos || [];
  const nacionalidadeLocal = tenantData.tenant?.cidade?.split(",").pop()?.trim() || "Moçambique";

  // ---------- 1. Prazos críticos (Regra dos N dias) ----------
  eventos.forEach((evento) => {
    const dias = diasAte(evento.dataInicio);
    if (dias < 0 || dias > cfg.margemDiasMateriais) return;

    // 1a. Insumos/materiais pendentes
    const pendentes = [
      ...(tenantData.checklistEventoRecursos || []).filter((c) => c.eventoId === evento.id && c.statusSemaforo !== "verde"),
      ...(tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === evento.id && !r.confirmadoRecebimento),
    ];
    if (pendentes.length > 0) {
      const nomes = pendentes.slice(0, 3).map((p) => p.nomeItem || tenantData.recursosFerramentas?.find((r) => r.id === p.recursoId)?.nomeItem).filter(Boolean);
      push({
        categoria: "prazo_critico",
        tipo: "Insumos Pendentes",
        eventoId: evento.id,
        refId: pendentes[0]?.id,
        acaoResolver: "confirmar_recebimento",
        estado: dias <= 1 ? "vermelho" : "amarelo",
        item: `Materiais críticos pendentes — ${evento.nome}`,
        mensagem: `Aviso: O evento "${evento.nome}" inicia em ${Math.max(0, Math.ceil(dias))} dia(s) e existem materiais críticos (ex: ${nomes.join(", ") || "diversos"}) ainda com o estado Pendente de confirmação.`,
        prazo: evento.dataInicio,
      });
    }

    // 1b. Logística de artistas estrangeiros
    (tenantData.vindas || []).filter((v) => v.eventoId === evento.id).forEach((v) => {
      const artista = tenantData.artistas?.find((a) => a.id === v.artistaId);
      const estrangeiro = artista?.nacionalidade && artista.nacionalidade !== nacionalidadeLocal;
      if (!estrangeiro) return;
      const faltaVoo = !v.vooChegadaNumero || !v.vooChegadaData;
      const faltaVisto = v.statusVisto !== "verde";
      if (faltaVoo || faltaVisto) {
        push({
          categoria: "prazo_critico",
          tipo: "Logística de Artistas Estrangeiros",
          eventoId: evento.id,
          refId: v.id,
          acaoResolver: faltaVisto ? "validar_visto" : "confirmar_chegada",
          estado: dias <= 1 ? "vermelho" : "amarelo",
          item: `Documentação pendente — ${artista.nome}`,
          mensagem: `Urgente: Faltam ${Math.max(0, Math.ceil(dias))} dia(s) para a chegada do Artista ${artista.nome} (${artista.nacionalidade}) e os dados de ${[faltaVisto ? "Visto" : null, faltaVoo ? "Voo" : null].filter(Boolean).join(" / ")} ainda não foram validados no sistema.`,
          prazo: evento.dataInicio,
        });
      }
    });
  });

  // ---------- 2. Conflitos de escala e alocação (Smart Calendar) ----------
  const intervaloMs = cfg.intervaloMinimoAlocacaoSegundos * 1000;
  for (let i = 0; i < eventos.length; i++) {
    for (let j = i + 1; j < eventos.length; j++) {
      const ja = janelaEvento(eventos[i]);
      const jb = janelaEvento(eventos[j]);
      if (!sobrepoemComIntervalo(ja, jb, intervaloMs)) continue;

      // 2a. Motoristas/viaturas duplicados entre os dois eventos
      const motA = (tenantData.eventoMotoristasAlocacao || []).filter((m) => m.eventoId === eventos[i].id);
      const motB = (tenantData.eventoMotoristasAlocacao || []).filter((m) => m.eventoId === eventos[j].id);
      motA.forEach((ma) => {
        const dup = motB.find((mb) => mb.motoristaId === ma.motoristaId);
        if (dup) {
          const motorista = tenantData.motoristas?.find((m) => m.id === ma.motoristaId);
          push({
            categoria: "conflito_escala",
            tipo: "Sobreposição de Motoristas/Viaturas",
            eventoId: eventos[i].id,
            estado: "vermelho",
            item: `Conflito de escala — ${motorista?.nome || "Motorista"}`,
            mensagem: `Erro de Escala: O Motorista ${motorista?.nome || ""} foi alocado para duas rotas simultâneas ("${eventos[i].nome}" e "${eventos[j].nome}") ou com intervalo inferior a ${cfg.intervaloMinimoAlocacaoSegundos / 3600}h entre os hotéis e os recintos.`,
          });
        }
      });

      // 2b. Equipamento duplicado entre os dois eventos
      const recA = (tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === eventos[i].id && r.recursoId);
      const recB = (tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === eventos[j].id && r.recursoId);
      recA.forEach((ra) => {
        const dup = recB.find((rb) => rb.recursoId === ra.recursoId);
        if (dup) {
          push({
            categoria: "conflito_escala",
            tipo: "Duplicação de Equipamento",
            eventoId: eventos[i].id,
            estado: "vermelho",
            item: `Conflito de stock — ${ra.nomeItem}`,
            mensagem: `Conflito de Stock: O item "${ra.nomeItem}" foi alocado para dois eventos ("${eventos[i].nome}" e "${eventos[j].nome}") que ocorrem no mesmo período em locais diferentes.`,
          });
        }
      });
    }
  }

  // ---------- 3. Operação e comitivas em tempo real ----------
  (tenantData.eventoMotoristasAlocacao || []).forEach((m) => {
    if (!m.horaRecolha) return;
    const seg = segundosAte(m.horaRecolha);
    if (seg < 0 && m.statusViagem !== "concluido" && m.statusViagem !== "em_rota") {
      const motorista = tenantData.motoristas?.find((x) => x.id === m.motoristaId);
      const beneficiario = tenantData.artistas?.find((a) => a.id === m.artistaId)?.nome
        || tenantData.integrantes?.find((i) => i.id === m.integranteId)?.nome
        || "participante alocado";
      const evento = eventos.find((e) => e.id === m.eventoId);
      push({
        categoria: "operacao_tempo_real",
        tipo: "Atraso na Recolha do Hotel",
        eventoId: m.eventoId,
        refId: m.id,
        acaoResolver: "iniciar_viagem",
        estado: "vermelho",
        item: `Recolha em atraso — ${motorista?.nome || "Motorista"}`,
        mensagem: `Alerta de Tráfego: O motorista ${motorista?.nome || ""} deveria estar em ${m.localRecolha || "local de recolha"} às ${new Date(m.horaRecolha).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })} para buscar ${beneficiario}, mas o status da viagem ainda não foi iniciado. (${evento?.nome || ""})`,
      });
    }
  });

  [...(tenantData.eventoRecursosAlocados || []), ...(tenantData.checklistEventoRecursos || [])].forEach((r) => {
    const necessaria = Number(r.quantidadeNecessaria) || 0;
    const entregue = Number(r.quantidadeEntregue) || 0;
    if (necessaria > 0 && entregue > 0 && entregue < necessaria) {
      const evento = eventos.find((e) => e.id === r.eventoId);
      const nomeItem = r.nomeItem || tenantData.recursosFerramentas?.find((res) => res.id === r.recursoId)?.nomeItem || "Item";
      push({
        categoria: "operacao_tempo_real",
        tipo: "Incompatibilidade no Recebimento de Materiais",
        eventoId: r.eventoId,
        refId: r.id,
        acaoResolver: "confirmar_recebimento",
        estado: "amarelo",
        item: `Divergência de receção — ${nomeItem}`,
        mensagem: `Divergência: Foram enviados ${necessaria} ${nomeItem} para o evento "${evento?.nome || ""}", mas o responsável local acabou de confirmar o recebimento de apenas ${entregue} (${necessaria - entregue} Pendentes/Em falta).`,
      });
    }
  });

  // ---------- 4. Governação e parcerias (Co-Branding) ----------
  eventos.filter((e) => e.clonadoDe != null && (e.edicoesRestantes ?? 1) >= 0).forEach((e) => {
    push({
      categoria: "governacao",
      tipo: "Aviso de Edição Única",
      eventoId: e.id,
      estado: "amarelo",
      item: `Histórico protegido — ${e.nome}`,
      mensagem: `Aviso de Histórico: Este é um evento duplicado ("${e.nome}"). Resta${(e.edicoesRestantes ?? 1) === 1 ? "" : "m"} apenas ${e.edicoesRestantes ?? 1} alteração(ões) estrutural(is) permitida(s) para salvaguardar a integridade dos dados.`,
    });
  });

  (tenantData.eventoParceiros || []).forEach((p) => {
    if (p.relatorioSubmetido) return;
    const evento = eventos.find((e) => e.id === p.eventoId);
    if (!evento) return;
    const dias = diasAte(evento.dataInicio);
    if (dias >= 0 && dias <= cfg.margemDiasParceiroFinanceiro) {
      push({
        categoria: "governacao",
        tipo: "Pendências Financeiras do Parceiro",
        eventoId: p.eventoId,
        refId: p.id,
        acaoResolver: "submeter_relatorio_parceiro",
        estado: dias <= 2 ? "vermelho" : "amarelo",
        item: `Relatório de despesas pendente — ${p.empresaParceira}`,
        mensagem: `Consórcio: A empresa parceira ${p.empresaParceira} ainda não submeteu o relatório de despesas/materiais que competem à sua quota-parte do evento "${evento.nome}", agendado para dentro de ${Math.max(0, Math.ceil(dias))} dia(s).`,
      });
    }
  });

  return alertas.sort((a, b) => {
    const ordem = { vermelho: 0, amarelo: 1, verde: 2 };
    return (ordem[a.estado] ?? 3) - (ordem[b.estado] ?? 3);
  });
}
