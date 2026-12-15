# Recomendações da Apogee e Radar Para você

A central em **Notificações** cruza as preferências da conta com o Radar, a Caixa de Ferramentas e os Benefícios. O Radar mantém uma lista própria de até 12 oportunidades. A lista do Radar fica em **Radar → Para você**. Em **Meu perfil → Editar perfil e interesses**, a pessoa pode atualizar suas respostas sobre si.

O questionário privado reúne identificação atual, interesses, área profissional, formação e idiomas. A área profissional, a formação e os idiomas são opcionais. A pergunta profissional aceita **Não trabalho no momento**, **Outra área** e **Prefiro não informar**. A seleção considera temas acadêmicos e científicos e perfis de pesquisa e atuação profissional. Empresa, cargo e instituição ficam fora da pontuação.

Em **Para você → Preferências de oportunidades**, a pessoa escolhe os tipos de oportunidade, a modalidade e a localização. A entrega fica em **Notificações → Preferências**. O motor exclui fichas vencidas, incompatibilidades acadêmicas conhecidas e indicações ocultadas pelo membro. Os cartões mostram o motivo da recomendação e usam as mesmas prévias e permissões do catálogo.

## Preenchimento do perfil

- Contas criadas a partir da ativação escolhem pelo menos um perfil e um interesse no início do onboarding, antes de entrar na área de membros. Depois de salvar, a plataforma abre a página que a pessoa tentou acessar.
- Contas anteriores recebem o convite após entrar na área de membros quando falta a bio, uma escolha de perfil ou um interesse. O convite abre a edição correspondente e pode ser adiado na aba durante a sessão. A bio é opcional.
- Na página **Meu perfil**, o titular pode editar nome, foto e bio e acessar **Editar perfil e interesses**. A edição fica restrita ao titular. O aviso do formulário informa a visibilidade das respostas para a gestão verificada.
- Contas anteriores podem remover todas as respostas do questionário. Contas do onboarding obrigatório precisam manter pelo menos um perfil e um interesse.
- Na ativação, configure `APOGEE_RADAR_PROFILE_REQUIRED_FROM` com a data e hora do corte em UTC no serviço web e preserve o mesmo valor nos deploys seguintes. O corte do cadastro continua independente da migração da central.
- A validação local no navegador interno usa um cadastro sintético com um link direto do Radar. O acesso fica bloqueado até selecionar perfil e interesse e volta à rota de origem após salvar. Em conta anterior, o botão **Completar meu perfil** abre as preferências, e as escolhas permanecem salvas ao reabrir o formulário.

## Tags e idiomas

O sino na área de membros abre **Notificações**. Expanda **Meu perfil e interesses** para conferir as escolhas que a central leu do mesmo cadastro usado pelo Radar. O link de edição leva a **Perfil e interesses**. O contador retorna apenas o número de itens ainda não lidos. O resumo das escolhas permanece disponível mesmo quando nenhuma oportunidade combina com o perfil.

A pergunta sobre idiomas aceita 17 opções, incluindo Libras. Cada nível pode ser A1, A2, B1, B2, C1, C2 ou nativo. A opção **Não informado** remove a resposta correspondente. Os níveis ficam no objeto `settings.languages` da preferência existente. Um formulário anterior à inclusão da pergunta mantém as respostas já salvas. O titular e os gestores verificados com acesso auditado à ficha individual podem ver os níveis. O perfil público e a consulta de interesses do conector não incluem esses dados.

- Sem nenhum idioma informado, o Radar mantém oportunidades com exigência de idioma para conferência. O cadastro não presume português ou inglês.
- A partir do primeiro idioma, considera-se a lista informada. Uma exigência inequívoca de idioma ausente ou acima do nível declarado descarta a oportunidade. Uma condição simples como “Inglês B2 ou espanhol B1” aceita quem atende a uma das opções. Uma condição com “e” requer as duas.
- O motor usa trechos de requisitos em português ou inglês. O título, o país e o idioma de uma página externa não comprovam exigência de proficiência. A identificação é limitada a padrões de texto conhecidos. Condições complexas continuam sujeitas à conferência da ficha.
- Para expressões descritivas, a referência editorial inicial é A2 para básico, B1 para intermediário e C1 para avançado ou fluente. Um nível compatível com essas expressões ainda requer conferência. O sistema não certifica equivalência nem posse de comprovantes. A comprovação de idioma, a nota em prova e condições pendentes impedem alertas automáticos e e-mails de oportunidade. O nível informado pelo membro não é reproduzido na mensagem.

