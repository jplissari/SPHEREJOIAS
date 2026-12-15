/**
 * SPHERE Joias · envia a Tabela de Preços para a Área de vendedores do site.
 * - Aba "Tabela de preços": código, produto, categoria, material, descrição, estoque, preço.
 * - Aba "Vendedores": Nome | E-mail | Ativo (Sim/Não) | Status. Quem estiver ativo pode entrar no site;
 *   para quem é novo, o script cria o acesso e manda o e-mail de convite para criar a senha.
 * - Coluna F "Agência (Sim/Não)": Sim = vê o ícone AGÊNCIA na área do cadeado.
 * - Aba "CONFIG SITE", linha "Agência: material": link do Drive (pasta ou arquivo .html) ou de outro site.
 *   Pasta ou arquivo .html: o conteúdo é copiado para o Firestore e abre dentro da área (protegido pelo login).
 *   Outro link: o botão abre esse endereço. O endereço só fica no Firestore, nunca no código do site.
 * - Linha "Agência: tarefas (API)": endereço do app da Web da FILA (_fonte/monitor-fila/agencia.gs). Liga a aba
 *   Tarefas da Agência. Também só vai para o Firestore (privado/agencia), lido apenas por quem tem Agência = Sim.
 * Roda sozinho a cada 10 minutos e quando a planilha muda. Menu: SPHERE > Atualizar área de vendedores.
 */
const CFG = { projeto: 'sphere-joias-vendedores', apiKey: 'AIzaSyD1NXrxSEyFNpcihy1uZ2NpYU_-T5t6ZvY', site: 'https://spherejoias.com.br/vendedores/' };
const ABA_TABELA = 'Tabela de preços', ABA_VEND = 'Vendedores', LINHA_TITULOS = 4;
const ABA_CFG = 'CONFIG SITE', CFG_AGENCIA = 'Agência: material', CFG_AGAPI = 'Agência: tarefas (API)';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('SPHERE')
    .addItem('Atualizar área de vendedores', 'atualizarAgora')
    .addItem('Ligar atualização automática', 'instalar').addToUi();
}
function atualizarAgora() { sincronizar(true); SpreadsheetApp.getActive().toast('Área de vendedores atualizada.', 'SPHERE'); }

function instalar() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sincronizar').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sincronizar').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('sincronizar').forSpreadsheet(SpreadsheetApp.getActive()).onChange().create();
  sincronizar(true);
}

function sincronizar(forcar) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const ss = SpreadsheetApp.getActive();
    const v = vendedores_(ss), emails = v.emails;
    const itens = tabela_(ss);
    const ag = agencia_(ss, v.agencia);
    const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify([v.perfis, itens, ag])));
    const props = PropertiesService.getScriptProperties();
    if (forcar !== true && props.getProperty('hash') === hash) return;
    const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', "dd/MM/yyyy 'às' HH:mm");
    gravar_('privado/acesso', { emails: emails });
    gravar_('privado/catalogo', { atualizado: agora, itens: itens });
    v.perfis.forEach(p => gravar_('perfis/' + encodeURIComponent(p.email), { nome: p.nome, codigo: p.codigo, agencia: p.agencia ? 'sim' : '' }));
    gravar_('privado/agencia', { emails: ag.emails, titulo: ag.titulo, html: ag.html, url: ag.url, api: ag.api, atualizado: ag.atualizado });
    props.setProperty('hash', hash);
    if (ag.linha) ss.getSheetByName(ABA_CFG).getRange(ag.linha, 6).setValue(ag.fonte);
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
  if (!sh.getRange(1, 5).getValue()) sh.getRange(1, 5).setValue('Código do vendedor (link: spherejoias.com.br/?vendedor=CÓDIGO)').setFontWeight('bold');
  if (!sh.getRange(1, 6).getValue()) sh.getRange(1, 6).setValue('Agência (Sim/Não): vê o ícone AGÊNCIA').setFontWeight('bold');
  const n = sh.getLastRow() - 1;
  if (n < 1) return { emails: [], perfis: [], agencia: [] };
  const rows = sh.getRange(2, 1, n, 6).getValues(), ativos = [], perfis = [], agencia = [];
  const usados = new Set(rows.map(r => String(r[4]).trim().toUpperCase()).filter(String));
  rows.forEach((r, i) => {
    const nome = String(r[0]).trim(), email = String(r[1]).trim().toLowerCase();
    const ativo = !/^n/i.test(String(r[2]).trim());
    if (!email || !/@/.test(email)) return;
    let codigo = String(r[4]).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (codigo.length < 2) { codigo = novoCodigo_(nome || email, usados); usados.add(codigo); sh.getRange(i + 2, 5).setValue(codigo); }
    else if (codigo !== String(r[4]).trim()) sh.getRange(i + 2, 5).setValue(codigo);
    if (!ativo) { if (!/^Desativado/.test(r[3])) sh.getRange(i + 2, 4).setValue('Desativado: sem acesso'); return; }
    const ag = /^s/i.test(String(r[5]).trim());
    ativos.push(email); perfis.push({ email: email, nome: nome, codigo: codigo, agencia: ag });
    if (ag) agencia.push(email);
    if (!r[3] || /^(Desativado|Erro)/.test(r[3])) sh.getRange(i + 2, 4).setValue(convidar_(nome, email));
  });
  return { emails: ativos, perfis: perfis, agencia: agencia };
}

