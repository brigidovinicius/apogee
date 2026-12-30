import { acceptsCalendarResult, otherAction } from "./journey-actions";
import type { PilotEvent, PilotSpec } from "./pilot-contract";

// Only page models. Never use an item, private identifier, label or URL as an event target.
type Sections = PilotSpec["sections"];
type Actions = PilotSpec["actions"];
const detailed = (path:string,label:string,goal:string,sections:Sections,actions:Actions):PilotSpec =>
  ({ path,label,goal,sections,actions,signals:{},legacy:null });
const opening = (path:string,label:string):PilotSpec =>
  ({...detailed(path,label,"Abertura consentida",{},{}),minimal:true});

function blog(member:boolean) {
  return detailed(member?"/membros/blog":"/blog",member?"Blog de membros":"Blog público","Abrir um post",{
    themes:["Temas",'nav[aria-label="Temas do blog"]'],featured:["Destaque","[data-cj-post=featured]"],
    list:["Demais posts","[data-cj-post=list]"],
  },{
    "featured.read":["Abrir destaque","[data-cj-post=featured] a",true],
    "list.read":["Abrir post da lista","[data-cj-post=list] a",true],
    "themes.guide":["Abrir guia",'nav a[href^="/guias/"]'],
    "themes.select":["Selecionar tema",'nav[aria-label="Temas do blog"] a'],
    "list.page":["Mudar página",'nav a[href*="pagina="]'],
  });
}
function benefits(member:boolean){
  return detailed(member?"/membros/beneficios":"/beneficios",member?"Benefícios de membros":"Benefícios públicos","Consultar uma oferta",{
    opening:["Apresentação","[data-ap-benefits] h1"],search:["Pesquisa","form:has(#benefit-search)"],
    featured:["Destaques",'[aria-labelledby="featured-offer-heading"]'],offers:["Ofertas",'article[id^="oferta-"]'],
  },{
    "featured.detail":["Consultar destaque",'[aria-labelledby="featured-offer-heading"] a[href^="/membros/beneficios/"]',true],
    "offers.detail":["Consultar oferta",'article[id^="oferta-"] a[href^="/membros/beneficios/"]',true],
    "search.apply":["Buscar","form:has(#benefit-search) button[type=submit]"],
    "search.advanced":["Abrir filtros","form:has(#benefit-search) summary"],
    "search.clear":["Limpar busca","form:has(#benefit-search) a"],
    "search.quick":["Selecionar categoria","[data-ap-benefits] a[data-ap-chip]"],
    "offers.next":["Ver mais ofertas",'[data-ap-benefits] a[href*="lote="]'],
    "opening.tab":["Trocar área de benefícios",'nav[aria-label="Navegação de benefícios"] a'],
    "offers.save":["Alternar oferta salva",'[data-ap-benefits] button[aria-pressed]'],
    "opening.join":["Conhecer os planos",'[data-ap-benefits] a[href^="/comunidade"]'],
  });
}
// Use the same vocabulary on every surface that mounts the shared save control.
// A link to the access gate is never a save, even when its legacy marker says "save".
function saveActions(area:string):Actions {
  return {
    [area+".access"]:["Ver acesso à agenda",'a[data-behavior-action=save][href^="/membros/radar/acesso"]'],
    [area+".login"]:["Entrar para salvar",'a[data-behavior-action=save][href^="/membros/entrar"]'],
    [area+".continueSave"]:["Continuar para salvar","a[data-behavior-action=save]"],
    [area+".save"]:["Pedir salvamento na agenda","form[data-behavior-action=save] button[type=submit]"],
    [area+".remove"]:["Pedir remoção da agenda","form[data-behavior-action=remove_saved] button[type=submit]"],
    [area+".google"]:["Configurar Google Agenda",'form[data-behavior-action] a[href*="integracao=google"]'],
    [area+".saved"]:["Abrir minha agenda após salvar",'form[data-behavior-action] a[href="/membros/meu-calendario"]'],
    [area+".collection"]:["Abrir seletor de coleção","[data-agenda-collection] summary"],
    [area+".add"]:["Solicitar inclusão na coleção","[data-agenda-collection] button[type=submit]"],
    [area+".create"]:["Criar primeira coleção","[data-agenda-collection] a"],
  };
}
const calendarActions:Actions={
  "toolbar.list":["Ver lista","[data-calendar-view=list]"],
  "toolbar.month":["Ver mês","[data-calendar-view=month]"],
  "toolbar.today":["Ir para hoje","[data-calendar-view=today]"],
  "toolbar.prev":["Mês anterior",'[aria-label="Mês anterior"]'],
  "toolbar.next":["Próximo mês",'[aria-label="Próximo mês"]'],
  "toolbar.day":["Selecionar dia",'a[href$="#agenda-do-dia"]'],
  "toolbar.advanced":["Abrir mais filtros","form[data-behavior-filter] summary"],
  "toolbar.clear":["Limpar filtros","form[data-behavior-filter] a[data-behavior-filter=cleared]"],
  "toolbar.chip":["Remover um filtro",'[aria-label="Filtros aplicados"] a'],
};
function radar(member:boolean){
  return detailed(member?"/membros/oportunidades":"/oportunidades",member?"Catálogo de membros":"Radar público","Consultar uma ficha",{
    search:["Pesquisa",'[data-ap-radar-board] form[role=search]'],filter:["Filtros","#opportunity-filter-panel"],
    results:["Resultados","[data-ap-radar-board] article"],
  },{
    "search.apply":["Buscar",'[data-ap-radar-board] form[role=search] button[type=submit]'],
    "search.category":["Mudar categoria","[data-ap-radar-board] button[data-ap-chip]"],
    "filter.open":["Abrir filtros","button[aria-controls=opportunity-filter-panel]"],
    "filter.close":["Fechar filtros",'#opportunity-filter-panel button[aria-label^="Fechar"]'],
    "filter.group":["Abrir grupo de filtros","#opportunity-filter-panel summary"],
    "search.expand":["Abrir categorias",'[data-ap-radar-board] details:has(button[data-ap-chip]) > summary'],
    "results.grid":["Exibir em grade",'button[aria-label="Exibir em grade"]'],
    "results.list":["Exibir em lista",'button[aria-label="Exibir em lista"]'],
    "results.share":["Copiar link",'article button[aria-label^="Copiar link"]'],
    "results.conditions":["Abrir requisitos","article summary"],
    ...(!member ? {
      "search.signup":["Começar gratuitamente",'aside[aria-label="Como acessar o Radar"] a[href^="/membros/cadastro"]'],
      "search.plan":["Ver plano completo",'aside[aria-label="Como acessar o Radar"] a[href^="/comunidade"]'],
    } satisfies Actions : {}),
    "search.calendar":["Ir aos calendários",'a[href^="/calendarios"]'],
    "search.competition":["Ir às competições",'a[href^="/competicoes"]'],
    "filter.apply":["Ver resultados","#opportunity-filter-panel button[data-ap-button=primary]"],
    "results.detail":["Abrir ficha",'[data-ap-radar-board] article a:is([href^="/oportunidades/"],[href^="/membros/oportunidades/"])',true],
    ...saveActions("results"),
    "results.page":["Paginar",'[data-ap-radar-board] nav a[href*="pagina="]'],
  });
}

