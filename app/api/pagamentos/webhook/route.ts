import { createHmac, timingSafeEqual } from "node:crypto";
import { conciliarPix, consultarOrder, mercadoPagoProducaoConfig, orderIdValido } from "@/lib/mercado-pago-producao";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const config = mercadoPagoProducaoConfig();
  if (!config) return new Response(null, { status: 404 });

  const id = new URL(request.url).searchParams.get("data.id");
  const requestId = request.headers.get("x-request-id");
  const assinatura = new Map(request.headers.get("x-signature")?.split(",").map((p) => {
    const [nome, valor] = p.trim().split("=");
    return [nome, valor] as const;
  }));
  const ts = assinatura.get("ts");
  const v1 = assinatura.get("v1");
  if (!orderIdValido(id) || !requestId || !ts || !/^\d{10,13}$/.test(ts) ||
      !v1 || !/^[\da-f]{64}$/i.test(v1)) return new Response(null, { status: 401 });

  const manifesto = `id:${id.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const esperado = createHmac("sha256", config.webhookSecret).update(manifesto).digest();
  if (!timingSafeEqual(esperado, Buffer.from(v1, "hex"))) return new Response(null, { status: 401 });

  try {
    const resposta = await consultarOrder(id, config.accessToken);
    if (!resposta.ok) return new Response(null, { status: 502 });
    const order = await resposta.json();
    if (typeof order?.id !== "string" || order.id.toLowerCase() !== id.toLowerCase()) {
      return new Response(null, { status: 502 });
    }
    await conciliarPix(order, createAdminClient(config.supabaseSecretKey));
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
