/**
 * SPHERE Joias · Loja do site (carrinho, pagamento, frete e acompanhamento do pedido)
 *
 * Fica no mesmo projeto Apps Script da planilha "Tabela de Preços" (junto de clientes.gs e sync.gs)
 * e usa o mesmo app da Web (CLIENTES_URL no build.py). Rotas:
 *   GET  ?loja=frete&cep=00000000&itens=JP01:1,JP02:2   -> opções de frete
 *   GET  ?loja=pedido&p=SPH-1001&k=chave (ou &email=)    -> situação do pedido (página Meu pedido)
 *   POST loja=pedido (formulário do carrinho)            -> grava na aba VENDAS e devolve o link do Mercado Pago
 *   POST ?loja=mp (aviso do Mercado Pago)                -> confere o pagamento na API e marca "pago"
 *
 * Segredos ficam nas Propriedades do script (Configurações do projeto > Propriedades do script):
 *   MP_ACCESS_TOKEN  token de produção do Mercado Pago (Suas integrações > Credenciais de produção)
 *   WEBAPP_URL       endereço /exec do app da Web (o mesmo CLIENTES_URL do site)
 *   PAGBANK_TOKEN    token de produção do PagBank (Minha conta > Integrações > Gerar token)
 *   ME_TOKEN         token do Melhor Envio (Configurações > Permissões de acesso > Gerar novo token)
 * Ajustes do dia a dia ficam na aba "FRETE E ENTREGA" da planilha (frete fixo, CEP de origem, caixa, avisos).
 *
 * Uma vez: rode instalarLoja() no editor (cria as abas e os gatilhos: aviso ao editar VENDAS e
 * conferência de pagamentos a cada 10 minutos). Depois: Implantar > Gerenciar implantações > editar > Nova versão.
 */
const LOJA = {
  aba: 'VENDAS', abaCfg: 'FRETE E ENTREGA', site: 'https://spherejoias.com.br/',
  status: ['Aguardando pagamento', 'Aguardando postagem', 'Postado', 'Entregue', 'Cancelado'],
};
// Colunas da aba VENDAS (as 5 primeiras são as que a SPHERE mexe à mão)
const VCOL = ['Pedido', 'Data', 'Status', 'OK pagamento', 'Código de rastreio', 'Cliente', 'E-mail', 'WhatsApp', 'CPF',
  'Endereço', 'CEP', 'Cidade / UF', 'Itens', 'Subtotal', 'Frete', 'Total', 'Envio', 'Pagamento', 'Vendedor', 'Observações',
  'Pago em', 'Postado em', 'Entregue em', 'Chave (não editar)', 'Atualizado em'];
const V = {}; VCOL.forEach((t, i) => { V[t] = i + 1; });
const CFG_PADRAO = [
  ['E-mail da loja (recebe aviso de venda paga)', ''],
  ['CEP de origem (de onde sai o envio)', '95070-530'],
  ['Frete fixo provisório (R$), usado sem Melhor Envio', ''],
  ['Prazo do frete fixo (texto)', 'até 10 dias úteis'],
  ['Frete grátis acima de (R$), vazio = nunca', ''],
  ['Dias para postar depois do pagamento', '2'],
  ['Caixa: altura (cm)', '4'], ['Caixa: largura (cm)', '12'], ['Caixa: comprimento (cm)', '17'],
  ['Peso da caixa vazia (kg)', '0.15'], ['Peso por joia (kg)', '0.05'],
  ['Serviços do Melhor Envio (ids, vazio = todos)', ''],
  ['Baixar estoque ao confirmar pagamento (Sim/Não)', 'Sim'],
  ['Retirada combinada (texto, vazio = não oferece)', ''],
  ['Frete grátis acima de (R$): Sul', ''], ['Frete grátis acima de (R$): Sudeste', ''], ['Frete grátis acima de (R$): Centro-Oeste', ''],
  ['Frete grátis acima de (R$): Nordeste', ''], ['Frete grátis acima de (R$): Norte', ''],
];
// Região do Brasil pelo CEP de destino (faixas dos Correios).
function regiaoCep_(cep) {
  const n = Number(String(cep).slice(0, 5));
  if (n >= 80000) return 'Sul';
  if (n < 40000) return 'Sudeste';
  if (n < 66000) return 'Nordeste';
  if (n < 70000 || (n >= 77000 && n < 78000) || (n >= 76800 && n < 77000)) return 'Norte'; // AM/PA/AP/RR/AC, TO, RO
  return 'Centro-Oeste';
}

