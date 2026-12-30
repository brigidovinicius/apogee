// These are categories, never a fallback to a DOM label, URL, input value or item ID.
export const otherControls:Record<string,string>={
  "other.header":"Navegação do cabeçalho",
  "other.footer":"Navegação do rodapé",
  "other.members":"Navegação do menu de membros",
  "other.link":"Outro link",
  "other.button":"Outro botão",
  "other.download":"Outro download",
  "other.open":"Abrir detalhes",
  "other.close":"Fechar detalhes",
  "other.submit":"Outro envio de formulário",
  "other.filter":"Alterar filtro",
};
export const otherAction=(key:string)=>Object.hasOwn(otherControls,key);
export const calendarResults:Record<string,string>={
  "save.ok":"Salvar · estado salvo confirmado",
  "remove.ok":"Remover · remoção confirmada",
  "save.error":"Salvar · falha informada",
  "remove.error":"Remover · falha informada",
  "save.redirect":"Salvar · acesso solicitado",
  "remove.redirect":"Remover · acesso solicitado",
};
export const acceptsCalendarResult=(page:string,key:string)=>
  ["P006","P019","P020","P052","P054","P056"].includes(page) && Object.hasOwn(calendarResults,key);
