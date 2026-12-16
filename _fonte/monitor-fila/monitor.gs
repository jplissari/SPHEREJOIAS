/**
 * MONITOR DA FILA — Gestão Integrada das IAs — SPHERE JOIAS  (v6, revisão do CLAUDE 16/12/2026)
 * Google Apps Script vinculado à planilha FILA (Extensões > Apps Script).
 * Base: código entregue pelo MUSE em 02 — Tecnologia (12/12/2026). Mudanças da v2 em LEIAME.md.
 *
 * Implantação: colar este arquivo e appsscript.json, executar instalarGatilhos() uma vez e autorizar.
 * Roda a cada 5 minutos, 24h/dia, sem onEdit. Nenhuma credencial é armazenada.
 * Alertas e resumo diário vão para o HISTÓRICO da FILA e, desde a aprovação do JANDREY de 14/12/2026 15:22
 * (APROVAÇÕES), também por e-mail para CONFIGURAÇÕES › EMAIL_ALERTAS (vazio = sem e-mail).
 */

var CONFIG = {
  abaFila: 'FILA',
  abaHistorico: 'HISTÓRICO',
  abaMonitoramento: 'MONITORAMENTO',
  abaErros: 'ERROS',
  abaConfig: 'CONFIGURAÇÕES',
  siteUrl: 'https://spherejoias.com.br',
  fuso: 'America/Sao_Paulo',
  horasParalisada: 4,            // tarefa em andamento/bloqueada sem atualização (conta só horas da janela 08:00–23:00)
  horasSemConsulta: 6,           // IA sem consulta dentro da janela 08:00–23:00 (IAs consultam 3x/dia: 8h, 13h, 18h — regra JANDREY 14/12)
  janelaIA: [8, 23],
  dedupMin: { padrao: 120, ATRASADA: 1440, PARALISADA: 1440, SEM_EVIDENCIA: 1440, SEM_CONSULTA: 360, CONFIG: 1440 },
  horaResumoDiario: 8,
  linhaMonitor: 'MONITOR (Apps Script)'
};

function instalarGatilhos() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('monitorar').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('resumoDiario').timeBased().atHour(CONFIG.horaResumoDiario).everyDays(1)
    .inTimezone(CONFIG.fuso).create();
  // Primeira execução: só memoriza os IDs existentes (não alerta o que já está na FILA).
  PropertiesService.getScriptProperties().setProperty('ids_conhecidos', JSON.stringify(
    lerFila(SpreadsheetApp.getActiveSpreadsheet()).map(function (t) { return t.id; })));
}

function norm(s) { return String(s || '').trim().toLowerCase(); }
function concluida(st) { return /^(concluída|concluida|cancelada|arquivada)/.test(norm(st)); }
function emCurso(st) { return /^(em andamento|em execução|em execucao|bloquead)/.test(norm(st)); }

/** IDs citados numa célula do HISTÓRICO: "SPH-001/002/003" -> SPH-001, SPH-002, SPH-003. */
function idsDaCelula(cel) {
  var out = [];
  String(cel || '').split(/[,;\s]+/).forEach(function (parte) {
    var m = parte.match(/^([A-Za-z]+-)(\d+)((?:\/\d+)*)$/);
    if (!m) return;
    out.push((m[1] + m[2]).toUpperCase());
    m[3].split('/').filter(Boolean).forEach(function (n) { out.push((m[1] + n).toUpperCase()); });
  });
  return out;
}

/** Evento do HISTÓRICO que é só consulta/registro automático, não avanço da tarefa. */
function soConsulta(h) {
  return norm(h.ia) === 'monitor' || /^(sem novidades|consulta|rotina configurada|alerta |resumo diário)/.test(norm(h.evento));
}

/** Último avanço real de cada ID no HISTÓRICO (exclui consultas e os registros do próprio monitor). */
function ultimosAvancos(historico) {
  var ult = {};
  (historico || []).forEach(function (h) {
    if (!h.data || soConsulta(h)) return;
    idsDaCelula(h.id).forEach(function (id) { if (!ult[id] || h.data > ult[id]) ult[id] = h.data; });
  });
  return ult;
}

