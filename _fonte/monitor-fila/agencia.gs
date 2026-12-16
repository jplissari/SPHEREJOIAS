/**
 * AGÊNCIA — Tarefas da FILA dentro da Área de vendedores do site (SPH-022, CLAUDE 15/12/2026).
 * Segundo arquivo do mesmo projeto Apps Script do monitor (vinculado à planilha FILA, conta do JANDREY).
 * Publicado como app da Web: Executar como "eu" · Quem pode acessar "Qualquer pessoa".
 * O endereço do app vai na Tabela de Preços › CONFIG SITE › "Agência: tarefas (API)" e chega ao site
 * só pelo Firestore (privado/agencia), nunca pelo código público.
 *
 * Segurança (validada aqui no servidor, a cada chamada):
 *  1. O site manda o token de login do Firebase (o mesmo da Área de vendedores). O Google confere o token
 *     (accounts:lookup) e devolve o e-mail; e-mail não verificado = negado.
 *  2. Com esse mesmo token o script lê privado/agencia no Firestore: a regra do Firestore só deixa ler quem
 *     tem Agência = Sim na aba Vendedores. Sem isso = negado. Resultado guardado 5 min por e-mail.
 *  3. Decisões ("Aguardando decisão") só pelos titulares: dono deste script (JANDREY) ou os listados em CONFIGURAÇÕES › TITULAR_EMAIL,
 *     separados por ";" ou quebra de linha, no formato "Nome <email>" (ou só o e-mail). Os registros levam o nome de quem decidiu.
 * Nenhuma credencial fica no site nem na planilha. Reenvio da mesma ação (mesmo rid) não duplica registros.
 */

var AG = {
  firebaseApiKey: 'AIzaSyD1NXrxSEyFNpcihy1uZ2NpYU_-T5t6ZvY', // chave pública do app web (já está no site)
  firebaseProjeto: 'sphere-joias-vendedores',
  abaInstrucoes: 'INSTRUÇÕES',
  abaAprovacoes: 'APROVAÇÕES',
  agentes: ['JARVIS', 'CLAUDE', 'GEMINI', 'MUSE'],
  // Estados oficiais (SPH-026). O estado-base de cada agente vem de CONFIGURAÇÕES › ESTADO_<AGENTE>; o site só mostra
  // "Conectado"/"Disponível" quando a base diz que a integração funciona. Vazio = "Aguardando conexão".
  estados: ['Configuração pendente', 'Aguardando conexão', 'Conectado', 'Disponível', 'Em execução', 'Aguardando validação', 'Concluído', 'Falha de integração'],
  // Roteamento automático (SPH-026): palavras da descrição -> diretorias, na ordem de execução (produção visual -> site -> publicação).
  rotas: [
    ['GEMINI', /(^|[^\wÀ-ú])(imagem|imagens|foto|fotos|fotografia|fotografar|v[íi]deo|v[íi]deos|reels?|edi[çc][ãa]o|editar|tratamento|tratar|render|renderiza[çc][ãa]o|3d|motion|anima[çc][ãa]o|arte|artes|banner|criativos?|thumbnail|capa)(?![\wÀ-ú])/i],
    ['CLAUDE', /(^|[^\wÀ-ú])(site|p[áa]gina|c[óo]digo|integra[çc][ãa]o|api|automa[çc][ãa]o|seo|checkout|carrinho|formul[áa]rio|bug|script)(?![\wÀ-ú])/i],
    ['MUSE', /(^|[^\wÀ-ú])(publicar|publica[çc][ãa]o|postar|post|stories|story|instagram|facebook|whatsapp|atendimento|clientes?|responder|an[úu]ncios?|campanha)(?![\wÀ-ú])/i]
  ],
  prioridades: ['Alta', 'Média', 'Baixa'],
  statusDecidida: 'Orientação Adicionada / aguardando execução',
  maxTexto: 3000,
  maxHistorico: 800
};

