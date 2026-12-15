# Site da Apogee

A aplicação atende [www.apogee.community](https://www.apogee.community/) na VPS da Apogee.
O Caddy encaminha as requisições para o contêiner Next.js.
O material do evento Make It Fly permanece arquivado neste projeto.

## Direção visual original do Make It Fly

A V2 preserva a estrutura editorial aprovada e agora aplica a identidade oficial
da Apogee: Navy `#07182D`, Sky `#B9D3EE`, branco e preto, Instrument Serif nos
momentos expressivos e Inter na interface. A estrela-pulsar, o wordmark oficial
Make It Fly e a assinatura Apogee foram incorporados a partir dos arquivos de
marca fornecidos. O conteúdo factual aprovado permanece centralizado em
`content/site.ts`.

Foram preservados:

- apoio oficial da Red Bull;
- CTA “Quero participar do evento”;
- retrato único de Rosa Maria;
- animação 3D da lua e revelação do cinturão de asteroides;
- trajetória da lua guiada pela rolagem, inclusive quando o sistema prefere
  movimento reduzido (nesse caso a cena fica mais lenta, mas não congelada);
- informações aprovadas sobre formato, agenda, local e capacidade.

## Desenvolvimento

```sh
npm ci
npm run dev
```

Abra `http://localhost:3000`.

## Validação

```sh
npm run lint
npm run typegen
npm run typecheck
npm run build
```

## Produção

O [guia de publicação e reversão](../docs/apogee-routine-vps-deploy.md) descreve
como conferir a revisão Git, a imagem do serviço e a saúde da aplicação.
Consulte também a [configuração do site na VPS](infra/site/README.md).
A publicação exige autorização explícita.
