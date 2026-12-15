// Área de vendedores SPHERE: login (Firebase Auth) e tabela de preços/estoque (Firestore).
// Os dados vêm da planilha "Tabela de Preços" e são enviados ao Firestore pelo script da planilha.
const V = window.SPHERE_V || {};
const $ = (id) => document.getElementById(id);
const show = (id, on) => { $(id).hidden = !on; };
import * as FB from './fb.js';
const brl = (n) => (typeof n === 'number' && n > 0) ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'Sem preço';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MSG = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Digite um e-mail válido.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos ou use "Esqueci minha senha".',
  'auth/user-disabled': 'Este acesso foi desativado. Fale com a SPHERE.',
  'auth/network-request-failed': 'Sem conexão. Confira a internet e tente de novo.',
};
const erro = (e) => MSG[e && e.code] || 'Não foi possível concluir. Tente de novo.';

async function main() {
  if (!V.fb || !V.fb.apiKey) { $('v-carregando').innerHTML = '<p>A área de vendedores está em configuração.</p>'; return; }
  const A = FB, F = FB;
  const app = FB.initializeApp(V.fb);
  const auth = A.getAuth(app); auth.languageCode = 'pt-BR';
  const db = F.getFirestore(app);
  let itens = [];

  const form = $('v-login');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); show('v-err', false);
    const email = form.email.value.trim(), senha = form.senha.value;
    if (!email || !senha) { $('v-err').textContent = 'Preencha e-mail e senha.'; show('v-err', true); return; }
    form.querySelector('button[type=submit]').disabled = true;
    try { await A.signInWithEmailAndPassword(auth, email, senha); }
    catch (e) { $('v-err').textContent = erro(e); show('v-err', true); }
    form.querySelector('button[type=submit]').disabled = false;
  });
  $('v-esqueci').addEventListener('click', async () => {
    const email = form.email.value.trim();
    if (!email) { $('v-err').textContent = 'Digite seu e-mail acima e clique de novo para receber o link de criar ou trocar a senha.'; show('v-err', true); form.email.focus(); return; }
    try { await A.sendPasswordResetEmail(auth, email, { url: location.origin + location.pathname }); } catch (e) { /* não revela se o e-mail existe */ }
    $('v-err').textContent = 'Se este e-mail tiver acesso, você vai receber um link para criar ou trocar a senha. Confira também o spam.';
    show('v-err', true);
  });
  $('v-sair').addEventListener('click', () => A.signOut(auth));
  $('v-copiar').addEventListener('click', async () => {
    const i = $('v-url'); i.select();
    try { await navigator.clipboard.writeText(i.value); } catch (e) { document.execCommand('copy'); }
    $('v-copiar').textContent = 'Copiado!'; setTimeout(() => { $('v-copiar').textContent = 'Copiar'; }, 2000);
  });
  ['v-busca', 'v-cat', 'v-disp'].forEach((id) => $(id).addEventListener('input', desenha));

  A.onAuthStateChanged(auth, async (u) => {
    show('v-carregando', false); show('v-semacesso', false);
    if (!u) { show('v-painel', false); show('v-login', true); return; }
    show('v-login', false);
    try {
      const snap = await F.getDoc(F.doc(db, 'privado', 'catalogo'));
      const d = snap.exists() ? snap.data() : { itens: [] };
      itens = d.itens || [];
      $('v-quem').textContent = u.displayName || u.email;
      $('v-atual').textContent = d.atualizado ? `Tabela atualizada em ${d.atualizado}.` : '';
      show('v-painel', true); desenha();
      F.getDoc(F.doc(db, 'perfis', u.email.toLowerCase())).then((ps) => {
        if (ps.exists() && ps.data().agencia) agencia();
        const c = ps.exists() && ps.data().codigo;
        if (!c) return;
        const url = 'https://spherejoias.com.br/?vendedor=' + encodeURIComponent(c);
        $('v-cod').textContent = c; $('v-url').value = url;
        $('v-wa').href = 'https://wa.me/?text=' + encodeURIComponent('Conheça as joias de bem-estar da SPHERE: ' + url);
        show('v-link', true);
      }).catch(() => {});
    } catch (e) {
      show('v-painel', false); show('v-semacesso', true);
      setTimeout(() => A.signOut(auth), 50);
    }
  });

  // AGÊNCIA: só aparece para quem tem Agência = Sim na planilha (o Firestore só entrega o material a esses e-mails).
  // Rede neural = página do JARVIS num iframe isolado (sem acesso ao login). Tarefas = painel nativo do site,
  // que lê e grava a FILA pelo app da Web da planilha (o servidor confere o login e a permissão a cada pedido).
  let ag = null;
  async function agencia() {
    try {
      const snap = await F.getDoc(F.doc(db, 'privado', 'agencia'));
      if (!snap.exists()) return;
      ag = snap.data();
      if (!ag.html && !ag.url) return;
      if (ag.titulo) $('v-agtitulo').textContent = ag.titulo;
      show('v-agencia', true);
    } catch (e) { /* sem permissão: o ícone continua escondido */ }
  }
  const frame = $('v-agframe');
  // Prepara a página do JARVIS: Tarefas abre o painel do site (nunca o chatgpt.site), "Voltar à loja" volta ao site,
  // e o mapa é recalculado quando a janela fica visível ou muda de tamanho (corrige os nós empilhados no canto).
  function preparaRede(html) {
    const ponte = '<script>(function(){var r=function(){try{dispatchEvent(new Event("resize"))}catch(e){}};'
      + 'addEventListener("load",function(){r();setTimeout(r,120);setTimeout(r,600)});'
      + 'if(window.ResizeObserver)new ResizeObserver(r).observe(document.documentElement);'
      + 'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a,button");if(!a)return;'
      + 'var t=(a.textContent||"").trim(),h=(a.getAttribute("href")||"")+(a.getAttribute("onclick")||"");'
      + 'var m=/chatgpt\\.site|^#tarefas$/i.test(h)||/^tarefas$/i.test(t)?"tarefas":((a.getAttribute("href")||"")==="/"||/voltar à loja/i.test(t))?"loja":"";'
      + 'if(m){e.preventDefault();e.stopImmediatePropagation();parent.postMessage({sphereAg:m},"*")}},true)})();<\/script>';
    html = String(html).replace(/https?:\/\/[^\s'"<>]*chatgpt\.site[^\s'"<>]*/gi, '#tarefas');
    return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, ponte + '</body>') : html + ponte;
  }
  window.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow || !e.data) return;
    if (e.data.sphereAg === 'tarefas') aba('tarefas');
    if (e.data.sphereAg === 'loja') location.href = '/';
  });
  function aba(qual) {
    document.querySelectorAll('.vagtabs button').forEach((b) => { const on = b.dataset.ag === qual; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    frame.hidden = qual !== 'rede'; show('v-tarefas', qual === 'tarefas');
    if (qual === 'tarefas') T.abrir();
  }
  document.querySelectorAll('.vagtabs button').forEach((b) => b.addEventListener('click', () => aba(b.dataset.ag)));
  $('v-agencia').addEventListener('click', () => {
    if (!ag) return;
    if (!ag.html) { window.open(ag.url, '_blank', 'noopener'); return; }
    $('v-agnome').textContent = ag.titulo || 'Agência';
    $('v-agatual').textContent = ag.atualizado ? `Atualizado em ${ag.atualizado}` : '';
    show('v-agview', true); document.body.style.overflow = 'hidden';
    aba('rede'); frame.srcdoc = preparaRede(ag.html);
  });
  $('v-agfechar').addEventListener('click', () => {
    show('v-agview', false); frame.srcdoc = ''; document.body.style.overflow = ''; T.fechar();
  });

  // ---- Tarefas (FILA) ----
  const T = (() => {
    const box = $('v-tarefas');
    let dados = null, carregando = false, filtro = { st: 'abertas', ia: '', q: '' };
    const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
    const aguarda = (st) => /aguardando (jandrey|decis|aprova)/i.test(st || '');
    const fechada = (st) => /^(concluída|concluida|cancelada|arquivada)/i.test((st || '').trim());
    const msg = (t, erro) => { const m = box.querySelector('.tmsg'); if (m) { m.textContent = t || ''; m.className = 'tmsg' + (erro ? ' err' : ''); } };
    async function api(corpo) {
      if (!ag || !ag.api) throw new Error('A aba Tarefas ainda não foi ligada (falta o endereço da API na planilha).');
      const token = await auth.currentUser.getIdToken();
      const r = await fetch(ag.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token }, corpo)) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.erro || 'Não foi possível concluir.');
      return j;
    }
    function base() {
      box.innerHTML = `<div class="ttop"><div class="tfiltros">
          <select data-f="st" aria-label="Situação"><option value="abertas">Abertas</option><option value="decisao">Aguardando decisão</option><option value="fechadas">Concluídas</option><option value="">Todas</option></select>
          <select data-f="ia" aria-label="IA responsável"><option value="">Todas as IAs</option><option value="JARVIS">SPHERE</option><option>CLAUDE</option><option>MUSE</option></select>
          <input type="search" data-f="q" placeholder="Buscar ID ou texto" aria-label="Buscar"></div>
          <button class="btn" type="button" data-a="nova">Nova tarefa</button><button class="btn ghost" type="button" data-a="atualizar">Atualizar</button></div>
        <p class="tmsg" role="status"></p><div class="tlista"></div>
        <details class="tdec"><summary>Decisões registradas</summary><div class="tdeclista"></div></details>
        <div class="tdet" hidden></div>`;
      box.querySelector('[data-f=st]').value = filtro.st;
      box.querySelectorAll('[data-f]').forEach((el) => el.addEventListener('input', () => { filtro[el.dataset.f] = el.value; lista(); }));
      box.querySelector('[data-a=nova]').addEventListener('click', formNova);
      box.querySelector('[data-a=atualizar]').addEventListener('click', carregar);
    }
    async function carregar() {
      if (carregando) return; carregando = true; msg('Carregando a FILA…');
      try { dados = await api({ acao: 'listar' }); msg(`${dados.tarefas.length} tarefas na FILA · ${dados.eu.titular ? 'você é o titular (pode decidir)' : 'acesso de leitura e pedidos'}`); lista(); }
      catch (e) { msg(e.message, true); }
      carregando = false;
    }
    function lista() {
      if (!dados) return;
      const q = filtro.q.trim().toLowerCase();
      const ts = dados.tarefas.filter((t) => {
        const st = t['Status'];
        if (filtro.st === 'abertas' && fechada(st)) return false;
        if (filtro.st === 'fechadas' && !fechada(st)) return false;
        if (filtro.st === 'decisao' && !aguarda(st)) return false;
        if (filtro.ia && (t['IA responsável'] || '').toUpperCase() !== filtro.ia) return false;
        return !q || Object.values(t).join(' ').toLowerCase().includes(q);
      }).reverse();
      box.querySelector('.tlista').innerHTML = ts.map((t) => `<button type="button" class="tcard${aguarda(t['Status']) ? ' tdecide' : ''}" data-id="${esc(t['ID'])}">
          <span class="tid">${esc(t['ID'])}</span><span class="tst">${esc(t['Status'])}</span>
          <span class="tdesc">${esc((t['Descrição da tarefa'] || '').slice(0, 180))}</span>
          <span class="tmeta">${esc(t['IA responsável'] === 'JARVIS' ? 'SPHERE' : t['IA responsável'])} · ${esc(t['Prioridade'])}${t['Prazo'] && t['Prazo'] !== '—' ? ' · prazo ' + esc(t['Prazo']) : ''}</span></button>`).join('') || '<p>Nenhuma tarefa neste filtro.</p>';
      box.querySelectorAll('.tcard').forEach((c) => c.addEventListener('click', () => detalhe(c.dataset.id)));
      box.querySelector('.tdeclista').innerHTML = dados.decisoes.slice().reverse().map((d) => `<p><b>${esc(d.quando || d.data)}</b> · ${esc(d.solicitante)} · ${esc(d.por)}<br>${esc(d.decisao)}<br><small>${esc(d.acao)}</small></p>`).join('') || '<p>Nenhuma decisão.</p>';
    }
    function painel(html) {
      const d = box.querySelector('.tdet'); d.innerHTML = `<div class="tdetin"><button class="btn ghost tvoltar" type="button">Voltar</button>${html}</div>`; d.hidden = false;
      d.querySelector('.tvoltar').addEventListener('click', () => { d.hidden = true; d.innerHTML = ''; });
      d.scrollTop = 0; return d;
    }
    function detalhe(id) {
      const t = dados.tarefas.find((x) => x['ID'] === id); if (!t) return;
      const hist = dados.historico.filter((h) => (h.id || '').toUpperCase().split(/[\s,;/]+/).some((p) => p === id || id.endsWith('-' + p))).reverse();
      const ins = dados.instrucoes.filter((i) => i.tarefa === id).reverse();
      const status = t['Status'] || '';
      const agente = (t['IA responsável'] || 'JARVIS').trim().split(/\s/)[0];
      const nome = agente === 'JARVIS' ? 'SPHERE' : agente;
      const resumo = ['Descrição da tarefa', 'Status', 'Próxima ação'];
      const campos = (keys) => keys.filter(k => t[k]).map(k => `<dt>${esc(k)}</dt><dd>${esc(k === 'IA responsável' ? nome : t[k])}</dd>`).join('');
      const outros = Object.keys(t).filter(k => k !== 'ID' && !resumo.includes(k));
      let resposta = '';
      if (!fechada(status) && !/^decidida\b/i.test(status.trim())) {
        const decisao = aguarda(status);
        if (decisao && !dados.eu.titular) {
          resposta = '<p class="hint">Esta tarefa aguarda a decisão do titular.</p>';
        } else {
          const rotulo = decisao ? 'Decisão para ' : 'Instrução para ';
          resposta = `<form class="tform" data-f="${decisao ? 'decidir' : 'instrucao'}">
            ${decisao ? '' : '<input type="hidden" name="agente" value="' + esc(agente) + '">'}
            <label>${rotulo}${esc(nome)}<textarea name="texto" required maxlength="3000" placeholder="${decisao ? 'Informe sua decisão e o que o agente deve fazer.' : 'O que deve ser feito nesta tarefa?'}"></textarea></label>
            <p class="hint">${decisao ? 'Sua decisão vale como ordem. A tarefa passa para “Decidida · aguardando execução”.' : 'A instrução fica registrada nesta tarefa e mantém o status atual.'}</p>
            <button class="btn" type="submit">${decisao ? 'Registrar decisão' : 'Registrar instrução'}</button></form>`;
        }
      }
      const d = painel(`<h3>${esc(id)} · ${esc(nome)}</h3><dl class="tcampos">${campos(resumo)}</dl>
        ${resposta}
        <dl class="tcampos">${campos(outros)}</dl>
        <h4>Instruções</h4>${ins.map((i) => `<p><b>${esc(i.data)}</b> · ${esc(i.agente)}<br>${esc(i.instrucao)}</p>`).join('') || '<p class="hint">Nenhuma.</p>'}
        <h4>Histórico</h4>${hist.map((h) => `<p><b>${esc(h.data)}</b> · ${esc(h.ia)} · ${esc(h.evento)}<br><small>${esc(h.detalhe)}</small></p>`).join('') || '<p class="hint">Nenhum registro.</p>'}`);
      d.querySelectorAll('form').forEach((f) => enviar(f, () => ({ acao: f.dataset.f, tarefa: id, texto: f.texto.value, agente: f.agente ? f.agente.value : '' }), () => detalhe(id)));
    }
    function formNova() {
      const d = painel(`<h3>Nova tarefa</h3><form class="tform" data-f="nova">
        <label>Descrição<textarea name="descricao" required minlength="5" maxlength="3000" placeholder="O que precisa ser feito, com o resultado esperado"></textarea></label>
        <div class="tgrid"><label>IA responsável<select name="responsavel"><option value="JARVIS">SPHERE encaminha</option><option>CLAUDE</option><option>MUSE</option></select></label>
        <label>Prioridade<select name="prioridade"><option>Alta</option><option selected>Média</option><option>Baixa</option></select></label>
        <label>Prazo<input type="date" name="prazo"></label><label>Categoria<input name="categoria" maxlength="60" placeholder="Ex.: Marketing"></label></div>
        <button class="btn" type="submit">Criar tarefa</button></form>`);
      const f = d.querySelector('form');
      enviar(f, () => ({ acao: 'nova', descricao: f.descricao.value, responsavel: f.responsavel.value, prioridade: f.prioridade.value, prazo: f.prazo.value, categoria: f.categoria.value }),
        (r) => { d.hidden = true; filtro.st = 'abertas'; base(); lista(); msg(`Tarefa ${r.id} criada.`); });
    }
    // Um rid por formulário: se a conexão cair e a pessoa clicar de novo, o servidor reconhece e não duplica.
    function enviar(f, corpo, depois) {
      let id = rid();
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true;
        try {
          const r = await api(Object.assign(corpo(), { rid: id }));
          id = rid(); await carregar(); depois(r);
        } catch (e) { msg(e.message, true); alertaForm(f, e.message); }
        b.disabled = false;
      });
    }
    function alertaForm(f, t) { let p = f.querySelector('.err'); if (!p) { p = document.createElement('p'); p.className = 'err'; f.append(p); } p.textContent = t; }
    return {
      abrir() { if (!box.firstChild) base(); if (!dados) carregar(); },
      fechar() { const d = box.querySelector('.tdet'); if (d) { d.hidden = true; d.innerHTML = ''; } },
      limpar() { dados = null; box.innerHTML = ''; }
    };
  })();
  A.onAuthStateChanged(auth, (u) => { if (!u) { ag = null; T.limpar(); show('v-agencia', false); show('v-agview', false); } });

  function desenha() {
    const q = $('v-busca').value.trim().toLowerCase(), cat = $('v-cat').value, disp = $('v-disp').checked;
    const lst = itens.filter((p) => (!cat || p.cat === cat) && (!disp || p.estoque > 0)
      && (!q || [p.ref, p.nome, p.mat, p.desc, p.cat].join(' ').toLowerCase().includes(q)));
    const pecas = lst.reduce((s, p) => s + (p.estoque > 0 ? p.estoque : 0), 0);
    $('v-resumo').textContent = `${lst.length} joias · ${pecas} peças em estoque`;
    $('v-lista').innerHTML = lst.map((p) => {
      const f = V.fotos && V.fotos[p.ref];
      const est = p.estoque > 0 ? `<span class="ok">${p.estoque} em estoque</span>` : '<span class="zero">Sem estoque</span>';
      return `<article class="vitem">${f ? `<a href="../joia/${esc(p.ref.toLowerCase())}/" target="_blank" rel="noopener"><img src="../img/${esc(f)}.jpg" alt="" loading="lazy"></a>` : '<span class="nofoto"></span>'}`
        + `<div><span class="vref">${esc(p.ref)} · ${esc(p.cat)}</span><h3>${esc(p.nome)}</h3><p>${esc(p.mat)}</p></div>`
        + `<div class="vnum"><b>${brl(p.preco)}</b>${est}</div></article>`;
    }).join('') || '<p>Nenhuma joia encontrada.</p>';
  }
}
main().catch(() => { $('v-carregando').innerHTML = '<p>Não foi possível carregar. Atualize a página.</p>'; });
