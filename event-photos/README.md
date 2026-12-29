# Eventos e mídias na Apogee

A área **Eventos** fica em `/membros/eventos`. A agenda usa o catálogo em `make-it-fly-current/lib/eventos/catalogo.ts`. A primeira mídia é do **Codex Community Workshop de Florianópolis**, realizado em 21/11/2026. A agenda tem um estado vazio até existir uma oportunidade com inscrição oficial. A página do workshop tem acesso à gravação já publicada no fluxo do evento e oferece download de MP4 quando o operador importa um arquivo autorizado.

## VPS Hostinger em 26/11/2026

O diagnóstico foi feito por SSH em `apogee-vps`, hostname `srv1439756`, por volta de 12h23 de Brasília. O Docker Compose estava na versão 5.5.1. O checkout do site em `/opt/apogee-site/repo` estava limpo no SHA `fa1f16c8af5af903a52ecee0df01a8067a3e557b`, a imagem do site estava saudável nesse SHA, e essa é a base da branch do piloto.

| Recurso | Medição |
| --- | --- |
| CPU | 2 vCPUs x86-64, carga de 1,49 / 1,18 / 1,13 em 1, 5 e 15 min |
| CPU e pressão | Nas três amostras recentes de 1 s, 33–44% de CPU ociosa, 3–7% de steal e 0% de iowait. PSI CPU some de 10,70% em 10 s. |
| Memória | 7,8 GiB totais, 4,2 GiB disponíveis. PSI de memória em 0 na janela. |
| Swap | 1,1 GiB em uso de 4,0 GiB. Nenhuma troca nas três amostras recentes de 1 s. |
| Disco | 39 GiB livres de 96 GiB, ext4 em `/`. Docker e `/opt` compartilham esse volume. |
| Site | Contêiner web com 1.003 MiB. Worker do Blog com 429 MiB. PostgreSQL dos membros com 154,5 MiB e 98,88% de uma CPU no instantâneo do Docker. |
| Histórico sysstat | 20–25/11, 47,4–65,7% de CPU ociosa nos agregados diários. Parcial de 26/11 até 12h20 com 61,7% ociosa e steal de 4,0%. |

A VPS também executava Caddy, PgBouncer, backup dos membros, sincronização de Google Calendar, monitoramento e descoberta de benefícios, previews do Blog, Radar com PostgreSQL 17 e workers, e o sistema de locação com PostgreSQL 16, Redis e Uptime Kuma. A área de membros da Apogee usa Next.js 16.4.6, React 19, Better Auth, Drizzle, Postgres.js e PostgreSQL 17. A galeria pública atual usa `bytea` para imagens de até 3 MiB. O contêiner web usa volume de cache Next.js e mounts para o certificado do PgBouncer e GeoIP. O deploy rotineiro usa Git, SSH e Compose. [Runbook do site](../docs/apogee-routine-vps-deploy.md)

**Estimativa de capacidade.** Cabe um piloto pequeno e isolado. Começar com **0,5 vCPU, 768 MiB, 64 processos e até 2 GiB** de espaço para imagens de contêiner e amostra. A CPU é o primeiro gargalo. Fazer a indexação em janela de baixa carga e parar o piloto se a aplicação acusar degradação ou se houver pressão de memória, troca sustentada ou OOM. Validar a margem de memória e a latência no Linux x86-64 antes de importar o álbum todo. O disco comporta a estimativa de **8–10 GiB adicionais** para o álbum de fotos, miniaturas, runtime e até 1 GiB de vídeo, com cópia no próprio volume e sem duplicar o staging. Se a origem também estiver nesse volume, contabilizar os 5,97 GB extras antes do lote.

