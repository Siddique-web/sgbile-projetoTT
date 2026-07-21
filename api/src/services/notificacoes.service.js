import { sincronizarEstadosEventos } from "./eventoEstado.service.js";

const LIMITE_TAREFA_SEG = 259200; // 72 horas

function segundosAte(iso) {
  if (!iso) return Infinity;
  const alvo = new Date(iso);
  if (Number.isNaN(alvo.getTime())) return Infinity;
  return Math.floor((alvo.getTime() - Date.now()) / 1000);
}

function estadoRecebimento(r) {
  return r.confirmadoRecebimento ? "Recebido" : "Pendente";
}

export function gerarNotificacoes(tenantData) {
  sincronizarEstadosEventos(tenantData);
  const lista = [];
  const vistos = new Set();

  const push = (n) => {
    const chave = `${n.tipo}:${n.refId || n.titulo}`;
    if (vistos.has(chave)) return;
    vistos.add(chave);
    lista.push({ id: lista.length + 1, ...n, criadoEm: new Date().toISOString(), lida: false });
  };

  (tenantData.eventoRecursosAlocados || []).forEach((r) => {
    const ev = tenantData.eventos.find((e) => e.id === r.eventoId);
    if (!r.confirmadoRecebimento) {
      push({
        tipo: "material_pendente",
        severidade: "amarelo",
        refId: r.id,
        eventoId: r.eventoId,
        titulo: `Material pendente: ${r.nomeItem}`,
        mensagem: `${ev?.nome || "Evento"} — recebimento não confirmado (${estadoRecebimento(r)})`,
      });
    }
    if (r.dataEntregaPrevista) {
      const seg = segundosAte(r.dataEntregaPrevista);
      if (seg > 0 && seg <= LIMITE_TAREFA_SEG && !r.confirmadoRecebimento) {
        push({
          tipo: "prazo_material",
          severidade: "vermelho",
          refId: r.id,
          eventoId: r.eventoId,
          titulo: `Entrega em ${Math.ceil(seg / 3600)}h: ${r.nomeItem}`,
          mensagem: `Faltam ${seg}s para entrega prevista — ainda ${estadoRecebimento(r)}`,
        });
      }
    }
  });

  (tenantData.alertas || []).forEach((a) => {
    if (a.estado === "vermelho" || a.estado === "amarelo") {
      const seg = segundosAte(a.prazo ? `${a.prazo}T23:59:59` : null);
      push({
        tipo: "alerta",
        severidade: a.estado,
        refId: a.id,
        titulo: a.item,
        mensagem: `${a.tipo} · ${a.responsavel}${seg <= LIMITE_TAREFA_SEG && seg > 0 ? ` · ${seg}s restantes` : ""}`,
      });
    }
  });

  (tenantData.vindas || []).forEach((v) => {
    const artista = tenantData.artistas.find((a) => a.id === v.artistaId);
    const ext = artista?.nacionalidade && artista.nacionalidade !== "Moçambique";
    if (ext && v.statusOperacao !== "concluido") {
      const temTransfer = (tenantData.eventoMotoristasAlocacao || []).some(
        (m) => m.eventoId === v.eventoId
      );
      const temEnsaio = v.soundcheckInicio && v.saidaHotelEnsaio;
      if (!temTransfer || !temEnsaio) {
        push({
          tipo: "semaforo_amarelo",
          severidade: "amarelo",
          refId: v.id,
          eventoId: v.eventoId,
          titulo: `Alerta logístico: ${artista?.nome}`,
          mensagem: !temTransfer
            ? "Artista internacional confirmado — transporte hotel→ensaio não registado"
            : "Cronograma de ensaio incompleto para artista internacional",
        });
      }
    }
    if (v.dataShow) {
      const seg = segundosAte(`${v.dataShow}T${v.horaShow || "00:00"}:00`);
      if (seg > 0 && seg <= LIMITE_TAREFA_SEG && !v.artistaConfirmadoChegada) {
        push({
          tipo: "prazo_artista",
          severidade: "amarelo",
          refId: v.id,
          eventoId: v.eventoId,
          titulo: `Show em breve: ${artista?.nome}`,
          mensagem: `Chegada do artista ainda não confirmada (${seg}s até ao show)`,
        });
      }
    }
  });

  (tenantData.eventos || []).forEach((e) => {
    if (e.statusEvento === "em_curso") {
      push({
        tipo: "evento_ativo",
        severidade: "verde",
        refId: e.id,
        eventoId: e.id,
        titulo: `Evento em curso: ${e.nome}`,
        mensagem: `Estado automático · ${e.local || "local a definir"}`,
      });
    }
  });

  return lista.sort((a, b) => {
    const ordem = { vermelho: 0, amarelo: 1, verde: 2 };
    return (ordem[a.severidade] ?? 3) - (ordem[b.severidade] ?? 3);
  });
}
