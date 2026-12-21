# Abertura da home e preferências de medição

Revisão local de 20 e 21/12/2026 sobre `d3438c1`. A publicação e as configurações da coleta permanecem separadas.

## Decisão de interface

- Na home, o título e as ações levam diretamente à cena das mãos. Na Comunidade, o convite fica junto da apresentação. As duas aberturas deixam de receber um bloco de medição após o carregamento.
- Nas duas páginas, a primeira escolha de medição com métricas de CTA ativas ocupa uma faixa inferior. Em janelas com menos de 34 rem de altura ela fica no fluxo do rodapé. “Medir o uso do site?” abre os detalhes e o link de privacidade. “Recusar” e “Permitir” têm o mesmo peso visual. O conteúdo segue acessível sem tomar uma decisão.
- As outras rotas conservam o aviso no fluxo da página. Na oferta de Grok Bot, ele permanece na posição da oferta. A escolha pode ser revista em “Preferências de medição”. Foram preservados os destinos dos CTAs, a chave de armazenamento, os bloqueios do navegador, o início da coleta somente após a permissão e a autorização separada para associar a jornada à conta.

## Animação

As mãos usam três camadas WebP e uma estrela em SVG. Na primeira carga o navegador pode iniciar a aproximação assim que decodifica as imagens, sem aguardar os pacotes de JavaScript do site. O controlador interativo retoma a mesma curva no quadro atual. O efeito de luz continua sob controle da página. As máscaras de reflexão são solicitadas quando o controlador está pronto. A preferência de movimento reduzido mantém a cena estática.

## Validação local

As medições comparam compilações de produção em loopback, em sessões novas do Chrome com 393 × 852 px, 2 Mbit/s de download e 120 ms de latência simulada. O início do movimento exige as três imagens carregadas e mais de 1 px de deslocamento horizontal da mão esquerda. A mediana usa três carregamentos de cada versão. Os números descrevem o ensaio local e não estimam conversão nem tempos de clientes reais.

| Indicador | Antes | Depois |
| --- | ---: | ---: |
| Primeiro conteúdo visível | 684 ms | 668 ms |
| Início do movimento | 3.505 ms | 1.871 ms |
| Deslocamento vertical da cena com o aviso | 145 px | 0 px |
| CLS durante a abertura | 0,109 | 0 |

Na primeira tentativa, priorizar todas as imagens atrasou o primeiro conteúdo. A versão final mantém o pré-carregamento normal das mãos e antecipa a estrela. Nos três ensaios a mão esquerda avançou sem recuar durante a passagem para os controles interativos.

### Verificações

Trabalho de projeto em sequência pela fila do Mac. As dependências vieram de uma cópia local da mesma revisão com arquivo de dependências idêntico.

- `APOGEE_LOCAL_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=2048 npm run build` concluiu a checagem de tipos e a geração de 70 páginas.
- `node --test --test-concurrency=1 --test-reporter=dot tests/{cta-journey,behavior,behavior-insights,blog-radar-measurement,journey-backend,community-sales-design,community-navigation,earth-home,out-of-office,privacy-policy,site-shell,skip-link}.test.mjs` passou nos 67 testes selecionados.
- O ensaio de `scripts/test-cta-journey.mjs` com a configuração de `CTA_REVIEW=1 node scripts/test-grok-behavior-browser.mjs` passou com Chrome, PostgreSQL descartável, catálogo e compra simulados. A porta 4381 estava ocupada. Uma cópia temporária do iniciador usou portas livres em loopback e o adaptador de cabeçalhos da prévia local, preservando a origem de teste interna. O ensaio cobriu carregamento tardio do JavaScript, controles por teclado, CTAs, planos, permissões, filtros e revogação.
- A inspeção complementar no Chrome cobriu a home em 320, 390, 393, 768, 844 e 1440 px, incluindo temas claro e escuro, movimento reduzido e orientação horizontal. Conferimos também a Comunidade, o curso e o Radar. Nas janelas altas a faixa fechada mediu 53 px com alvos de 44 px. Abrir os detalhes, fechar e aceitar preservou a posição da cena. Não houve eventos antes da permissão, após recusa ou com DNT ou GPC. A verificação usou emulação de navegador, sem iPhone físico.
- ESLint nos arquivos alterados e `git diff --check` passaram. Na raiz, `python3 -B scripts/check-design.py` informou cinco achados conhecidos, nenhum novo e nenhum erro de tokens. Sem publicação ou alteração de configuração em produção.
