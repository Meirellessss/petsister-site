import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const ordersUrl = "https://api.mercadopago.com/v1/orders";
export const orderIdValido = (id: unknown): id is string =>
  typeof id === "string" && /^ORD[A-Z0-9]{1,80}$/i.test(id);

export function mercadoPagoProducaoConfig() {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  const webhookSecret = process.env.MP_WEBHOOK_SECRET;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
  if (process.env.VERCEL_ENV !== "production" ||
      !accessToken || !webhookSecret || !supabaseSecretKey ||
      accessToken === process.env.MP_TEST_ACCESS_TOKEN ||
      process.env.NEXT_PUBLIC_SUPABASE_URL === "https://mkkjgyumpjpukwrppxpi.supabase.co") return null;
  return { accessToken, webhookSecret, supabaseSecretKey };
}

export function checkoutProducaoConfig() {
  return process.env.PETSISTER_CHECKOUT_REAL === "true" ? mercadoPagoProducaoConfig() : null;
}

type Order = {
  id: string;
  external_reference: string;
  country_code: string;
  total_amount: string;
  total_paid_amount?: string;
  status: string;
  status_detail: string;
  transactions?: { payments?: {
    amount: string;
    paid_amount?: string;
    status: string;
    status_detail: string;
    payment_method?: { id?: string; qr_code?: string; qr_code_base64?: string };
  }[] };
};

export async function consultarOrder(id: string, token: string) {
  return fetch(`${ordersUrl}/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
}

export async function conciliarPix(order: Order, admin: ReturnType<typeof createAdminClient>) {
  const pagamentos = order.transactions?.payments;
  const pix = pagamentos?.[0];
  const total = Number(order.total_amount);
  if (!orderIdValido(order.id) || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(order.external_reference) ||
      order.country_code !== "BRA" || pagamentos?.length !== 1 ||
      pix?.payment_method?.id !== "pix" || !Number.isFinite(total) ||
      total <= 0 || Number(pix.amount) !== total) return null;

  const creditado = order.status === "processed" && order.status_detail === "accredited" &&
    pix.status === "processed" && pix.status_detail === "accredited";
  if (creditado && (Number(order.total_paid_amount) !== total || Number(pix.paid_amount) !== total)) return null;
  const encerrado = ["failed", "canceled", "expired"].includes(order.status);
  const { data, error } = await admin.rpc("petsister_conciliar_pagamento_producao", {
    p_referencia: order.external_reference, p_order_id: order.id, p_total: total,
    p_status: order.status, p_detalhe: order.status_detail, p_creditado: creditado, p_encerrado: encerrado,
  });
  if (error) throw error;

  return {
    status: data,
    ...(data === "pendente" && order.status === "action_required" ? {
      pix: pix.payment_method.qr_code, qr: pix.payment_method.qr_code_base64,
    } : {}),
  };
}