function doGet() { return agJson_({ ok: true, servico: 'SPHERE Agência · tarefas' }); }

function doPost(e) {
  var req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return agJson_({ ok: false, erro: 'pedido inválido' }); }
  try {
    var quem = agAutenticar_(req.token);
    if (!quem.ok) return agJson_({ ok: false, erro: quem.erro, negado: true });
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    return agJson_(agExecutar(ss, quem, req, new Date(), agStore_()));
  } catch (x) {
    try { registrarErro('AGÊNCIA (site)', req && req.tarefa || '', String(x && x.message || x).slice(0, 300)); } catch (y) { /* sem planilha */ }
    return agJson_({ ok: false, erro: 'Falha no servidor. Tente de novo.' });
  }
}

/** Lógica pura (testada em Node): recebe a planilha, quem chamou, o pedido e onde guardar os rid já usados. */
function agExecutar(ss, quem, req, agora, store) {
  var acao = String(req.acao || 'listar');
  if (acao === 'listar') return agListar(ss, quem);
  var rid = String(req.rid || '').replace(/[^\w-]/g, '').slice(0, 64);
  if (!rid) return { ok: false, erro: 'pedido sem identificador' };
  var lock = typeof LockService !== 'undefined' ? LockService.getScriptLock() : null;
  if (lock && !lock.tryLock(20000)) return { ok: false, erro: 'Planilha ocupada. Tente de novo.' };
  try {
    var feito = store.get(rid);
    if (feito) { var r0 = JSON.parse(feito); r0.repetido = true; return r0; }
    var r;
    if (acao === 'nova') r = agNova(ss, quem, req, agora);
    else if (acao === 'instrucao') r = agInstrucao(ss, quem, req, agora, rid);
    else if (acao === 'decidir') r = agDecidir(ss, quem, req, agora);
    else return { ok: false, erro: 'ação desconhecida' };
    if (r.ok) store.set(rid, JSON.stringify(r));
    return r;
  } finally { if (lock) lock.releaseLock(); }
}

function agListar(ss, quem) {
  var fila = agTabela_(ss, CONFIG.abaFila);
  var hist = agTabela_(ss, CONFIG.abaHistorico);
  return {
    ok: true,
    eu: { email: quem.email, titular: !!quem.titular },
    agentes: agAgentes_(ss),
    tarefas: fila.linhas.map(function (r) { return agObj_(fila.cab, r); }).filter(function (t) { return t['ID']; }),
    historico: hist.linhas.slice(-AG.maxHistorico).map(function (r) { return { data: r[0], ia: r[1], id: r[2], evento: r[3], detalhe: r[4] }; }),
    instrucoes: agTabela_(ss, AG.abaInstrucoes).linhas.map(function (r) { return { data: r[0], tarefa: r[1], agente: r[2], instrucao: r[3] }; }),
    decisoes: agTabela_(ss, AG.abaAprovacoes).linhas.map(function (r) {
      return { data: r[0], solicitante: r[1], acao: r[2], justificativa: r[3], decisao: r[4], por: r[5], quando: r[6] }; })
  };
}

/**
 * Nova tarefa: entra na FILA com status "Novo". Sem IA escolhida, vai para o JARVIS encaminhar.
 * Responsável "AUTO" (roteamento automático, SPH-026): imagem/vídeo/foto/edição/render/3D -> GEMINI; site/código -> CLAUDE;
 * publicação/atendimento -> MUSE. Mais de uma diretoria = uma tarefa por diretoria, em sequência: cada etapa depende da
 * anterior ("Aguardando dependência"). Nada reconhecido = JARVIS encaminha.
 */