export const pageModels:Record<string,PilotSpec>={
  P002:benefits(false),P003:blog(false),
  P005:detailed("/calendarios","Calendários","Escolher calendário",{
    opening:["Apresentação","main h1"],list:["Calendários",'main a[href^="/calendarios/"]'],
  },{
    "opening.radar":["Voltar ao Radar",'main a[href="/oportunidades"]'],
    "list.open":["Abrir calendário",'main a[href^="/calendarios/"]',true],
    "list.personal":["Minha agenda",'main a[href="/membros/meu-calendario"]'],
    "list.competitions":["Competições",'main a[href="/competicoes"]'],
  }),
  P006:detailed("/calendarios/[slug]","Calendário público","Abrir uma oportunidade",{
    toolbar:["Navegação do calendário",'nav[aria-label="Navegação do calendário"]'],
    opening:["Apresentação","main h1"],dates:["Próximos prazos","[aria-labelledby=proximas-inscricoes]"],
    search:["Filtros","[data-behavior-filter]"],list:["Etapas","#todas-as-etapas"],
  },{
    ...calendarActions, ...saveActions("list"),
    "opening.back":["Todos os calendários",'main a[href="/calendarios"]'],
    "opening.guide":["Consultar guia",'main a[href^="/guias/"]'],
    "opening.event":["Consultar evento",'main a:is([href^="/eventos/"],[href^="/evento-openai"])'],
    "dates.filters":["Ir aos filtros",'a[href="#todas-as-etapas"]'],
    "dates.open":["Ver oportunidade do prazo",'[aria-labelledby=proximas-inscricoes] a[href^="/oportunidades/"]',true],
    "list.open":["Ver oportunidade",'main a[href^="/oportunidades/"]',true],
    "search.apply":["Aplicar filtros","form[data-behavior-filter] button[type=submit]"],
    "list.personal":["Abrir agenda para salvar a combinação",'main a[href^="/membros/meu-calendario"]'],
  }),
  P009:detailed("/competicoes","Competições","Buscar ou acompanhar uma edição",{
    opening:["Apresentação","main h1"],search:["Busca","main form:has(input[type=search])"],list:["Edições","main article"],
  },{
    "search.apply":["Buscar competição","main form:has(input[type=search]) button",true],
    "opening.calendar":["Ir aos calendários",'main a[href="/calendarios"]'],
    "list.details":["Ver detalhes","main article summary"],
    "search.clear":["Limpar pesquisa","main form a"],
    "list.next":["Navegar por edições",'main a[href^="/competicoes"]'],
    "list.alert":["Solicitar aviso","[data-behavior-action=series_alert_request] button",true],
    "list.active":["Ver inscrições abertas",'main a[href^="/oportunidades"]'],
  }),
  P012:detailed("/evento-openai","Workshop Codex","Ir para inscrição ou gravação",{
    opening:["Abertura","[aria-labelledby=recording-title]"],registration:["Inscrição","#inscricao"],
    event:["Workshop","#workshop-florianopolis"],faq:["Dúvidas","#duvidas"],
  },{
    "opening.watch":["Ir à gravação","[data-behavior-action=event_online_selected]",true],
    "registration.submit":["Enviar inscrição","#inscricao button[type=submit]",true],
    "opening.register":["Ir à inscrição",'main a[href="#inscricao"]'],
    "opening.meeting":["Sobre o encontro",'main a[href="#workshop-florianopolis"]'],
    "registration.privacy":["Consultar política de privacidade",'main form a[href^="/privacidade"]'],
    "event.voucher":["Acessar voucher",'main a[href^="/membros/beneficios/voucher-openai"]'],
    "event.signup":["Criar conta gratuita",'main a[href^="/membros/cadastro"]'],
    "event.community":["Conhecer planos",'main a[href^="/comunidade"]'],
    "registration.account":["Acessar conta",'main a[href^="/membros/entrar"]'],
    "registration.watch":["Assistir",'#inscricao a[href^="/evento-openai/ao-vivo"]',true],
    "event.watch":["Ver gravação do encontro","#workshop-florianopolis a[data-ap-button=primary]",true],
    "event.media":["Ver mídias",'#workshop-florianopolis a[href^="/membros/eventos/"]'],
    "faq.open":["Consultar resposta","#duvidas summary"],
  }),
  P013:detailed("/evento-openai/ao-vivo","Gravação do workshop","Abrir gravação",{
    opening:["Gravação","[aria-labelledby=live-title]"],
  },{
    "opening.watch":["Abrir player externo","main a[target=_blank]",true],
    "opening.join":["Conhecer a comunidade",'main a[href="/comunidade"]'],
  }),
  P014:detailed("/eventos/out-of-office","Out of Office","Consultar ingresso ou mídia",{
    opening:["Abertura","main header"],registration:["Participação","#inscricao"],about:["Sobre","[aria-labelledby=sobre]"],
    agenda:["Programação","#programacao"],location:["Como participar","[aria-labelledby=participar]"],
  },{
    "opening.ticket":["Consultar ingresso","main header a[target=_blank]",true],
    "registration.media":["Abrir mídias",'main a[href^="/membros/eventos/"]',true],
    "agenda.see":["Consultar programação",'main a[href="#programacao"]'],
    "location.map":["Ver mapa","[aria-labelledby=participar] a[target=_blank]"],
  }),
  P015:detailed("/galeria","Galeria","Explorar a galeria ou enviar fotos",{
    opening:["Galeria","main h1"],list:["Mural","#mural-da-comunidade"],upload:["Envio","#enviar-fotos"],
  },{
    "opening.share":["Copiar link",'main button[aria-label^="Copiar link"]'],
    "upload.select":["Abrir seletor de arquivos","button[data-ap-control=dropzone]"],
    "opening.view":["Ver fotos",'a[href="#mural-da-comunidade"]',true],
    "list.more":["Navegar pelo mural","#mural-da-comunidade :is(a[data-ap-button],button[data-ap-button])",true],
    "list.upload":["Ir ao envio",'a[href="#enviar-fotos"]'],"upload.send":["Solicitar envio","#enviar-fotos button[type=submit]",true],
  }),
  P016:detailed("/guias/[slug]","Guias práticos","Continuar para a trilha",{
    opening:["Introdução","main h1"],body:["Texto","main article"],example:["Exercício","main details"],next:["Próximo passo",'main a[href^="/comunidade"]'],
  },{
    "opening.blog":["Voltar ao Blog",'main nav a[href="/blog"]'],
    "body.button":["Usar botão do guia","main article button[type=button]"],
    "next.track":["Conhecer a trilha",'main a[href^="/comunidade"]',true],
    "example.expand":["Abrir resposta","main details summary"],"body.other":["Abrir outro guia",'main a[href^="/guias/"]'],
    "body.calendar":["Ver calendário",'main a[href^="/calendarios/"]'],
  }),
  P018:detailed("/loja","Loja","Demonstrar interesse em um produto",{
    opening:["Abertura","[aria-labelledby=store-title]"],featured:["Vitrine","[aria-labelledby=showcase-title]"],
    products:["Coleção","#produtos"],signup:["Lista de espera","#drop-purchase-dialog[open]"],
  },{
    "opening.browse":["Ver coleção",'a[href="#produtos"]'],
    "products.enlarge":["Ampliar foto","button[data-ap-control=photo]"],
    "products.photo":["Escolher foto","button[data-ap-control=thumbnail]"],
    "products.close":["Fechar foto","article dialog button[type=button]"],
    "signup.close":["Fechar lista de espera","#drop-purchase-dialog button[type=button]"],
    "products.interest":["Abrir produto da coleção","#produtos [data-behavior-action=store_interest]",true],
    "featured.interest":["Abrir destaque","[data-behavior-action=store_interest]",true],
    "signup.submit":["Solicitar cadastro","#drop-purchase-dialog button[type=submit]"],
  }),
  P019:radar(false),
  P020:detailed("/oportunidades/[slug]","Resumo público do Radar","Consultar na conta",{
    opening:["Resumo","main h1"],card:["Ficha","main article"],
  },{
    "card.share":["Copiar link",'article button[aria-label^="Copiar link"]'],
    "card.conditions":["Abrir requisitos","article summary"],
    "card.open":["Consultar na conta",'main article a[data-ap-button=primary]',true],
    ...saveActions("card"),
    "opening.back":["Voltar ao Radar",'main a[href^="/oportunidades"]'],
  }),
  P023:opening("/privacidade","Privacidade"),P025:opening("/termos","Termos"),
  P029:benefits(true),
  P030:detailed("/membros/beneficios/[id]","Detalhes de benefício","Consultar ou iniciar resgate",{
    opening:["Oferta","[data-ap-benefits=detail] header"],terms:["Condições","[data-ap-benefits=detail] :is(article,section)"],
    action:["Consulta ou resgate","[data-ap-benefits=detail] form:has(button[data-ap-button=primary])"],
  },{
    "action.consult":["Usar consulta gratuita","[data-ap-benefits=detail] section form button[data-ap-button=primary]",true],
    "action.request":["Solicitar resgate","[data-ap-benefits=detail] article form button[data-ap-button=primary]",true],
    "action.partner":["Continuar no parceiro","[data-ap-benefits=detail] a[target=_blank]"],
    "opening.save":["Alternar salvo","[data-ap-benefits=detail] button[aria-pressed]"],
    "terms.support":["Pedir ajuda",'[data-ap-benefits=detail] a[href="/membros/suporte"]'],
  }),
  P031:opening("/membros/beneficios/resgates","Meus resgates"),P032:opening("/membros/beneficios/salvos","Benefícios salvos"),
  P034:blog(true),
  P037:detailed("/membros/colecoes","Minhas coleções","Criar ou abrir coleção",{
    opening:["Minhas coleções","#conteudo-membro h1"],list:["Coleções","#conteudo-membro article"],create:["Criação","#conteudo-membro form"],
  },{
    "list.open":["Abrir coleção",'#conteudo-membro article a[href^="/membros/colecoes/"]',true],
    "create.start":["Solicitar criação","#conteudo-membro form:has([name=name]) button[type=submit]",true],
    "list.archived":["Ver arquivadas","#conteudo-membro details > summary"],
    "list.manage":["Gerenciar coleção","#conteudo-membro article form button[type=submit]"],
    "opening.followed":["Ver acompanhadas",'#conteudo-membro a[href="/membros/colecoes/acompanhadas"]'],
  }),
  P038:opening("/membros/colecoes/[id]","Detalhes de coleção"),
  P039:detailed("/membros/colecoes/acompanhadas","Coleções acompanhadas","Abrir coleção acompanhada",{
    opening:["Apresentação","#conteudo-membro h1"],list:["Acompanhadas","#conteudo-membro ul"],
  },{
    "list.open":["Abrir coleção",'#conteudo-membro h2 a[href^="/colecoes/"]',true],
    "list.digest":["Alterar resumo semanal","form:has(input[name=enabled]) button[type=submit]"],
    "list.unfollow":["Deixar de acompanhar","li form:not(:has(input[name=enabled])) button[type=submit]"],
    "opening.back":["Minhas coleções",'#conteudo-membro a[href="/membros/colecoes"]'],
  }),
  P046:detailed("/membros/eventos","Eventos de membros","Abrir evento ou álbum",{
    upcoming:["Próximos eventos","[aria-labelledby=proximos]"],media:["Mídias anteriores","[aria-labelledby=midias]"],
  },{
    "upcoming.open":["Ver evento","[aria-labelledby=proximos] a[data-ap-button=primary]",true],
    "media.open":["Abrir álbum","[aria-labelledby=midias] a[data-ap-button=primary]",true],
    "media.personal":["Acessar minhas fotos",'[aria-labelledby=midias] a[href$="#minhas-fotos"]'],
    "upcoming.media":["Ir para mídias",'a[href="#midias"]'],
  }),
  P047:detailed("/membros/eventos/[slug]","Mídias de um evento","Consultar mídias",{
    opening:["Evento","#conteudo-membro h1"],photos:["Fotos","#fotos-do-album"],video:["Vídeos","[aria-labelledby=videos]"],
  },{
    "photos.open":["Explorar álbum","#fotos-do-album [data-open-album]",true],
    "video.download":["Baixar gravação","[aria-labelledby=videos] a[download]",true],
    "video.watch":["Abrir gravação","[aria-labelledby=videos] a:not([download])",true],
    "opening.back":["Voltar a eventos",'#conteudo-membro a[href="/membros/eventos"]'],
  }),
  P049:opening("/membros/minha-atividade","Minha atividade"),P050:opening("/membros/notificacoes","Notificações"),
  P052:detailed("/membros/meu-calendario","Meu calendário","Consultar uma oportunidade",{
    toolbar:["Navegação do calendário",'nav[aria-label="Navegação do calendário"]'],
    google:["Google Agenda","details[data-agenda-google]"],
    opening:["Agenda","#conteudo-membro h1"],sources:["Origem",'nav[aria-label="Origem do calendário"]'],
    filters:["Filtros","#conteudo-membro form[data-behavior-filter]"],agenda:["Agenda do dia","#agenda-do-dia"],
  },{
    ...calendarActions, ...saveActions("agenda"),
    "opening.explore":["Explorar calendários",'a[href="/calendarios"]'],
    "agenda.removeSaved":["Remover da lista de salvos","[data-agenda-remove] button[type=submit]"],
    "filters.presets":["Abrir combinações salvas","details[data-agenda-filters] > summary"],
    "filters.load":["Carregar combinação","[data-agenda-presets] a"],
    "filters.delete":["Excluir combinação","[data-agenda-presets] button[type=submit]"],
    "filters.save":["Salvar combinação","form[data-agenda-preset] button[type=submit]"],
    "google.privacy":["Consultar política do Google Agenda",'[data-agenda-google] a[href^="/privacidade"]'],
    "google.verify":["Confirmar e-mail para o Google Agenda",'[data-agenda-google] a[href^="/membros/protecao"]'],
    "sources.collections":["Abrir minhas coleções",'nav[aria-label="Origem do calendário"] a[href="/membros/colecoes"]'],
    "sources.catalogue":["Explorar catálogo com filtros",'nav[aria-label="Origem do calendário"] a[href*="catalogo=1"]'],
    "opening.retry":["Tentar atualizar datas",'[role=alert] ~ a[data-ap-button=primary]'],
    "google.connect":["Solicitar conexão Google","form[data-behavior-action=google_calendar] button[type=submit]"],
    "google.sync":["Sincronizar agora","form[data-agenda-sync] button[type=submit]"],
    "google.disconnect":["Pedir desconexão","form[data-agenda-disconnect] button[type=submit]"],
    "agenda.detail":["Abrir oportunidade",'#conteudo-membro a:is([href^="/membros/oportunidades/"],[href^="/oportunidades/"])',true],
    "filters.apply":["Aplicar filtros","form[data-behavior-filter] button[type=submit]"],
    "sources.change":["Mudar origem",'nav[aria-label="Origem do calendário"] a'],
    "opening.agenda":["Abrir opções da agenda","details[data-agenda-google] > summary"],
  }),
  P054:radar(true),
  P055:detailed("/membros/oportunidades/[id]","Ficha do Radar de membros","Consultar detalhes ou fonte oficial",{
    opening:["Resumo","#conteudo-membro h1"],card:["Ficha","#conteudo-membro article"],access:["Consulta","[aria-labelledby=free-detail-title]"],
  },{
    "card.copy":["Copiar link",'article button[aria-label^="Copiar link"]'],
    "card.conditions":["Abrir requisitos","article summary"],
    "access.plan":["Ver acesso ao Radar",'a[href^="/membros/radar/acesso"]'],
    "card.official":["Abrir fonte oficial","[data-behavior-action=official_link]",true],
    "access.request":["Usar consulta","[aria-labelledby=free-detail-title] button[type=submit]",true],
    "card.save":["Pedir salvamento","form[data-behavior-action=save] button"],
    "card.remove":["Pedir remoção","form[data-behavior-action=remove_saved] button"],
    "opening.back":["Voltar ao catálogo",'#conteudo-membro a[href^="/membros/oportunidades"]'],
  }),
  P056:detailed("/membros/oportunidades/para-voce","Para você","Abrir recomendação",{
    opening:["Apresentação","[data-ap-radar-hero]"],results:["Recomendações","#conteudo-membro article"],
  },{
    ...saveActions("results"),
    "results.open":["Consultar recomendação",'#conteudo-membro article a:is([href^="/membros/oportunidades/"],[href^="/oportunidades/"])',true],
    "results.dismiss":["Dispensar recomendação","form[data-recommendation-dismiss] button[type=submit]"],
    "results.copy":["Copiar link",'article button[aria-label^="Copiar link"]'],
    "opening.preferences":["Ajustar preferências",'a[href^="/membros/oportunidades/preferencias"]'],
    "results.official":["Ver fonte oficial","[data-behavior-action=official_link]",true],
    "opening.explore":["Explorar catálogo",'#conteudo-membro a[href="/membros/oportunidades"]'],
  }),
  P057:opening("/membros/oportunidades/preferencias","Preferências do Radar"),
  P063:detailed("/membros/radar/acesso","Acesso ao Radar","Continuar para o Radar ou assinatura",{
    opening:["Acesso","#conteudo-membro h1"],options:["Próximo passo","#conteudo-membro p:has(a[data-ap-button])"],
  },{
    "options.plan":["Conhecer o plano anual",'#conteudo-membro a[href^="/comunidade"]',true],
    "options.manage":["Gerenciar assinatura",'#conteudo-membro a[href^="/membros/assinatura"]'],
    "options.continue":["Continuar após liberar acesso",'#conteudo-membro h1 ~ a[data-ap-button=primary]',true],
    "options.return":["Voltar ao Radar",'#conteudo-membro a[href="/membros/oportunidades"]',true],
    "options.verify":["Solicitar confirmação",'form[action^="/api/radar/verify-email"] button[type=submit]'],
    "options.check":["Verificar acesso",'#conteudo-membro a[href^="/membros/radar/acesso"]'],
  }),
  P065:opening("/membros/suporte","Suporte"),
  P066:detailed("/membros/trilha","Educação","Abrir uma trilha",{
    opening:["Educação","#conteudo-membro h1"],tracks:["Trilhas",'#conteudo-membro a[href^="/membros/trilha/"]'],
  },{
    "tracks.learn":["Aprendizagem",'#conteudo-membro a[href^="/membros/trilha/aprendizagem"]',true],
    "tracks.build":["Implementação",'#conteudo-membro a[href^="/membros/trilha/implementacao"]',true],
  }),
  P067:detailed("/membros/trilha/aprendizagem","Trilha de aprendizagem","Voltar à comunidade",{
    opening:["Trilha","#conteudo-membro h1"],body:["Conteúdo","#conteudo-membro section:has(h2)"],
  },{
    "body.home":["Voltar à comunidade",'#conteudo-membro section a[href="/membros"]',true],
    "opening.back":["Escolher trilha",'#conteudo-membro a[href="/membros/trilha"]'],
  }),
  P068:detailed("/membros/trilha/implementacao","Trilha de implementação","Escolher capítulo ou material",{
    opening:["Implementação","#conteudo-membro h1"],chapter:["Capítulos",'#conteudo-membro a[href*="capitulo="]'],
    material:["Materiais",'#conteudo-membro :is(ol[aria-label^="Módulos"],a[target=_blank])'],
  },{
    "material.invoice":["Pedir aula de nota fiscal",'#conteudo-membro a[href^="/membros/trilha/nota-fiscal"]',true],
    "material.team":["Pedir aula da equipe IA",'#conteudo-membro a[href^="/membros/trilha/implementacao/aula-interativa"]',true],
    "material.deploy":["Abrir o primeiro deploy",'#conteudo-membro a[href^="/membros/trilha/primeiro-deploy"]',true],
    "material.example":["Selecionar exemplo","button[data-ap-control=avatar]"],
    "material.restart":["Reiniciar simulação",'button[aria-label="Reiniciar simulação"]'],
    "chapter.open":["Escolher capítulo",'#conteudo-membro a[href*="capitulo="]',true],
    "material.external":["Abrir material externo",'#conteudo-membro a[href^="https:"][target=_blank]'],
  }),
  P069:detailed("/membros/trilha/primeiro-deploy","Primeiro deploy","Solicitar conclusão da atividade",{
    guide:["Guia","#conteudo-membro iframe"],end:["Conclusão","#conclusao-da-atividade"],
  },{
    "end.go":["Ir para conclusão",'a[href="#conclusao-da-atividade"]'],
    "end.complete":["Solicitar conclusão","#conclusao-da-atividade button[data-journey-complete]",true],
    "guide.back":["Voltar à atividade",'#conteudo-membro a[href*="capitulo="]'],
  }),
};

