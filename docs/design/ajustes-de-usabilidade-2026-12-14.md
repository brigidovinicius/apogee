# Usabilidade da Apogee em 14 de dezembro de 2026

Revisão local sobre `41442cab0e`. O trabalho seguiu o [guia do Chrome para a Web moderna](https://developer.chrome.com/docs/modern-web-guidance?hl=pt-br) e a [governança de design da Apogee](governanca.md). A identidade visual, a mídia, os preços e as regras de acesso foram preservados.

## Percursos

- Na página inicial, o botão branco **Criar conta gratuita** abre o cadastro e o botão azul **Fazer Parte** leva visitantes à página da Comunidade. Membros continuam com o atalho para a área de membros. O carrossel deixa a página rolar na vertical e aceita gestos horizontais, botões e setas quando tem foco.
- A página da Comunidade mostra o total anual primeiro, seguido do equivalente mensal e da renovação. O menu segue a tipografia da navegação compartilhada.
- No Radar público, as categorias ficam recolhidas com a seleção visível. A contagem indica a atualização dos resultados. Datas ausentes ficam no resumo e a contagem regressiva exige uma data confirmada.
- No Radar e em Benefícios, o botão de busca passa para a linha seguinte quando o campo fica estreito. O aviso de medição acompanha o fim da página para deixar buscas e ações livres. A recusa e a reabertura das preferências permanecem disponíveis.
- A integração com Codex e Claude confirma a cópia e indica onde colar o texto. Quando o navegador bloqueia a área de transferência, o texto fica disponível para cópia manual.
- A abertura reutiliza medidas da cena durante o movimento do ponteiro. As miniaturas posteriores têm prioridade de rede baixa. Nenhum arquivo em `public/` foi modificado.

## Verificação local

O Chromium abriu `/`, `/comunidade`, `/comunidade#planos`, `/oportunidades` e `/beneficios` a 320, 390, 768, 1212 e 1440 px. As 25 combinações responderam com HTTP 200 e a largura do documento correspondeu à janela. A amostra incluiu tema escuro a 768 px, movimento reduzido a 320 px e uma verificação adicional com texto ampliado a 200% a 320 px. Nos planos, a posição vertical dos dois preços coincidiu a 768, 1212 e 1440 px.

Foram exercitados o atalho de conteúdo, a navegação com teclado, o retorno de foco com Escape, os gestos de toque emulados, a cópia e sua alternativa manual, a busca sem resultados, a limpeza dos filtros e as preferências de medição. O cadastro foi conferido até a abertura do formulário.

Em `make-it-fly-current`, passaram `npm run typegen`, `npm run typecheck` e os 958 testes de `npm test`. O lint manteve quatro avisos em arquivos sem alterações. Na raiz, `python3 scripts/check-design.py` registrou cinco achados conhecidos, nenhum novo e nenhum erro de tokens. O teste de integridade do CSS global do Make It Fly permaneceu inalterado.

A prévia usa uma base isolada com 12 oportunidades e 15 ofertas de teste. Marcas fictícias sem logotipo usam as iniciais do parceiro. Cobranças e e-mails reais estão desativados. A validação local não mede os Core Web Vitals de visitantes em produção.
