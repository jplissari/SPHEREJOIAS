/**
 * SPHERE Joias · Lista de clientes para campanhas (LGPD)
 * Recebe os cadastros do site (Oferta da hora, Orçamento, página Privacidade)
 * e grava na aba "Clientes" da planilha. Publicado como app da Web:
 * Executar como: eu · Quem pode acessar: qualquer pessoa.
 */
const ABA_CLIENTES = 'Clientes';
const TITULOS_CLIENTES = ['Data', 'Nome', 'Contato', 'Tipo', 'Origem', 'Oferta / interesse', 'Consentimento', 'Status', 'Atualizado em'];

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.loja) return lojaPost_(e); // carrinho e avisos do Mercado Pago (loja.gs)
  if (p.site) return resposta_({ ok: true }); // armadilha para robôs
  const contato = normalizar_(p.contato || '');
  if (!contato) return resposta_({ ok: false, erro: 'contato' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (p.tipo === 'orcamento') {
      const ab = abaOrcamentos_();
      ab.appendRow([new Date(), limpar_(p.nome), contato, tipo_(contato), limpar_(p.cidade), limpar_(p.cep), limpar_(p.entrega), limpar_(p.pecas),
                    limpar_(p.presente), limpar_(p.oferta), limpar_(p.cupom), limpar_(p.envio), limpar_(p.vendedor), limpar_(p.obs), limpar_(p.ofertas), 'Sim: ' + limpar_(p.consentimento), 'Novo']);
      return resposta_({ ok: true });
    }
    const aba = abaClientes_();
    const agora = new Date();
    if (p.acao === 'descadastrar') {
      const dados = aba.getDataRange().getValues();
      let n = 0;
      for (let i = 1; i < dados.length; i++) {
        if (normalizar_(String(dados[i][2])) === contato && dados[i][7] !== 'Descadastrado') {
          aba.getRange(i + 1, 8, 1, 2).setValues([['Descadastrado', agora]]); n++;
        }
      }
      if (!n) aba.appendRow([agora, '', contato, tipo_(contato), limpar_(p.origem || 'Privacidade'), '', 'Pediu descadastro', 'Descadastrado', agora]);
      return resposta_({ ok: true, descadastrado: n });
    }
    aba.appendRow([agora, limpar_(p.nome), contato, tipo_(contato), limpar_(p.origem), limpar_(p.oferta),
                   'Sim: ' + limpar_(p.consentimento || 'aceitou receber ofertas pelo site'), 'Ativo', agora]);
    return resposta_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.loja) return lojaGet_(p); // frete e Meu pedido (loja.gs)
  return resposta_({ ok: true, servico: 'SPHERE clientes' });
}

const ABA_ORC = 'Orçamentos';
const TITULOS_ORC = ['Data', 'Nome', 'Contato', 'Tipo', 'Cidade', 'CEP', 'Entrega', 'Peças', 'Presente', 'Oferta da hora', 'Cupom', 'Envio', 'Vendedor', 'Observações', 'Quer ofertas', 'Consentimento', 'Status'];
function abaOrcamentos_() {
  const ss = SpreadsheetApp.getActive();
  let aba = ss.getSheetByName(ABA_ORC);
  if (!aba) {
    aba = ss.insertSheet(ABA_ORC);
    aba.getRange(1, 1, 1, TITULOS_ORC.length).setValues([TITULOS_ORC]).setFontWeight('bold').setBackground('#18cbcf');
    aba.setFrozenRows(1);
    aba.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm');
    aba.getRange('C:C').setNumberFormat('@');
    aba.getRange('F:F').setNumberFormat('@');
  }
  return aba;
}

function abaClientes_() {
  const ss = SpreadsheetApp.getActive();
  let aba = ss.getSheetByName(ABA_CLIENTES);
  if (!aba) {
    aba = ss.insertSheet(ABA_CLIENTES);
    aba.getRange(1, 1, 1, TITULOS_CLIENTES.length).setValues([TITULOS_CLIENTES]).setFontWeight('bold').setBackground('#18cbcf');
    aba.setFrozenRows(1);
    aba.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm');
    aba.getRange('I:I').setNumberFormat('dd/MM/yyyy HH:mm');
    aba.getRange('C:C').setNumberFormat('@');
  }
  return aba;
}

// telefone: só dígitos com DDI 55; e-mail: minúsculo
function normalizar_(v) {
  v = String(v).trim();
  if (v.indexOf('@') > 0) return v.toLowerCase().slice(0, 120);
  let d = v.replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d.length >= 12 && d.length <= 13 ? '+' + d : '';
}
function tipo_(c) { return c.indexOf('@') > 0 ? 'E-mail' : 'WhatsApp'; }
function limpar_(v) { return String(v || '').replace(/^[=+\-@]+/, '').slice(0, 200); }
function resposta_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
