/**
 * Transições automáticas de estado dos eventos:
 * - planeamento → em_curso: 7200s (2h) antes do início do dia programado
 * - em_curso → concluido: às 00:00 do dia seguinte ao fim (ou ao início se não houver fim)
 */

const MS_7200 = 7200 * 1000;

function inicioDia(isoDate) {
  if (!isoDate) return null;
  const d = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function diaSeguinteMeiaNoite(isoDate) {
  const d = inicioDia(isoDate);
  if (!d) return null;
  d.setDate(d.getDate() + 1);
  return d;
}

export function calcularEstadoEvento(evento, now = new Date()) {
  const fimRef = evento.dataFim || evento.dataInicio;
  const inicioRef = evento.dataInicio;

  if (!inicioRef) return evento.statusEvento || "planeamento";

  const limiteConcluido = diaSeguinteMeiaNoite(fimRef || inicioRef);
  if (limiteConcluido && now >= limiteConcluido) return "concluido";

  const inicioDiaEvento = inicioDia(inicioRef);
  if (inicioDiaEvento && now >= new Date(inicioDiaEvento.getTime() - MS_7200)) return "em_curso";

  return "planeamento";
}

export function sincronizarEstadosEventos(tenantData) {
  const now = new Date();
  let alterados = 0;
  (tenantData.eventos || []).forEach((evento) => {
    const novo = calcularEstadoEvento(evento, now);
    if (evento.statusEvento !== novo) {
      evento.statusEvento = novo;
      alterados += 1;
    }
  });
  return alterados;
}
