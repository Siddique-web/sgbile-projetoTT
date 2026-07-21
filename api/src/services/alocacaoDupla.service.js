/**
 * Bloqueio de alocação dupla — intervalo mínimo de 4h entre eventos sobrepostos.
 */

const INTERVALO_MIN_MS = 4 * 60 * 60 * 1000;

function janelaEvento(evento) {
  const inicio = evento.dataInicio ? new Date(`${evento.dataInicio}T00:00:00`) : null;
  const fimDia = evento.dataFim || evento.dataInicio;
  const fim = fimDia ? new Date(`${fimDia}T23:59:59`) : null;
  if (!inicio || !fim || Number.isNaN(inicio.getTime())) return null;
  return { inicio, fim, eventoId: evento.id, nome: evento.nome };
}

function janelasSobrepoem(a, b) {
  if (!a || !b || a.eventoId === b.eventoId) return false;
  const gapAntes = b.inicio.getTime() - a.fim.getTime();
  const gapDepois = a.inicio.getTime() - b.fim.getTime();
  if (gapAntes >= 0 && gapAntes < INTERVALO_MIN_MS) return true;
  if (gapDepois >= 0 && gapDepois < INTERVALO_MIN_MS) return true;
  return a.inicio <= b.fim && b.inicio <= a.fim;
}

export function verificarConflitoEvento(tenantData, eventoId, { motoristaId, integranteId, recursoId, comitivaId } = {}) {
  const eventoAlvo = tenantData.eventos.find((e) => e.id === Number(eventoId));
  if (!eventoAlvo) return null;
  const janelaAlvo = janelaEvento(eventoAlvo);
  if (!janelaAlvo) return null;

  const conflitos = [];

  (tenantData.eventos || []).forEach((ev) => {
    if (ev.id === eventoAlvo.id) return;
    const janela = janelaEvento(ev);
    if (!janelasSobrepoem(janelaAlvo, janela)) return;

    if (motoristaId) {
      const dup = (tenantData.eventoMotoristasAlocacao || []).some(
        (m) => m.eventoId === ev.id && m.motoristaId === Number(motoristaId)
      );
      if (dup) {
        conflitos.push({
          tipo: "motorista",
          mensagem: `Motorista já alocado em "${ev.nome}" com menos de 4h de intervalo`,
          eventoConflito: ev.nome,
        });
      }
    }

    if (integranteId) {
      const dup = (tenantData.eventoIntegrantes || []).some(
        (i) => i.eventoId === ev.id && i.integranteId === Number(integranteId)
      );
      if (dup) {
        conflitos.push({
          tipo: "integrante",
          mensagem: `Integrante já associado a "${ev.nome}" com sobreposição de datas`,
          eventoConflito: ev.nome,
        });
      }
    }

    if (comitivaId) {
      const dup = (tenantData.eventoIntegrantes || []).some(
        (i) => i.eventoId === ev.id && i.comitivaId === Number(comitivaId)
      );
      if (dup) {
        conflitos.push({
          tipo: "comitiva",
          mensagem: `Comitiva já vinculada a "${ev.nome}" no mesmo período`,
          eventoConflito: ev.nome,
        });
      }
    }

    if (recursoId) {
      const dup = (tenantData.eventoRecursosAlocados || []).some(
        (r) => r.eventoId === ev.id && r.recursoId === Number(recursoId)
      );
      if (dup) {
        conflitos.push({
          tipo: "recurso",
          mensagem: `Equipamento já alocado em "${ev.nome}" com conflito de horário`,
          eventoConflito: ev.nome,
        });
      }
    }
  });

  return conflitos.length ? conflitos : null;
}
