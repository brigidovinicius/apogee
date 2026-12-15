# Revisão de segurança

Esta branch serve para revisão técnica sobre `fe4e2ec5`. A conciliação abrange os dois produtos dessa base. Os scripts de banco recusam um catálogo posterior. A implantação depende de conciliar o código e as migrações de cada serviço com sua versão vigente. Não aplicar a branch diretamente em produção.

## Como verificar

Usar uma cópia de desenvolvimento com dados sintéticos, sem credenciais, conexões ou destinatários reais. A sequência executável de integração está em [security-hardening.yml](../.github/workflows/security-hardening.yml).

1. Na raiz, executar `python3 -B scripts/security-history.py` com histórico completo e Gitleaks. Em seguida, executar `python3 -B -m unittest discover -s security-monitor`. As falhas de envio simuladas são parte do teste de recuperação.
2. Em `make-it-fly-current`, executar os testes do Web, compilação e `node scripts/security-artifacts.mjs`. Usar um marcador de teste único no ambiente da compilação e na inspeção dos artefatos.
3. Com Chrome local e `APOGEE_BROWSER_TEST_MODULE` apontando para Playwright Core, executar `node ../scripts/security-smoke.mjs make-it-fly-current`. Essa etapa prepara o servidor compilado para o teste autenticado.
4. Com o diretório dos binários de PostgreSQL em `PG_BIN` e o mesmo módulo de navegador, executar `node --test --test-concurrency=1 tests/security-postgres.integration.mjs`. O teste cria seu próprio banco descartável, usa uma chave de acesso virtual e entrega alertas a um servidor de e-mail de teste em loopback. Requer Python e OpenSSL.
5. Na raiz, com `NGINX_BIN` e `CADDY_BIN` apontando aos respectivos executáveis, executar `python3 -B scripts/security-edge.py`. O ensaio usa apenas serviços e certificados locais. Os limites precisam de calibração no ambiente de homologação.

## Critérios operacionais

Executar a migração e uma restauração em ambiente isolado. Manter a identidade do Web separada da conta proprietária do banco. Verificar a inscrição, a recuperação do segundo fator e a revogação de sessão antes de alterar o acesso administrativo.

Instalar o receptor compatível antes do encaminhador. Configurar chaves independentes por serviço, TLS, lista de origens e dois destinos verificados por meio de configuração privada. Confirmar o recebimento explícito, o aviso secundário após dez minutos sem confirmação de um crítico e o alarme de perda de sinal. A aceitação por SMTP não atesta chegada à caixa de entrada.

Antes de publicar, validar os pagamentos no ambiente de teste do provedor, o isolamento dos arquivos, as políticas do navegador e a continuidade do monitor durante a indisponibilidade do Web. Manter evidências operacionais e contatos fora do repositório.
