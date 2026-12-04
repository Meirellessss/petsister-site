
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { PortePet } from "@/lib/types";
import {
  gerarHorariosAgenda,
  minutosDaHoraAgenda,
  normalizarDiasAgenda,
  normalizarIntervaloAgenda,
  obterCategoriaServicoAgenda,
  validarHoraAgenda,
} from "@/lib/agenda-utils";

const PORTES: PortePet[] = [
  "Pequeno",
  "Medio",
  "Grande",
];

type ConfiguracaoAgenda = {
  abertura: string;
  fechamento: string;
  intervalo: number;
  diasBanhoTosa: string[];
  diasVeterinario: string[];
};

function obterDiaSemana(data: string) {
  const [ano, mes, dia] = data.split("-").map(Number);

  return String(
    new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()
  );
}

function dataValida(data: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return false;
  }

  const [ano, mes, dia] = data.split("-").map(Number);
  const dataTeste = new Date(Date.UTC(ano, mes - 1, dia));

  return (
    dataTeste.getUTCFullYear() === ano &&
    dataTeste.getUTCMonth() === mes - 1 &&
    dataTeste.getUTCDate() === dia
  );
}


function horarioLocalParaISO(
  data: string,
  hora: string,
  segundos = "00"
): string | null {
  const instante = new Date(
    `${data}T${hora}:${segundos}-03:00`
  );

  if (Number.isNaN(instante.getTime())) {
    return null;
  }

  return instante.toISOString();
}



async function carregarConfiguracaoAgenda() {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "petsister_agenda_config_publica"
  );

  const registro = (
    error ? undefined : data?.[0]
  ) as unknown as Record<string, unknown> | undefined;

  if (!registro) {
    return {
      supabase,
      erro: "Não foi possível carregar a configuração da agenda.",
      configuracao: null,
    };
  }

  const abertura = validarHoraAgenda(
    registro.hora_abertura,
    "08:00"
  );

  const fechamento = validarHoraAgenda(
    registro.hora_fechamento,
    "18:00"
  );

  const intervalo = normalizarIntervaloAgenda(
    registro.intervalo_agendamentos_minutos
  );

  if (
    minutosDaHoraAgenda(fechamento) <= minutosDaHoraAgenda(abertura) ||
    (minutosDaHoraAgenda(fechamento) - minutosDaHoraAgenda(abertura)) %
      intervalo !== 0
  ) {
    return {
      supabase,
      erro: "A configuração de horários da agenda é inválida.",
      configuracao: null,
    };
  }

  return {
    supabase,
    erro: null,
    configuracao: {
      abertura,
      fechamento,
      intervalo,
      diasBanhoTosa: normalizarDiasAgenda(registro.dias_banho_tosa),
      diasVeterinario: normalizarDiasAgenda(registro.dias_veterinario),
    } satisfies ConfiguracaoAgenda,
  };
}

function horarioAtualSaoPaulo() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const valor = (tipo: string) =>
    partes.find((p) => p.type === tipo)?.value ?? "";

  return (
    `${valor("year")}-${valor("month")}-${valor("day")}T` +
    `${valor("hour")}:${valor("minute")}`
  );
}

