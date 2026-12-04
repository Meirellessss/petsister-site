"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import styles from "@/app/carrinho/carrinho.module.css";

type Metodo = "cartao" | "pix" | "boleto";
type Resultado = { status: "novo" | "aprovado" | "pendente" | "encerrado"; pix?: string; qr?: string; boleto?: string };
type MercadoPago = new (key: string, options: { locale: string }) => {
  bricks(): {
    create(
      name: "cardPayment",
      container: string,
      settings: {
        initialization: { amount: number; payer: { email: string } };
        callbacks: {
          onReady: () => void;
          onSubmit: (data: Record<string, unknown>) => Promise<void>;
          onError: () => void;
        };
      },
    ): Promise<{ unmount(): void }>;
  };
};

export default function Checkout({ id, total, publicKey, iniciado }: {
  id: number;
  total: number;
  publicKey?: string;
  iniciado: boolean;
}) {
  const router = useRouter();
  const [metodo, setMetodo] = useState<Metodo>(publicKey ? "cartao" : "pix");
  const [sdk, setSdk] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const consultando = useRef(false);
  const temTransacao = iniciado || (resultado !== null && resultado.status !== "novo");

  const solicitar = useCallback(async (dados?: Record<string, unknown>) => {
    if (consultando.current) return;
    consultando.current = true;
    setOcupado(true);
    setErro("");
    try {
      const resposta = await fetch(`/api/pagamentos/checkout/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados ? { ...dados, total } : { consultar: true }),
      });
      const atual = await resposta.json();
      if (!resposta.ok) throw new Error(atual.erro);
      setResultado(atual);
      if (atual.status === "aprovado") router.push("/pedidos?ok=1");
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : "Erro no pagamento de teste.";
      setErro(mensagem);
      throw error;
    } finally {
      consultando.current = false;
      setOcupado(false);
    }
  }, [id, total, router]);

  useEffect(() => {
    if (!iniciado) return;
    const consulta = window.setTimeout(() => void solicitar().catch(() => {}), 0);
    return () => window.clearTimeout(consulta);
  }, [iniciado, solicitar]);

  useEffect(() => {
    if (!publicKey || !sdk || metodo !== "cartao" || temTransacao) return;
    const MercadoPago = (window as Window & { MercadoPago?: MercadoPago }).MercadoPago;
    if (!MercadoPago) return;
    let ativo = true;
    let brick: { unmount(): void } | undefined;
    const iniciar = async () => {
      try {
        const mp = new MercadoPago(publicKey, { locale: "pt-BR" });
        brick = await mp.bricks().create("cardPayment", "cartao-mercado-pago", {
          initialization: { amount: total, payer: { email: "test_payer@example.com" } },
          callbacks: {
            onReady() {},
            onSubmit: (data) => solicitar({ ...data, metodo: "cartao" }),
            onError: () => { if (ativo) setErro("Confira os dados do cartão de teste e tente novamente."); },
          },
        });
        if (!ativo) brick.unmount();
      } catch {
        if (ativo) setErro("O formulário de cartão não pôde ser carregado.");
      }
    };
    void iniciar();
    return () => { ativo = false; brick?.unmount(); };
  }, [sdk, metodo, temTransacao, publicKey, total, solicitar]);

  return (
    <>
      {publicKey && <>
        <Script src="https://sdk.mercadopago.com/js/v2" onReady={() => setSdk(true)}
          onError={() => setErro("O formulário de cartão não pôde ser carregado.")} />
        <p>Use somente dados fictícios e cartões de teste do Mercado Pago.</p>
      </>}
      {erro && <p role="alert" style={{ color: "#991b1b" }}>{erro}</p>}
      {!temTransacao ? (
        <>
          {publicKey && <fieldset disabled={ocupado} style={{ border: 0, margin: "16px 0", display: "flex", gap: 16, flexWrap: "wrap" }}>
            <legend>Forma de pagamento</legend>
            {([["cartao", "Cartão de crédito"], ["pix", "Pix"], ["boleto", "Boleto"]] as const).map(([valor, rotulo]) => (
              <label key={valor}>
                <input type="radio" name="pagamento" checked={metodo === valor} onChange={() => setMetodo(valor)} /> {rotulo}
              </label>
            ))}
          </fieldset>}
          {metodo === "cartao" ? <div id="cartao-mercado-pago" /> : (
            <button className={styles.btnCheckout} disabled={ocupado} onClick={() => void solicitar({ metodo }).catch(() => {})}>
              {ocupado ? "Gerando pagamento…" : !publicKey ? "Gerar Pix" :
                metodo === "pix" ? "Gerar Pix de teste" : "Gerar boleto de teste"}
            </button>
          )}
        </>
      ) : (
        <div aria-live="polite">
          <p>{resultado?.status === "aprovado" ? "Pagamento aprovado." :
            resultado?.status === "encerrado" ? "Pagamento encerrado." :
            resultado?.status === "pendente" ? "Aguardando pagamento." : "Consultando pagamento…"}</p>
          {resultado?.qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img width={180} height={180} src={`data:image/png;base64,${resultado.qr}`} alt="QR Code Pix" />
          )}
          {resultado?.pix && <label>Pix Copia e Cola <input style={{ width: "100%" }} readOnly value={resultado.pix} /></label>}
          {resultado?.boleto && <label>Linha digitável <input style={{ width: "100%" }} readOnly value={resultado.boleto} /></label>}
          {resultado?.status !== "aprovado" && resultado?.status !== "encerrado" && (
            <button className={styles.btnCheckout} disabled={ocupado} onClick={() => void solicitar().catch(() => {})}>Atualizar status</button>
          )}
          <Link href="/pedidos" className={styles.btnBack}>Ver meus pedidos</Link>
        </div>
      )}
    </>
  );
}
