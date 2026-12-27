import type { Metadata } from "next";
import "./globals.css";
import { ActionLight } from "./action-light";

export const metadata: Metadata = {
  title: "Radar Acadêmico",
  description: "Oportunidades públicas de fontes oficiais, verificadas e organizadas.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body data-ap-standalone="" style={{ colorScheme: "light" }}><a href="#experiencia" className="skip-link">Pular para o conteúdo</a><ActionLight />{children}</body>
    </html>
  );
}