// ---------- roteamento (chamado por doGet/doPost de clientes.gs) ----------
function lojaGet_(p) {
  if (p.loja === 'frete') return resposta_(fretes_(p.cep, itensDe_(p.itens)));
  if (p.loja === 'pedido') return resposta_(consultar_(p));
  return resposta_({ ok: true, servico: 'SPHERE loja', pagamento: pagamentos_() });
}
function lojaPost_(e) {
  const p = (e && e.parameter) || {};
  if (p.loja === 'mp') {
    let id = p['data.id'] || p.id || '';
    try { const b = JSON.parse(e.postData.contents); if (b && b.data && b.data.id) id = b.data.id; if (b && b.type && b.type !== 'payment') id = ''; } catch (x) {}
    if (p.topic && p.topic !== 'payment') id = '';
    if (id) conferirPagamento_(String(id));
    return resposta_({ ok: true });
  }
  if (p.loja === 'pagbank') {
    let ref = '';
    try { const b = JSON.parse(e.postData.contents); ref = String(b.reference_id || (b.order && b.order.reference_id) || ''); } catch (x) {}
    if (ref) conferirPagBank_(ref); // nunca confia no aviso: consulta o PagBank com o token
    return resposta_({ ok: true });
  }
  if (p.loja === 'pedido') return resposta_(criarPedido_(p));
  return resposta_({ ok: false, erro: 'rota' });
}

// ---------- pedido ----------
function criarPedido_(p) {
  if (p.site) return { ok: false, erro: 'Pedido recusado.' };
  const nome = limpar_(p.nome), email = String(p.email || '').trim().toLowerCase(), cep = String(p.cep || '').replace(/\D/g, '');
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, erro: 'Preencha nome e e-mail.' };
  if (cep.length !== 8 || !limpar_(p.endereco) || !limpar_(p.numero) || !limpar_(p.cidade)) return { ok: false, erro: 'Preencha o endereço completo de entrega.' };
  if (p.aceite !== 'sim') return { ok: false, erro: 'É preciso aceitar os termos de compra.' };
  const pedidos = itensDe_(p.itens);
  if (!pedidos.length) return { ok: false, erro: 'Seu carrinho está vazio.' };
  const tab = tabelaLoja_(), itens = [];
  for (const it of pedidos) {
    const t = tab[it.ref];
    if (!t || !t.preco) return { ok: false, erro: `A joia ${it.ref} não está disponível para compra pelo site.` };
    if (t.estoque !== null && t.estoque < it.q) return { ok: false, erro: t.estoque ? `Só temos ${t.estoque} unidade(s) de ${it.ref}.` : `A joia ${it.ref} esgotou.` };
    itens.push({ ref: it.ref, nome: t.nome, q: it.q, preco: t.preco });
  }
  const subtotal = arred_(itens.reduce((s, i) => s + i.q * i.preco, 0));
  const opcoes = fretes_(cep, pedidos);
  if (!opcoes.ok) return { ok: false, erro: opcoes.erro };
  const envio = opcoes.opcoes.find(o => String(o.id) === String(p.frete)) || null;
  if (!envio) return { ok: false, erro: 'Escolha uma forma de envio.' };
  const total = arred_(subtotal + envio.preco);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  let id, chave, linha;
  try {
    const aba = abaVendas_();
    id = 'SPH-' + (1000 + aba.getLastRow());
    chave = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    const ender = [limpar_(p.endereco) + ', ' + limpar_(p.numero), limpar_(p.complemento), limpar_(p.bairro)].filter(String).join(' - ');
    const row = new Array(VCOL.length).fill('');
    const set = (c, v) => { row[V[c] - 1] = v; };
    set('Pedido', id); set('Data', new Date()); set('Status', LOJA.status[0]); set('OK pagamento', false);
    set('Cliente', nome); set('E-mail', email); set('WhatsApp', limpar_(p.whatsapp)); set('CPF', String(p.cpf || '').replace(/\D/g, '').slice(0, 14));
    set('Endereço', ender); set('CEP', cep.replace(/(\d{5})(\d{3})/, '$1-$2')); set('Cidade / UF', limpar_(p.cidade) + ' / ' + limpar_(p.uf).toUpperCase());
    set('Itens', itens.map(i => `${i.q}x ${i.ref} ${i.nome} (R$ ${fmt_(i.preco)})`).join('\n'));
    set('Subtotal', subtotal); set('Frete', envio.preco); set('Total', total); set('Envio', envio.nome + (envio.prazo ? ' · ' + envio.prazo : ''));
    set('Vendedor', limpar_(p.vendedor).toUpperCase()); set('Observações', limpar_(p.obs) + (p.presente === 'sim' ? (p.obs ? ' · ' : '') + 'PARA PRESENTE' : ''));
    set('Chave (não editar)', chave); set('Atualizado em', new Date());
    aba.appendRow(row);
    linha = aba.getLastRow();
    aba.getRange(linha, V['OK pagamento']).insertCheckboxes();
  } finally { lock.releaseLock(); }
  const volta = LOJA.site + 'pedido/?p=' + id + '&k=' + chave;
  const meios = pagamentos_(), meio = meios.indexOf(p.pagamento) >= 0 ? p.pagamento : meios[0];
  if (!meio) return { ok: true, id: id, k: chave, total: total, pagar: '', manual: true };
  if (meio === 'pagbank') return checkoutPagBank_(id, chave, linha, nome, email, itens, envio, total, volta);
  const token = prop_('MP_ACCESS_TOKEN');
  const pref = {
    items: itens.map(i => ({ id: i.ref, title: `${i.nome} (${i.ref})`, quantity: i.q, unit_price: i.preco, currency_id: 'BRL', category_id: 'fashion' }))
      .concat(envio.preco > 0 ? [{ id: 'FRETE', title: 'Frete: ' + envio.nome, quantity: 1, unit_price: envio.preco, currency_id: 'BRL' }] : []),
    payer: { name: nome, email: email },
    external_reference: id,
    back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved',
    notification_url: (prop_('WEBAPP_URL') || ScriptApp.getService().getUrl()) + '?loja=mp',
    statement_descriptor: 'SPHERE JOIAS',
    payment_methods: { installments: 6 },
    date_of_expiration: new Date(Date.now() + 3 * 864e5).toISOString().replace('Z', '-00:00'),
  };
  const r = UrlFetchApp.fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(pref), muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, 'X-Idempotency-Key': id },
  });
  const j = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() >= 300 || !j.init_point) {
    console.error('Mercado Pago', r.getResponseCode(), r.getContentText());
    return { ok: true, id: id, k: chave, total: total, pagar: '', manual: true };
  }
  abaVendas_().getRange(linha, V['Pagamento']).setValue('Mercado Pago: link criado');
  return { ok: true, id: id, k: chave, total: total, pagar: j.init_point };
}

