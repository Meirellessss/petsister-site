/** Cores compartilhadas para os estados de pedidos e agendamentos. */
type EstiloBadge = { background: string; color: string };

export const BADGE_STATUS_PEDIDO: Record<string, EstiloBadge> = {
  pendente: { background: "#fff7ed", color: "#c2410c" },
  pago: { background: "#f0fdf4", color: "#166534" },
  cancelado: { background: "#fef2f2", color: "#991b1b" },
};

export const BADGE_STATUS_AGENDAMENTO: Record<string, EstiloBadge> = {
  agendado: { background: "#fff7ed", color: "#c2410c" },
  concluido: { background: "#f0fdf4", color: "#166534" },
  cancelado: { background: "#fef2f2", color: "#991b1b" },
};
