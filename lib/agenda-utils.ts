/** Regras compartilhadas para leitura e normalização da configuração da agenda. */

export const DIAS_PADRAO_AGENDA = ["1", "2", "3", "4", "5", "6", "0"] as const;

const INTERVALOS_AGENDA_VALIDOS = [10, 15, 20, 30, 60] as const;

export const SERVICOS_BANHO_TOSA: readonly string[] = [
  "Banho",
  "Tosa",
  "Banho e Tosa",
];

export const SERVICOS_VETERINARIO: readonly string[] = [
  "Consulta Veterinária",
  "Vacinação",
];

export function obterCategoriaServicoAgenda(
  servico: string
): "banho_tosa" | "veterinario" | "outro" {
  if (SERVICOS_BANHO_TOSA.includes(servico)) {
    return "banho_tosa";
  }

  if (SERVICOS_VETERINARIO.includes(servico)) {
    return "veterinario";
  }

  return "outro";
}

export function normalizarDiasAgenda(valor: unknown): string[] {
  if (!Array.isArray(valor)) {
    return [...DIAS_PADRAO_AGENDA];
  }

  const diasValidos = new Set<string>(DIAS_PADRAO_AGENDA);

  return [...new Set(
    valor.filter(
      (dia): dia is string =>
        typeof dia === "string" && diasValidos.has(dia)
    )
  )];
}

export function validarHoraAgenda(valor: unknown, padrao: string): string {
  return typeof valor === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor)
    ? valor
    : padrao;
}

export function minutosDaHoraAgenda(hora: string): number {
  const [horas, minutos] = hora.split(":").map(Number);
  return horas * 60 + minutos;
}

export function normalizarIntervaloAgenda(valor: unknown): number {
  const intervalo = Number(valor);
  return INTERVALOS_AGENDA_VALIDOS.includes(
    intervalo as (typeof INTERVALOS_AGENDA_VALIDOS)[number]
  )
    ? intervalo
    : 30;
}
/** Gera os horários entre abertura e fechamento, incluindo o fechamento quando alcançado pelo intervalo. */
export function gerarHorariosAgenda(
  abertura: string,
  fechamento: string,
  intervalo: number
): string[] {
  const formatoHora = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (
    !formatoHora.test(abertura) ||
    !formatoHora.test(fechamento) ||
    !Number.isInteger(intervalo) ||
    intervalo <= 0
  ) {
    return [];
  }

  const inicio = minutosDaHoraAgenda(abertura);
  const fim = minutosDaHoraAgenda(fechamento);

  if (fim <= inicio) {
    return [];
  }

  const horarios: string[] = [];

  for (let minutos = inicio; minutos <= fim; minutos += intervalo) {
    const hora = Math.floor(minutos / 60);
    const minuto = minutos % 60;
    horarios.push(
      `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`
    );
  }

  return horarios;
}

