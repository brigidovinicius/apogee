# Aulas privadas e preparação da compra avulsa

As inscrições dependem da configuração de [produtos avulsos](produtos-avulsos.md). O Capítulo 2 funciona em texto com exercícios e simulações. O painel e o volume para gravações foram publicados em 15/12/2026. O envio de vídeos pode ser feito posteriormente e independe do pagamento.

## Enviar as aulas

1. Entre com uma conta administrativa. Acesse **Cursos avulsos** no painel, em `/admin/cursos`.
2. Preencha o título, o número do módulo e a posição da aula dentro do módulo. A ordem segue esses números. Cada posição aceita uma única aula.
3. Selecione um MP4 de até 2 GiB. Para reprodução nos navegadores, prefira vídeo H.264 com áudio AAC. A legenda opcional usa WebVTT em português, até 2 MiB. Adicione até oito materiais em PDF, CSV ou TXT com até 32 MiB por arquivo.
4. Desmarque **Aula pronta para compradores** para manter um rascunho. Se a opção estiver marcada, a aula fica disponível a quem já tiver direito de compra válido. Nenhuma opção do painel habilita pagamentos ou concede uma compra.
5. Clique em **Salvar aula**. Aguarde a atualização da lista. Abra **Ver prévia** e confira reprodução, avanço, legenda no controle do vídeo, som e os downloads. A prévia inclui os rascunhos e exige administrador.
6. Em **Editar**, deixe o campo de vídeo vazio para manter o original. Envie um novo para substituí-lo. Desmarque os arquivos que deseja retirar. Para ocultar a aula, desmarque a opção de aula pronta e salve. Se alguém tiver alterado a lista em outra aba, atualize a página antes de tentar novamente.

O navegador envia partes de até 2 MiB pela mesma origem HTTPS. Em caso de falha de rede, tenta novamente a parte atual até duas vezes. Depois de uma interrupção definitiva, selecione e envie o arquivo de novo. Um envio incompleto não troca a versão anterior. O painel confere estrutura básica, tamanho e integridade do transporte. Confira também a reprodução dos arquivos finais, pois o servidor não transcodifica vídeos nem garante compatibilidade de codecs.

## Volume, acesso e recuperação

O serviço web usa o volume nomeado `apogee_site_course_library` em `/app/course-library`, sob o usuário do processo, separado da aula de Nota Fiscal. O diretório é privado e está excluído do Git, do contexto Docker e da pasta pública. No primeiro deploy confira permissão 0700, dono do processo, gravação no volume e persistência após recriação do web. Reserve espaço para arquivos e backups. O servidor interrompe novos envios que consumiriam a reserva de 5 GiB do disco. O catálogo e os blocos permanecem no volume ao substituir a imagem.

Os arquivos são divididos em partes imutáveis. O SHA-256 de cada parte é validado no envio. Uma revisão do catálogo só é criada depois de conferir os arquivos. A criação exclusiva impede sobrescritas concorrentes. Cada leitura procura o arquivo na revisão atual após consultar a sessão e o direito de acesso. Todo GET, HEAD ou pedido parcial novo passa pela autorização. Um download já entregue não pode ser recuperado pelo servidor. O acesso administrativo usa a conta ativa do administrador, sem assumir compras de alunos.

As revisões anteriores, partes incompletas e arquivos substituídos ficam fora do catálogo ativo e ocupam disco. A identificação de envio vence em 24 horas. Não há exclusão automática. Monitore capacidade e faça qualquer limpeza apenas com inventário, backup e autorização. Para backup, suspenda novos envios no período de cópia e preserve o volume inteiro, incluindo o subdiretório `catalog`. Guarde cópia privada e cifrada fora da VPS. Teste a restauração em volume separado antes da abertura. Uma reversão de código deve preservar o volume e os arquivos, sem expô-los por um servidor estático.

## Migração de compra

A 0033 foi aplicada na VPS em 15/12/2026 após backup, restauração e ensaio. Consulte o [registro da operação](apogee-routine-vps-deploy.md). Para conferir a instalação a partir do host, use `docker exec -e DATABASE_SSL_MODE=require apogee-site-web-1 node scripts/course-purchase-migrate.mjs --check`. Com `pending=false` e `changed=false`, a etapa está concluída. As instruções de aplicação abaixo servem para bases que ainda apresentem a pendência.

O SQL `0033_course_purchase.sql` cria só a tabela de compras e o índice. Ele e `0032_member_activity.sql` continuam avulsos. O script não adiciona registros retroativos ao journal, não aplica outras migrações e não interfere na eventual `0034_member_notifications.sql`. As aulas ficam fora do banco. Não executar `db:migrate` genérico para implantar esta alteração.

1. Antes de qualquer operação na base de destino, obter autorização. Conferir revisão, origem da conexão, TLS, dono e espaço. A imagem web contém o verificador e os SQLs. Executar no diretório da aplicação com o ambiente já configurado, sem imprimir a conexão.
2. Usar `node scripts/course-purchase-migrate.mjs --check`. Sem argumentos o comportamento é o mesmo. A transação é somente leitura. O verificador espera o banco `apogee_membros`, o papel `apogee_app`, os 32 hashes e datas de 0000 até 0031, as tabelas e o índice de 0032 e o hash aprovado de 0033. Havendo divergência ou tabela parcial, interromper e reconciliar separadamente.
3. Se o resultado for `pending=true`, obter backup consistente e testar a restauração em outra base. Manter checkout e identificadores do curso desligados. Somente depois de autorização para aplicar a migração e de comprovar o backup, executar `node scripts/course-purchase-migrate.mjs --apply --backup-verified`. A opção de backup é uma confirmação do operador. Ela não cria o backup.
4. A aplicação usa transação, trava exclusiva por migração, limite de espera e validação de colunas, dono, restrições e índice. Rodar a conferência novamente e esperar `pending=false` e `changed=false`. Uma segunda aplicação no mesmo esquema retorna sem alterações. Falhas antes do commit revertem a transação.
5. Para recuar após o commit, manter a venda suspensa, restaurar apenas o código anterior e conservar a tabela aditiva. Se já houver compras, preservar os identificadores, o webhook, o processamento de estornos e a entrega aos titulares. Não apagar registros nem restaurar uma cópia antiga sobre transações posteriores. Qualquer recuperação de dados exige outro plano e autorização.

## Antes da abertura

- Conferir os três módulos em texto, as 40 práticas e os 27 exemplos. Para incluir gravações na oferta, validar a ordem e os arquivos disponíveis para compradores antes de atualizar a página.
- Confirmar backup e recuperação, catálogo exclusivo, acesso como aluno sem administração e bloqueio de rascunhos, produtos alheios e compras estornadas. Evitar publicar duas implementações concorrentes de sala ou alterar direitos de assinatura durante a integração.
- Repetir o percurso de pagamento, e-mail e devolução em sandbox com a versão final das aulas. Consultar o [ensaio anterior](curso-avulso-sandbox-20261215.md).
- Configurar o pagamento de R$ 97,00, o webhook e a oferta comercial conforme [produtos avulsos](produtos-avulsos.md) somente após a autorização de abertura. Conferir monitoramento de envios, eventos repetidos e estornos.
