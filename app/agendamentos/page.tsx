
import AreaHeader from "@/components/AreaHeader";
import type { ConfiguracaoAgendaPublica } from "@/lib/types";
import { createClient } from "@/lib/supabase/server";
import { getMeusAgendamentos, getUsuarioAtual } from "@/lib/queries";
import AgendamentoForm from "./agendamento-form";
import Icon from "@/components/Icon";
import { BADGE_STATUS_AGENDAMENTO as badgeStyle } from "@/lib/status-ui";
import styles from "./agendamentos.module.css";
import {
  normalizarDiasAgenda,
  normalizarIntervaloAgenda,
  validarHoraAgenda,
} from "@/lib/agenda-utils";

const ICONES: Record<string, string> = {
  Banho: "banho",
  Tosa: "tosa",
  "Banho e Tosa": "banho",
  "Consulta Veterinária": "veterinario",
  Vacinação: "vacina",
  Adestramento: "adestramento",
};

export default async function AgendamentosPage() {
  const usuario = await getUsuarioAtual();

  if (!usuario) return null;

  const supabase = await createClient();

  const [
    agendamentos,
    resultadoAgenda,
  ] = await Promise.all([
    getMeusAgendamentos(usuario.id),
    supabase.rpc("petsister_agenda_config_publica"),
  ]);

  const registro = (
    resultadoAgenda.error ? undefined : resultadoAgenda.data?.[0]
  ) as ConfiguracaoAgendaPublica | undefined;

  const configuracao = {
    horaAbertura: validarHoraAgenda(registro?.hora_abertura, "08:00"),
    horaFechamento: validarHoraAgenda(registro?.hora_fechamento, "18:00"),
    intervaloMinutos: normalizarIntervaloAgenda(
      registro?.intervalo_agendamentos_minutos
    ),
    diasBanhoTosa: normalizarDiasAgenda(registro?.dias_banho_tosa),
    diasVeterinario: normalizarDiasAgenda(registro?.dias_veterinario),
  };

  return (
    <div>
      <AreaHeader />

      <div className={styles.page}>
        <div className={styles.ph}>
          <h1>Agendamentos</h1>
          <p>Marque banho, tosa, consulta e muito mais para o seu pet.</p>
        </div>

        <div className={styles.grid}>
          <div className={styles.card}>
            <div className={styles.cardHead}>Novo agendamento</div>

            <AgendamentoForm configuracao={configuracao} />
          </div>

          <div className={styles.card}>
            <div className={styles.cardHead}>Meus agendamentos</div>

            {agendamentos.length === 0 ? (
              <div className={styles.empty}>
                Nenhum agendamento ainda.
              </div>
            ) : (
              agendamentos.map((a) => (
                <div className={styles.agItem} key={a.id}>
                  <div className={styles.agIcon}>
                    <Icon name={ICONES[a.servico] ?? "agendar"} size={20} />
                  </div>

                  <div className={styles.agInfo}>
                    <strong>
                      {a.servico}
                      {a.pet_nome ? ` — ${a.pet_nome}` : ""}
                    </strong>

                    <span>
                      {new Date(a.data_hora).toLocaleDateString("pt-BR")} às{" "}
                      {new Date(a.data_hora).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {a.pet_raca ? ` · ${a.pet_raca}` : ""}
                    </span>
                  </div>

                  <span
                    className={styles.badge}
                    style={badgeStyle[a.status]}
                  >
                    {a.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