## Leitura opcional pelo conector

A ferramenta `get_my_interests` recebe um objeto vazio e consulta apenas as tags válidas em `profiles` e `interests` da conta que autorizou a conexão. Devolve identificadores, rótulos e o link de edição, inclusive listas vazias se a conta não escolheu tags. O escopo OAuth `interests:read` exige consentimento próprio. O escopo `account:read`, tokens anteriores e sua renovação não concedem esse acesso. O conector não recebe curso, empresa, localização, idiomas ou preferências de entrega nessa consulta. O uso da central independe da conexão a aplicativos externos.

## Seleção e histórico

1. O site valida a identidade no servidor. Filtra itens ativos, acesso, vigência, disponibilidade e incompatibilidades conhecidas. Ferramentas exigem assinatura anual vigente ou acesso administrativo. Benefícios usam apenas campos de prévia e excluem itens com registro de resgate da conta. Exibir a central ou o contador preserva as cotas. A ficha continua responsável por suas próprias verificações.
2. Um interesse vale 20 pontos e um perfil vale 10, uma vez por dimensão. Curso, área profissional e etapa podem somar até 3, 2 e 1 ponto, respectivamente, quando aplicáveis. A central exige pelo menos 10 pontos. As categorias e exceções editoriais da Caixa e de Benefícios ficam em `lib/recommendations/affinity.ts`. Para adicionar uma categoria, valide seu identificador, os assuntos e os perfis com a curadoria e acrescente casos positivos e negativos aos testes. Categorias desconhecidas sem regra de item ficam de fora.
3. A central prioriza prazos confirmados, requisitos com menor incerteza e afinidade. Prazo, publicação e identificador resolvem empates. A primeira passagem evita concentrar os três lugares em um catálogo. O limite é de três novos registros por conta por dia de São Paulo. O alerta de prazo pode reapresentar uma única vez, em outro dia, uma oportunidade com inscrição confirmada e até 72 horas restantes. O lembrete mais recente substitui a primeira indicação na tela. Se o Radar falhar, a central reserva uma vaga para a recuperação.
4. Ao acessar a área de membros, o sino consulta `POST /api/membros/notificacoes`. A contagem pode usar até 15 minutos de cache por conta. Abrir `/membros/notificacoes` atualiza a seleção e revalida a disponibilidade. A geração ocorre sob demanda e a leitura exige ação explícita. O membro pode filtrar, marcar uma ou todas como lidas e ocultar itens. A central e a aba Para você compartilham os descartes do Radar. O descarte exclui o item de futuros e-mails.
5. A lista exibe até 30 dias de itens ainda válidos. O banco mantém as referências, datas, leitura e descartes para impedir repetições, sem copiar conteúdo privado para a central. As chaves estrangeiras removem esse histórico na exclusão da conta. Alterar interesses reaplica os critérios ao histórico e preserva o limite diário.

## E-mails de recomendações

Em `/membros/notificacoes/preferencias`, os assuntos na plataforma e por e-mail são independentes. Novas contas começam com os e-mails desativados. As inscrições anteriores continuam restritas ao Radar. Ao ampliar a seleção por e-mail, a data de adesão é renovada para impedir entregas retroativas. O formulário antigo do Radar edita apenas filtros.

O resumo semanal de Brasília inclui até cinco itens novos com interesse e perfil correspondentes, fontes habilitadas, acesso vigente e público compatível. A publicação precisa estar nos últimos sete dias e ser posterior ou igual à adesão. A Caixa usa a criação como limite conservador, e Benefícios usa a primeira publicação auditada. Sem essas datas, a indicação pode aparecer na central. O Radar também exige verificação recente, modalidade e público confirmados e pelo menos seis horas até o encerramento. A opção adicional de prazo permite um e-mail extra por dia com itens ainda não enviados, com até 72 horas restantes.