A listagem de metadados do Drive confirmou 280 JPEGs, **5.967.030.799 bytes** e arquivo de até 34.450.713 bytes. A dimensão de 4.672 × 6.224 px veio da amostra informada. O lote do fotógrafo entrou apenas no inventário de metadados. [Pasta CODEX Fotos](https://drive.google.com/drive/folders/1X6e-cyyU75rMCGX229JoeaE9r3NaV7p1)

## Como funciona

- A Apogee reutiliza a sessão Better Auth e a proteção da conta. Fotos, miniaturas e downloads exigem conta ativa. Com `APOGEE_WORKSHOP_MEDIA_AUDIENCE=members`, a galeria é aberta a contas Free e Premium. A lista explícita continua disponível para pilotos isolados. A permissão da gravação segue o fluxo já existente da Apogee. Com a galeria manual desativada, somente a conta que tem a foto salva pode visualizar ou baixar aquele original. A checagem da conta acontece em cada requisição.
- O Python roda em rede privada e valida um segredo entre o site e o worker. O importador da galeria faz cópia e miniaturas sem rodar YuNet ou SFace. O limite do piloto é 400 fotos por álbum.
- O diretório privado armazena os JPEGs originais, miniaturas de até 640 px, MP4 opcional e SQLite. A escolha evita colocar as mídias grandes ou o processamento no PostgreSQL de membros. O álbum usa SHA-256 por evento para retomar a importação, grava cada estado no banco, finaliza arquivos por rename e preserva a versão do processamento. O importador opera em sequência. Para a busca opcional, a dimensão de análise começa em 1.600 px com decodificação JPEG reduzida. Se ela mudar, os recortes autorizados precisam ser indexados com a nova versão.
- Quem escolhe a busca autoriza o processamento do próprio rosto. O worker registra o aceite e apenas as coordenadas das regiões autorizadas nas fotos originais. O aceite e as coordenadas expiram após 30 dias e podem ser removidos pelo atendimento de privacidade. A busca fica limitada à conta e ao evento e aguarda uma região individual ou um conjunto de fotos autorizado. Durante a consulta, a imagem enviada e os recortes são lidos em memória. A cópia da selfie é liberada assim que o vetor de consulta é extraído. Os vetores usados na comparação também são descartados antes de salvar os resultados. A consulta aceita JPEG/PNG até 8 MiB e 16 MP, tem limite de 80 segundos e usa uma busca ativa por vez, com até seis consultas por minuto por conta.
- O botão **Encontrar minhas fotos** abre o painel e mostra a verificação de conta quando necessário. Depois do aceite, **Buscar com meu rosto** abre a câmera sem microfone. **Tirar selfie e buscar** captura um quadro, encerra a câmera e envia o JPEG. Quando faltam referências autorizadas, apenas o Workshop oferece validar a selfie sem realizar a busca.
- **Minhas fotos salvas** guarda no banco privado apenas o ID da conta, do evento e da foto original, com a data do vínculo. A busca salva automaticamente os resultados confirmados sem duplicar vínculos. As fotos salvas continuam visíveis ao entrar novamente na conta. A exclusão da foto do álbum ou do álbum remove os vínculos correspondentes.
- Quando houver expiração configurada para a galeria, ela bloqueia visualização e downloads imediatamente. O álbum do Workshop pode ser cadastrado com `--no-expiry`; a expiração do aceite facial continua valendo. Com o serviço ativo, a rotina verifica a expiração a cada minuto e apaga dados e cópias locais. `delete-photo`, `delete-video` e `delete-album` atendem exclusões antecipadas. A interface aponta para o contato de privacidade. O operador precisa localizar todas as fotos aplicáveis e tratar separadamente mídia original no Drive, cópias de segurança e downloads já realizados. Se o serviço ficar suspenso, o expurgo ocorre na retomada ou por comando administrativo.

Antes de ativar o álbum real, registre o público, o prazo e a autorização para distribuir a mídia. O aceite de reconhecimento é separado e vale para o rosto da própria pessoa. A autorização precisa estar vigente no cadastro das regiões e na consulta. [LGPD, arts. 5º, 8º, 11 e 18](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)

### Modelos e dependências

Arquivos fixados no commit OpenCV Zoo `48b10fa505aeb51fbd127fc60a5c660040e823b7`. O bootstrap verifica SHA-256 dos ONNX e inclui as licenças verificadas no diretório dos modelos.

- YuNet `face_detection_yunet_2023mar.onnx`, MIT. [Licença YuNet](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/LICENSE)
- SFace `face_recognition_sface_2021dec.onnx`, Apache 2.0. [Licença SFace](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/LICENSE)
- OpenCV Python headless 4.13.0.92, Apache 2.0 com componentes licenciados separadamente no wheel. [OpenCV](https://github.com/opencv/opencv-python/blob/4.x/LICENSE.txt) · [Avisos de terceiros](https://github.com/opencv/opencv-python/blob/4.x/LICENSE-3RD-PARTY.txt)
- NumPy 2.4.6, BSD-3-Clause e avisos dos componentes empacotados. Pillow 12.2.0, MIT-CMU. Gunicorn 23.0.0, MIT. Packaging 26.2, Apache-2.0 ou BSD-2-Clause. [NumPy](https://github.com/numpy/numpy/blob/v2.4.6/LICENSE.txt) · [Pillow](https://github.com/python-pillow/Pillow/blob/12.2.0/LICENSE) · [Gunicorn](https://github.com/benoitc/gunicorn/blob/23.0.0/LICENSE) · [Packaging](https://github.com/pypa/packaging/blob/26.2/LICENSE)

## Executar o piloto isolado

Use uma conta de teste na Apogee local e um diretório temporário com JPEGs fictícios ou autorizados. No Compose, a cópia de entrada deve ser legível pelo UID 10001. Execute a partir de `event-photos`. A expiração de exemplo deve ser uma data futura no ambiente de teste.

```sh
export ALBUM_INPUT=/caminho/absoluto/lote-sintetico
export ALBUM_SECRET="$(openssl rand -hex 32)"
export ALBUM_EXPIRY=2026-12-03T18:00:00-03:00
album_event=workshop-codex-community-florianopolis

docker compose -p apogee-event-photos build photos
docker compose -p apogee-event-photos run --rm photos python cli.py init "$album_event" \
  --expires "$ALBUM_EXPIRY" --authorization synthetic-test
docker compose -p apogee-event-photos run --rm photos python cli.py import "$album_event" /input
docker compose -p apogee-event-photos run --rm photos python cli.py status "$album_event"
# Se o lote incluir um MP4 aprovado para download
docker compose -p apogee-event-photos run --rm photos python cli.py import-video "$album_event" /input/workshop.mp4
docker compose -p apogee-event-photos up -d photos
```

Para execução nativa, use Python 3.13 em venv. Os comandos CLI são os mesmos; substitua `/input` pelo caminho de entrada e defina `ALBUM_DATA` e `ALBUM_MODELS` fora do Git.

```sh
python3.13 -m venv /tmp/apogee-event-photos-venv
. /tmp/apogee-event-photos-venv/bin/activate
python -m pip install -r requirements.txt
export ALBUM_DATA=/tmp/apogee-event-photos-data
export ALBUM_MODELS=/tmp/apogee-event-photos-models
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
python cli.py models
python -m unittest -v
# Execute init e import como acima, usando o diretório nativo em vez de /input.
gunicorn --bind 127.0.0.1:8786 --workers 1 --threads 4 'service:create_app()'
```

No macOS, se o Python instalado não localizar suas autoridades TLS, use a cadeia local com `SSL_CERT_FILE=/etc/ssl/cert.pem python cli.py models`.

Para o site local, mantenha a configuração de desenvolvimento do Better Auth e PostgreSQL. Configure `APOGEE_WORKSHOP_MEDIA_ENABLED=true`, `APOGEE_WORKSHOP_MEDIA_URL=http://127.0.0.1:8786`, `APOGEE_WORKSHOP_MEDIA_MEMBER_IDS` com os IDs das contas de teste, e o mesmo `ALBUM_SECRET`. Use `APOGEE_WORKSHOP_MEDIA_BROWSE=true` para a opção de galeria. O serviço de fotos usa `ALBUM_SELFIE_ENABLED=true`. No site, use `APOGEE_WORKSHOP_SELFIE_ENABLED=true` para o Codex e `APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED=true` para o Out of Office. Entre com uma conta autorizada e acesse `/membros/eventos`. O navegador solicita acesso à câmera quando a pessoa escolhe tirar a selfie na página do álbum.

### Preparar referências de um participante

1. A pessoa entra em **Encontrar minhas fotos** e dá o aceite.
2. Um administrador abre **Gerenciar marcações autorizadas** na ficha do Workshop, seleciona o participante e a foto, e indica os dois cantos da região que contém apenas o rosto daquela pessoa. O painel lista quem deu aceite e revalida a autorização ao registrar a marcação.
3. Repita nas fotos autorizadas. As marcações ficam internas. A próxima busca do participante usa somente as regiões vinculadas à conta. As fotos encontradas ficam em **Minhas fotos salvas**.

O CLI permanece disponível. Use os limites normalizados de 0 a 1 na imagem orientada, na ordem esquerda, topo, direita e base.

```sh
python cli.py index-opt-in "$album_event" ID_OPACO_DA_FOTO   --member-id ID_DA_CONTA --box 0.25 0.17 0.42 0.53
```

### Busca automática no álbum

A busca automática depende de um registro específico que cubra a comparação dos rostos nas fotos incluídas. Após conferir o alcance do registro, use no serviço privado:

```sh
python cli.py authorize-album-search "$album_event" --authorization-reference "referencia-do-registro"
```

O comando autoriza as fotos disponíveis naquele momento. Inclua `--expires` com data e fuso quando o registro tiver prazo. Novas fotos ficam fora dessa autorização até que o registro atualizado as cubra. `python cli.py disable-album-search "$album_event"` encerra a busca automática e preserva as marcações individuais. A autorização de distribuição do álbum registrada no comando `init` é independente.

Na busca síncrona do Workshop, quem dá aceite no site usa **Buscar com meu rosto**. O serviço compara somente as miniaturas do conjunto autorizado e as marcações da pessoa. A busca do conjunto amplia as miniaturas até 832 px em memória para melhorar a detecção de rostos distantes. A similaridade mínima é 0,55 e a consulta pode levar até 180 segundos. Rostos pequenos nas miniaturas ainda podem ficar abaixo do limite de detecção. A selfie e os vetores ficam em memória durante a consulta. O banco recebe somente os vínculos das fotos encontradas com a conta.

Quando o álbum completo estiver habilitado, o membro pode abrir uma foto e usar **Salvar foto**. As fotos escolhidas e as encontradas pela busca aparecem em **Minhas fotos salvas**. Remover uma foto dos salvos afeta apenas a lista daquela conta. O salvamento manual dispensa a selfie e seu aceite.

A inicialização do worker atualizado mantém álbuns, originais e aceites do volume SQLite, cria as tabelas para coordenadas e fotos salvas e apaga a tabela legada de vetores com `secure_delete`. Regiões anteriormente indexadas como vetores precisam ser cadastradas novamente. Em reversão para o worker anterior, desligue a busca nos dois serviços para evitar retomar a gravação de vetores.

Para exclusões durante o piloto, rode o CLI com as mesmas variáveis e acesso ao volume. Em Docker use `docker compose -p apogee-event-photos run --rm photos python cli.py` seguido dos argumentos. Um registro de exclusão conserva o hash do original até a expiração, para impedir que a reimportação reative a foto.

```sh
python cli.py delete-photo "$album_event" ID_OPACO_DA_FOTO
python cli.py delete-video "$album_event"
python cli.py delete-album "$album_event"
```

## Validação da busca em memória e das fotos salvas

A validação local com imagens fictícias passou em oito testes do worker, TypeScript, ESLint e no fluxo completo pelo navegador. A busca encontrou um original da conta autorizada, salvou seu vínculo, confirmou o download e mostrou o resultado novamente após recarregar a página. O teste também verificou a ausência do botão de revogação, a separação entre contas e a remoção segura da tabela de vetores legados em um banco de teste. A galeria manual e o vídeo permaneceram acessíveis no cenário de membros.

A configuração em produção foi conferida em modo somente leitura. O site e o worker tinham a busca ativa. O álbum tinha 280 fotos, um aceite registrado e zero referências na versão em execução. A ativação com fotos reais depende de registrar regiões correspondentes às pessoas que optarem pela busca.

## Validação da versão anterior da opção individual

O navegador confirmou a galeria com a busca desabilitada. Com a busca habilitada e dados fictícios, o aceite habilitou o cadastro de referência de uma conta, a selfie devolveu somente a foto com o recorte autorizado e a revogação removeu o vetor e o acesso pelos links anteriores quando a galeria manual estava desabilitada. Uma busca de referência levou 127 ms em loopback. A importação da galeria criou zero vetores.

## Resultados da primeira implementação local

As medições abaixo são do piloto sintético anterior à indexação individual. Mac M3, Python 3.13, OpenCV 4.13 e análise de 1.600 px. O lote continha quatro JPEGs sintéticos. Um era retrato, um era grupo, um era retrato de outra pessoa e um era uma cópia ampliada a 29 MP para medir a decodificação. A consulta usou uma imagem sintética produzida em outra composição, sem recorte das fotos indexadas.

| Verificação | Resultado observado |
| --- | --- |
| Indexação | 4 fotos e 7 vetores em 0,88 s de parede, incluindo inicialização. 0,47 s de CPU em modo usuário e 0,11 s em sistema. |
| Foto de 29 MP | 0,199 s no processamento por arquivo após decodificação reduzida, ante 0,482 s na primeira implementação. |
| Pico RSS da CLI | 405 MiB após o ajuste, ante 880 MiB antes. O worker e seu overhead no cgroup Linux ainda precisam de medição. |
| Reimportação | 4 registros reaproveitados e zero novos registros ou vetores. |
| Busca real em loopback | A requisição via navegador, Next e worker levou 112–123 ms em três execuções. Voltaram as três fotos de teste com a personagem, incluindo a cópia de carga. O retrato de outra pessoa ficou fora. |
| Testes HTTP e de interface | Better Auth e PostgreSQL locais, sem sessão, conta fora da lista, prova copiada para outra conta, consentimento, tamanho, ausência de rosto, múltiplos rostos, visualização, download, álbum manual habilitado e desabilitado e MP4 sintético. Chrome em desktop e viewport móvel. |

A amostra verifica o fluxo e a decodificação em alta resolução. Precisão, cobertura em grupos reais, limiar de qualidade, câmera em telefone físico e carga em Docker na VPS ficam pendentes. A configuração do Compose passou em `docker compose config --quiet`. O daemon Docker local estava indisponível, e o HTTP foi exercitado com Gunicorn nativo.

## Publicação e reversão

1. Aprovar separadamente o SHA da área Eventos, o ambiente isolado do piloto na VPS, a base legal, as regras de acesso e a expiração. O material original do Drive permanece na origem e a ingestão usa cópia controlada com o mount de entrada somente leitura.
2. Repetir o preflight do runbook do site por SSH. Disponibilizar o piloto em projeto Compose separado, com os limites iniciais. Começar com a amostra sintética. Testar uso de CPU/RAM, throttling, latência e ausência de falhas no site, Radar e locação antes de aumentar a carga. Ampliar com fotos autorizadas, selfies independentes, retratos, grupos, planos gerais, pouca luz e perfis. Medir correspondências corretas e total de fotografias conhecidas encontradas. A similaridade do SFace não representa probabilidade de identidade.
3. Para o site em contêiner, usar rede Docker interna entre site e piloto com alias `photos` e URL `http://photos:8786`. O Compose local publica só loopback. Na VPS, aplique `event-photos/compose.production.yml` ao worker e `make-it-fly-current/infra/site/event-photos.compose.yml` ao site. Os dois usam a rede Docker interna `apogee-event-media`. O overlay do worker remove as portas publicadas e o do site recebe um arquivo de ambiente separado, mantendo o original. Usar arquivo de ambiente protegido e revisar a omissão de URLs com grants em logs, inclusive na borda. Não publicar o volume de mídia nem incluí-lo em backups sem política de retenção.
4. Validar com uma conta permitida, uma conta negada e sem sessão. Testar a captura em iOS/Android, confirmação de consentimento, exclusões, expiração e vídeo real autorizado. Ativar galeria manual apenas com liberação específica do álbum. Observar o primeiro lote em lotes de teste crescentes antes das 280 fotos.
5. Para reverter o acesso, desligar `APOGEE_WORKSHOP_MEDIA_ENABLED` e reaplicar apenas o serviço web pelo runbook de deploy. Para reverter também o catálogo, voltar ao SHA web registrado no preflight. Para interromper o processamento, parar apenas o projeto Compose do piloto. A remoção definitiva do volume passa pelo procedimento de expiração ou exclusão aprovado. A reversão da interface não requer migração ou rollback do PostgreSQL de membros.

## Out of Office · 18 de dezembro de 2026

Em **Eventos → Mídias dos eventos**, a rota `/membros/eventos/out-of-office` abre o álbum privado. O público definido para este encontro é de contas ativas Free e Premium, com visualização, salvos e download de originais sem data de retirada. A busca por selfie é opcional e começa desativada. A apresentação por convite, a gravação do Codex e a galeria pública permanecem separadas.

O worker já separa álbuns por evento. Para o lote aprovado, inicializar uma única vez com `python cli.py init out-of-office --no-expiry --authorization "$REFERENCIA"` e importar com `python cli.py import out-of-office /input/out-of-office` usando uma pasta privada exclusiva de entrada. Conferir os hashes de origem, o total de fotos prontas e as miniaturas antes de liberar a navegação. A importação não autoriza reconhecimento facial. Repetir somente a importação para novos lotes autorizados. Não incluir fotos, IDs de conta ou credenciais no Git.

As rotas de fotos aceitam `?evento=out-of-office`. A ausência do parâmetro conserva o contrato do Codex. O servidor recusa eventos desconhecidos ou repetidos e verifica a conta em cada leitura e alteração. O álbum depende da galeria manual habilitada no serviço de fotos. A ativação e a reversão do site seguem o [runbook da VPS](../docs/apogee-routine-vps-deploy.md).

### Busca por selfie no Out of Office

1. Verifique o registro que cobre o reconhecimento facial de quem aparece nas fotos deste evento. A autorização para distribuir as imagens e o aceite do Codex são independentes. Sem esse registro, mantenha `APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED=false` no web.
2. Se o registro cobrir **todas as fotos prontas** do evento, use o procedimento de [busca automática](#busca-automática-no-álbum) com `album_event=out-of-office`, a referência específica e o prazo aplicável. Confira o número de fotos incluídas. Novas importações ficam fora do conjunto.
3. Com o serviço privado de busca ativo (`ALBUM_SELFIE_ENABLED=true`), habilite `APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED=true` no arquivo privado do web indicado por `APOGEE_EVENT_PHOTOS_ENV_FILE`. Preserve `APOGEE_WORKSHOP_MEDIA_BROWSE=true` e a configuração de selfie do Codex. Aplique o ambiente apenas no web seguindo o procedimento de publicação aprovado.
4. Verifique o fluxo em ambiente isolado com dados fictícios. Em **Encontrar minhas fotos**, abrir ou cancelar a câmera não envia a selfie nem registra o aceite. Na primeira busca, o botão **Tirar selfie e buscar** confirma o uso do reconhecimento facial por 30 dias, conforme o aviso junto à prévia. O site verifica o aceite e o acesso às fotos antes de enviar a selfie. A pessoa deve aguardar a confirmação de recebimento antes de fechar o álbum. A busca continua no servidor e salva os resultados em **Minhas fotos**. O modo de validação sem busca continua exclusivo do Codex. **Retirar autorização** remove o aceite e as marcações individuais deste evento, preservando os salvos. O painel administrativo de marcações continua exclusivo do workshop.

#### Andamento e aviso na conta

O site solicita `Prefer: respond-async` no POST do Out of Office. Após validar uma selfie, o serviço responde 202. A pessoa pode fechar a página depois da confirmação. A volta ao álbum, a retomada da aba e o retorno da conexão consultam `/api/eventos/fotos/busca?evento=out-of-office`. Enquanto há uma busca, a aba visível consulta o andamento a cada quatro segundos. O serviço informa a quantidade processada de dez em dez fotos. Reenviar durante uma busca ativa devolve o mesmo recibo. O Workshop e os clientes antigos mantêm o contrato síncrono.

O serviço mantém um processo Gunicorn com uma fila em memória, até quatro buscas em espera e uma comparação em andamento. O limite de 15 minutos inclui a espera. A consulta libera a selfie após extrair o vetor, não grava vetores e descarta o vetor de consulta após a execução. O serviço decodifica os originais JPEG autorizados em resolução reduzida até 1.280 px e usa a miniatura se não conseguir abrir o original. Se a imagem atingir o limite de 1.280 px sem correspondência, a nova versão tenta novamente até 1.920 px. A segunda leitura mantém a pontuação mínima de 0,55 e a contagem de uma unidade por foto. Verifica autorização e prazo antes de cada leitura e antes de concluir. Uma falha interrompe a busca sem salvar resultados parciais.

O SQLite privado guarda em `album_search` somente a última tentativa por evento e conta, com identificador aleatório, estado, contagens, horário, leitura e motivo de rejeição da imagem quando aplicável. O resultado distingue fotos novas, já salvas e nenhuma correspondência. A gravação dos vínculos e a conclusão são atômicas. Cada aviso aparece no sino e na página de Notificações da própria conta até a leitura ou uma nova tentativa. Abrir **Minhas fotos** confirma a leitura com o identificador específico. Não há e-mail, WhatsApp ou push externo. Revogar ou expirar o aceite remove o recibo e preserva os salvos. Se o processo reiniciar, os recibos pendentes passam para falha e pedem nova selfie.

Na versão candidata, o cartão do Out of Office em Eventos oferece **Minhas fotos e andamento**. No álbum, o resumo da busca e o acesso aos salvos vêm antes dos vídeos. A confirmação do envio abre **Minhas fotos**. O recebimento do resultado só confirma a leitura quando a lista daquele recibo carrega na aba visível. A lista agrupa as correspondências da última busca, as anteriores e os demais salvos, sem duplicar uma foto. Uma tentativa sem resultado preserva os achados anteriores. A tabela privada `saved_search_result` associa a cada foto salva apenas o último recibo que a encontrou, com vínculos à conta e ao aceite. Ao remover a foto, retirar ou expirar o aceite, o agrupamento correspondente deixa de aparecer. Salvos pré-existentes sem essa informação permanecem disponíveis sem atribuição retroativa.

Uma futura ativação requer aprovação da versão web, do serviço privado de fotos e da criação da tabela SQLite pelo `upgrade()` na inicialização. Reconferir a revisão das imagens em execução e o checkout remoto. Validar primeiro o serviço privado com um único processo, depois o web. Não reimportar o álbum nem ampliar o conjunto autorizado. Na reversão, voltar o web antes do serviço e preservar o volume. O estado de requisições da versão anterior não pode ser reconstruído.

#### Comparação com o Codex e referências confirmadas

O Workshop usa a mesma detecção YuNet e comparação SFace. Na busca sobre fotos autorizadas, a versão síncrona do Workshop lê miniaturas. A versão assíncrona do Out of Office lê os originais com resolução limitada. A busca por regiões individuais do Workshop é um fluxo separado.

`reference_search.search_saved` é um diagnóstico em modo somente leitura, fora da imagem de produção e sem rota pública. Usar apenas as referências indicadas pela pessoa na conta verificada. A ferramenta recusa fotos fora dos salvos ou da autorização, aceite vencido, mais de um rosto detectado ou referências divergentes. Compara a referência original com uma média de vistas em duas escalas e suas versões espelhadas. Exclui as fontes da contagem, mantém as pontuações na memória e separa candidatos para revisão. O limiar de revisão de 0,36 nunca autoriza salvar resultados. Nenhum salvo vira referência automática.

Validação local em 29/12/2026 com `python -B -m unittest -bq` no diretório do serviço. Na simulação privada com os modelos reais, uma mesma selfie fictícia foi comparada com 14 variações positivas de duas cenas, sete variações com outra pessoa e dois controles de cor. A própria referência ficou fora da contagem. Na revisão `f8c6f944`, o Workshop encontrou 8 e o Out of Office 12. O candidato encontrou 14 no Out of Office. Nenhum controle passou pelo limiar. A amostra pequena e correlacionada não estima a precisão na galeria real. A segunda leitura aumenta o custo por busca. Ainda falta aferir tempo na VPS com a fila ocupada.

No web, executar pela fila local `node --test --test-concurrency=1 tests/event-photo-access.test.mjs tests/out-of-office.test.mjs tests/notification-ui.test.mjs tests/login-return.test.mjs tests/survey-access.test.mjs`, `npm run check:actions`, `npm run check:navigation`, `npm run typecheck` e o lint dos arquivos alterados. Passaram 29 testes do serviço de fotos, 30 do web e 21 de ações. A prévia isolada do componente passou em 84 cenários com dados sintéticos, incluindo retorno durante o processamento, falha de conexão, sucesso, repetição, resultado vazio, agrupamento, teclado e telas estreitas. A validação de design usou `python3 -B scripts/sync_actions.py` e `python3 -B scripts/check-design.py`. Ainda falta testar com uma câmera física e uma referência confirmada.

Para interromper a comparação no conjunto de fotos, use `python cli.py disable-album-search out-of-office` no serviço privado. Para desativar a interface e os endpoints de selfie do evento, volte a configuração do web para `false` e reaplique o ambiente. O álbum manual permanece disponível.

### Validações locais

Em 29/12, a versão local passou nos 21 testes de `python -B -m unittest` do serviço e nos 17 testes web de `event-photo-access`, `notification-ui` e `recommendation-inbox`. A integração local dos handlers com o Python por HTTP, sessão fictícia e YuNet/SFace reais confirmou duas fotos novas na primeira busca, duas repetidas sem novos vínculos na segunda, aviso e leitura, separação de contas e preservação dos salvos após revogação. Typegen, typecheck, lint direcionado, ações, navegação e design passaram. A checagem de rotas incluiu o novo endpoint. Na mesma suíte de isolamento há uma divergência prévia do hash do CSS de landing em `components/landing/make-it-fly-v2.module.css`, reproduzida nos bytes da base `ca218fbf`.

No teste sintético, uma selfie independente foi comparada com retrato, grupo e outra pessoa, cada um no tamanho inicial e em seis enquadramentos mais distantes. A busca anterior recuperou 8 das 14 variações positivas e a nova recuperou 12, sem incluir o retrato de controle. Em outro lote com 345 imagens sintéticas, o serviço local confirmou em 0,10 s e terminou em 34,7 s, com 35 acertos nas 35 variações positivas e nenhum vínculo inesperado. As amostras reutilizam rostos fictícios e não estimam a precisão no evento ou o tempo na VPS.

O Chrome local com câmera e respostas simuladas cobriu recusa e cancelamento, confirmação, recarga durante o processamento, falha de rede e reconexão, link do aviso para os salvos, leitura, repetição, resultado vazio, falha, retirada de autorização e teclado. Progresso e conclusão passaram em 320, 390, 768, 1.280 e 1.440 px, com os dois temas, fonte normal e duplicada, sem rolagem horizontal. Não houve publicação, teste de câmera física ou gravação na conta de membros reais.

Na revisão da espera em 26/12, o Chrome simulou a câmera e atrasou separadamente o registro do aceite e o retorno da busca. Verificamos que o aviso permanece visível nas duas etapas e que, ao final, aparece o resultado, o estado vazio ou o erro. A simulação incluiu falha de rede, tempo esgotado, nova tentativa e retirada do aceite. Abrir e cancelar a câmera não disparou nenhum POST. A câmera e a espera passaram pelas cinco larguras de 320 a 1440 px nos dois temas, com fonte normal e duplicada. Também passaram TypeScript, ESLint, os seis testes de acesso, os 18 testes de ações e a verificação de design. A simulação não usa a câmera física de um celular.

Em 26/12, a verificação isolada usou `next typegen --webpack`, `tsc --noEmit --incremental false`, ESLint nos arquivos alterados, `node --test --test-concurrency=1 tests/event-photo-access.test.mjs`, `python -B -m unittest -bv test_album` e `python3 -B scripts/check-design.py`. Os cinco testes de acesso, os 17 do serviço e as verificações estáticas passaram. A suíte completa do site com `node --test --test-concurrency=1 tests/*.test.mjs` passou nos 1.123 testes. O teste com o mesmo JPEG sintético em dois eventos conferiu o isolamento dos aceites, das buscas e dos salvos.

No Chrome, o componente com câmera e respostas simuladas passou por aceite, recusa da câmera, cancelamento, perda de autorização antes do envio, erro de múltiplos rostos, resultado vazio, salvamento e retirada do aceite. O texto do formulário excedia a tela de 320 px em 47 px com a fonte duplicada. Após ajustar a quebra de linha em `components/eventos/eventos.module.css`, a revisão em 320, 390, 768 e 1440 px, nos dois temas e em 100% e 200% de fonte, passou sem rolagem horizontal. O contraste mínimo medido nos botões foi de 5,96 para 1, com altura mínima de 44 px. Os testes não medem a precisão do modelo em fotos reais.

Na validação local de 18/12, o importador processou 84 JPEGs (147.093.674 bytes), sem erros, e pulou os mesmos 84 na segunda execução. Os originais conferiram por SHA-256. Com o serviço local e contas fictícias, o Chrome conferiu as larguras de 320, 390, 1280 e 1440 px, navegação por teclado, salvos por conta, paginação, downloads e bloqueio de acesso sem sessão ou com conta bloqueada. A verificação de design não encontrou problemas novos. O teste de inventário passou a listar as duas rotas privadas da apresentação já presentes na versão de produção `0f97489`. A validação local não publica o álbum.

### Vídeos privados do Out of Office

O web lê apenas a pasta `/opt/apogee-event-photos/videos/out-of-office`, montada em `/run/apogee/out-of-office` em modo somente leitura pelo Compose do álbum. Antes da troca do web, conferir a existência do diretório privado (raiz e grupo 1001, modo 0750) e dos MP4 (0640), sem links simbólicos. O diretório pai permanece exclusivo da administração. O catálogo em `lib/eventos/videos.ts` só oferece arquivos regulares com o tamanho esperado. Validar o SHA-256 de cada cópia contra a origem antes de liberar e após restaurar um backup. Não incluir os arquivos no repositório, na imagem ou no diretório público.

A rota `/api/eventos/video?evento=out-of-office&video=legendado` aceita também os identificadores `sem-legenda`, `compilado` e `sunset-party`. Cada solicitação verifica a sessão, o público e a vigência do álbum. O vídeo do Codex continua em `/api/eventos/video` sem parâmetros.

- **Assistir** solicita `<identificador>-720p.mp4` no primeiro clique. O player usa intervalos de bytes para avançar e retroceder.
- **Baixar** acrescenta `&baixar=1` e entrega o original `<identificador>.mp4` em 4K, com o título do vídeo como nome do anexo.
- Se a cópia leve estiver indisponível, o download em 4K continua funcionando. Se o original for retirado, as duas opções ficam indisponíveis.

Instale as quatro cópias ao lado dos originais antes de ativar o web. Confira os oito arquivos no volume somente leitura e no backup. Valide as cópias em 720p com estes SHA-256.

```text
cbc79e6b7908e7d52bc477bf157113fa6d731354058eb4ee452993add64b4df7  legendado-720p.mp4
c1fba38be77631f401a76cb831e3b46a0d58a01c08431062b43681ec9526053c  sem-legenda-720p.mp4
31d33f9bd9c4162a4dcbe4d5a1656c1a5b8d5bf8770d7530d03c829f548454d4  compilado-720p.mp4
7c3578e8b55c27793db379c870afe455616e75a18168880974a2b53970318618  sunset-party-720p.mp4
```

Para refazer uma cópia, use o original 4K em uma área privada de preparação. Confira resolução, duração, quadros, áudio, tamanho e SHA-256. Se o resultado mudar, atualize os tamanhos do catálogo, os testes e os hashes antes da publicação.

```sh
ffmpeg -n -threads 2 -filter_threads 2 -i "$original" \
  -map 0:v:0 -map 0:a:0 -map_metadata -1 -map_chapters -1 \
  -vf scale=1280:720:flags=lanczos,setsar=1 -c:v libx264 -threads 3 \
  -preset medium -profile:v high -level:v 3.1 -crf 21 -maxrate 1800k \
  -bufsize 2250k -pix_fmt yuv420p -force_key_frames 'expr:gte(t,n_forced*2)' \
  -c:a aac -b:a 128k -ac 2 -movflags +faststart "${identificador}-720p.mp4"
```

Esses MP4 estão fora do armazenamento e da busca facial do serviço de fotos. Inclua a pasta privada na rotina de backup e, em uma eventual retirada do evento, trate também os MP4. Desativar o álbum impede o acesso pelo site, mas preserva os arquivos em disco.
