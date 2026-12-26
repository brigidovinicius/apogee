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

O [manifesto do projeto](../../.codex/hooks.json) encaminha edições e o encerramento ao verificador local `scripts/ux_engine.py`. O verificador permite operações específicas e confere os bytes do motor 0.1.32 antes da execução. No Mac, o processo do detector fica sem rede e sem gravação. O estado entre chamadas do detector pode ficar indisponível, então a revisão completa continua obrigatória. Os demais sistemas precisam de isolamento externo de rede. O executor local exige binário já provisionado. Em caso de falha, não recorra ao instalador automático.

Antes da revisão, confira o verificador contra uma revisão aprovada fora do conjunto de mudanças. No diretório raiz, use Python 3.9 ou posterior.

```sh
python3 -IB scripts/verify_ux.py
python3 -IB scripts/test_ux_security.py
python3 -IB scripts/test_check_design.py
python3 -IB scripts/check-design.py
```

O estado de confiança nas automações depende do ambiente do Codex. Mudanças de comando podem solicitar nova revisão. O diagnóstico original do Impeccable pode não reconhecer o wrapper da Apogee. Confira o manifesto e eventos sintéticos, sem permitir reparo automático. A checagem de design no CI mantém o provisionamento de uma versão fixa no executor Linux temporário e valida o hash antes de habilitar a execução. O workflow e os verificadores exigem revisão independente quando mudarem.

## Inspeção do pacote de UX

Depois do build completo em modo de produção, execute `python3 -IB scripts/check_ux_bundle.py` na raiz. O comando local examina arquivos de texto de `.next/static`, `.next/server` e `.next/standalone`. Procura arquivos de prévia, identificadores de cenários fictícios, conteúdo de skills e alguns formatos conhecidos de credenciais. Mostra somente caminhos em caso de falha. O modo de prévia que desativa `standalone` é insuficiente para este teste. Verifique separadamente as permissões e os fluxos no aplicativo. A busca por marcadores tem cobertura limitada.

## Checks de pull request

