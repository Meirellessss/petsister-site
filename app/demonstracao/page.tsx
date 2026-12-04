import Link from "next/link";
import AreaHeader from "@/components/AreaHeader";
import { getPedidoPendente, getUsuarioAtual } from "@/lib/queries";
import styles from "../carrinho/carrinho.module.css";
import Simulacao from "./simulacao";

export default async function DemonstracaoPage() {
  const usuario = await getUsuarioAtual();
  const itens = usuario ? (await getPedidoPendente(usuario.id)).itens : [];
  const total = itens.reduce((soma, item) => soma + item.preco_unitario * item.quantidade, 0);

  return (
    <>
      <AreaHeader />
      <main className={styles.page}>
        <div className={styles.ph}>
          <h1>Pagamento demonstrativo</h1>
          <p>Simulação do TCC. Nenhum valor será cobrado.</p>
        </div>
        {itens.length > 0 && total > 0 ? (
          <Simulacao total={total} />
        ) : (
          <Link href="/carrinho" className={styles.btnLink}>
            Abrir o carrinho para começar
          </Link>
        )}
      </main>
    </>
  );
}
