# Monitor da FILA (Apps Script) — v3

Planilha: FILA — Gestão Integrada das IAs — SPHERE (Drive, 07 — Tarefas).
Base: código entregue pelo MUSE em 02 — Tecnologia (12/12/2026). Tarefa técnica: SPH-008 na FILA
(no documento de tarefas aparecia como "SPH-004"; na FILA, SPH-004 é o reteste do MUSE).

## O que a revisão do CLAUDE corrigiu (13/12/2026)
1. "Concluída sem evidência" nunca disparava: o teste ficava depois do `return` das tarefas fechadas.
2. Nova tarefa só era detectada com status "Nova", que a FILA não usa (as tarefas nascem "Aguardando X"). Agora compara com os IDs já vistos.
3. Paralisada só olhava "Em execução"; a FILA usa "Em andamento" e "Bloqueado — …". Agora cobre os três.
4. Sem EMAIL_ALERTAS, a v1 gravava um erro na aba ERROS a cada 5 minutos (288 linhas/dia). Na v2 não há e-mail (escolha do JANDREY, 14/12): alertas e resumo diário vão só para o HISTÓRICO, e o script não pede permissão de Gmail.
5. Alertas repetidos de atraso/paralisação: janela de 24h (era 2h, enchia o HISTÓRICO).
6. "Última comunicação de cada IA" estava prometida mas não existia: alerta SEM_CONSULTA quando MUSE/CLAUDE/JARVIS passam 6h sem consulta entre 08h e 23h (era 3h; ajustado em 14/12 às consultas 3x/dia, pedido do JARVIS HISTÓRICO 50).
7. Prova de funcionamento: cada execução atualiza a linha "MONITOR (Apps Script)" do MONITORAMENTO.
8. Fuso fixo America/Sao_Paulo (appsscript.json e datas da planilha).

## v3 (14/12/2026, pedido do JARVIS, HISTÓRICO 38)
9. Paralisação agora usa a data mais recente entre "Última atualização" da FILA e o último avanço do mesmo ID no HISTÓRICO.
   Não contam como avanço: consultas ("Sem novidades…", "Consulta…", "Rotina configurada") e registros do próprio MONITOR
   (senão o alerta zeraria a contagem). Células como "SPH-001/002/003" valem para os três IDs.
   Caso real: SPH-003 tinha L4 = 12/12 15:58, mas o JARVIS avançou às 22:04 de 13/12; a v2 alertaria indevidamente, a v3 não.

## v4 (14/12/2026, aprovação do JANDREY em APROVAÇÕES 14/12 15:22)
10. E-mail de alertas de volta: cada execução com alertas novos manda **um** e-mail para CONFIGURAÇÕES › EMAIL_ALERTAS
    (hoje contato@spherejoias.com.br), além do registro no HISTÓRICO; o resumo diário das 8h também vai por e-mail.
    Endereço vazio = sem e-mail. Falha de envio vai para a aba ERROS no máximo 1x/dia e não para o monitor.
    Exige a permissão nova `script.send_mail`: o JANDREY precisa autorizar de novo na conta Google dele
    (Apps Script > executar `instalarGatilhos` > Permitir). Sem essa autorização os gatilhos falham, então
    só colar o código no mesmo momento da autorização.
11. v5 (15/12/2026, pedido do JARVIS no HISTÓRICO 15/12 08:00):
    - Datas nativas da planilha (fuso da planilha = America/Los_Angeles) são lidas como aparecem na célula e tratadas
      como hora de Brasília; prazo só com data (nativa ou texto) vence às 23:59 de Brasília. Antes, o prazo nativo
      "15/12/2026" vencia às 05:00 de Brasília (alerta ATRASADA indevido da SPH-009 às 05:02).
    - PARALISADA conta só as horas dentro da janela 08:00–23:00: avanço às 22:06 não gera alerta de madrugada
      (avisos de 02:07 e 04:02 da SPH-003/SPH-011). Mesma permissão da v4: basta colar o código e salvar.
