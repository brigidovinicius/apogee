# Make It Fly · Histórico da rota de teste da Terra

Registro de 12 de setembro de 2026. A rota `/teste-terra` foi desativada.
A publicação e a reversão atuais seguem o [guia da VPS](../docs/apogee-routine-vps-deploy.md).

## Promoção da página de teste em setembro de 2026

Solicitação: publicar a versão aprovada na página principal, excluir outras páginas e deixar o acesso público.

- A landing aprovada com Terra contínua e faixa Red Bull agora está em `app/page.tsx`, servindo `/`. Nenhum componente visual, conteúdo, asset ou parâmetro da animação foi modificado nesta promoção.
- Layout e CSS aprovados foram consolidados em `app/layout.tsx` e `app/globals.css`, com fontes locais e caminhos relativos corrigidos.
- A página `/teste-terra` foi removida, sem redirecionamento ou outra versão pública dentro deste domínio. Rotas internas padrão de erro e arquivos estáticos continuam necessários ao framework e à apresentação.
- Os dois builds confirmaram apenas `/` como página de conteúdo. O manifesto de rotas contém `/page`, os fallbacks internos e favicon.
- Conferência no navegador com build de produção local: raiz carregou a Terra automaticamente (`ready`), movimento acompanhou a rolagem, faixa Red Bull presente, robots `index, follow`, canonical correto; `/teste-terra` mostrou 404.
- Verificação final: 61/61 testes, lint, geração de tipos, tipagem e builds local/remoto aprovados.

As seções seguintes documentam a evolução da rota de teste antes da promoção.

## Histórico: destaque “Energizados por Red Bull”

Solicitação: dar destaque à lata e ao termo “Energizados por Red Bull” em uma seção, sem mudar muito a apresentação aprovada.

- Incluída uma faixa compacta no final de “A experiência”, antes do ticker, sem criar mais uma seção de tela inteira nem modificar a navegação. A lata ilustrada fornecida aparece maior, acompanhada do nome em Instrument Serif e do rótulo em Inter. Paleta azul-marinho, branco e azul claro mantida.
- Texto de apoio referencia o Energy Bar já previsto no conteúdo do evento. Não adiciona alegações de patrocínio oficial, certificação, exclusividade nem uma logo independente.
- `EnergySupport.tsx` e `energy-support.module.css` isolam a adição; a landing recebe apenas o import e a chamada do componente. Hero, rodapé, câmera, materiais e timeline da Terra não foram alterados. Os sete marcos continuam iguais; a geometria já se recalcula com a altura do conteúdo.
- QA local: 1280×720, 390×844 e 320×740. Lata carregada e proporcional, sem overflow horizontal. Espaço livre entre a faixa e o ticker: cerca de 62 px em desktop e 125 px no celular. Canvas único permanece `ready`.
- Geração de tipos, tipagem, lint e os 51 testes preexistentes passaram. Oito testes novos também passaram (59 no total), verificando o HTML, arte, posição, sete seções, 14 hashes da cena/hero/arte e a alteração mínima da landing. Build remoto aprovado. A página principal `/` continua preservada.

## Histórico: Terra por todas as seções

Solicitação: fazer a Terra percorrer todas as seções, de modo fluido, como a Lua na primeira versão.

- A cena 3D agora é única e persistente, em uma camada fixa acima dos fundos e abaixo do conteúdo. A página continua no fluxo normal, sem interceptar roda/toque e sem travar o topo.
- O percurso acompanha os offsets reais de Início, Experiência, Jornada, Programação, Manifesto, Quem conduz e Participar, mais o final do documento. Os marcos são recalculados quando o layout ou a janela mudam.
- Posição, distância da câmera, rotação e transparência mudam continuamente. O progresso é direto, sem spring atrasando a câmera em relação à rolagem; rolar de volta refaz o mesmo percurso.
- Mantidos o recorte inicial da Terra, tipografia, paleta, lata e “Energizados por Red Bull”. O planeta fica mais discreto nas seções claras. Nenhuma linha orbital ou botão novo foi acrescentado.
- O carregamento continua automático. O poster permanece somente no hero em caso de falha de WebGL ou modo de poucos recursos. A cena não pausa mais ao sair do topo; apenas com a aba oculta. Não foram alteradas preferências do sistema.
- QA local no navegador: desktop 1280×720 e celular 390×844, início automático confirmado, um canvas nas sete seções, rolagem normal e reversa, retorno ao topo em progresso zero, ausência de overflow horizontal no celular e ausência de erros de execução. Avisos preexistentes: preferência de movimento reduzido e depreciação de Three.Clock na dependência.
- Exemplos registrados no celular: Experiência 0.1666, Jornada 0.3015, Programação 0.4432, Manifesto 0.5962, Quem conduz 0.7332, Participar 0.8897. A cena permaneceu `ready` em todos.
- Validação: 51/51 testes, lint, geração de tipos e tipagem aprovados. Build concluído com `/` e `/teste-terra` estáticas; integridade da página principal preservada.
- Fonte e entrega sincronizadas em 14 arquivos, com SHA-256 idêntico. Nenhuma publicação anterior foi excluída.

## Histórico: início automático e remoção da data

Solicitação: após confirmar que o botão ativava corretamente a Terra, o usuário pediu ativação automática e retirada do botão e de “Setembro 2026”.

- A Terra agora monta automaticamente no cliente; não existe opt-in, controle de ativação/pausa nem bloqueio dessa cena pela preferência de movimento reduzido. Essa mudança é local à cena e foi solicitada explicitamente. Nenhuma configuração do navegador ou do sistema foi alterada.
- O efeito continua vinculado à rolagem, sem rotação infinita e sem prender a página. Poster e proteções para falha de WebGL/aparelhos com poucos recursos permanecem.
- Data removida da abertura, rodapé, chamada final e metadados de `/teste-terra`; a assinatura com lata, lettering e CTA foram mantidos. A tipografia e a paleta existentes foram preservadas, com ajuste pontual do alinhamento após remover os controles.
- Página `/` preservada; testes de integridade dos arquivos publicados continuam aprovados.
- Validação: 32/32 testes, lint e tipagem aprovados. A prévia local respondeu HTTP 200 e inicializou Three.js sem clique; a conferência visual não pôde ser concluída porque a conexão do navegador de teste ficou indisponível. O build confirmou `/` e `/teste-terra` estáticas.
