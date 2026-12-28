# Radar Acadêmico

Este projeto é independente da aplicação imobiliária descrita no AGENTS.md do diretório pessoal.

- Stack: Next.js App Router, TypeScript strict, PostgreSQL e Docker.
- Toda regra editorial e autorização fica no servidor.
- Nenhum segredo com prefixo NEXT_PUBLIC, exceto textos públicos.
- Decisão do usuário em 13/10/2026: ingestão publica automaticamente após validações de fonte, evidência, estado e prazo. Não há aprovação humana de fichas ou retificações. O painel gerencia o catálogo ao vivo; preservar exclusões e campos editados pelo administrador.
- Não inventar oportunidades ou completar dados ausentes.
- Respeitar robots.txt, rate limits e domínios autorizados.
- Não executar migrações ou deploy na VPS sem inventário e backup da aplicação existente.
- Toda página nova do Radar herda as ações do layout raiz. Use os atributos de ação e tamanhos globais da Apogee. Mantenha somente layout local. A compilação verifica o contrato com `npm run prebuild`. A folha, o efeito de luz e o verificador são gerados por `scripts/sync_actions.py` na árvore do site. Traga os três juntos para esta linha de publicação.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.

<!-- END:nextjs-agent-rules -->

## Ações do Radar
Todo botão deve declarar `type` e o papel global descrito em [Sistema visual](../make-it-fly-current/docs/sistema-visual.md#botões-em-todas-as-áreas). Reserve as classes locais à disposição na página. Não edite `src/app/apogee-actions.css` diretamente. Após mudar a folha de origem, rode `python3 -B scripts/sync_actions.py --write` na raiz e `npm run check:actions` no site.

## Navegação do Radar

Registre o modelo de página em `contracts/navigation.json`, com área e destino de referência. Preserve o atalho global para `#experiencia`, o foco no título, a sessão independente e os redirecionamentos históricos. Use `AdminNav` e `await requireAdmin()` no painel. Verifique consulta, filtros, retorno ao registro e sessão ausente. Execute `npm run check:navigation` antes da revisão. O prebuild repete a verificação. O login de ensaio só pode usar credenciais fictícias na cópia local.
