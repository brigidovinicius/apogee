# Radar Para você

O piloto cruza as preferências privadas da conta com o catálogo publicado do Radar. A entrada fica em **Radar → Para você**. Em **Meu perfil → Editar perfil e interesses**, a pessoa pode atualizar suas respostas sobre si.

O questionário privado reúne identificação atual, interesses, área profissional e formação. A área profissional e a formação são opcionais. A pergunta profissional aceita **Não trabalho no momento**, **Outra área** e **Prefiro não informar**. Área profissional e os novos temas e perfis de público ficam registrados para uso futuro. As correspondências já estabelecidas continuam usando os mesmos critérios.

Em **Para você → Preferências de oportunidades**, a pessoa escolhe os tipos de oportunidade, a modalidade, a localização e os avisos. O motor exclui fichas vencidas, incompatibilidades acadêmicas conhecidas e indicações ocultadas pelo membro. Os cartões mostram o motivo da recomendação e usam as mesmas prévias e permissões do catálogo.

## Preenchimento do perfil

- Contas criadas a partir da ativação escolhem pelo menos um perfil e um interesse no início do onboarding, antes de entrar na área de membros. Depois de salvar, a plataforma abre a página que a pessoa tentou acessar.
- Contas anteriores recebem o convite após entrar na área de membros quando falta a bio, uma escolha de perfil ou um interesse. O convite abre a edição correspondente e pode ser adiado na aba durante a sessão. A bio é opcional.
- Na página **Meu perfil**, o titular pode editar nome, foto e bio e acessar **Editar perfil e interesses**. As respostas e os controles pessoais ficam restritos ao titular.
- Contas anteriores podem remover todas as respostas do questionário. Contas do onboarding obrigatório precisam manter pelo menos um perfil e um interesse.
- Na ativação, configure `APOGEE_RADAR_PROFILE_REQUIRED_FROM` com a data e hora do corte em UTC no serviço web e preserve o mesmo valor nos deploys seguintes. O fluxo usa as preferências existentes e dispensa uma nova migração.
- A validação local no navegador interno usa um cadastro sintético com um link direto do Radar. O acesso fica bloqueado até selecionar perfil e interesse e volta à rota de origem após salvar. Em conta anterior, o botão **Completar meu perfil** abre as preferências, e as escolhas permanecem salvas ao reabrir o formulário.

## Avisos

O envio fica desativado por padrão. A operação usa o provedor de e-mail de membros, requer a opção escolhida na conta e envia apenas a endereços verificados. O resumo usa a semana de Brasília. A opção de prazos próximos pode enviar um aviso adicional para fichas com prazo de até 72 horas. A fila verifica a data em que a ficha apareceu no catálogo, a elegibilidade, a modalidade e a existência de um prazo útil. Uma rechecagem da fonte não reinicia a idade da oportunidade.

Para gerar aviso, a oportunidade precisa combinar com pelo menos um perfil e um interesse escolhidos pela pessoa. Os avisos incluem o motivo, o prazo, a ficha no Radar e o link para ajustar ou pausar a preferência. O histórico impede avisos repetidos da mesma oportunidade. O orçamento diário da rodada usa UTC e conta tentativas. O padrão é 10, configurável de 1 a 50.

## Operação do piloto

- Site e Radar são serviços distintos. A migração de membros é `0031_radar_preferences.sql`. O Radar fornece a data de publicação no contrato de catálogo existente. A recomendação em tela aceita o contrato anterior durante uma atualização gradual.
- Com o envio aprovado, configurar `RADAR_PROFILE_MAIL_ENABLED`, `RADAR_PROFILE_MAIL_SECRET` com pelo menos 32 caracteres e o orçamento `RADAR_PROFILE_MAIL_DAILY_LIMIT` no serviço web. O agendador do ambiente pode chamar `POST /api/internal/radar/preference-mail` usando o segredo no cabeçalho `Authorization: Bearer …`. Uma rodada examina até cinco contas e responde com contagens agregadas.
- A rodada só envia oportunidades publicadas após a ativação dos avisos pela pessoa e dentro dos últimos sete dias. Convém observar o volume de indicações por perfil. Uma amostra com pouca oferta para founders indica a necessidade de ampliar as fontes de fomento e aceleração.
- A reversão do envio usa `RADAR_PROFILE_MAIL_ENABLED=false`. Preferências e indicações ocultadas ficam no banco de membros.

## Verificação local

- PostgreSQL temporário aplicou as 32 migrações registradas e verificou preferências, isolamento por conta e exclusão em cascata.
- A verificação isolada do motor executou dez cenários sintéticos, incluindo os seis perfis, combinações, localização, prazo e ocultação. Uma amostra de 26 fichas reais do Radar exercitou as indicações para estudante de Computação, entusiasta de IA e founder.
- `node --test --test-concurrency=1 tests/radar-*.test.mjs` passou com 157 testes. O typegen, o typecheck e o build otimizado da prévia local passaram. A integração do serviço Radar passou com 70 testes, incluindo a entrega da data de publicação e sua estabilidade após nova conferência da fonte.
- Em 27/11/2026, no navegador interno, duas contas temporárias usaram o login da Apogee com um catálogo de cinco fichas de teste. A troca de IA por Artes e design substituiu a indicação temática e conservou os hackathons de Builder. A troca de Builder por Founder trouxe uma aceleração e conservou o workshop de Design.
- Em 30/11/2026, no navegador interno, uma conta antiga com Radar preenchido e bio vazia recebeu o lembrete, abriu a edição, salvou a bio e removeu todas as preferências do Radar. Ao reabrir o formulário, as escolhas estavam vazias. Outra conta viu a bio sem ter acesso aos controles do titular. Passaram os 208 testes de membros, Radar e calendário, além de typegen e TypeScript.
- Na revisão do questionário, o navegador interno confirmou a gravação de **Outra área** com texto próprio, **Não trabalho no momento** e área profissional em branco. O interesse **Mundo acadêmico** ficou salvo, e a edição do perfil conservou o resumo semanal no formulário de oportunidades. Passaram 209 testes, typegen e TypeScript.
- Na integração com a interface publicada em `539468f`, **Para você** manteve o acesso ao catálogo no estado vazio. O navegador interno confirmou os destinos dos atalhos de perfil e oportunidades por teclado a 320 px. O Impeccable registrou zero achados novos e zero erros de tokens.
- A ocultação persistiu após recarregar, ficou restrita à conta que a fez e a segunda conta manteve sua recomendação. A navegação da ficha retornou à aba **Para você**.
- A entrega real de e-mail permanece pendente. O envio ficou desativado na prévia.