function consultar_(p) {
  const id = String(p.p || '').trim().toUpperCase(), k = String(p.k || ''), email = String(p.email || '').trim().toLowerCase();
  const achou = acharPedido_(id);
  if (!achou) return { ok: false, erro: 'Pedido não encontrado. Confira o número.' };
  const r = achou.valores, g = c => r[V[c] - 1];
  if (!(k && k === String(g('Chave (não editar)'))) && !(email && email === String(g('E-mail')).toLowerCase())) return { ok: false, erro: 'Pedido não encontrado. Confira o número e o e-mail.' };
  const d = v => (v instanceof Date ? Utilities.formatDate(v, 'America/Sao_Paulo', "dd/MM/yyyy 'às' HH:mm") : '');
  const cod = String(g('Código de rastreio')).trim();
  return { ok: true, id: id, status: g('Status'), cliente: String(g('Cliente')).split(' ')[0], itens: String(g('Itens')).split('\n'),
    subtotal: g('Subtotal'), frete: g('Frete'), total: g('Total'), envio: g('Envio'),
    datas: { pedido: d(g('Data')), pago: d(g('Pago em')), postado: d(g('Postado em')), entregue: d(g('Entregue em')) },
    rastreio: cod, link: cod ? linkRastreio_(cod) : '', pagar: '' };
}