export const modelIds=Object.keys(pageModels);
export const modelLabels:Record<string,string>=Object.fromEntries(modelIds.map(id=>[id,pageModels[id].label]));
const exact=new Map(modelIds.filter(id=>!pageModels[id].path.includes("[")).map(id=>[pageModels[id].path,id]));
const dynamic=modelIds.filter(id=>pageModels[id].path.includes("["));
export function modelId(pathname:string):string|null{
  const path=pathname.replace(/\/$/,"");
  if(!/^\/[a-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(path))return null;
  const id=exact.get(path);
  if(id)return id;
  if(["/membros/beneficios/voucher-openai","/oportunidades/avisos"].includes(path))return null;
  const prefix=path.slice(0,path.lastIndexOf("/")+1);
  return dynamic.find(k=>pageModels[k].path.startsWith(prefix+"[")) ?? null;
}
export const modelPlaces:Record<string,string>={
  ...Object.fromEntries(modelIds.filter(k=>!pageModels[k].minimal).map(k=>[k,modelLabels[k]])),
  post:"Post do Blog",home:"Página inicial",community:"Comunidade",members:"Início de membros",
  internal:"Outra página interna",external:"Link externo",unknown:"Origem desconhecida",
};
export function isPageEvent(value:unknown):value is PilotEvent {
  if(!value || typeof value!=="object" || Array.isArray(value) || Object.keys(value).length!==4)return false;
  const {page,device,event,target}=value as PilotEvent;
  if(typeof page!=="string" || !Object.hasOwn(pageModels,page) || typeof target!=="string" ||
    (device!=="mobile" && device!=="desktop"))return false;
  if(event==="view")return target==="page";
  const spec=pageModels[page];
  if(spec.minimal)return false;
  switch(event){
    case "reading":case "goal":case "goal_seen":case "any_click":case "scrollable":return target==="page";
    case "arrival":case "navigation":return Object.hasOwn(modelPlaces,target) && target!==page &&
      (event==="arrival"? !["internal","external"].includes(target) : target!=="unknown");
    case "present":case "section":case "pause":case "last":case "quiet":return Object.hasOwn(spec.sections,target);
    case "exposure":case "assisted":return Object.hasOwn(spec.actions,target);
    case "click":case "repeat":return Object.hasOwn(spec.actions,target)||(page!=="P047" && otherAction(target));
    case "result":return acceptsCalendarResult(page,target);
    case "depth":return ["25","50","75","100"].includes(target);
    case "focus":return ["15","30","60"].includes(target);
    default:return false;
  }
}
