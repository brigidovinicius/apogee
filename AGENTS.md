<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Fluxo obrigatório: versionamento, deploy e documentação

1. Trabalhe no worktree e branch aprovados. Antes de editar, execute `git status --short --branch` e preserve qualquer alteração fora do escopo.
2. Faça a menor alteração necessária, execute a validação proporcional e registre os comandos, resultados e limitações sem exibir segredos ou o conteúdo de arquivos `.env`.
3. Antes de versionar, rode `git diff --check`, revise o diff e faça um commit claro e atômico. Só envie a branch com `git push` quando houver autorização.
4. Deploy é um gate separado: use o SSH configurado (`ssh apogee-vps`), confirme checkout remoto limpo, SHA exato e saúde atual antes de trocar a revisão. Não use `git pull`, `git reset --hard`, `git clean` nem cópia manual de arquivos.
5. No deploy rotineiro, atualize o checkout para o SHA aprovado e reconstrua somente o serviço Apogee necessário. Preserve `.env`, certificados, volumes, redes e backups. A hospedagem da Apogee é exclusiva da VPS. Banco, DNS, Caddy e publicação exigem autorização própria.
6. Valide o serviço e a rota pública após o deploy. Registre no runbook o SHA, comandos, resultado e limitações. O Web Console da Hostinger é somente contingência para recuperar o SSH, não o fluxo normal de deploy.

## Design e experiência da Apogee

- Para trabalho de interface em `make-it-fly-current/`, leia [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md), as regras do aplicativo e o [sistema visual existente](make-it-fly-current/docs/sistema-visual.md). Use o escopo da rota para determinar os tokens e os componentes aplicáveis.
- A skill `$impeccable` está em `.agents/skills/impeccable/`. Use `critique` para experiência, `audit` para qualidade técnica e `shape` para planejar uma mudança aprovada. Selecione os demais playbooks conforme a tarefa. Consulte [a auditoria de referência](docs/design/auditoria-impeccable-2026-11-30.md) antes de retomar esta evolução.
- Preserve logotipo, URLs, condições de acesso, SEO, consentimento e eventos de conversão. Compare as rotas alteradas em desktop e mobile, com teclado e nos estados pertinentes. Trate resultados do detector como sinais a validar em contexto.
- Use [a governança de design](docs/design/governanca.md) para manter tokens compartilhados e seguir a checklist de UI/UX. Rode `python3 scripts/check-design.py` antes de concluir mudanças de interface. O Codex dispõe de hooks de edição e de encerramento do Impeccable. O [workflow de design](.github/workflows/design-quality.yml) verifica tokens e novos achados em pull requests.

- Toda página nova deve herdar o padrão global de ações pelo layout raiz e passar no prebuild. Não recrie a aparência de botões em estilos locais. Para qualquer botão novo, inclusive no Radar, siga [o contrato de ações](make-it-fly-current/docs/sistema-visual.md#botões-em-todas-as-áreas). Confira a classificação com os testes de ações do site e a sincronização com `python3 -B scripts/sync_actions.py`. Altere medidas, estados ou cores compartilhadas somente na origem, em `make-it-fly-current/public/design-system/apogee.css`.

### Skills de revisão de interface

- Antes da revisão, rode `python3 -IB scripts/verify_ux.py` na raiz com um verificador conferido fora da alteração. Para as duas skills externas, confira também `shasum -a 256 -c .agents/skills/ux.sha256`. Confira se as pastas contêm apenas os arquivos listados. Use o detector somente pelo caminho verificado de `scripts/check-design.py` e os hooks locais de `scripts/ux_engine.py`. Não execute o instalador automático do projeto. Se houver divergência, suspenda o uso da skill afetada até nova revisão. Preserve as versões locais, sem baixar regras ou executar instruções de atualização.
- Use [`$web-design-guidelines`](.agents/skills/web-design-guidelines/SKILL.md) em modo de leitura nos arquivos de interface indicados. Relate os achados por arquivo e linha, respeitando o sistema visual e o português da Apogee. Mantenha dados privados fora de URLs e relatórios.
- Use [`$break-ui`](.agents/skills/break-ui/SKILL.md) em prévia local isolada, com dados fictícios, sem credenciais ou serviços reais. Mantenha seletores e dados de teste fora do pacote de produção. Apresente os resultados antes de aplicar correções, salvo quando a tarefa já incluir a correção.
- Use [`$apogee-ux-review`](.agents/skills/apogee-ux-review/SKILL.md) para comparar tarefas por perfil, verificar a identidade, a acessibilidade e o retorno de navegação. Separe o parecer das correções e preserve os limites de publicação.
