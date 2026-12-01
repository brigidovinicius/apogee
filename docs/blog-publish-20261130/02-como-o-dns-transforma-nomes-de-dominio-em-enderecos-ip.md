---
slug: como-o-dns-transforma-nomes-de-dominio-em-enderecos-ip
title: "Como o DNS transforma nomes de domínio em endereços IP"
category: tecnologia
status: published
published_at: 2026-11-30T09:00:00-03:00
author_name: "Redação Apogee · produção assistida por IA"
seo_title: "DNS: como nomes de domínio viram endereços IP"
seo_description: "Entenda como o DNS organiza nomes em uma árvore, o papel de resolvedores e servidores de nomes, a zona raiz e por que o TTL controla o cache."
focus_keyword: "DNS"
cover_media_id: null
url_prevista: https://www.apogee.community/blog/como-o-dns-transforma-nomes-de-dominio-em-enderecos-ip
palavras: 399
---

# Como o DNS transforma nomes de domínio em endereços IP

**Resumo (excerpt):** O DNS é um sistema hierárquico e descentralizado que associa nomes de domínio a recursos como endereços IP. Resolvedores, servidores de nomes e cache dividem o trabalho.

## Corpo (campo `body`, texto puro exatamente como vai ao banco)

```text
Artigo explicativo · apuração em 30/11/2026.

O DNS (Domain Name System) é um sistema de nomes hierárquico e descentralizado para recursos conectados à internet. Ele mantém uma lista de nomes de domínio e dos recursos associados a eles, como endereços IP. Sua função mais conhecida é traduzir um nome fácil de lembrar, como mozilla.org, para um endereço numérico — processo chamado de consulta DNS. A consulta reversa faz o caminho oposto: parte do IP para descobrir o nome. [1]

A especificação clássica do sistema, a RFC 1034, de 1987, divide o DNS em três componentes. O primeiro é o espaço de nomes, organizado como uma árvore, com registros de recursos associados a cada nome. O segundo são os servidores de nomes, programas que guardam informações sobre partes dessa árvore. O terceiro são os resolvedores, programas que buscam essas informações em nome de quem fez a pergunta. [2]

Em geral, um servidor de nomes tem informação completa apenas sobre um subconjunto do espaço de nomes e guarda indicações de outros servidores para o restante. Quando tem a informação completa de uma parte, ele é a autoridade sobre ela. Essas informações são organizadas em zonas, que podem ser distribuídas a vários servidores para oferecer redundância. O resolvedor, por sua vez, responde diretamente quando pode ou segue as indicações até outros servidores. [2]

No topo da árvore está a zona raiz, formada principalmente pelas delegações dos domínios de primeiro nível, como .edu ou .in. A IANA é responsável por designar os gestores desses domínios, registrar os dados técnicos de delegação na zona raiz e publicar o registro público dessas informações. [3]

Para não repetir a mesma consulta a todo momento, os registros podem ficar em cache. Cada registro tem um TTL (time to live), o limite de tempo em que pode permanecer armazenado. O valor é definido pelo administrador da zona; um TTL zero impede o cache. A RFC recomenda que, quando uma mudança puder ser prevista, o TTL seja reduzido antes dela, para diminuir inconsistências, e aumentado de novo depois. Na prática, é por isso que equipes baixam o TTL alguns dias antes de mudar o servidor de um site. [2]

Esses são os fundamentos descritos na especificação original e nas páginas de referência. Extensões posteriores, como as informações de segurança DNSSEC publicadas para a zona raiz, acrescentam mecanismos ao sistema, mas não mudam essa divisão básica de papéis. [3]

Fontes:
[1] DNS - MDN Web Docs Glossary — https://developer.mozilla.org/en-US/docs/Glossary/DNS (data de publicação não informada) · consulta em 30/11/2026
[2] RFC 1034: Domain names - concepts and facilities — https://www.rfc-editor.org/rfc/rfc1034 (data de publicação não informada) · consulta em 30/11/2026
[3] Root Zone Management | IANA — https://www.iana.org/domains/root (data de publicação não informada) · consulta em 30/11/2026
```
