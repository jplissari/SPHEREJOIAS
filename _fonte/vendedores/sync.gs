/**
 * SPHERE Joias · envia a Tabela de Preços para a Área de vendedores do site.
 * - Aba "Tabela de preços": código, produto, categoria, material, descrição, estoque, preço.
 * - Aba "Vendedores": Nome | E-mail | Ativo (Sim/Não) | Status. Quem estiver ativo pode entrar no site;
 *   para quem é novo, o script cria o acesso e manda o e-mail de convite para criar a senha.
 * Roda sozinho a cada 10 minutos e quando a planilha muda. Menu: SPHERE > Atualizar área de vendedores.
 */
const CFG = { projeto: 'sphere-joias-vendedores', apiKey: 'AIzaSyD1NXrxSEyFNpcihy1uZ2NpYU_-T5t6ZvY', site: 'https://spherejoias.com.br/vendedores/' };
const ABA_TABELA = 'Tabela de preços', ABA_VEND = 'Vendedores', LINHA_TITULOS = 4;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('SPHERE')
    .addItem('Atualizar área de vendedores', 'atualizarAgora')
    .addItem('Ligar atualização automática', 'instalar').addToUi();
}
function atualizarAgora() { sincronizar(true); SpreadsheetApp.getActive().toast('Área de vendedores atualizada.', 'SPHERE'); }

function instalar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sincronizar').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('sincronizar').forSpreadsheet(SpreadsheetApp.getActive()).onChange().create();
  sincronizar(true);
}

function sincronizar(forcar) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const ss = SpreadsheetApp.getActive();
    const emails = vendedores_(ss);
    const itens = tabela_(ss);
    const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify([emails, itens])));
    const props = PropertiesService.getScriptProperties();
    if (forcar !== true && props.getProperty('hash') === hash) return;
    const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', "dd/MM/yyyy 'às' HH:mm");
    gravar_('privado/acesso', { emails: emails });
    gravar_('privado/catalogo', { atualizado: agora, itens: itens });
    props.setProperty('hash', hash);
  } finally { lock.releaseLock(); }
}

function tabela_(ss) {
  const sh = ss.getSheetByName(ABA_TABELA);
  const n = sh.getLastRow() - LINHA_TITULOS;
  if (n < 1) return [];
  const num = v => (typeof v === 'number' ? v : Number(String(v).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) || 0);
  return sh.getRange(LINHA_TITULOS + 1, 2, n, 7).getValues()
    .filter(r => String(r[0]).trim())
    .map(r => ({ ref: String(r[0]).trim(), nome: String(r[1]), cat: String(r[2]), mat: String(r[3]), desc: String(r[4]),
                 estoque: Math.max(0, Math.round(num(r[5]))), preco: Math.round(num(r[6]) * 100) / 100 }));
}

function vendedores_(ss) {
  let sh = ss.getSheetByName(ABA_VEND);
  if (!sh) {
    sh = ss.insertSheet(ABA_VEND);
    sh.getRange(1, 1, 1, 4).setValues([['Nome', 'E-mail', 'Ativo (Sim/Não)', 'Status (preenchido sozinho)']]).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setColumnWidths(1, 4, 220);
  }
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const rows = sh.getRange(2, 1, n, 4).getValues(), ativos = [];
  rows.forEach((r, i) => {
    const nome = String(r[0]).trim(), email = String(r[1]).trim().toLowerCase();
    const ativo = !/^n/i.test(String(r[2]).trim());
    if (!email || !/@/.test(email)) return;
    if (!ativo) { if (!/^Desativado/.test(r[3])) sh.getRange(i + 2, 4).setValue('Desativado: sem acesso'); return; }
    ativos.push(email);
    if (!r[3] || /^(Desativado|Erro)/.test(r[3])) sh.getRange(i + 2, 4).setValue(convidar_(nome, email));
  });
  return ativos;
}

// Cria a conta (se ainda não existir) e manda o e-mail para criar a senha.
function convidar_(nome, email) {
  const senha = Utilities.getUuid() + Utilities.getUuid();
  const r = api_('https://identitytoolkit.googleapis.com/v1/projects/' + CFG.projeto + '/accounts', 'post',
    { email: email, password: senha, displayName: nome || undefined, emailVerified: true });
  if (r.code !== 200 && !/EMAIL_EXISTS/.test(r.text)) return 'Erro ao criar acesso: ' + r.text.slice(0, 120);
  const o = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + CFG.apiKey, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'X-Firebase-Locale': 'pt-BR' },
    payload: JSON.stringify({ requestType: 'PASSWORD_RESET', email: email, continueUrl: CFG.site }) });
  if (o.getResponseCode() !== 200) return 'Erro ao enviar convite: ' + o.getContentText().slice(0, 120);
  return 'Convite enviado em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
}

function gravar_(caminho, obj) {
  const fields = {};
  Object.keys(obj).forEach(k => fields[k] = valor_(obj[k]));
  const r = api_('https://firestore.googleapis.com/v1/projects/' + CFG.projeto + '/databases/(default)/documents/' + caminho, 'patch', { fields: fields });
  if (r.code !== 200) throw new Error('Firestore ' + r.code + ': ' + r.text.slice(0, 300));
}

function valor_(v) {
  if (Array.isArray(v)) return { arrayValue: { values: v.map(valor_) } };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v && typeof v === 'object') { const f = {}; Object.keys(v).forEach(k => f[k] = valor_(v[k])); return { mapValue: { fields: f } }; }
  return { stringValue: String(v == null ? '' : v) };
}

function api_(url, metodo, corpo) {
  const res = UrlFetchApp.fetch(url, {
    method: metodo, contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(corpo),
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': CFG.projeto } });
  return { code: res.getResponseCode(), text: res.getContentText() };
}