// ---------- pagamento ----------
function conferirPagamento_(pagId) {
  const token = prop_('MP_ACCESS_TOKEN'); if (!token) return;
  const r = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments/' + encodeURIComponent(pagId), { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return;
  aplicarPagamento_(JSON.parse(r.getContentText()));
}
function aplicarPagamento_(pg) {
  const achou = acharPedido_(String(pg.external_reference || ''));
  if (!achou) return;
  const aba = abaVendas_(), L = achou.linha, info = `Mercado Pago ${pg.id}: ${pg.status} (${pg.payment_type_id || ''})`;
  if (pg.status === 'approved') {
    const total = Number(achou.valores[V['Total'] - 1]);
    if (Math.abs(Number(pg.transaction_amount) - total) > 0.05) { aba.getRange(L, V['Pagamento']).setValue(info + ' · VALOR DIFERENTE, conferir'); return; }
    aba.getRange(L, V['Pagamento']).setValue(info);
    confirmar_(L, 'Mercado Pago');
  } else if (achou.valores[V['Status'] - 1] === LOJA.status[0]) {
    aba.getRange(L, V['Pagamento']).setValue(info);
  }
}
// ---------- PagBank (Checkout PagBank: página de pagamento do PagBank com Pix, cartão e boleto) ----------
const PAGBANK_API = 'https://api.pagseguro.com';
function pagamentos_() { return [prop_('MP_ACCESS_TOKEN') ? 'mp' : '', prop_('PAGBANK_TOKEN') ? 'pagbank' : ''].filter(String); }
function pagbank_(metodo, caminho, corpo) {
  const o = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + prop_('PAGBANK_TOKEN'), Accept: 'application/json' } };
  if (corpo) { o.contentType = 'application/json'; o.payload = JSON.stringify(corpo); }
  const r = UrlFetchApp.fetch(PAGBANK_API + caminho, o);
  if (r.getResponseCode() >= 300) { console.error('PagBank', caminho, r.getResponseCode(), r.getContentText()); return null; }
  return JSON.parse(r.getContentText() || '{}');
}
function checkoutPagBank_(id, chave, linha, nome, email, itens, envio, total, volta) {
  const aviso = (prop_('WEBAPP_URL') || ScriptApp.getService().getUrl()) + '?loja=pagbank';
  const cent = v => Math.round(Number(v) * 100);
  const corpo = {
    reference_id: id,
    expiration_date: Utilities.formatDate(new Date(Date.now() + 3 * 864e5), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ss'-03:00'"),
    customer_modifiable: true,
    items: itens.map(i => ({ reference_id: i.ref, name: `${i.nome} (${i.ref})`.slice(0, 100), quantity: i.q, unit_amount: cent(i.preco) }))
      .concat(envio.preco > 0 ? [{ reference_id: 'FRETE', name: ('Frete: ' + envio.nome).slice(0, 100), quantity: 1, unit_amount: cent(envio.preco) }] : []),
    payment_methods: [{ type: 'PIX' }, { type: 'CREDIT_CARD' }, { type: 'BOLETO' }],
    payment_methods_configs: [{ type: 'CREDIT_CARD', config_options: [{ option: 'INSTALLMENTS_LIMIT', value: '6' }] }],
    soft_descriptor: 'SPHEREJOIAS',
    redirect_url: volta, return_url: volta,
    notification_urls: [aviso], payment_notification_urls: [aviso],
  };
  if (/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email) && email.length <= 60) corpo.customer = { name: nome.slice(0, 120), email: email };
  const j = pagbank_('post', '/checkouts', corpo);
  const pay = j && (j.links || []).find(l => l.rel === 'PAY');
  if (!pay) return { ok: true, id: id, k: chave, total: total, pagar: '', manual: true };
  abaVendas_().getRange(linha, V['Pagamento']).setValue('PagBank ' + j.id + ': link criado');
  return { ok: true, id: id, k: chave, total: total, pagar: pay.href };
}
// confere no PagBank se o pedido foi pago: checkout (guardado na coluna Pagamento) > pedidos > cobranças PAID
function conferirPagBank_(pedido) {
  if (!prop_('PAGBANK_TOKEN')) return;
  const achou = acharPedido_(String(pedido)); if (!achou) return;
  const m = String(achou.valores[V['Pagamento'] - 1]).match(/PagBank (CHEC_[A-Za-z0-9-]+)/); if (!m) return;
  const ch = pagbank_('get', '/checkouts/' + m[1]); if (!ch) return;
  const total = Math.round(Number(achou.valores[V['Total'] - 1]) * 100), aba = abaVendas_(), L = achou.linha;
  for (const o of ch.orders || []) {
    const ord = pagbank_('get', '/orders/' + o.id); if (!ord || ord.reference_id !== achou.valores[0]) continue;
    const pago = (ord.charges || []).find(c => c.status === 'PAID');
    if (!pago) continue;
    const info = `PagBank ${m[1]} · ${ord.id}: PAID (${(pago.payment_method || {}).type || ''})`;
    if (Math.abs(Number((pago.amount || {}).value) - total) > 5) { aba.getRange(L, V['Pagamento']).setValue(info + ' · VALOR DIFERENTE, conferir'); return; }
    aba.getRange(L, V['Pagamento']).setValue(info);
    confirmar_(L, 'PagBank');
    return;
  }
}

// a cada 10 min: confere no Mercado Pago os pedidos ainda não pagos dos últimos 4 dias (caso o aviso falhe)
function verificarPagamentos() {
  const mp = prop_('MP_ACCESS_TOKEN'), pb = prop_('PAGBANK_TOKEN'); if (!mp && !pb) return;
  const aba = abaVendas_(), dados = aba.getDataRange().getValues(), limite = Date.now() - 4 * 864e5;
  for (let i = 1; i < dados.length; i++) {
    const r = dados[i];
    if (r[V['Status'] - 1] !== LOJA.status[0] || !(r[V['Data'] - 1] instanceof Date) || r[V['Data'] - 1].getTime() < limite) continue;
    if (/^PagBank /.test(String(r[V['Pagamento'] - 1]))) { if (pb) conferirPagBank_(r[0]); continue; }
    if (!mp) continue;
    const res = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&external_reference=' + encodeURIComponent(r[0]),
      { headers: { Authorization: 'Bearer ' + mp }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) continue;
    const lista = JSON.parse(res.getContentText()).results || [];
    const pg = lista.find(x => x.status === 'approved') || lista[0];
    if (pg) aplicarPagamento_(pg);
  }
}

