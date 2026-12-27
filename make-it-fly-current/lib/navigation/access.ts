// Only generic copy crosses the sign-in boundary. Never echo a query, name or token.
const intentions: ReadonlyArray<[string, string]> = [
  ["/membros/beneficios/voucher-openai", "acessar o voucher do workshop"],
  ["/membros/beneficios/salvos", "ver suas ofertas salvas"],
  ["/membros/beneficios/resgates", "consultar seus resgates"],
  ["/membros/beneficios/", "consultar as condições da oferta selecionada"],
  ["/membros/beneficios", "explorar os benefícios"],
  ["/membros/oportunidades/", "continuar no Radar de oportunidades"],
  ["/membros/oportunidades", "explorar o Radar de oportunidades"],
  ["/membros/meu-calendario/salvar/", "salvar a oportunidade no seu calendário"],
  ["/membros/meu-calendario", "abrir seu calendário"],
  ["/membros/colecoes/seguir/", "acompanhar a coleção compartilhada"],
  ["/membros/colecoes", "consultar suas coleções"],
  ["/membros/ferramentas", "abrir a Caixa de Ferramentas"],
  ["/membros/trilha/", "continuar na trilha escolhida"],
  ["/membros/eventos/", "abrir o álbum do evento"],
  ["/membros/forum", "participar do fórum"],
  ["/membros/blog/", "continuar a leitura"],
  ["/membros/integracoes/mcp", "ver suas conexões de IA"],
];

export function accessIntent(next: string) {
  const path = next.split(/[?#]/, 1)[0];
  return intentions.find(([key]) => key.endsWith("/") ? path.startsWith(key) : path === key)?.[1];
}
