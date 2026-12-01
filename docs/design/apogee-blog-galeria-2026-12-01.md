# Leitura no Blog e envio na Galeria

## Blog

Uma linha editorial começando com `## ` vira um subtítulo H2. O editor explica a sintaxe no próprio campo. O texto ao redor mantém sua ordem e os artigos antigos sem marcação continuam com os parágrafos existentes.

O navegador interno comparou o mesmo artigo fictício em 1280 e 390 px. Na base `65fe198`, os marcadores apareciam como texto comum. No candidato, o H1 foi seguido de dois H2 da redação e da seção **Fontes**. O link da NASA, o canônico público e o reflow foram conferidos nas duas larguras. A versão de membros apresentou os mesmos subtítulos e fonte e manteve o canônico público e `noindex, nofollow`. Um segundo artigo verificou o comportamento sem subtítulos.

## Galeria Make It Fly

O servidor compilado rejeitou o upload legítimo durante a primeira tentativa local. O envio público passou a comparar a origem do navegador com a origem confiável configurada na aplicação, como o upload de perfil. Uma origem ausente, externa, interna ou marcada como cross-site retorna 403 antes de ler o corpo. Um teste passou pela URL interna do serviço com a origem pública correta.

No navegador interno a 390 px, duas imagens sintéticas passaram pelo upload existente com o banco PostgreSQL descartável. O proxy de teste devolveu 503 só para a segunda requisição. A interface informou **1 foto publicada** e **1 foto aguarda envio**. O primeiro arquivo saiu da lista e o segundo ficou disponível. A nova tentativa enviou o segundo arquivo, esvaziou a lista e mostrou duas fotos no mural. A sequência HTTP registrada foi 201, 503, 201. O banco confirmou duas linhas com as dimensões distintas das imagens, sem duplicata.

Typecheck, lint, build, os 39 testes focados e os 924 testes da suíte local passaram. O lint manteve três avisos conhecidos. O Impeccable 0.1.32 reportou zero achados novos e zero erros de tokens.
