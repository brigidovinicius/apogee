# Governança de design da Apogee

A evolução de interface parte de [PRODUCT.md](../../PRODUCT.md), [DESIGN.md](../../DESIGN.md) e do [guia de componentes](../../make-it-fly-current/docs/sistema-visual.md). Os contratos reutilizáveis são os elementos e atributos já usados no site. Escolha a semântica do elemento pela interação e aplique o papel visual correspondente.

## Tokens e decisões

| Fonte | Uso |
| --- | --- |
| [`apogee.css`](../../make-it-fly-current/public/design-system/apogee.css) | Fonte de execução para cores, tipografia, superfícies, raios, espaçamento dos controles, foco e movimento. Aplique `--ap-*` pelo papel semântico e mantenha o par claro e escuro das cores de tema. |
| [`interface.css`](../../make-it-fly-current/public/design-system/interface.css) | Integra os papéis compartilhados aos componentes e às superfícies editoriais existentes. |
| [CSS global e variáveis locais](../../make-it-fly-current/app/globals.css) | Fundação do aplicativo e estilos que pertencem a uma rota, composição editorial ou campanha. Consulte o [escopo compartilhado](../../make-it-fly-current/components/site/design-scope.mjs) antes de usar o conjunto `--ap-*`. |
| [`DESIGN.md`](../../DESIGN.md) e [sidecar](../../.impeccable/design.json) | Contexto para futuras sessões e exemplos que acompanham a implementação. |

Ao alterar um papel compartilhado, verifique seus usos e atualize CSS, documentação e exemplos no mesmo diff. Registre no PR a decisão, o motivo, as superfícies afetadas e a evidência de verificação. Para mudanças que atravessam superfícies, acrescente uma nota datada em `docs/design/`.

## Hooks do Codex

O [manifesto do projeto](../../.codex/hooks.json) chama o launcher versionado para `PostToolUse` após `Edit`, `Write` ou `apply_patch` e para `Stop`. A configuração compartilhada está em [.impeccable/config.json](../../.impeccable/config.json). A decisão de confiança e o cache da sessão ficam no ambiente local.

```sh
.agents/skills/impeccable/scripts/impeccable hooks status
.agents/skills/impeccable/scripts/impeccable engine-probe
python3 scripts/check-design.py --report /tmp/apogee-design-report.json
```

Quando precisa baixar o motor, o launcher usa a versão em `VERSION` e verifica o SHA-256 registrado na skill. Use **Configurações → Hooks** ou `/hooks` para revisar e confiar nos dois comandos do projeto. O Codex pede nova revisão quando as definições de hooks mudam. Use a checagem manual também após edições por shell ou por outros editores. [Hooks do Impeccable](https://impeccable.style/docs/hooks/) · [Hooks do Codex](https://developers.openai.com/codex/hooks)

## Checks de pull request

O [workflow Apogee design quality](../../.github/workflows/design-quality.yml) usa Python 3 e o motor fixado pela skill. Ele verifica contrastes entre tokens de texto, ação, checkout e foco nos pares documentados para os dois temas. Também confere os tokens de movimento e sombra declarados no sidecar. A checagem de fonte cobre `app`, `components` e `public/design-system` do app principal e registra o resultado em JSON.

A [linha de base](../../.impeccable/ci-baseline.json) veio do P2 aprovado. Ela é comparada por regra, caminho e trecho, respeitando a quantidade de ocorrências. Uma linha movida no mesmo arquivo continua sendo o mesmo achado. Ocorrências adicionais, contraste abaixo do limite e falhas de execução reprovam o check. Os achados em aberto permanecem visíveis no relatório. A comparação usa regras primárias sem ignores de projeto ou de arquivo. O hook local usa o contexto de design para a revisão durante a edição.

Quando um achado antigo for resolvido, remova a entrada correspondente. Ao atualizar o motor ou o escopo, compare os relatórios e explique cada diferença antes de alterar a linha de base. Registre achados novos intencionais com a decisão explícita de design no PR. O relatório é um artefato privado da execução do workflow, com retenção solicitada de 14 dias.

## Checklist de UI/UX

Cole as linhas aplicáveis no PR e registre a evidência ou o motivo de cada item que não se aplica.

- [ ] Usei os tokens e componentes existentes e conferi seus usos em outras rotas. Preservei logotipo, URLs, SEO, permissões, consentimento e eventos de conversão.
- [ ] Comparei o antes e o depois em desktop, tablet e mobile no navegador interno. Conferi reflow a 320 px, rótulos longos e temas claro e escuro.
- [ ] Percorri os fluxos com teclado. Conferi nomes acessíveis, hierarquia de títulos, contraste WCAG 2.2 AA, foco visível, ordem de foco e retorno de foco de diálogos.
- [ ] Testei carregamento, estado vazio, erro e recuperação quando pertinentes. Verifiquei movimento reduzido e que os controles têm feedback de estado perceptível.
- [ ] Validei navegação e conversão com dados de teste e registrei o que foi exercitado. Em mudanças de mídia, fontes ou carregamento, medi o impacto em performance quando havia ferramenta e condições de comparação.
- [ ] Rodei os checks de design e os checks de código aplicáveis. Anexei capturas ou medições, relatei limitações e registrei a decisão de design.
- [ ] Registrei a aprovação do candidato e das evidências antes de qualquer publicação.

## Validação da adoção inicial

A referência é o P2 aprovado (`6f3d011`). As duas folhas CSS resultam nos mesmos valores após expansão dos quatro tokens. Na fixture do navegador interno, dez combinações de controle e tema tiveram os mesmos estilos computados, incluindo o foco por teclado em claro e escuro.

Os seis testes da checagem passaram. O detector real confirmou oito achados conhecidos e zero novos, e reprovou uma fixture com um achado novo. O check também comparou 32 pares de contraste, contando os dois temas, e os valores de sombra e movimento do sidecar. A execução local dos handlers do Codex confirmou `PostToolUse` com um achado e `Stop` sem repeti-lo, usando eventos de teste.

O YAML, as permissões e os comandos do workflow foram conferidos localmente. A execução no runner hospedado e o despacho automático dos hooks numa sessão do Codex dependem, respectivamente, de um PR e da revisão de confiança no aplicativo. A validação local desta etapa foi focada na governança e no CSS compartilhado.