export async function obterHorariosOcupados(
  data: string,
  categoria: "banho_tosa" | "veterinario"
): Promise<string[]> {
  if (!dataValida(data)) {
    return [];
  }

  const { supabase, configuracao } =
    await carregarConfiguracaoAgenda();

  if (!configuracao) {
    return [];
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const diasAtivos =
    categoria === "banho_tosa"
      ? configuracao.diasBanhoTosa
      : configuracao.diasVeterinario;

  if (!diasAtivos.includes(obterDiaSemana(data))) {
    return [];
  }

  const inicio = horarioLocalParaISO(
  data,
  configuracao.abertura,
  "00"
);

const fim = horarioLocalParaISO(
  data,
  configuracao.fechamento,
  "59.999"
);

if (!inicio || !fim) {
  return [];
}

  const { data: registros, error } = await supabase
    .from("petsister_agendamentos")
    .select("data_hora, servico, status")
    .gte("data_hora", inicio)
    .lte("data_hora", fim);

  if (error || !registros) {
    return [];
  }

  const horariosValidos = gerarHorariosAgenda(
    configuracao.abertura,
    configuracao.fechamento,
    configuracao.intervalo
  );

  return registros
    .filter((registro) => {
      if (registro.status === "cancelado") {
        return false;
      }

      return (
        obterCategoriaServicoAgenda(registro.servico) === categoria
      );
    })
    .map((registro) =>
  new Date(registro.data_hora).toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
)
    .filter((horario) => horariosValidos.includes(horario));
}

export async function criarAgendamento(
  _prev:
    | {
        erro?: string;
        sucesso?: boolean;
      }
    | undefined,
  formData: FormData
): Promise<{
  erro?: string;
  sucesso?: boolean;
}> {
  const {
    supabase,
    configuracao,
    erro: erroConfiguracao,
  } = await carregarConfiguracaoAgenda();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      erro: "Sua sessão expirou. Entre novamente na sua conta.",
    };
  }

  if (!configuracao) {
    return {
      erro: erroConfiguracao ?? "Agenda indisponível no momento.",
    };
  }

  const servico = String(formData.get("servico") ?? "").trim();
  const dataHora = String(formData.get("data_hora") ?? "").trim();
  const petNome = String(formData.get("pet_nome") ?? "").trim();
  const petRaca = String(formData.get("pet_raca") ?? "").trim();
  const observacoes = String(formData.get("observacoes") ?? "").trim();

  const petPorteRaw = String(formData.get("pet_porte") ?? "").trim();

  const petPorte: PortePet = PORTES.includes(petPorteRaw as PortePet)
    ? (petPorteRaw as PortePet)
    : "Medio";

  if (!servico || !dataHora) {
    return {
      erro: "Preencha o serviço e escolha um horário.",
    };
  }

  const [data, horario] = dataHora.split("T");

  if (
    !data ||
    !horario ||
    !dataValida(data) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario)
  ) {
    return {
      erro: "Data ou horário inválido.",
    };
  }

  const categoria = obterCategoriaServicoAgenda(servico);

  if (categoria === "outro") {
    return {
      erro: "Serviço inválido.",
    };
  }

  const diasAtivos =
    categoria === "banho_tosa"
      ? configuracao.diasBanhoTosa
      : configuracao.diasVeterinario;

  if (!diasAtivos.includes(obterDiaSemana(data))) {
    return {
      erro: "Esse serviço não funciona nesse dia. Escolha outro.",
    };
  }

  const horariosValidos = gerarHorariosAgenda(
    configuracao.abertura,
    configuracao.fechamento,
    configuracao.intervalo
  );

  if (!horariosValidos.includes(horario)) {
    return {
      erro: "Esse horário não está disponível na agenda.",
    };
  }

  if (`${data}T${horario}` <= horarioAtualSaoPaulo()) {
    return {
      erro: "Esse horário já passou. Escolha outra data ou horário.",
    };
  }

  const dataHoraISO = horarioLocalParaISO(data, horario, "00");

if (!dataHoraISO) {
  return {
    erro: "Não foi possível interpretar a data e o horário escolhidos.",
  };
}
  
 const inicio = horarioLocalParaISO(data, horario, "00");
const fim = horarioLocalParaISO(data, horario, "59.999");

if (!inicio || !fim) {
  return {
    erro: "Não foi possível validar o horário escolhido.",
  };
}

  const { data: existentes, error: consultaError } =
    await supabase
      .from("petsister_agendamentos")
      .select("data_hora, servico, status")
      .gte("data_hora", inicio)
      .lte("data_hora", fim);

  if (consultaError) {
    return {
      erro: `Erro ao verificar o horário: ${consultaError.message}`,
    };
  }

  const horarioOcupado = (existentes ?? []).some((registro) => {
    if (registro.status === "cancelado") {
      return false;
    }

    return obterCategoriaServicoAgenda(registro.servico) === categoria;
  });

  if (horarioOcupado) {
    return {
      erro: "Esse horário já está ocupado. Escolha outro.",
    };
  }

  const { error: insertError } = await supabase
    .from("petsister_agendamentos")
    .insert({
      usuario_id: user.id,
      servico,
      pet_nome: petNome || null,
      pet_raca: petRaca || null,
      pet_porte: petPorte,
      data_hora: dataHoraISO,
      status: "agendado",
      observacoes: observacoes || null,
    });

  
if (insertError) {
  if (insertError.code === "23505") {
    return {
      erro:
        "Esse horário acabou de ser reservado por outra pessoa. Escolha outro horário disponível.",
    };
  }

  return {
    erro:
      "Não foi possível concluir o agendamento. Tente novamente ou entre em contato com a PetSister.",
  };
}

  revalidatePath("/agendamentos");
  revalidatePath("/admin/agendamentos");

  return {
    sucesso: true,
  };
}