// pagamento confirmado (Mercado Pago ou OK manual): status, data, estoque, e-mails
function confirmar_(L, origem) {
  const aba = abaVendas_(), r = aba.getRange(L, 1, 1, VCOL.length).getValues()[0], g = c => r[V[c] - 1];
  if (g('Status') !== LOJA.status[0]) return;
  aba.getRange(L, V['Status']).setValue(LOJA.status[1]);
  aba.getRange(L, V['OK pagamento']).setValue(true);
  aba.getRange(L, V['Pago em']).setValue(new Date());
  aba.getRange(L, V['Atualizado em']).setValue(new Date());
  if (origem !== 'Mercado Pago' && origem !== 'PagBank') aba.getRange(L, V['Pagamento']).setValue((g('Pagamento') ? g('Pagamento') + ' · ' : '') + 'Confirmado à mão (OK)');
  const cfg = cfg_();
  if (/^s/i.test(cfg['Baixar estoque ao confirmar pagamento (Sim/Não)'] || '')) baixarEstoque_(String(g('Itens')));
  const dias = cfg['Dias para postar depois do pagamento'] || '2';
  avisar_(r, 'Pagamento confirmado · pedido ' + g('Pedido'),
    `<p>Recebemos o pagamento do seu pedido <b>${g('Pedido')}</b>. Obrigada!</p><p>Agora vamos preparar suas joias com carinho e postar em até ${esc_(dias)} dias úteis. Você recebe outro e-mail com o código de rastreio assim que o pacote for postado.</p>`);
  const loja = cfg['E-mail da loja (recebe aviso de venda paga)'];
  if (loja) MailApp.sendEmail({ to: loja, subject: `Venda paga no site: ${g('Pedido')} · R$ ${fmt_(g('Total'))}`, name: 'Site SPHERE',
    htmlBody: `<p><b>${esc_(g('Cliente'))}</b> pagou o pedido <b>${g('Pedido')}</b> (${origem}).</p><pre>${esc_(g('Itens'))}</pre><p>Envio: ${esc_(g('Envio'))}<br>${esc_(g('Endereço'))}, ${esc_(g('CEP'))}, ${esc_(g('Cidade / UF'))}</p><p>Quando postar, cole o código de rastreio na aba VENDAS.</p>` });
}
function baixarEstoque_(texto) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_TABELA), n = sh.getLastRow() - LINHA_TITULOS;
  const refs = sh.getRange(LINHA_TITULOS + 1, 2, n, 1).getValues().map(x => String(x[0]).trim());
  String(texto).split('\n').forEach(l => {
    const m = l.match(/^(\d+)x\s+(\S+)/); if (!m) return;
    const i = refs.indexOf(m[2]); if (i < 0) return;
    const c = sh.getRange(LINHA_TITULOS + 1 + i, 7), v = c.getValue();
    if (typeof v === 'number') c.setValue(Math.max(0, v - Number(m[1])));
  });
}

