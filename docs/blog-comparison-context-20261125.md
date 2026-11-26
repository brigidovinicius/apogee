# Contexto complementar das comparações — 25/11/2026

O teste real preservando os dois trechos originais e todos os fatos críticos mediu um pedido de 23.554 bytes após incluir a fonte financeira oficial Google. O limite anterior de 18.000 bytes impedia construir esse dossiê, mesmo com créditos gratuitos disponíveis; a nova fonte era capturada, mas a comparação não era solicitada.

A comparação pela API admite até 24.000 bytes na contagem conservadora já existente. Texto continua em 12.000; Google continua com seus limites anteriores. Não há alteração de modelo, preço, benefício, saldo pago, recarga, teto monetário ou contagem diária. Permanecem US$ 5 por ciclo, US$ 0,25 por dia, US$ 0,05 por artigo, Google 180 mil tokens/dia e 900 mil/semana, 40/280 chamadas e reserva de cota de 20%.

O planejamento usa o envelope maior apenas quando a autorização de créditos gratuitos e seu orçamento estão válidos. A geração ainda tenta Google primeiro para a comparação; se o pedido completo exceder o transporte Google, permite a API gratuita. Se essa autorização faltar, o planejamento volta ao envelope Google. Fatos críticos e pendentes, trechos completos anteriores, autores e recibos permanecem protegidos, com mínimo de 90%.

Passaram 186 testes do worker e os 106 cenários de PostgreSQL em isolamento sem rede e sem provedores. Os testes novos cobrem três fontes com todo o contexto original, bloqueio acima de 24.000, limites financeiros inalterados, retorno ao Google e ausência de chamada sem autorização gratuita. Não há migração ou alteração do site/painel. Build, piloto real, CI e ativação são etapas separadas.