// Material da AGÊNCIA: lê o link da aba CONFIG SITE (coluna B da linha "Agência: material").
// Pasta do Drive: usa o index.html mais recente dela (ou o .html mais recente). Arquivo .html: usa ele.
// Outro link: guarda só o endereço. Quem lê: só os e-mails com Agência = Sim (regra do Firestore).
function agencia_(ss, emails) {
  const out = { emails: emails, titulo: 'Agência Inteligente de Marketing — Publicação MUSE', html: '', url: '', api: '', fonte: '', linha: 0, atualizado: '' };
  const sh = ss.getSheetByName(ABA_CFG);
  if (!sh) return out;
  const vals = sh.getRange(1, 1, sh.getLastRow(), 2).getValues();
  const a = vals.find(r => String(r[0]).trim() === CFG_AGAPI);
  const api = a ? String(a[1]).trim() : '';
  if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(api)) out.api = api;
  const i = vals.findIndex(r => String(r[0]).trim() === CFG_AGENCIA);
  if (i < 0) return out;
  const link = String(vals[i][1]).trim();
  out.linha = i + 1; out.fonte = link;
  if (!link) return out;
  const id = (link.match(/\/folders\/([\w-]{20,})/) || link.match(/\/d\/([\w-]{20,})/) || link.match(/[?&]id=([\w-]{20,})/) || [])[1];
  if (!/drive\.google\.com|docs\.google\.com/.test(link) || !id) { out.url = link; return out; }
  try {
    let f;
    if (/\/folders\//.test(link)) {
      const it = DriveApp.getFolderById(id).getFiles(), htmls = [];
      while (it.hasNext()) { const x = it.next(); if (/\.html?$/i.test(x.getName()) || x.getMimeType() === 'text/html') htmls.push(x); }
      htmls.sort((a, b) => (b.getName().toLowerCase() === 'index.html') - (a.getName().toLowerCase() === 'index.html') || b.getLastUpdated() - a.getLastUpdated());
      f = htmls[0];
    } else f = DriveApp.getFileById(id);
    if (f && (/\.html?$/i.test(f.getName()) || f.getMimeType() === 'text/html')) {
      out.html = f.getBlob().getDataAsString('UTF-8').slice(0, 900000);
      out.atualizado = Utilities.formatDate(f.getLastUpdated(), 'America/Sao_Paulo', "dd/MM/yyyy 'às' HH:mm");
    } else out.url = link;
  } catch (e) { out.url = link; }
  return out;
}

// Código do link do vendedor: 4 primeiras letras do nome + 2 dígitos (ex.: CAMI27), sem repetir.
function novoCodigo_(base, usados) {
  const letras = (base.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase() + 'VEND').slice(0, 4);
  for (let t = 0; t < 200; t++) {
    const c = letras + String(Math.floor(Math.random() * 90) + 10);
    if (!usados.has(c)) return c;
  }
  return letras + Date.now().toString().slice(-4);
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