function agNova(ss, quem, req, agora) {
  var desc = agTxt_(req.descricao);
  if (desc.length < 5) return { ok: false, erro: 'Descreva a tarefa.' };
  var pedido = String(req.responsavel || '').toUpperCase();
  var etapas = pedido === 'AUTO' ? agRotear(desc) : [AG.agentes.indexOf(pedido) >= 0 ? pedido : 'JARVIS'];
  var prio = AG.prioridades.indexOf(req.prioridade) >= 0 ? req.prioridade : 'Média';
  var prazo = agPrazo_(req.prazo);
  var cat = agTxt_(req.categoria).slice(0, 60) || 'Geral';
  var sh = ss.getSheetByName(CONFIG.abaFila);
  var dados = sh.getDataRange().getValues();
  var cab = dados[0].map(norm), max = 0;
  dados.slice(1).forEach(function (r) { var m = String(r[0]).match(/^SPH-(\d+)$/i); if (m) max = Math.max(max, +m[1]); });
  var quando = formatar(agora), solicitante = agSolicitante_(quem), ids = [];
  etapas.forEach(function (resp, i) {
    var id = 'SPH-' + ('00' + (max + 1 + i)).slice(-3), antes = ids[i - 1];
    var multi = etapas.length > 1 ? '[Etapa ' + (i + 1) + '/' + etapas.length + ' · ' + etapas.join(' → ') + '] ' : '';
    var campos = {
      'id': id, 'data e hora de criação': quando, 'ia solicitante': solicitante, 'ia responsável': resp,
      'prioridade': prio, 'categoria': cat, 'descrição da tarefa': multi + desc, 'dependências': antes || '—',
      'status': antes ? 'Aguardando dependência' : 'Novo',
      'prazo': prazo, 'última atualização': quando,
      'próxima ação': resp === 'JARVIS' ? 'JARVIS encaminhar à IA responsável (pedido pela Agência no site).'
        : antes ? resp + ' iniciar quando ' + antes + ' for concluída.' : resp + ' iniciar a tarefa.',
      'aprovação humana': quem.titular ? 'Pedido de ' + agNome_(quem) + ' pela Agência (' + quando + ')' : ''
    };
    sh.appendRow(cab.map(function (c) { return campos[c] !== undefined ? campos[c] : ''; }));
    registrarHistorico(ss, solicitante, id, 'Tarefa criada pela Agência (site)' + (pedido === 'AUTO' ? ' · roteamento automático' : ''),
      resp + ' · ' + prio + (prazo ? ' · prazo ' + prazo : '') + (antes ? ' · depende de ' + antes : '') + ' — ' + desc.slice(0, 400));
    ids.push(id);
  });
  return { ok: true, id: ids[0], ids: ids, responsaveis: etapas };
}

/** Diretorias citadas na descrição, na ordem de execução (produção visual -> site -> publicação). Nenhuma = JARVIS encaminha. */
function agRotear(desc) {
  var achou = AG.rotas.filter(function (r) { return r[1].test(String(desc || '')); }).map(function (r) { return r[0]; });
  return achou.length ? achou : ['JARVIS'];
}

/**
 * Estado de cada agente para o Command Center. Base = CONFIGURAÇÕES › ESTADO_<AGENTE> (um dos estados oficiais; vazio ou
 * fora da lista = "Aguardando conexão"). Notebook = CONFIGURAÇÕES › NOTEBOOK_<AGENTE> (só https; aparece quando preenchido).
 */
