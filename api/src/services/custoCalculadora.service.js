/**
 * Cálculo unificado de custos — recursos alugados/próprios e integrantes.
 * Suporta orçamento por unidade, hora ou dia.
 */

export function calcularCustoRecurso(r) {
  if (r.tipoPropriedade !== "ALUGADO") return 0;

  const unit = Number(r.orcamentoUnitario ?? r.custoAluguer) || 0;
  const qty = Number(r.quantidadeNecessaria) || 1;
  const unidade = r.unidadeCobranca || "UNIDADE";

  if (unidade === "HORA") {
    const horas = Number(r.tempoAluguerHoras) || 1;
    return unit * qty * horas;
  }
  if (unidade === "DIA") {
    const dias = Number(r.tempoAluguerDias) || (r.tempoAluguerHoras ? Math.ceil(Number(r.tempoAluguerHoras) / 24) : 1);
    return unit * qty * dias;
  }
  return unit * qty;
}

export function calcularCustoIntegrante(i) {
  const modalidade = i.modalidadeRemuneracao || (i.tipoContrato === "FUNCIONARIO" ? "CACHEFIXO" : "CACHEFIXO");
  const valorUnit = Number(i.valorUnitario ?? i.valorAReceber) || 0;

  if (modalidade === "HORA") {
    return valorUnit * (Number(i.tempoHoras) || 1);
  }
  if (modalidade === "DIA") {
    return valorUnit * (Number(i.tempoDias) || 1);
  }
  if (modalidade === "ALUGADO") {
    const dias = Number(i.tempoDias) || 1;
    const horas = Number(i.tempoHoras) || 0;
    return horas > 0 ? valorUnit * horas : valorUnit * dias;
  }
  return valorUnit;
}

export function calcularTotaisRecursos(recursos) {
  let custoAlugueres = 0;
  let proprios = 0;
  let alugados = 0;
  recursos.forEach((r) => {
    if (r.tipoPropriedade === "ALUGADO") {
      alugados += 1;
      custoAlugueres += calcularCustoRecurso(r);
    } else {
      proprios += 1;
    }
  });
  return { custoAlugueres, proprios, alugados };
}

export function calcularTotaisIntegrantes(integrantes) {
  return integrantes.reduce((s, i) => s + calcularCustoIntegrante(i), 0);
}

export function enriquecerRecursoComCusto(r) {
  return { ...r, custoTotalCalculado: calcularCustoRecurso(r) };
}

export function enriquecerIntegranteComCusto(i) {
  return { ...i, custoTotalCalculado: calcularCustoIntegrante(i) };
}