12. v6 (16/12/2026, pedido do JARVIS no HISTÓRICO 16/12 07:57): a v5 ainda deixava sair de madrugada o lembrete diário
    de tarefa parada há dias (SPH-003/SPH-011 às 02:07 e 04:02) e o ATRASADA da SPH-009 às 05:03. Agora ATRASADA e
    PARALISADA só são emitidos dentro da janela 08:00–23:00; com o dedup de 24h passam a sair por volta das 08:00.
    Mesma permissão: basta colar o código e salvar.

## Teste isolado
`node _fonte/monitor-fila/teste.js` — 18 cenários com o retrato real da FILA de 13/12 22:16 e trecho real do HISTÓRICO (sem Google, sem escrita).

## Implantação (aprovada pelo JANDREY em 14/12/2026, opção "sem e-mails")
O script roda na conta Google de quem autoriza.
1. Na FILA, Extensões > Apps Script; colar monitor.gs (como Código.gs) e appsscript.json (Configurações do projeto > mostrar manifesto).
2. Executar `instalarGatilhos()` e autorizar (planilha atual, gatilhos e acesso ao site).
3. Conferir em 5 minutos a linha MONITOR do MONITORAMENTO.

## AGÊNCIA · Tarefas no site (SPH-022, 15/12/2026)
`agencia.gs` é um **segundo arquivo** do mesmo projeto Apps Script (vinculado à FILA). Publicado como app da Web
(Executar como: eu · Acesso: qualquer pessoa), atende a aba **Tarefas** da Agência em spherejoias.com.br/vendedores/.
- Cada pedido traz o token de login do Firebase. O servidor confere o token no Google (e-mail verificado) e lê
  `privado/agencia` no Firestore com esse token: a regra só deixa quem tem Agência = Sim. Senão, acesso negado.
- Ações: listar (FILA, HISTÓRICO, INSTRUÇÕES, APROVAÇÕES), nova tarefa (ID seguinte, status "Novo", sem IA escolhida
  vai para o JARVIS encaminhar), instrução (aba INSTRUÇÕES com o rid em "ID do registro" + HISTÓRICO) e decidir.
- Decidir: só o titular (dono do script ou CONFIGURAÇÕES › TITULAR_EMAIL) e só em tarefa "Aguardando Jandrey/decisão".
  Grava a ordem literal em APROVAÇÕES e no HISTÓRICO e muda o status para "Decidida · aguardando execução" (nunca conclui).
- Cada formulário manda um `rid`; reenvio do mesmo rid devolve o resultado anterior sem gravar de novo.
- Texto que começa com = + - @ é gravado como texto (sem fórmula).
- O endereço /exec vai na Tabela de Preços › CONFIG SITE › "Agência: tarefas (API)"; o `sync.gs` leva ao Firestore.
- Permissão nova: `userinfo.email` (saber o e-mail do dono = titular). Teste isolado: `node teste-agencia.js`.

## SPH-026 (16/12/2026): GEMINI, estados reais e roteamento automático
- `AG.agentes` inclui GEMINI (Diretor de Criação e Produção Visual).
- `listar` devolve `agentes`: estado-base de cada agente lido de CONFIGURAÇÕES › `ESTADO_<AGENTE>` (estados oficiais:
  Configuração pendente, Aguardando conexão, Conectado, Disponível, Em execução, Aguardando validação, Concluído,
  Falha de integração; vazio = Aguardando conexão) e `NOTEBOOK_<AGENTE>` (só https). O site só mostra Disponível/Em
  execução/Aguardando validação/Concluído quando a base é Conectado ou Disponível; nunca apresenta agente como conectado sem a base dizer.
- Nova tarefa com responsável `AUTO`: imagem/vídeo/foto/edição/render/3D → GEMINI; site/código → CLAUDE;
  publicação/atendimento → MUSE. Várias diretorias = uma tarefa por diretoria na ordem GEMINI → CLAUDE → MUSE,
  cada etapa com Dependências = etapa anterior e status "Aguardando dependência". Nada reconhecido = JARVIS encaminha.
