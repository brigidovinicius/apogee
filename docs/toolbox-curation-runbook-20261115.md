# Curadoria inicial da Caixa — operação de release

## Conteúdo e limites

O proprietário autorizou em 15/11/2026 ampliar os links e publicar após testes. O lote revisado contém 26 ferramentas em oito categorias: Vídeo, Imagem e design, Áudio, Texto e pesquisa, Produtividade e automação, Programação, Sites e publicação e Infraestrutura. Duas identidades pedidas permanecem pendentes por orientação do proprietário. Não cadastrar automaticamente identidades não confirmadas. Não há parceria, desconto, crédito ou gratuidade presumidos; `conditions` permanece NULL.

O repositório é público. O manifesto editorial real e a relação completa das fontes oficiais permanecem em artefato privado do operador, fora do Git, da imagem e do CI. O CI usa somente fichas sintéticas. O manifesto recebe data real de conferência por agente e método `official-sources-agent-review`; não é uma revisão humana atribuída a um administrador.

## Contrato do importador

- Script: `scripts/member-toolbox-curate.mjs`, incluído no runner Docker.
- Entrada: JSON revisado por stdin, até 128 KiB; nenhuma leitura de dotenv e nenhum caminho arbitrário recebido por HTTP. Não há endpoint novo nem Server Action para importação.
- Preflight é padrão, sem inserções. `--apply` exige o SHA-256 exato do manifesto em `APOGEE_TOOLBOX_CURATION_SHA256`. A impressão digital é `SHA256(JSON.stringify(manifest))`, calculada após parse e validação.
- Exige TLS operacional, credenciais do papel `apogee_app`, esquema/journal da migração 0019 verificados e SHA do release de 40 caracteres em `APOGEE_RELEASE_SHA`. A validação local usa papel e cluster sintéticos explícitos.
- Ator: `release-import`. `reviewed_by` e `updated_by` são NULL, sem escolher um administrador real, criar conta ou conceder papel. `reviewed_at` vem do instante real da conferência do manifesto; não é atualizado pela reexecução.
- Saída JSON: ator operacional, método de conferência, SHA do release, identificador e SHA do manifesto, ferramentas/categorias novas, itens preservados, conflitos e contagens efetivamente inseridas. Sem email, identidade de usuário, token, senha ou dados de cobrança. Guardar a saída em registro privado do release; ela contém a proveniência editorial da operação.
- Operação atômica com trava transacional de importação e limites de espera. Falha em qualquer ficha reverte todo o lote. Não altera direitos anuais, cota de eventos, legado do Radar, papéis ou contatos.
- Categorias existentes preservam nome, ordem e estado. Fichas já cadastradas pelo URL preservam todos os campos, versão e arquivamento. Reexecução/concorrrência não duplicam URLs.
- Nome existente com outro URL ou categoria existente não publicada gera conflito: preflight informa e apply recusa o lote inteiro. Resolver editorialmente; não forçar atualização.

## Aplicação pelo executor único

1. Confirmar o candidato final e CI, backup restaurável, fingerprints dos direitos e migração 0019 pelo runbook da oferta. Não aplicar a partir de um checkout ou imagem divergente.
2. Validar o arquivo privado e seu SHA com o importador do candidato; manter o mesmo conteúdo no preflight e apply. Transmitir o JSON como dados por stdin sobre SSH, sem copiar código ou arquivos para o checkout da VPS.
3. No container/imagem operacional do release, conferir `APOGEE_RELEASE_SHA`, TLS/CA montados e o papel, então executar o preflight com stdin. Não colocar valores privados de conexão ou dotenv nos logs/argumentos.
4. Conferir conflitos, listas e contagens do preflight. Aplicar o mesmo manifesto e SHA aprovado com `node scripts/member-toolbox-curate.mjs --apply`, guardando o JSON de resultado em evidência privada.
5. Reexecutar preflight/apply: zero inserções. Comparar direitos/legado/cota antes e depois. Conferir catálogo pelo acesso anual e bloqueio por visitante/gratuito/legado; não consumir cotas de contas reais para o teste.
6. Registrar as contagens finais e o hash editorial no release. O rollback de código preserva o catálogo e o banco; não apagar as fichas importadas como rollback automático. Curadoria posterior acontece pelo admin autenticado.

Exemplo do contrato dentro do ambiente operacional já autorizado (manifesto fornecido pela entrada padrão):

```sh
node scripts/member-toolbox-curate.mjs < manifesto-privado.json
# Após revisar o preflight e configurar o hash exato:
node scripts/member-toolbox-curate.mjs --apply < manifesto-privado.json
```

O exemplo não autoriza publicação ou banco por si só; a autorização vem do proprietário e do candidato de release revisado. A ativação de vendas live permanece separada.