// ---------- mudanças feitas à mão na aba VENDAS (gatilho instalável "ao editar") ----------
function aoEditarVendas(e) {
  const sh = e.range.getSheet();
  if (sh.getName() !== LOJA.aba || e.range.getRow() < 2) return;
  const L = e.range.getRow(), c0 = e.range.getColumn(), c1 = e.range.getLastColumn();
  const mexeu = c => c >= c0 && c <= c1;
  const r = sh.getRange(L, 1, 1, VCOL.length).getValues()[0], g = c => r[V[c] - 1];
  if (!g('Pedido')) return;
  if (mexeu(V['OK pagamento']) && g('OK pagamento') === true && g('Status') === LOJA.status[0]) confirmar_(L, 'OK manual');
  const cod = String(g('Código de rastreio')).trim().toUpperCase();
  if (mexeu(V['Código de rastreio']) && cod && !g('Postado em')) {
    sh.getRange(L, V['Código de rastreio']).setValue(cod);
    sh.getRange(L, V['Status']).setValue(LOJA.status[2]);
    sh.getRange(L, V['Postado em']).setValue(new Date());
    const link = linkRastreio_(cod);
    avisar_(r, 'Seu pedido foi postado · ' + g('Pedido'),
      `<p>Suas joias já estão a caminho! 🎁</p><p>Código de rastreio: <b>${esc_(cod)}</b><br><a href="${link}">Acompanhar a entrega</a></p>`);
  }
  if (mexeu(V['Status']) && g('Status') === LOJA.status[3] && !g('Entregue em')) {
    sh.getRange(L, V['Entregue em']).setValue(new Date());
    avisar_(r, 'Pedido entregue · ' + g('Pedido'),
      `<p>Seu pedido <b>${g('Pedido')}</b> foi entregue. Esperamos que você ame suas joias!</p><p>Se puder, marque a gente no Instagram <a href="https://www.instagram.com/spherejoias/">@spherejoias</a>. Dicas de uso e cuidados: <a href="${LOJA.site}guia/">guia SPHERE</a>.</p>`);
  }
  if (mexeu(V['Status']) && g('Status') === LOJA.status[1] && !g('Pago em')) { // marcou "Aguardando postagem" à mão = pago
    sh.getRange(L, V['Status']).setValue(LOJA.status[0]); SpreadsheetApp.flush(); confirmar_(L, 'OK manual');
  }
  sh.getRange(L, V['Atualizado em']).setValue(new Date());
}

// ---------- frete ----------
function fretes_(cep, itens) {
  cep = String(cep || '').replace(/\D/g, '');
  if (cep.length !== 8) return { ok: false, erro: 'CEP inválido.' };
  const cfg = cfg_(), qtd = itens.reduce((s, i) => s + i.q, 0) || 1, tab = tabelaLoja_();
  const valor = itens.reduce((s, i) => s + i.q * ((tab[i.ref] || {}).preco || 0), 0);
  // Frete grátis: a linha da região do cliente vale; vazia, vale a linha geral; as duas vazias = nunca.
  const regiao = regiaoCep_(cep), linhaReg = String(cfg['Frete grátis acima de (R$): ' + regiao] || '').trim();
  const gratis = num_(linhaReg || cfg['Frete grátis acima de (R$), vazio = nunca']);
  const opcoes = [];
  const me = prop_('ME_TOKEN'), origem = String(cfg['CEP de origem (de onde sai o envio)'] || '').replace(/\D/g, '');
  if (me && origem.length === 8) {
    const corpo = { from: { postal_code: origem }, to: { postal_code: cep },
      package: { height: num_(cfg['Caixa: altura (cm)']) || 4, width: num_(cfg['Caixa: largura (cm)']) || 12, length: num_(cfg['Caixa: comprimento (cm)']) || 17,
        weight: arred_((num_(cfg['Peso da caixa vazia (kg)']) || 0.15) + qtd * (num_(cfg['Peso por joia (kg)']) || 0.05)) },
      options: { insurance_value: arred_(valor), receipt: false, own_hand: false } };
    const serv = String(cfg['Serviços do Melhor Envio (ids, vazio = todos)'] || '').trim(); if (serv) corpo.services = serv;
    const r = UrlFetchApp.fetch('https://melhorenvio.com.br/api/v2/me/shipment/calculate', {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(corpo), muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + me, Accept: 'application/json', 'User-Agent': 'Site SPHERE Joias (' + (cfg['E-mail da loja (recebe aviso de venda paga)'] || 'contato@spherejoias.com.br') + ')' },
    });
    if (r.getResponseCode() === 200) {
      (JSON.parse(r.getContentText()) || []).filter(o => !o.error && o.price).forEach(o => {
        const dias = o.custom_delivery_time || o.delivery_time;
        opcoes.push({ id: 'me' + o.id, nome: `${o.company ? o.company.name + ' ' : ''}${o.name}`, preco: arred_(Number(o.custom_price || o.price)), prazo: dias ? `até ${dias} dias úteis` : '' });
      });
    } else console.error('Melhor Envio', r.getResponseCode(), r.getContentText());
  }
  if (!opcoes.length) {
    const fixo = num_(cfg['Frete fixo provisório (R$), usado sem Melhor Envio']);
    if (fixo || fixo === 0 && String(cfg['Frete fixo provisório (R$), usado sem Melhor Envio']).trim() !== '')
      opcoes.push({ id: 'fixo', nome: 'Envio para todo o Brasil', preco: arred_(fixo), prazo: cfg['Prazo do frete fixo (texto)'] || '' });
  }
  opcoes.sort((a, b) => a.preco - b.preco);
  // Grátis só na opção mais barata; as mais rápidas continuam pagas.
  if (gratis && valor >= gratis && opcoes.length) { opcoes[0].preco = 0; opcoes[0].nome += ' (frete grátis)'; }
  const ret = String(cfg['Retirada combinada (texto, vazio = não oferece)'] || '').trim();
  if (ret) opcoes.push({ id: 'retirada', nome: 'Retirada combinada', preco: 0, prazo: ret });
  if (!opcoes.length) return { ok: false, erro: 'Não conseguimos calcular o frete agora. Fale com a gente pelo WhatsApp.' };
  return { ok: true, opcoes: opcoes, pagamentos: pagamentos_() };
}

