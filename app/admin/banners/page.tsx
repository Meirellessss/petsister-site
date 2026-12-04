import { createClient } from "@/lib/supabase/server";
import type { Banner } from "@/lib/types";
import BannersClient from "./banners-client";
import styles from "../admin.module.css";

export default async function BannersAdminPage() {
  const supabase = await createClient();

  const { data: banners, error } = await supabase
    .from("petsister_banners")
    .select("*")
    .order("ordem", { ascending: true })
    .order("criado_em", { ascending: false });

  return (
    <>
      <div className={styles.topbar}>
        <h2>Banners e anúncios</h2>
      </div>

      <div className={styles.content}>
        {error ? (
          <div
            className={`${styles.alert} ${styles.aInfo}`}
            role="alert"
          >
            Não foi possível carregar os banners. Verifique a tabela
            petsister_banners e as permissões do Supabase.
          </div>
        ) : null}

        <BannersClient
          banners={(banners ?? []) as Banner[]}
        />
      </div>
    </>
  );
}