/** Lógica pura (testável fora do Apps Script): devolve a lista de alertas. */
function avaliar(fila, monit, agora, idsConhecidos, historico) {
  var alertas = [], vistos = {};
  // v6 (16/12, pedido do JARVIS HISTÓRICO 216): lembretes diários (ATRASADA, PARALISADA) só saem na janela 08:00–23:00;
  // com o dedup de 24h, passam a sair por volta das 08:00, não de madrugada.
  var hora = horaLocal(agora);
  var naJanela = hora >= CONFIG.janelaIA[0] && hora < CONFIG.janelaIA[1];
  var avancos = ultimosAvancos(historico);
  var conhecidos = idsConhecidos ? {} : null;
  (idsConhecidos || []).forEach(function (i) { conhecidos[i] = true; });

  fila.forEach(function (t) {
    if (vistos[t.id]) alertas.push(alerta('DUPLICIDADE', t.id, 'ID repetido na FILA: ' + t.id));
    vistos[t.id] = true;

    if (concluida(t.status)) {
      if (!norm(t.evidencia)) alertas.push(alerta('SEM_EVIDENCIA', t.id, 'Concluída sem evidência (' + t.responsavel + ').'));
      return;
    }
    if (conhecidos && !conhecidos[t.id]) {
      alertas.push(alerta('NOVA_TAREFA', t.id, 'Nova tarefa para ' + t.responsavel + ': ' + t.descricao));
    }
    if (naJanela && t.prazo && agora > t.prazo) {
      alertas.push(alerta('ATRASADA', t.id, 'Prazo vencido (' + t.responsavel + ', ' + t.status + '): ' + t.descricao));
    }
    // Paralisação: vale a data mais recente entre "Última atualização" da FILA e o último avanço no HISTÓRICO.
    var ultima = t.atualizacao;
    var hist = avancos[t.id.toUpperCase()];
    if (hist && (!ultima || hist > ultima)) ultima = hist;
    if (naJanela && emCurso(t.status) && ultima && horasNaJanela(ultima, agora) > CONFIG.horasParalisada * 3600000) {
      alertas.push(alerta('PARALISADA', t.id, 'Sem atualização há mais de ' + CONFIG.horasParalisada + 'h (' +
        t.responsavel + ', ' + t.status + ').'));
    }
  });

  if (hora >= CONFIG.janelaIA[0] + CONFIG.horasSemConsulta && hora < CONFIG.janelaIA[1]) {
    monit.forEach(function (m) {
      if (m.ia === CONFIG.linhaMonitor || !m.ia) return;
      if (!m.consulta || (agora - m.consulta) > CONFIG.horasSemConsulta * 3600000) {
        alertas.push(alerta('SEM_CONSULTA', m.ia, m.ia + ' sem consulta ao Drive há mais de ' + CONFIG.horasSemConsulta + 'h.'));
      }
    });
  }
  return alertas;
}

function monitorar() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var props = PropertiesService.getScriptProperties();
    var fila = lerFila(ss);
    var agora = new Date();
    var ids = JSON.parse(props.getProperty('ids_conhecidos') || 'null');
    var alertas = avaliar(fila, lerMonitoramento(ss), agora, ids, lerHistorico(ss));
    props.setProperty('ids_conhecidos', JSON.stringify(fila.map(function (t) { return t.id; })));

    try {
      var resp = UrlFetchApp.fetch(CONFIG.siteUrl, { muteHttpExceptions: true, followRedirects: true });
      if (resp.getResponseCode() >= 400) alertas.push(alerta('SITE_FORA', 'SITE', 'Site respondeu HTTP ' + resp.getResponseCode()));
    } catch (e) {
      alertas.push(alerta('SITE_FORA', 'SITE', 'Falha ao acessar o site: ' + e.message));
    }

    enviarAlertas(ss, alertas);
    batimento(ss, agora, alertas.length);
  } catch (e) {
    registrarErro('MONITOR', '', e.message);
  } finally {
    lock.releaseLock();
  }
}

function resumoDiario() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var fila = lerFila(ss);
  var abertas = fila.filter(function (t) { return !concluida(t.status); });
  var linhas = ['Resumo diário da FILA — ' + formatar(new Date()),
    'Abertas: ' + abertas.length + ' | Concluídas: ' + (fila.length - abertas.length), ''];
  abertas.forEach(function (t) { linhas.push('- [' + t.id + '] ' + t.responsavel + ' — ' + t.status + ' — ' + t.descricao); });
  registrarHistorico(ss, 'MONITOR', '—', 'Resumo diário', linhas.slice(1).join(' ').slice(0, 45000));
  enviarEmail(ss, '[SPHERE] Resumo diário da FILA', linhas.join('\n'));
}

