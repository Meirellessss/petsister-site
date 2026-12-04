import { checkoutTesteConfig } from "@/lib/mercado-pago";
import { checkoutProducaoConfig, conciliarPix, consultarOrder, orderIdValido, ordersUrl } from "@/lib/mercado-pago-producao";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };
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
    payment_method?: {
      qr_code?: string;
      qr_code_base64?: string;
      digitable_line?: string;
    };
  }[] };
};

function erro(message: string, status: number) {
  return Response.json({ erro: message }, { status });
}

function pagamento(dados: Record<string, unknown>) {
  const email = "test_payer@example.com";
  if (dados.metodo === "pix") {
    return { payer: { email, first_name: "APRO" }, method: { id: "pix", type: "bank_transfer" } };
  }
  if (dados.metodo === "boleto") {
    return {
      payer: {
        email,
        first_name: "Comprador",
        last_name: "Teste",
        identification: { type: "CPF", number: "19119119100" },
        address: {
          street_name: "Rua de Teste", street_number: "100", zip_code: "20040002",
          neighborhood: "Centro", city: "Rio de Janeiro", state: "RJ",
        },
      },
      method: { id: "boleto", type: "ticket" },
    };
  }

  const { token, payment_method_id, installments, payer } = dados;
  const parcelas = Number(installments);
  if (
    dados.metodo !== "cartao" ||
    typeof token !== "string" || !/^[\w-]{8,256}$/.test(token) ||
    typeof payment_method_id !== "string" || !/^[a-z0-9_]{1,32}$/.test(payment_method_id) ||
    !Number.isInteger(parcelas) || parcelas < 1 || parcelas > 12
  ) return null;

  const identificacao = (payer as { identification?: { type?: unknown; number?: unknown } } | null)?.identification;
  if (identificacao?.type !== "CPF" || typeof identificacao.number !== "string" ||
      !/^\d{11}$/.test(identificacao.number)) return null;

  return {
    payer: { email, identification: { type: "CPF", number: identificacao.number } },
    method: { id: payment_method_id, type: "credit_card", token, installments: parcelas },
  };
}