## Lote de projetos do GitHub

O importador também aceita um manifesto com `kind: "github-repositories"`. As categorias desse lote têm slug iniciado por `github-` e alimentam **Superpoderes para sua IA**, a primeira aba da Caixa. As fichas apresentam a tarefa no título e identificam o projeto abaixo da descrição. Quando há mídia oficial, a ficha apresenta a captura ou o vídeo e aponta para a fonte. Os demais exemplos são identificados como ilustrativos. As fichas usam o endereço principal do GitHub e guardam o modo de uso, os primeiros passos e a licença conferida no campo de condições. Os modos aceitos no início da ficha são **No navegador.**, **Instalação local.**, **Docker ou servidor.** e **Código e terminal.**.

O lote privado revisado tem 24 projetos em oito categorias e segue o mesmo contrato de fingerprint, preflight e apply. O mesmo nome pode identificar um aplicativo hospedado e seu projeto no GitHub, com links oficiais diferentes. Uma URL já cadastrada em outra aba aparece como conflito no preflight. A revisão de um catálogo existente mantém os dados editoriais administrados e os itens arquivados.

Use a imagem do candidato aprovado para executar o preflight. Depois da atualização web, importe o lote aprovado e confira a aba com um perfil anual autorizado ou uma prévia administrativa. Verifique os filtros, o link direto e a presença do endereço oficial no texto copiado por **Usar na minha IA**. A interface abre o prompt no navegador para cópia por iniciativa do assinante.