function agAgentes_(ss) {
  var out = {};
  AG.agentes.forEach(function (a) {
    var base = lerConfig(ss, 'ESTADO_' + a), ok = AG.estados.filter(function (e) { return norm(e) === norm(base); })[0];
    var nb = lerConfig(ss, 'NOTEBOOK_' + a);
    out[a] = { base: ok || 'Aguardando conexão', notebook: /^https:\/\//i.test(nb) ? nb : '' };
  });
  return out;
}

/** Instrução para uma tarefa: aba INSTRUÇÕES (com o rid na coluna "ID do registro") + HISTÓRICO. */
function agInstrucao(ss, quem, req, agora, rid) {
  var texto = agTxt_(req.texto), tarefa = agIdTarefa_(ss, req.tarefa);
  if (!tarefa) return { ok: false, erro: 'Tarefa não encontrada.' };
  if (texto.length < 3) return { ok: false, erro: 'Escreva a instrução.' };
  var agente = AG.agentes.indexOf(String(req.agente || '').toUpperCase()) >= 0 ? String(req.agente).toUpperCase() : tarefa.resp;
  var sh = ss.getSheetByName(AG.abaInstrucoes);
  if (!sh) return { ok: false, erro: 'Aba INSTRUÇÕES não existe.' };
  var ja = sh.getDataRange().getValues().some(function (r) { return String(r[4]) === rid; });
  if (!ja) sh.appendRow([formatar(agora), tarefa.id, agente, texto, rid]);
  registrarHistorico(ss, agSolicitante_(quem), tarefa.id, 'Instrução para ' + agente + ' (Agência)', texto.slice(0, 500));
  // Orientação de um titular numa tarefa que aguarda decisão vale como decisão (status muda e sai de Decisões pendentes).
  if (!ja && quem.titular && agAguardaDecisao(tarefa.status)) return agDecidir(ss, quem, { tarefa: tarefa.id, texto: texto }, agora);
  return { ok: true, id: tarefa.id };
}

/**
 * Decisão do titular numa tarefa "Aguardando decisão": grava a ordem LITERAL em APROVAÇÕES e no HISTÓRICO
 * e muda o status para "Orientação Adicionada / aguardando execução". Nunca marca como concluída.
 */
function agDecidir(ss, quem, req, agora) {
  if (!quem.titular) return { ok: false, erro: 'Só o titular pode decidir.', negado: true };
  var texto = agTxt_(req.texto), tarefa = agIdTarefa_(ss, req.tarefa);
  if (!tarefa) return { ok: false, erro: 'Tarefa não encontrada.' };
  if (!agAguardaDecisao(tarefa.status)) return { ok: false, erro: 'Esta tarefa não está aguardando decisão.' };
  if (texto.length < 2) return { ok: false, erro: 'Escreva a decisão.' };
  var quando = formatar(agora);
  var sh = ss.getSheetByName(CONFIG.abaFila);
  var cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(norm);
  function por(nome, valor) { var c = cab.indexOf(nome); if (c >= 0) sh.getRange(tarefa.linha, c + 1).setValue(valor); }
  por('status', AG.statusDecidida);
  por('última atualização', quando);
  por('aprovação humana', agNome_(quem) + ' ' + quando + ' (Agência): ' + texto.slice(0, 300));
  var ap = ss.getSheetByName(AG.abaAprovacoes);
  if (ap) ap.appendRow([quando, tarefa.resp + ' / ' + tarefa.id, tarefa.desc.slice(0, 300), 'Decisão registrada pela Agência no site', texto, agNome_(quem), quando]);
  registrarHistorico(ss, agNome_(quem), tarefa.id, 'Decisão de ' + agNome_(quem) + ' (Agência) · ' + AG.statusDecidida, texto);
  return { ok: true, id: tarefa.id, status: AG.statusDecidida };
}

function agAguardaDecisao(status) { return /aguardando (jandrey|decis|aprova)/i.test(String(status || '')); }

/* ---------- autenticação ---------- */

function agAutenticar_(token) {
  token = String(token || '');
  if (token.length < 100) return { ok: false, erro: 'Entre de novo na Área de vendedores.' };
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + AG.firebaseApiKey, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify({ idToken: token }) });
  if (r.getResponseCode() !== 200) return { ok: false, erro: 'Sessão expirada. Entre de novo.' };
  var u = (JSON.parse(r.getContentText()).users || [])[0] || {};
  var email = String(u.email || '').toLowerCase();
  if (!email || !u.emailVerified) return { ok: false, erro: 'E-mail não verificado.' };
  var cache = CacheService.getScriptCache(), chave = 'ag_ok_' + Utilities.base64EncodeWebSafe(email);
  if (cache.get(chave) !== '1') {
    var f = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + AG.firebaseProjeto + '/databases/(default)/documents/privado/agencia?mask.fieldPaths=titulo', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token } });
    if (f.getResponseCode() !== 200) return { ok: false, erro: 'Este acesso não tem a Agência liberada.' };
    cache.put(chave, '1', 300);
  }
  var t = agTitulares_()[email];
  return { ok: true, email: email, titular: !!t, nome: t || '' };
}