/* ---------- utilidades ---------- */

function lerFila(ss) {
  var dados = ss.getSheetByName(CONFIG.abaFila).getDataRange().getValues();
  var tz = ss.getSpreadsheetTimeZone();
  var cab = dados[0].map(norm);
  function col(n) { return cab.indexOf(n); }
  var ix = { id: col('id'), criacao: col('data e hora de criação'), resp: col('ia responsável'),
    desc: col('descrição da tarefa'), status: col('status'), prazo: col('prazo'),
    atual: col('última atualização'), evid: col('evidência') };
  var out = [];
  for (var i = 1; i < dados.length; i++) {
    var r = dados[i];
    if (!r[ix.id]) continue;
    out.push({ id: String(r[ix.id]).trim(), criacao: parseData(r[ix.criacao], tz), responsavel: String(r[ix.resp] || ''),
      descricao: String(r[ix.desc] || '').slice(0, 200), status: String(r[ix.status] || ''),
      prazo: parseData(r[ix.prazo], tz), atualizacao: parseData(r[ix.atual], tz),
      evidencia: ix.evid >= 0 ? String(r[ix.evid] || '') : '' });
  }
  return out;
}

function lerHistorico(ss) {
  var sh = ss.getSheetByName(CONFIG.abaHistorico);
  if (!sh) return [];
  var tz = ss.getSpreadsheetTimeZone();
  return sh.getDataRange().getValues().slice(1).map(function (r) {
    return { data: parseData(r[0], tz), ia: String(r[1] || ''), id: String(r[2] || ''), evento: String(r[3] || '') };
  });
}

function lerMonitoramento(ss) {
  var sh = ss.getSheetByName(CONFIG.abaMonitoramento);
  if (!sh) return [];
  var tz = ss.getSpreadsheetTimeZone();
  return sh.getDataRange().getValues().slice(1).map(function (r) {
    return { ia: String(r[0] || '').trim(), comunicacao: parseData(r[1], tz), consulta: parseData(r[2], tz) };
  });
}

/** Atualiza a linha "MONITOR (Apps Script)" do MONITORAMENTO: prova de que o gatilho está rodando. */
function batimento(ss, agora, nAlertas) {
  var sh = ss.getSheetByName(CONFIG.abaMonitoramento);
  if (!sh) return;
  var col = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (var i = 0; i < col.length; i++) {
    if (String(col[i][0]).trim() === CONFIG.linhaMonitor) {
      sh.getRange(i + 1, 2, 1, 2).setValues([[formatar(agora), formatar(agora)]]);
      sh.getRange(i + 1, 5).setValue('Ativo. Última verificação ' + formatar(agora) + ' com ' + nAlertas + ' alerta(s) avaliado(s).');
      return;
    }
  }
}

/**
 * Lê uma data da planilha como hora de Brasília.
 * - Texto "dd/MM/aaaa HH:mm": hora de Brasília. Texto só com a data ("15/12/2026"): fim do dia, 23:59 de Brasília.
 * - Data nativa (célula formatada como data): o Sheets entrega um Date no fuso da PLANILHA (hoje America/Los_Angeles),
 *   não no de Brasília. A v4 usava esse Date direto, e um prazo "15/12/2026" virava 15/12 00:00 de Los Angeles
 *   = 05:00 de Brasília (alerta ATRASADA às 05:02, apontado pelo JARVIS em 15/12 08:00). Agora o valor é lido como
 *   aparece na célula (dia/mês/ano e hora no fuso da planilha) e tratado como hora de Brasília; meia-noite = só data = 23:59.
 */
function parseData(v, fusoPlanilha) {
  if (!v) return null;
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return null;
    v = textoNoFuso(v, fusoPlanilha || CONFIG.fuso);
    v = v.replace(/ 00:00$/, '');
  }
  var m = String(v).match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  // Brasília = UTC-3, sem horário de verão desde 2019.
  return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 23) + 3, +(m[5] || 59)));
}

/** "dd/MM/yyyy HH:mm" de um Date no fuso dado (Apps Script: Utilities; Node/testes: Intl). */
function textoNoFuso(d, fuso) {
  if (typeof Utilities !== 'undefined') return Utilities.formatDate(d, fuso, 'dd/MM/yyyy HH:mm');
  var p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
  return p.day + '/' + p.month + '/' + p.year + ' ' + p.hour + ':' + p.minute;
}

