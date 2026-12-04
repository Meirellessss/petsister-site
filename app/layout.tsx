import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Pet Sister — Tudo para cães e gatos · Disk Entrega",
  description:
    "Pet Sister: loja completa para cães e gatos. Rações premium, farmácia veterinária, acessórios e disk entrega. (21) 96893-4951 · @petsisterracoes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,300;0,400;0,600;0,900;1,300;1,400;1,600;1,900&family=Roboto:wght@400;500;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
