import type { Metadata } from "next";
import { connection } from "next/server";
import { readActionModel } from "@/lib/action-model";
import "./globals.css";
import { ActionLight } from "./action-light";

export const metadata: Metadata = {
  title: "Radar Acadêmico",
  description: "Oportunidades públicas de fontes oficiais, verificadas e organizadas.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  return (
    <html lang="pt-BR" data-ap-action-model={await readActionModel()}>
      <body data-ap-standalone="" style={{ colorScheme: "light" }}><a href="#experiencia" className="skip-link">Pular para o conteúdo</a><ActionLight />{children}</body>
    </html>
  );
}