/** Milissegundos entre "de" e "ate" que caem dentro da janela de trabalho das IAs (08:00–23:00 de Brasília).
 *  A madrugada não conta para PARALISADA (pedido do JARVIS 15/12 08:00: avisos de 02:07 e 04:02 indevidos). */
function horasNaJanela(de, ate) {
  var H = 3600000, total = 0;
  var ini = de.getTime() - 3 * H, fim = ate.getTime() - 3 * H;   // relógio de Brasília em "UTC"
  if (fim <= ini) return 0;
  var dia = Math.floor(ini / (24 * H)) * 24 * H;
  for (; dia < fim; dia += 24 * H) {
    var a = Math.max(ini, dia + CONFIG.janelaIA[0] * H), b = Math.min(fim, dia + CONFIG.janelaIA[1] * H);
    if (b > a) total += b - a;
  }
  return total;
}

function horaLocal(d) { return (d.getUTCHours() + 21) % 24; }

function alerta(tipo, id, mensagem) { return { tipo: tipo, id: id, mensagem: mensagem }; }

function enviarAlertas(ss, alertas) {
  if (!alertas.length) return;
  var props = PropertiesService.getScriptProperties();
  var agora = Date.now();
  var novos = alertas.filter(function (a) {
    var chave = 'alerta_' + a.tipo + '_' + a.id;
    var janela = CONFIG.dedupMin[a.tipo] || CONFIG.dedupMin.padrao;
    if (agora - +(props.getProperty(chave) || 0) < janela * 60000) return false;
    props.setProperty(chave, String(agora));
    return true;
  });
  if (!novos.length) return;
  novos.forEach(function (a) { registrarHistorico(ss, 'MONITOR', a.id, 'Alerta ' + a.tipo, a.mensagem); });
  // Um único e-mail por execução com todos os alertas novos (aprovação do JANDREY 14/12/2026 15:22).
  enviarEmail(ss, assuntoAlertas(novos), textoAlertas(novos));
}

function assuntoAlertas(novos) { return '[SPHERE] Alertas da FILA (' + novos.length + ')'; }

function textoAlertas(novos) {
  return novos.map(function (a) { return '[' + a.tipo + '] ' + (a.id ? a.id + ' — ' : '') + a.mensagem; }).join('\n');
}

/** Envia e-mail para EMAIL_ALERTAS. Sem endereço: não envia (o HISTÓRICO segue com tudo).
 *  Falha de envio (cota, permissão): registra na aba ERROS no máximo 1x/dia e não interrompe o monitor. */
function enviarEmail(ss, assunto, corpo) {
  var email = lerConfig(ss, 'EMAIL_ALERTAS');
  if (!email) return false;
  try {
    MailApp.sendEmail(email, assunto, corpo + '\n\nPlanilha: ' + ss.getUrl());
    return true;
  } catch (e) {
    var props = PropertiesService.getScriptProperties();
    if (Date.now() - +(props.getProperty('erro_email') || 0) > CONFIG.dedupMin.CONFIG * 60000) {
      props.setProperty('erro_email', String(Date.now()));
      registrarErro('MONITOR', '', 'Falha ao enviar e-mail de alerta: ' + e.message);
    }
    return false;
  }
}

function lerConfig(ss, chave) {
  var sh = ss.getSheetByName(CONFIG.abaConfig);
  if (!sh) return '';
  var dados = sh.getDataRange().getValues();
  for (var i = 1; i < dados.length; i++) if (String(dados[i][0]).trim().toUpperCase() === chave) return String(dados[i][1] || '').trim();
  return '';
}

function registrarHistorico(ss, ia, id, evento, detalhe) {
  var sh = ss.getSheetByName(CONFIG.abaHistorico);
  if (sh) sh.appendRow([formatar(new Date()), ia, id, evento, detalhe]);
}

function registrarErro(origem, id, mensagem) {
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.abaErros);
    if (sh) sh.appendRow([formatar(new Date()), origem, id, mensagem, '', '', 'Aberto']);
  } catch (e) { /* sem planilha */ }
}

function formatar(d) { return Utilities.formatDate(d, CONFIG.fuso, 'dd/MM/yyyy HH:mm'); }

if (typeof module !== 'undefined') module.exports = { avaliar: avaliar, parseData: parseData, horasNaJanela: horasNaJanela, idsDaCelula: idsDaCelula, ultimosAvancos: ultimosAvancos, textoAlertas: textoAlertas, assuntoAlertas: assuntoAlertas, CONFIG: CONFIG };