O rodapé traz **Gerenciar preferências** e **Cancelar e-mails de recomendações**. O link opaco não exige login. GET pede confirmação. POST com `List-Unsubscribe=One-Click` desliga os e-mails de recomendações de todos os catálogos e invalida as pendências. A confirmação repetida é segura. A reinscrição gera outro token. A fila confere preferências, publicação, elegibilidade e acesso antes da entrega e das novas tentativas. O provedor recebe os dois cabeçalhos de cancelamento da RFC 8058 somente nas recomendações. A central, resumos de coleções, alertas de edições e e-mails da conta seguem independentes.

## Operação

- O servidor web precisa de `0031_radar_preferences.sql` e da migração pontual `drizzle/0034_member_notifications.sql`. Assim como 0032, esta mudança é aplicada diretamente em transação, fora do diário automático do Drizzle. Confira a versão da VPS e o esquema antes de aplicar. Não execute uma migração geral para instalar esta mudança. Consulte o [procedimento de entrega](notificacoes-entrega.md).
- O serviço de e-mail de membros deve estar configurado e o destinatário precisa ter e-mail verificado. `RADAR_PROFILE_MAIL_ENABLED`, `RADAR_PROFILE_MAIL_SECRET` (pelo menos 32 caracteres) e `RADAR_PROFILE_MAIL_DAILY_LIMIT` conservam seus papéis. O orçamento é de tentativas por dia UTC, padrão 10, mínimo 1 e máximo 50. Cada chamada autenticada ao `POST /api/internal/radar/preference-mail` processa até cinco contas. Preserve o agendador existente. A rota não autenticada retorna 401 quando ativa ou 404 quando desativada.
- Confira cobertura e descartes por fonte em agregados. Uma proporção alta de descartes ou concentração em poucos temas merece revisão da curadoria. A leitura é uma ação explícita e não comprova clique, inscrição ou resgate.

```sql
select source, urgent, count(*) as geradas,
       count(read_at) filter (where dismissed_at is null) as lidas_sem_descarte,
       count(dismissed_at) as descartadas
from member_notification
where created_at >= now() - interval '30 days'
group by source, urgent
order by source, urgent;
```

## Registro histórico do piloto original

- PostgreSQL temporário aplicou as 32 migrações registradas e verificou preferências, isolamento por conta e exclusão em cascata.
- A verificação isolada do motor executou dez cenários sintéticos, incluindo os seis perfis, combinações, localização, prazo e ocultação. Uma amostra de 26 fichas reais do Radar exercitou as indicações para estudante de Computação, entusiasta de IA e founder.
- `node --test --test-concurrency=1 tests/radar-*.test.mjs` passou com 157 testes. O typegen, o typecheck e o build otimizado da prévia local passaram. A integração do serviço Radar passou com 70 testes, incluindo a entrega da data de publicação e sua estabilidade após nova conferência da fonte.
- Em 27/11/2026, no navegador interno, duas contas temporárias usaram o login da Apogee com um catálogo de cinco fichas de teste. A troca de IA por Artes e design substituiu a indicação temática e conservou os hackathons de Builder. A troca de Builder por Founder trouxe uma aceleração e conservou o workshop de Design.
- Em 30/11/2026, no navegador interno, uma conta antiga com Radar preenchido e bio vazia recebeu o lembrete, abriu a edição, salvou a bio e removeu todas as preferências do Radar. Ao reabrir o formulário, as escolhas estavam vazias. Outra conta viu a bio sem ter acesso aos controles do titular. Passaram os 208 testes de membros, Radar e calendário, além de typegen e TypeScript.
- Na revisão do questionário, o navegador interno confirmou a gravação de **Outra área** com texto próprio, **Não trabalho no momento** e área profissional em branco. O interesse **Mundo acadêmico** ficou salvo, e a edição do perfil conservou o resumo semanal no formulário de oportunidades. Passaram 209 testes, typegen e TypeScript.
- Na integração com a interface publicada em `539468f`, **Para você** manteve o acesso ao catálogo no estado vazio. O navegador interno confirmou os destinos dos atalhos de perfil e oportunidades por teclado a 320 px. O Impeccable registrou zero achados novos e zero erros de tokens.
- A ocultação persistiu após recarregar, ficou restrita à conta que a fez e a segunda conta manteve sua recomendação. A navegação da ficha retornou à aba **Para você**.
- A entrega real de e-mail permanece pendente. O envio ficou desativado na prévia.