/** Mapa e-mail -> nome dos titulares: o dono do script (JANDREY) + CONFIGURAÇÕES › TITULAR_EMAIL ("Nome <email>" ou "email"). */
function agTitulares_() {
  var mapa = {};
  try { var dono = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); if (dono) mapa[dono] = 'JANDREY'; } catch (e) { /* sem e-mail do dono */ }
  agLerTitulares_(lerConfig(SpreadsheetApp.getActiveSpreadsheet(), 'TITULAR_EMAIL')).forEach(function (t) { if (!mapa[t.email]) mapa[t.email] = t.nome; });
  return mapa;
}

function agLerTitulares_(txt) {
  return String(txt || '').split(/[;\n]+/).map(function (parte) {
    var m = parte.match(/[^\s<>,;]+@[^\s<>,;]+/);
    if (!m) return null;
    var email = m[0].toLowerCase(), nome = parte.replace(m[0], '').replace(/[<>()]/g, '').trim();
    return { email: email, nome: (nome || email).toUpperCase() };
  }).filter(Boolean);
}

/* ---------- utilidades ---------- */

function agStore_() {
  var p = PropertiesService.getScriptProperties();
  return { get: function (k) { return p.getProperty('rid_' + k); }, set: function (k, v) { p.setProperty('rid_' + k, v); } };
}

function agTabela_(ss, nome) {
  var sh = ss.getSheetByName(nome);
  if (!sh) return { cab: [], linhas: [] };
  var v = sh.getDataRange().getDisplayValues();
  return { cab: v[0] || [], linhas: v.slice(1).filter(function (r) { return r.some(function (c) { return String(c).trim(); }); }) };
}

function agObj_(cab, r) { var o = {}; cab.forEach(function (c, i) { if (c) o[String(c).trim()] = r[i]; }); return o; }

function agIdTarefa_(ss, id) {
  id = String(id || '').trim().toUpperCase();
  if (!id) return null;
  var dados = ss.getSheetByName(CONFIG.abaFila).getDataRange().getValues();
  var cab = dados[0].map(norm);
  for (var i = 1; i < dados.length; i++) {
    if (String(dados[i][0]).trim().toUpperCase() === id) {
      return { id: id, linha: i + 1, resp: String(dados[i][cab.indexOf('ia responsável')] || ''),
        status: String(dados[i][cab.indexOf('status')] || ''), desc: String(dados[i][cab.indexOf('descrição da tarefa')] || '') };
    }
  }
  return null;
}

function agNome_(quem) { return quem.nome || 'JANDREY'; }
function agSolicitante_(quem) { return quem.titular ? agNome_(quem) + ' (direção)' : 'AGÊNCIA (' + quem.email + ')'; }

/** Texto livre: sem fórmulas (não começa com = + - @) e com tamanho limitado. */
function agTxt_(s) {
  s = String(s == null ? '' : s).replace(/\r/g, '').trim().slice(0, AG.maxTexto);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/** Prazo "aaaa-mm-dd" (campo de data) ou "dd/mm/aaaa" -> "dd/mm/aaaa"; vazio = "". */
function agPrazo_(p) {
  p = String(p || '').trim();
  var m = p.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return m[3] + '/' + m[2] + '/' + m[1];
  return /^\d{2}\/\d{2}\/\d{4}$/.test(p) ? p : '';
}

function agJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

if (typeof module !== 'undefined') module.exports = { agExecutar: agExecutar, agRotear: agRotear, agAguardaDecisao: agAguardaDecisao, agLerTitulares_: agLerTitulares_, AG: AG };
