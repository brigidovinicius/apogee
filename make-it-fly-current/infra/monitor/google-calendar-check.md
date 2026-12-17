# Monitor externo do Google Agenda

O GitHub Actions registrou intervalos de horas em 16 e 17 de dezembro de 2026 apesar do cron de cinco minutos. O timer executa a leitura nos minutos 03, 08, …, 58 UTC em uma máquina independente da VPS. Após indisponibilidade do host, o systemd recupera uma verificação perdida. O serviço usa apenas o GET e mantém o estado das notificações em disco.

## Ativação após aprovação

1. Confirme o acesso à VPS e ao host externo, o SHA aprovado e a saúde da fila. Não instale na VPS da aplicação. Mantenha o agendamento do GitHub até o teste do novo host.
2. No host externo, use Linux com systemd, relógio sincronizado, Node 22 no PATH do serviço e conta de sistema apogee-monitor sem login. Disponibilize google-calendar-monitor.mjs e google-calendar-alerts.mjs da revisão aprovada em /opt/apogee-calendar-monitor, sem permissão de escrita pelo serviço.
3. Configure /etc/apogee-calendar-monitor.env como root, modo 0600, conforme google-calendar-monitor.env.example. Use a credencial de leitura, nunca a de sincronização. Configure um único destino de alertas e os dois arquivos de estado em /var/lib/apogee-calendar-monitor. O intervalo do timer independe de GOOGLE_CALENDAR_MONITOR_INTERVAL_SECONDS.
4. Instale as duas unidades apogee-google-calendar-check em /etc/systemd/system. Execute systemctl daemon-reload. Confirme que o último estado do GitHub está saudável, sem incidente ativo ou entregas pendentes. Verifique que o serviço contínuo do modelo antigo está desligado. Execute systemctl start apogee-google-calendar-check.service e confira o snapshot e o journal. Em caso de falha, mantenha o GitHub ativo e investigue antes da troca.
5. Execute systemctl enable --now apogee-google-calendar-check.timer. Confira systemctl list-timers apogee-google-calendar-check.timer e duas leituras saudáveis consecutivas a cinco minutos de distância. Desative o job anterior definindo a variável de repositório APOGEE_GOOGLE_CALENDAR_MONITOR_ENABLED como false. Evite dois emissores ativos. O GitHub conserva artefatos por sete dias.
6. Em caso de regressão, interrompa o timer com systemctl disable --now apogee-google-calendar-check.timer, preserve o estado, confira entregas pendentes e reative a variável no GitHub. Valide uma execução manual em main e confira a próxima execução automática. Registre horários, SHA e resultados sem segredos.

## Validação local em 17/12/2026

Os 22 testes de monitor e alertas passaram com Node 24. A verificação systemd-analyze --user verify aceitou as duas unidades. systemd-analyze calendar confirmou 10h53, 10h58, 11h03 e 11h08 UTC. A execução manual 50036186857 do GitHub confirmou recuperação com a versão anterior. A instalação e os testes em produção permanecem pendentes.
