# Publicação exige autorização explícita

O usuário determinou em 13/09/2026 que nenhuma nova versão, inclusive preview hospedado, seja publicada sem sua autorização explícita após revisão. Pedidos de alterações ou testes não autorizam publicação. O pedido atual autoriza somente restaurar a versão anterior preservando a Terra e a animação. Autorizações antigas não são permanentes.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Regras globais da interface Apogee

Para novas páginas e componentes do site e da plataforma, siga [o sistema visual](docs/sistema-visual.md) e reutilize os papéis de botão, card, painel, seção, ícone e assinatura de `public/design-system/apogee.css`. Cores, raios, tipografia e movimento compartilhados têm sua definição nessa folha. Verifique temas claro e escuro, foco e movimento reduzido. Em revisões visuais, preserve a copy, a ordem das seções e a navegação da versão de usabilidade vigente.

### Ações
Prefira os componentes tipados de `components/ui/actions.tsx` e as frases recorrentes de `lib/action-labels.ts`. Classifique também controles nativos, links que são ações e expansores. CSS local cuida do layout. Não importe modelos históricos nem substitua o preenchimento, texto, foco ou medidas de um botão. Antes de concluir, rode `npm run check:actions` e confira a prévia local descrita em `docs/sistema-visual.md`.

### Navegação

Siga [Navegação global e novas páginas](docs/sistema-visual.md#navegação-global-e-novas-páginas). Registre o modelo de rota, área e saída em `contracts/navigation.json`. Mantenha o salto de teclado, a navegação compartilhada, os destinos antigos e a autorização no servidor. Valide filtros e retorno ao item. Rode `npm run check:navigation` antes da revisão.
