# Aquisição e desempenho da Apogee

## Aquisição e acessibilidade

A prévia local do SHA `bff017fe275f83513a8d8184f336488193333120` usou PostgreSQL isolado, contas fictícias e o navegador interno.

- A Home abriu o cadastro gratuito com `next=/membros` e os planos em `/comunidade#planos`. O cadastro válido passou pelo questionário de perfil e abriu `/membros`.
- No cadastro com e-mails divergentes, o foco voltou para **Confirme seu e-mail**. O campo recebeu `aria-invalid` e o vínculo com a mensagem **Os e-mails precisam ser iguais**.
- A janela do provedor Google simulado mostrou um aviso de cancelamento e permitiu nova tentativa. Na tentativa seguinte, a sessão local do Better Auth encaminhou a aba original a `/membros/oportunidades`. O provedor externo não participou deste teste.
- Foram capturados zero lotes com a medição recusada, 11 lotes no intervalo de consentimento ativo e zero após a revogação. Os lotes permitidos incluíram as navegações da Home para cadastro e planos e a visualização do preço anual. O coletor local observou os quatro campos previstos e a ausência de cookies e referer.
- O checkout Stripe, em modo de teste, voltou a `/membros/assinatura` com `next=/membros` e mostrou a assinatura ativa. O sandbox registrou uma fatura de R$ 1.438,80 em estado `paid` e os eventos `checkout.session.completed`, `customer.subscription.created` e `invoice.paid`. O cartão e a conta eram fictícios. [Cartões Stripe de teste](https://docs.stripe.com/testing#cards)
- A árvore de acessibilidade expôs os nomes dos campos, títulos e botões. Home, cadastro e planos passaram na verificação de reflow em 320 e 640 px, sem rolagem horizontal. O navegador registrou ampliação de página 2× por emulação. A leitura em um leitor de tela nativo e o zoom nativo do navegador continuam pendentes.

## Linha de base de desempenho

A revisão ativa durante a coleta foi `f8f03b7500a5e6b701299ceba18937f5e0bd3550`. Foram realizadas três navegações por rota e dispositivo no navegador interno, com cache do navegador desativado e observação até o carregamento e a leitura das fontes concluírem. Desktop usou 1280 × 900 e a rede e CPU disponíveis. Mobile usou 390 × 844, CPU 4× mais lenta, latência de 80 ms e download de 10 Mbit/s emulados. A sessão da rota pública do Radar redirecionou para o catálogo autenticado, onde foram coletadas as amostras de laboratório.

| Perfil | Rota | TTFB mediano | LCP mediano | CLS mediano |
| --- | --- | ---: | ---: | ---: |
| Mobile | Home | 266 ms | 852 ms | 0,092 |
| Mobile | Radar autenticado | 828 ms | 1.236 ms | 0,109 |
| Mobile | Blog | 352 ms | 880 ms | 0,000 |
| Desktop | Home | 224 ms | 1.336 ms | 0,000 |
| Desktop | Radar autenticado | 502 ms | 1.332 ms | 0,123 |
| Desktop | Blog | 264 ms | 816 ms | 0,000 |

O elemento de LCP na Home foi o H1 nas seis amostras. A fonte ornamental GFS Didot transferiu cerca de 80,9 kB nas amostras em que foi solicitada. A renderização da Home aguarda a disponibilidade de recursos e consulta a sessão quando existe cookie. A faixa de oportunidades do Radar já fica sob Suspense.

No Radar, a observação de CLS identificou movimentação do rodapé e do contêiner da área de membros. O filtro abriu por teclado. A coleta de duração dessa interação não retornou entradas acima do limiar configurado de 16 ms.

O Chrome UX Report não apresentou dados de campo para as três URLs públicas consultadas. As amostras locais descrevem apenas as condições acima. [Chrome UX Report](https://cruxvis.withgoogle.com/)

## Carregamento do Radar

O estado de carregamento do Radar usa a mesma grade da área de membros e reserva uma altura de viewport para o conteúdo. O rodapé sai da primeira dobra enquanto o catálogo é consultado. O navegador interno mostrou o aviso de carregamento e, em seguida, o catálogo. O link **Para você** abriu as recomendações e exibiu as duas oportunidades da conta fictícia.

O teste A/B usou o mesmo PostgreSQL descartável, a mesma conta, os mesmos perfis de dispositivo e três navegações por perfil em cada revisão. A fonte sintética do Radar acrescentou 750 ms de latência em ambos os lados.

| Perfil | CLS antes | CLS depois |
| --- | ---: | ---: |
| Desktop, 1280 × 900 | 0,068 | 0,000 |
| Mobile, 390 × 844 | 0,000 | 0,000 |

O CLS ficou em zero nas seis amostras do candidato. A medida local isolou a troca do estado de carregamento pelo catálogo. A Home, suas fontes e o Blog seguem com a linha de base acima. Velocidade percebida e Web Vitals de campo exigem coleta adicional representativa.

Typecheck, lint, build e os 924 testes locais passaram. O lint manteve três avisos conhecidos. O Impeccable 0.1.32 registrou três achados conhecidos, zero novos e zero erros de tokens.