// ---------- apoio ----------
function itensDe_(s) {
  const m = {};
  String(s || '').split(',').forEach(x => { const [ref, q] = x.split(':'); const r = String(ref || '').trim().toUpperCase(); const n = Math.min(20, Math.max(0, parseInt(q, 10) || 0)); if (/^[A-Z0-9]{2,8}$/.test(r) && n) m[r] = (m[r] || 0) + n; });
  return Object.keys(m).slice(0, 30).map(r => ({ ref: r, q: m[r] }));
}
function tabelaLoja_() {
  const t = {};
  tabela_(SpreadsheetApp.getActive()).forEach(x => { t[x.ref] = x; });
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_TABELA), n = sh.getLastRow() - LINHA_TITULOS;
  sh.getRange(LINHA_TITULOS + 1, 2, n, 6).getValues().forEach(r => { const x = t[String(r[0]).trim()]; if (x) x.estoque = String(r[5]).trim() === '' ? null : x.estoque; });
  return t;
}
function acharPedido_(id) {
  if (!/^SPH-\d+$/.test(id)) return null;
  const aba = abaVendas_(), col = aba.getRange(1, 1, aba.getLastRow(), 1).getValues();
  for (let i = col.length - 1; i > 0; i--) if (col[i][0] === id) return { linha: i + 1, valores: aba.getRange(i + 1, 1, 1, VCOL.length).getValues()[0] };
  return null;
}
function avisar_(r, assunto, corpo) {
  const email = r[V['E-mail'] - 1]; if (!email) return;
  const link = `${LOJA.site}pedido/?p=${r[0]}&k=${r[V['Chave (não editar)'] - 1]}`;
  const loja = cfg_()['E-mail da loja (recebe aviso de venda paga)'];
  MailApp.sendEmail({ to: email, subject: assunto, name: 'SPHERE Joias', replyTo: loja || 'contato@spherejoias.com.br',
    htmlBody: `<div style="font-family:Arial,sans-serif;max-width:520px;color:#222"><p>Olá, ${esc_(String(r[V['Cliente'] - 1]).split(' ')[0])}!</p>${corpo}<p><a href="${link}" style="display:inline-block;background:#18cbcf;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Ver meu pedido</a></p><p style="color:#777;font-size:12px">SPHERE Joias · joias de bem-estar · <a href="${LOJA.site}">spherejoias.com.br</a></p></div>` });
}
function linkRastreio_(cod) { return 'https://www.melhorrastreio.com.br/rastreio/' + encodeURIComponent(cod); }
function cfg_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(LOJA.abaCfg); const o = {};
  if (sh) sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 2).getValues().forEach(r => { if (r[0]) o[String(r[0]).trim()] = r[1]; });
  return o;
}
function prop_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }
function num_(v) { return typeof v === 'number' ? v : Number(String(v || '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) || 0; }
function arred_(v) { return Math.round(Number(v) * 100) / 100; }
function fmt_(v) { return Number(v || 0).toFixed(2).replace('.', ','); }
function esc_(s) { return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

function abaVendas_() {
  const ss = SpreadsheetApp.getActive();
  let aba = ss.getSheetByName(LOJA.aba);
  if (!aba) {
    aba = ss.insertSheet(LOJA.aba);
    aba.getRange(1, 1, 1, VCOL.length).setValues([VCOL]).setFontWeight('bold').setBackground('#18cbcf').setWrap(true);
    aba.getRange(1, 3, 1, 3).setBackground('#f6c445');
    aba.setFrozenRows(1); aba.setFrozenColumns(1);
    aba.getRange('B:B').setNumberFormat('dd/MM/yyyy HH:mm');
    aba.getRange('U:W').setNumberFormat('dd/MM/yyyy HH:mm'); aba.getRange('Y:Y').setNumberFormat('dd/MM/yyyy HH:mm');
    aba.getRange('N:P').setNumberFormat('"R$" #,##0.00');
    aba.getRange('H:I').setNumberFormat('@'); aba.getRange('K:K').setNumberFormat('@');
    aba.getRange('C2:C').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(LOJA.status, true).build());
    aba.getRange('M2:M').setWrap(true);
    aba.setColumnWidth(V['Itens'], 280); aba.setColumnWidth(V['Status'], 170); aba.setColumnWidth(V['Código de rastreio'], 150);
    aba.getRange(1, V['Chave (não editar)'], aba.getMaxRows(), 1).setFontColor('#999999');
  }
  return aba;
}
function abaCfg_() {
  // A aba "FRETE E ENTREGA" é o painel da planilha (legenda e Merchant Center no topo): nunca é recriada nem
  // sobrescrita aqui. Só acrescenta no fim os ajustes da loja que ainda não tiverem linha.
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(LOJA.abaCfg);
  if (!sh) {
    sh = ss.insertSheet(LOJA.abaCfg);
    sh.getRange(1, 1, 1, 3).setValues([['Parâmetro', 'Valor', 'Descrição']]).setFontWeight('bold');
  }
  const tem = cfg_(), faltam = CFG_PADRAO.filter(r => !(r[0] in tem));
  if (faltam.length) sh.getRange(sh.getLastRow() + 1, 1, faltam.length, 2).setValues(faltam);
  return sh;
}
// rode uma vez: cria as abas e os gatilhos da loja (não mexe nos gatilhos da área de vendedores)
function instalarLoja() {
  abaVendas_(); abaCfg_();
  ScriptApp.getProjectTriggers().filter(t => ['aoEditarVendas', 'verificarPagamentos'].indexOf(t.getHandlerFunction()) >= 0).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('aoEditarVendas').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
  ScriptApp.newTrigger('verificarPagamentos').timeBased().everyMinutes(10).create();
  SpreadsheetApp.getActive().toast('Loja instalada: aba VENDAS e ajustes em FRETE E ENTREGA, avisos ligados.', 'SPHERE');
}

// ---------- PagBank: acompanhar a liberação da API de Checkout ----------
// Em 15/12 o PagBank respondeu 403 "allowlist_access_required" (a conta precisa ser liberada pelo suporte).
// Enquanto isso o pedido fica gravado e o pagamento é combinado pelo WhatsApp. Este teste roda 1x por dia,
// grava o resultado na aba FRETE E ENTREGA (linha "PagBank: API de checkout") e, quando liberar, avisa por
// e-mail (E-mail da loja) e desliga o próprio gatilho. Nada precisa ser religado: o site passa a usar o PagBank sozinho.
const PB_LINHA = 'PagBank: API de checkout (status automático, não editar)';
function verificarLiberacaoPagBank() {
  const token = prop_('PAGBANK_TOKEN');
  if (!token) return;
  // Corpo vazio de propósito: liberada, a API responde 400 (dados faltando) e nada é criado.
  const r = UrlFetchApp.fetch('https://api.pagseguro.com/checkouts', {
    method: 'post', contentType: 'application/json', payload: '{}', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token },
  });
  const cod = r.getResponseCode(), txt = r.getContentText() || '';
  const bloqueada = cod === 403 && /allowlist/i.test(txt);
  const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  const status = bloqueada ? `Aguardando liberação do PagBank (testado ${quando})`
    : cod === 401 ? `Token recusado (401), gerar novo token (testado ${quando})`
    : cod < 500 ? `LIBERADA (HTTP ${cod}, testado ${quando})` : `PagBank fora do ar (HTTP ${cod}, testado ${quando})`;
  const sh = SpreadsheetApp.getActive().getSheetByName(LOJA.abaCfg);
  if (sh) {
    const col = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues().map(x => String(x[0]).trim());
    let i = col.indexOf(PB_LINHA) + 1;
    if (!i) { i = sh.getLastRow() + 1; sh.getRange(i, 1, 1, 5).setValues([[PB_LINHA, '', 'Teste diário do script. Quando ficar LIBERADA, o site já cobra pelo PagBank.', 'Carrinho', 'Carrinho (script grava)']]); }
    sh.getRange(i, 2).setValue(status);
  }
  if (!bloqueada && cod !== 401 && cod < 500) {
    const para = String(cfg_()['E-mail da loja (recebe aviso de venda paga)'] || '').trim();
    if (para) MailApp.sendEmail(para, 'SPHERE: PagBank liberou a API de checkout', 'O PagBank liberou a API de checkout. A partir de agora os pedidos do site vão direto para o pagamento no PagBank (Pix, cartão ou boleto).');
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'verificarLiberacaoPagBank').forEach(t => ScriptApp.deleteTrigger(t));
  }
}
function acompanharLiberacaoPagBank() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'verificarLiberacaoPagBank').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('verificarLiberacaoPagBank').timeBased().everyDays(1).atHour(9).inTimezone('America/Sao_Paulo').create();
  verificarLiberacaoPagBank();
}
