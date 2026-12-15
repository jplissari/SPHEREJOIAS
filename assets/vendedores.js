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
  $('v-agencia').addEventListener('click', () => {
    if (!ag) return;
    if (!ag.html) { window.open(ag.url, '_blank', 'noopener'); return; }
    $('v-agnome').textContent = ag.titulo || 'Agência';
    $('v-agatual').textContent = ag.atualizado ? `Atualizado em ${ag.atualizado}` : '';
    $('v-agframe').srcdoc = ag.html;
    show('v-agview', true); document.body.style.overflow = 'hidden';
  });
  $('v-agfechar').addEventListener('click', () => {
    show('v-agview', false); $('v-agframe').srcdoc = ''; document.body.style.overflow = '';
  });
  A.onAuthStateChanged(auth, (u) => { if (!u) { ag = null; show('v-agencia', false); show('v-agview', false); } });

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
