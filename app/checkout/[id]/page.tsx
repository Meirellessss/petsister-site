import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AreaHeader from "@/components/AreaHeader";
import { checkoutTesteConfig } from "@/lib/mercado-pago";
import { checkoutProducaoConfig } from "@/lib/mercado-pago-producao";
import { createClient } from "@/lib/supabase/server";
import Checkout from "./checkout";
import styles from "@/app/carrinho/carrinho.module.css";

export default async function CheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const config = checkoutTesteConfig();
  const producao = Boolean(checkoutProducaoConfig());
  if (!config && !producao) notFound();

  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: pedido } = await supabase.from("petsister_pedidos")
    .select("id,total,status,mp_ambiente,mp_order_id")
    .eq("id", id).eq("usuario_id", user.id).maybeSingle();
  if (!pedido || (pedido.mp_ambiente && pedido.mp_ambiente !== (producao ? "producao" : "teste")) ||
      pedido.mp_order_id?.startsWith("TEST-")) notFound();
  if (pedido.status === "pago") redirect("/pedidos");
  if (!["pendente", "aguardando_pagamento"].includes(pedido.status)) notFound();

  const total = Number(pedido.total);
  if (!Number.isFinite(total) || total <= 0) redirect("/carrinho");

  return (
    <>
      <AreaHeader />
      <main className={styles.page}>
        <header className={styles.ph}>
          <h1>Pagamento</h1>
          <p>Pedido #{id} · {total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
        </header>
        <section className={styles.card}>
          <div className={styles.cardHead}>{producao ? "Pagamento via Pix" : "Checkout de teste"}</div>
          <div className={styles.sumBody}>
            <Checkout id={id} total={total} publicKey={config?.publicKey} iniciado={Boolean(pedido.mp_order_id)} />
          </div>
        </section>
        <Link className={styles.btnBack} href="/carrinho">Voltar ao carrinho</Link>
      </main>
    </>
  );
}