async function processar(request: Request, context: Context) {
  const config = checkoutTesteConfig();
  const producao = checkoutProducaoConfig();
  if (!config && !producao) return erro("Checkout indisponível.", 404);

  const id = Number((await context.params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return erro("Pedido inválido.", 400);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return erro("Entre na sua conta para continuar.", 401);

  if (producao) return processarPixReal(request, id, user.id, user.email, producao);
  if (!config) return erro("Checkout indisponível.", 404);
  const admin = createAdminClient(config.supabaseSecretKey);
  const { data: pedido, error } = await admin.from("petsister_pedidos")
    .select("id,total,status,mp_ambiente,mp_order_id,mp_idempotency_key")
    .eq("id", id).eq("usuario_id", user.id).maybeSingle();
  if (error) throw error;
  if (!pedido) return erro("Pedido não encontrado.", 404);
  if (pedido.status === "pago") return Response.json({ status: "aprovado" });
  if (!["pendente", "aguardando_pagamento"].includes(pedido.status) ||
      pedido.mp_ambiente === "producao" || pedido.mp_order_id?.startsWith("TEST-")) {
    return erro("Este pedido está indisponível no checkout.", 409);
  }

  let orderId = pedido.mp_order_id;
  let chave = pedido.mp_idempotency_key;
  let total = Number(pedido.total);
  let body: string | undefined;

  if (!orderId) {
    const dados = await request.json().catch(() => null);
    if (dados?.consultar === true) return Response.json({ status: "novo" });
    const forma = dados && pagamento(dados);
    if (!forma) return erro("Confira os dados do pagamento de teste.", 400);

    const { data, error: preparoErro } = await admin.rpc("petsister_preparar_pagamento", {
      p_pedido_id: id,
      p_usuario_id: user.id,
    });
    if (preparoErro) return erro("Confira os itens e o estoque do carrinho.", 409);

    total = Number(data.total);
    chave = data.idempotency_key;
    orderId = data.mp_order_id;
    if (!Number.isFinite(total) || total <= 0 || !chave) throw new Error("Pedido inválido");
    if (Number(dados.total) !== total && !orderId) {
      return erro("O total mudou. Atualize a página para conferir o novo valor.", 409);
    }

    if (!orderId) {
      body = JSON.stringify({
        type: "online",
        processing_mode: "automatic",
        external_reference: chave,
        total_amount: total.toFixed(2),
        payer: forma.payer,
        transactions: { payments: [{ amount: total.toFixed(2), payment_method: forma.method }] },
      });
    }
  }

  if (orderId && !/^ORD[A-Z0-9]+$/i.test(orderId)) return erro("Identificador de pagamento inválido.", 409);

  const url = "https://api.mercadopago.com/v1/orders";
  const headers = {
    Authorization: `Bearer ${config.accessToken}`,
    "Content-Type": "application/json",
  };
  const consultar = (id: string) => fetch(`${url}/${id}`, {
    headers, cache: "no-store", signal: AbortSignal.timeout(12000),
  });

  let resposta: Response;
  if (orderId) {
    resposta = await consultar(orderId);
  } else {
    resposta = await fetch(url, {
      method: "POST",
      headers: { ...headers, "X-Idempotency-Key": chave },
      body,
      signal: AbortSignal.timeout(12000),
    });
  }
  if (!resposta.ok) {
    if (resposta.status === 409) return erro("Já existe uma tentativa para este pedido. Atualize a página e consulte o status.", 409);
    return erro(`O Mercado Pago não concluiu a solicitação de teste (HTTP ${resposta.status}).`, 502);
  }

  const order: Order = await resposta.json();
  const transacao = order.transactions?.payments?.[0];
  if (
    typeof order.id !== "string" || !/^ORD[A-Z0-9]+$/i.test(order.id) ||
    (orderId && order.id !== orderId) ||
    !chave || order.external_reference !== chave || order.country_code !== "BRA" ||
    order.transactions?.payments?.length !== 1 ||
    Number(order.total_amount) !== total || Number(transacao?.amount) !== total
  ) return erro("Os dados recebidos não correspondem ao pedido.", 502);

  const creditado = order.status === "processed" && order.status_detail === "accredited" &&
    transacao?.status === "processed" && transacao.status_detail === "accredited";
  if (creditado && (Number(order.total_paid_amount) !== total || Number(transacao.paid_amount) !== total)) {
    return erro("O valor aprovado pelo Mercado Pago não corresponde ao pedido.", 502);
  }
  const encerrado = ["failed", "canceled", "expired"].includes(order.status);
  const { data: salvo, error: atualizarErro } = await admin.from("petsister_pedidos")
    .update({
      mp_order_id: order.id,
      mp_status: order.status,
      mp_status_detail: order.status_detail,
      ...(creditado ? { status: "pago" } : encerrado ? { status: "cancelado" } : {}),
    })
    .eq("id", id).eq("usuario_id", user.id).eq("total", total)
    .eq("mp_idempotency_key", chave).eq("mp_ambiente", "teste")
    .eq("status", "aguardando_pagamento").eq("estoque_reservado", false)
    .or(`mp_order_id.is.null,mp_order_id.eq.${order.id}`)
    .select("id").maybeSingle();
  if (atualizarErro) throw atualizarErro;
  if (!salvo) {
    const { data: atual } = await admin.from("petsister_pedidos")
      .select("status,mp_order_id").eq("id", id).eq("usuario_id", user.id).maybeSingle();
    if (atual?.status === "pago" && atual.mp_order_id === order.id) {
      return Response.json({ status: "aprovado" });
    }
    return erro("O pedido mudou. Atualize a página para consultar o status.", 409);
  }

  const metodo = transacao?.payment_method;
  return Response.json({
    status: creditado ? "aprovado" : encerrado ? "encerrado" : "pendente",
    ...(order.status === "action_required" ? {
      pix: metodo?.qr_code,
      qr: metodo?.qr_code_base64,
      boleto: metodo?.digitable_line,
    } : {}),
  });
}

export async function POST(request: Request, context: Context) {
  try {
    return await processar(request, context);
  } catch {
    return erro("Falha ao consultar o pagamento. Tente novamente.", 502);
  }
}

async function processarPixReal(
  request: Request,
  id: number,
  usuarioId: string,
  email: string | undefined,
  config: NonNullable<ReturnType<typeof checkoutProducaoConfig>>,
) {
  const admin = createAdminClient(config.supabaseSecretKey);
  const { data: pedido, error } = await admin.from("petsister_pedidos")
    .select("status,mp_ambiente,mp_order_id,mp_idempotency_key")
    .eq("id", id).eq("usuario_id", usuarioId).maybeSingle();
  if (error) throw error;
  if (!pedido) return erro("Pedido não encontrado.", 404);
  if (pedido.mp_ambiente === "teste") return erro("Pedido indisponível.", 409);
  if (pedido.status === "pago") return Response.json({ status: "aprovado" });
  if (pedido.status === "cancelado") return Response.json({ status: "encerrado" });

  let orderId = pedido.mp_order_id;
  let referencia = pedido.mp_idempotency_key;
  let resposta: Response;
  if (orderIdValido(orderId)) {
    resposta = await consultarOrder(orderId, config.accessToken);
  } else {
    const dados = await request.json().catch(() => null);
    if (dados?.consultar === true) return Response.json({ status: "novo" });
    if (dados?.metodo !== "pix" || !email || typeof dados.total !== "number" ||
        !Number.isFinite(dados.total) || dados.total <= 0) return erro("Dados de pagamento inválidos.", 400);

    const { data: reserva, error: erroReserva } = await admin.rpc("petsister_reservar_pagamento_producao", {
      p_pedido_id: id, p_usuario_id: usuarioId, p_total: dados.total,
    });
    if (erroReserva) return erro("Confira o valor e o estoque do pedido antes de tentar novamente.", 409);
    referencia = reserva.idempotency_key;
    orderId = reserva.mp_order_id;
    if (orderIdValido(orderId)) {
      resposta = await consultarOrder(orderId, config.accessToken);
    } else {
      const valor = Number(reserva.total).toFixed(2);
      resposta = await fetch(ordersUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": referencia,
        },
        body: JSON.stringify({
          type: "online", processing_mode: "automatic",
          external_reference: referencia, total_amount: valor,
          payer: { email },
          transactions: { payments: [{
            amount: valor, expiration_time: "PT30M", payment_method: { id: "pix", type: "bank_transfer" },
          }] },
        }),
        signal: AbortSignal.timeout(12000),
      });
    }
  }

  if (!resposta.ok) return erro("O Mercado Pago não concluiu a solicitação. Tente novamente neste pedido.", 502);
  const order = await resposta.json();
  if (order?.external_reference !== referencia || (orderId && order?.id !== orderId)) {
    return erro("O pagamento não corresponde ao pedido.", 502);
  }
  const resultado = await conciliarPix(order, admin);
  if (!resultado || resultado.status === "ignorado") return erro("O pagamento não corresponde ao pedido.", 502);
  return Response.json(resultado);
}