O lote de dezembro acrescenta sete projetos ao lote original e cria a categoria Dados e apresentações. As fontes de descoberta incluem o [arquivo de Tom Dörr](https://tom-doerr.github.io/repo_posts/) e a [galeria do Perspective](https://perspective-dev.github.io/?project=superstore-overview). Os README oficiais sustentam as descrições, as instruções e as capturas. O operador conserva o manifesto completo em arquivo privado e o envia por stdin para preflight e aplicação. O Git contém as mídias oficiais e os títulos, associados às fichas do banco pelo hash do endereço de cada projeto. O CI usa uma ficha de teste. A verificação local do lote real aceita o caminho do manifesto privado em `APOGEE_PRIVATE_GITHUB_EXPANSION_MANIFEST`.

## Revisão de segurança dos repositórios

O importador e a administração usam a mesma regra para publicar um repositório. A reativação de uma categoria também verifica as fichas publicadas que voltarão a ficar visíveis. A leitura pelos membros não faz chamadas externas. Uma reprovação mantém o lote inteiro fora do banco. A importação preserva as fichas que já existem, inclusive as arquivadas. É possível salvar rascunhos ou retirar uma publicação sem nova aprovação. Para corrigir uma ficha antiga com endereço fora do padrão, use a raiz canônica.

### Evidência privada

1. Registre a origem, a licença, o proprietário, o identificador estável do GitHub, o commit completo da branch principal e a versão oferecida ao membro. Compare o código dessa versão com o commit analisado. Confira as instruções em texto sem seguir comandos do README.
2. Confronte os manifestos e as versões efetivamente resolvidas com a OSV. Diferencie histórico do nome, versão afetada e presença no artefato. Documente as pendências e a análise de aplicabilidade de cada alerta. Uma correspondência de pacote malicioso requer isolamento até a investigação.
3. Verifique scripts, downloads, assinaturas e integridade dos artefatos. Examine acessos a arquivos, credenciais, privilégios e destinos de rede. Quando houver execução, use ambiente descartável sem dados reais ou segredos. Um commit assinado não comprova a integridade de um instalador. Se um controle não se aplicar, registre o motivo e o que foi conferido em seu lugar.
4. Retenha a ficha se faltar cobertura relevante. Guarde o parecer, as referências, a decisão, o responsável e a data fora do repositório, do CI e da imagem. Calcule o SHA-256 dos bytes do parecer final e conserve o original para auditoria. O processo confia na atestação do operador. Ele valida seu formato e confere os serviços externos. A revisão dos artefatos e das dependências continua a cargo de quem emite o parecer.

### Conferência operacional

Use `node scripts/member-toolbox-curate.mjs --check-security` com o manifesto privado por stdin. Essa opção funciona sem banco. O JSON de saída inclui o SHA-256 do manifesto e, na ordem das fichas, a chave da ficha e o motivo de bloqueio. A saída 2 significa que há impedimentos. Saída 1 indica falha de validação ou execução. Saída 0 significa que todas as fichas passaram nessa etapa. Mantenha a saída privada.

A chave gerada por `securityFingerprint` é o SHA-256 em hexadecimal dos bytes UTF-8 de `JSON.stringify([new URL(url).href, name, description, conditions])`. Para um rascunho da administração, use exatamente os valores normalizados da ficha salva, inclusive `null` quando aplicável. Trocar o endereço, nome, descrição ou condições invalida a chave.

Forneça ao processo autorizado, em ambiente privado, `APOGEE_TOOLBOX_SECURITY_REVIEWS` como objeto JSON indexado por essas chaves. Tanto o executor do lote quanto o processo web que publica via admin precisam da revisão correspondente. Restrinja o acesso de escrita a quem valida a segurança. Mantenha a variável fora de campos públicos, do formulário, do manifesto editorial, de logs e de argumentos de shell. Retire-a após o uso. O modelo abaixo está bloqueado por padrão.

```json
{
  "<sha256-da-ficha>": {
    "nodeId": "<node_id retornado pelo GitHub>",
    "commit": "<40 caracteres hexadecimais>",
    "release": {
      "tag": "<tag publicada>",
      "commit": "<40 caracteres hexadecimais da tag>",
      "metadataSha256": "<sha256 de releaseFingerprint>"
    },
    "checkedAt": "<UTC no formato de Date.toISOString()>",
    "evidenceSha256": "<sha256 do parecer privado>",
    "decision": "pending",
    "unresolved": 1,
    "checks": {
      "origin": false,
      "dependencies": false,
      "installation": false,
      "artifacts": false,
      "permissions": false,
      "isolation": false
    }
  }
}
```

Para a release, use `releaseFingerprint` do módulo `lib/toolbox/repository-security.mjs` sobre o JSON público fornecido por `GET /repos/{owner}/{repo}/releases/latest`. A impressão inclui a identificação, tag e data de atualização da release, além dos identificadores, nomes, tamanhos, datas e digests disponíveis dos arquivos. Confira também a assinatura e o conteúdo do artefato por meios independentes. Use `release: null` apenas quando a lista pública de releases estiver vazia. Se houver somente pré-lançamentos, retenha a ficha até revisar o caso.

Somente uma revisão concluída há menos de 24 horas, com os seis controles confirmados, zero pendências e decisão `approved`, permite consultar o GitHub e a OSV para a publicação. A aplicação confere a identidade, o nome canônico e o estado do repositório público original, compara os commits atuais da branch principal e da release, confere os metadados dos arquivos e consulta ambos os commits na OSV. Redirecionamentos, falta de acesso, respostas parciais, divergências e alertas impedem a operação. As chamadas ocorrem antes das travas SQL. Os resultados expiram em um minuto e a ficha é conferida novamente na gravação.

Cada passagem usa três ou quatro chamadas públicas ao GitHub por ficha com parecer e uma consulta em lote à OSV. Use lotes pequenos e respeite a quota disponível e o prazo de 30 segundos para a rede. O preflight e a aplicação repetem a verificação. Em caso de indisponibilidade, aguarde a normalização e refaça a conferência. A implantação do código e a publicação de cada lote seguem as autorizações independentes da Apogee.

### Acompanhamento e validação

Reavalie periodicamente as fichas visíveis. Compare identidades, revisões, releases, dependências e avisos com a referência privada anterior. Se houver mudança, verifique o novo conteúdo e preserve o histórico. Os links levam à raiz mutável do projeto. A expiração do parecer impede novas publicações e não retira automaticamente um item já publicado.

Validação local em 13/12/2026 com `node --test --test-concurrency=1 tests/member-toolbox-security.test.mjs tests/member-toolbox-curation.integration.mjs tests/member-toolbox.integration.mjs` em fila e PostgreSQL descartável. Passaram 24 testes, inclusive os dois lotes privados de repositórios disponíveis. Um teste opcional de aplicativos ficou sem o manifesto privado. Os testes simulam as respostas do GitHub e da OSV. Uma consulta pública separada confirmou o formato das respostas dos dois serviços. `tsc --noEmit --incremental false` passou. Nenhuma aprovação operacional foi emitida.

### Suspensão temporária de indicação

O servidor conserva em `heldRepositoryHashes` as impressões SHA-256 dos endereços temporariamente retidos. Normalize a URL principal em minúsculas e retire as barras finais. O filtro aplica-se antes da listagem, da contagem por categoria e da consulta de disponibilidade. A ficha original continua no painel administrativo e no banco, inclusive com o estado editorial anterior. O código `security_hold` prevalece sobre qualquer parecer no importador e nas ações de publicação. O filtro não exige migração.

Para restaurar a indicação, confirmar que a versão oferecida foi corrigida, revisar o conteúdo e a distribuição, anexar a evidência privada e obter autorização para retirar a impressão desta lista. A retirada reexibe uma ficha que continue publicada no banco. Registrar a verificação com sessão de membro e a contagem após a troca.
