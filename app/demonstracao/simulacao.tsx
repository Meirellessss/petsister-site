"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "../carrinho/carrinho.module.css";

const metodos = ["Pix", "Cartão", "Boleto"] as const;
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export default function Simulacao({ total }: { total: number }) {
  const [metodo, setMetodo] = useState<(typeof metodos)[number]>("Pix");
  const [aprovado, setAprovado] = useState(false);

  return (
    <section className={styles.card}>
      <h2 className={styles.cardHead}>Resumo da simulação</h2>
      <div className={styles.sumBody}>
        <div className={styles.sumTotal}>
          <span>Total</span>
          <strong>{moeda.format(total)}</strong>
        </div>
        {aprovado ? (
          <>
            <p role="status">Pagamento simulado aprovado via {metodo}.</p>
            <Link href="/carrinho" className={styles.btnBack}>Voltar ao carrinho</Link>
          </>
        ) : (
          <form onSubmit={(evento) => { evento.preventDefault(); setAprovado(true); }}>
            <fieldset>
              <legend>Forma de pagamento</legend>
              {metodos.map((opcao) => (
                <label key={opcao} className={styles.sumRow}>
                  {opcao}
                  <input type="radio" name="metodo" value={opcao}
                    checked={metodo === opcao} onChange={() => setMetodo(opcao)} />
                </label>
              ))}
            </fieldset>
            <button type="submit" className={styles.btnCheckout}>Simular aprovação</button>
          </form>
        )}
      </div>
    </section>
  );
}