O [contrato de botões](../../make-it-fly-current/docs/sistema-visual.md#botões-em-todas-as-áreas) reúne as decisões por papel, dimensões, componentes e o roteiro da prévia local. O comando `npm run check:actions` do site cobre os dois aplicativos. Na raiz, `python3 -B scripts/sync_actions.py` verifica as cópias geradas para os outros contextos.

O [workflow Apogee design quality](../../.github/workflows/design-quality.yml) usa Python 3 e o motor fixado pela skill. Ele verifica contrastes entre tokens de texto, ação, checkout e foco nos pares documentados para os dois temas. Também confere os tokens de movimento e sombra declarados no sidecar. A checagem de fonte cobre `app`, `components` e `public/design-system` do app principal e registra o resultado em JSON.

A [linha de base](../../.impeccable/ci-baseline.json) veio do P2 aprovado. Ela é comparada por regra, caminho e trecho, respeitando a quantidade de ocorrências. Uma linha movida no mesmo arquivo continua sendo o mesmo achado. Ocorrências adicionais, contraste abaixo do limite e falhas de execução reprovam o check. Os achados em aberto permanecem visíveis no relatório. A comparação usa regras primárias sem ignores de projeto ou de arquivo. O hook local usa o contexto de design para a revisão durante a edição.

Quando um achado antigo for resolvido, remova a entrada correspondente. Ao atualizar o motor ou o escopo, compare os relatórios e explique cada diferença antes de alterar a linha de base. Registre achados novos intencionais com a decisão explícita de design no PR. O relatório é um artefato privado da execução do workflow, com retenção solicitada de 14 dias.

## Checklist de UI/UX

Cole as linhas aplicáveis no PR e registre a evidência ou o motivo de cada item que não se aplica.

- [ ] Usei os tokens e componentes existentes e conferi seus usos em outras rotas. Preservei logotipo, URLs, SEO, permissões, consentimento e eventos de conversão.
- [ ] Comparei o antes e o depois em desktop, tablet e mobile no navegador interno. Conferi reflow a 320 px, rótulos longos e temas claro e escuro.
- [ ] Conferi o preenchimento de cada botão contra o fundo local, inclusive em cartões e ações secundárias. Medi pelo menos 3 para 1 entre botão e superfície e 4,5 para 1 entre texto e botão nos dois temas e nos estados interativos.
- [ ] Percorri os fluxos com teclado. Conferi nomes acessíveis, hierarquia de títulos, contraste WCAG 2.2 AA, foco visível, ordem de foco e retorno de foco de diálogos.
- [ ] Testei carregamento, estado vazio, erro e recuperação quando pertinentes. Verifiquei movimento reduzido e que os controles têm feedback de estado perceptível.
- [ ] Validei navegação e conversão com dados de teste e registrei o que foi exercitado. Em mudanças de mídia, fontes ou carregamento, medi o impacto em performance quando havia ferramenta e condições de comparação.
- [ ] Rodei os checks de design e os checks de código aplicáveis. Anexei capturas ou medições, relatei limitações e registrei a decisão de design.
- [ ] Registrei a aprovação do candidato e das evidências antes de qualquer publicação.

## Validação da adoção inicial

A referência é o P2 aprovado (`6f3d011`). As duas folhas CSS resultam nos mesmos valores após expansão dos quatro tokens. Na fixture do navegador interno, dez combinações de controle e tema tiveram os mesmos estilos computados, incluindo o foco por teclado em claro e escuro.

Os seis testes da checagem passaram. O detector real confirmou oito achados conhecidos e zero novos, e reprovou uma fixture com um achado novo. O check também comparou 32 pares de contraste, contando os dois temas, e os valores de sombra e movimento do sidecar. A execução local dos handlers do Codex confirmou `PostToolUse` com um achado e `Stop` sem repeti-lo, usando eventos de teste.

O YAML, as permissões e os comandos do workflow foram conferidos localmente. A execução no runner hospedado e o despacho automático dos hooks numa sessão do Codex dependem, respectivamente, de um PR e da revisão de confiança no aplicativo. A validação local desta etapa foi focada na governança e no CSS compartilhado.

## Evidências por rota

Para mudanças de navegação e foco, reproduza o percurso em abas novas do navegador interno com o tema e a largura já aplicados. O [roteiro renderizado](../../make-it-fly-current/tests/browser/rendered-route.mjs) verifica se o primeiro Tab revela o atalho **Pular para o conteúdo**, se Enter chega ao destino e move o foco, e se a rota se ajusta à largura disponível. Ele calcula o contraste entre o título e o fundo sólido mais próximo quando as duas cores são mensuráveis. Para fundos compostos, registre uma avaliação visual e a condição do teste.

No PR, informe o SHA, as rotas e estados conferidos, as larguras, os temas e o resultado. Inclua uma captura para estados significativos, como foco de teclado, carregamento, erro ou recuperação. Para experiências autenticadas, use uma conta fictícia em prévia. O [workflow de design](../../.github/workflows/design-quality.yml) continua validando tokens e achados do detector.

### Amostra renderizada em 1º de dezembro de 2026

A revisão ativa era `65fe198`. O navegador interno registrou 16 combinações de rota, tema e largura. Nas 16, o primeiro Tab trouxe o atalho à tela, Enter moveu o foco para `#experiencia` e a página ficou sem rolagem horizontal. Os valores abaixo são do título principal sobre o fundo computado, iguais a 1280 e 390 px.

| Rota | Tema claro | Tema escuro |
| --- | ---: | ---: |
| `/` | 16,14:1 | 16,52:1 |
| `/blog` | 16,14:1 | 16,52:1 |
| `/galeria` | 18,12:1 | 18,12:1 |
| `/membros/oportunidades` | 16,14:1 | 16,52:1 |

A medição cobre o H1 e o atalho de conteúdo. Links, mensagens, campos e estados de interação precisam de avaliação própria conforme a mudança.

O candidato de governança repetiu a amostra com conta fictícia e acrescentou 768 × 900 px. As 24 combinações passaram no roteiro. Os títulos mantiveram os valores da tabela. Em desktop e mobile, nos dois temas, os controles **Abrir filtros de oportunidades**, **Continuar no Radar** e **Já conectou a versão anterior?** receberam foco de teclado com contorno computado.

O Radar, a Trilha e o guia de conexão MCP usam a cor `--apogee-focus-ring` nas regras de contorno que repetiam o azul-claro. Expandir a variável confirma a mesma cor nas cinco declarações migradas. Os contornos específicos de tema continuam definidos pelos seus seletores existentes.

Typecheck, lint, build e 924 testes locais passaram. O lint manteve três avisos conhecidos. O Impeccable 0.1.32 registrou três achados conhecidos, zero novos e zero erros de tokens.

## Fontes do guia da Trilha

Em 8 de dezembro de 2026, a comparação da revisão publicada `e6a98f3` com a home `4f49581` encontrou os mesmos cinco avisos, nos mesmos arquivos, linhas e trechos. Duas declarações de fontes locais do guia da Trilha, introduzidas em `05c313f`, ainda não constavam na linha de base. Inter atende ao texto da marca e Instrument Serif às composições editoriais, conforme o [design system](../../DESIGN.md). A linha de base registra apenas essas duas ocorrências de `overused-font` no guia. Os dois relatórios passaram nas verificações de tokens. [Execução de referência](https://github.com/brigidovinicius/apogee/actions/runs/48082808848)
