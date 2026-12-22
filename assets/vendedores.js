// Área de vendedores SPHERE: login (Firebase Auth) e tabela de preços/estoque (Firestore).
// Os dados vêm da planilha "Tabela de Preços" e são enviados ao Firestore pelo script da planilha.
const V = window.SPHERE_V || {};
const $ = (id) => document.getElementById(id);
const show = (id, on) => { $(id).hidden = !on; };
import * as FB from './fb.js';
import { criarRede, AGENTES, INFO, ESTADOS, ICONES, estados } from './agencia-rede.js?v=3';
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
  // Rede neural nativa (SPH-026): estrutura aprovada pelo JANDREY em 16/12, estados reais lidos da FILA.
  const rede = criarRede($('v-rede'), { tarefas: (a) => { aba('tarefas'); T.filtrar(a); } });
  function aba(qual) {
    document.querySelectorAll('.vagtabs button').forEach((b) => { const on = b.dataset.ag === qual; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    show('v-rede', qual === 'rede'); show('v-tarefas', qual === 'tarefas');
    if (qual === 'tarefas') { rede.fechar(); T.abrir(); } else { T.fechar(); rede.abrir(); T.precarregar(); }
  }
  document.querySelectorAll('.vagtabs button').forEach((b) => b.addEventListener('click', () => aba(b.dataset.ag)));
  $('v-agencia').addEventListener('click', () => {
    if (!ag) return;
    if (!ag.html) { window.open(ag.url, '_blank', 'noopener'); return; }
    $('v-agnome').textContent = 'SPHERE';
    $('v-agatual').textContent = '';
    const bar = $('v-agnome').parentElement;
    bar.classList.add('uni'); // barra única (layout em site.css, inclusive no celular)
    show('v-agview', true); document.body.style.overflow = 'hidden'; document.body.classList.add('agaberta');
    aba('rede');
  });
  $('v-agfechar').addEventListener('click', () => {
    show('v-agview', false); rede.fechar(); document.body.style.overflow = ''; document.body.classList.remove('agaberta'); T.fechar();
  });

  // ---- Tarefas (FILA) ----
  const T = (() => {
    
    let dados = null, carregando = false, filtro = { st: '', ia: '', q: '' };
    const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
    const emImplementacao = 'Orientação Adicionada / aguardando execução';
    const statusVisivel = st => /^(decidida\s*·\s*aguardando execução|aguardando implementação da instrução)$/i.test(String(st || '').trim()) ? emImplementacao : st;
    const aguarda = (st) => /aguardando (jandrey|decis|aprova)/i.test(st || '');
    const fechada = (st) => /^(concluída|concluida|cancelada|arquivada)/i.test((st || '').trim());
    const msg = (t, erro) => { const m = box.querySelector('.tmsg'); if (m) { m.textContent = t || ''; m.className = 'tmsg ' + (erro ? 'err' : 'dim'); } };
    async function api(corpo) {
      if (!ag || !ag.api) throw new Error('A aba Tarefas ainda não foi ligada (falta o endereço da API na planilha).');
      const token = await auth.currentUser.getIdToken();
      const r = await fetch(ag.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token }, corpo)) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.erro || 'Não foi possível concluir.');
      return j;
    }
    const host = document.getElementById('v-tarefas');
    host.style.padding='0';
    const box=host.attachShadow({mode:'open'});
    const el=id=>box.getElementById(id);
    let p={rows:[],hist:[]},agent='',timer=null,step=0;
    const label=v=>String(v??'');
    const fmt=v=>esc(label(v)),done=r=>fechada(r[8]),decision=r=>!done(r)&&aguarda(r[8]);
    const imagensDe=(txt)=>{const s=String(txt||'');const out=[];const seen=new Set();const push=u=>{if(u&&!seen.has(u)){seen.add(u);out.push(u)}};let m;const reDrive=/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/g;while((m=reDrive.exec(s)))push('https://drive.google.com/thumbnail?id='+m[1]+'&sz=w1000');const reImg=/https?:\/\/[^\s"'<>]+\.(?:jpe?g|png|webp)(?:\?[^\s"'<>]*)?/gi;while((m=reImg.exec(s)))push(m[0]);return out.slice(0,8)};
    const imagensHTML=(r)=>{const imgs=imagensDe([r[6],r[12],r[13],r[14]].join(' '));if(!imgs.length)return '';return '<div class="timgs">'+imgs.map(u=>'<a href="'+esc(u)+'" target="_blank" rel="noopener"><img loading="lazy" src="'+esc(u)+'" alt="Imagem da aprovação"></a>').join('')+'</div>'};

    function base(){
      box.innerHTML="<style>\r\n*{box-sizing:border-box}:host{margin:0;background:#090e15;color:#edf2fa;font:14px system-ui}header,nav,.flex{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{padding:17px 5%;border-bottom:1px solid #233041;background:#0e151f}strong{letter-spacing:4px;font-size:17px}small,label,.dim{color:#98a9be}small{letter-spacing:1.6px;font:12px monospace}main{width:min(90%,1280px);margin:34px auto}button,select,a,input,textarea{background:#151f2c;border:1px solid #2a384a;border-radius:9px;padding:10px 14px;color:inherit;font:inherit;text-decoration:none;cursor:pointer}button:hover,a:hover,button.on{border-color:#65e8d0;color:#65e8d0}.mint{color:#6ee7d4}.cta{background:#72e7d0;color:#061a18;font-weight:650}.cta:hover{color:black}h1{font-size:30px;letter-spacing:-1px;margin:0 0 6px}h2{margin:0;font-size:17px}.push{margin-left:auto}.grid{display:grid;grid-template-columns:1.85fr 1fr;gap:18px;margin:26px 0}section,dialog{background:#101823;border:1px solid #253142;border-radius:16px;padding:21px;color:inherit}#map{background:radial-gradient(ellipse at center,#12303466,transparent 62%),radial-gradient(#27303c 1px,transparent 1px) 0 0/18px 18px,#0d151f}svg{width:100%;display:block}g{cursor:pointer}g:hover rect{stroke:white}.rail{display:block;width:100%;background:none;border:0;border-radius:0;border-bottom:1px solid #243141;text-align:left;padding:15px 0}.rail:last-child{border:0}.gold{color:#ffc37b}p{line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.row{display:grid;grid-template-columns:88px 1fr 108px 135px;align-items:center;gap:16px}.clip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}nav{margin-bottom:10px}dialog{width:min(540px,94%);max-height:87vh}dialog::backdrop{background:#000a}input,textarea{width:100%;margin:8px 0 18px;cursor:text}textarea{height:165px}#search{width:200px;margin:0 0 0 auto}#alerts button{line-height:1.55}#alerts small{display:block;margin-bottom:5px}form{margin-top:20px}@media(max-width:850px){.grid{grid-template-columns:1fr}.row{grid-template-columns:75px 1fr;gap:6px}section{padding:13px}main{width:94%}#search{width:100%}header .push{margin:0}.flex .push{margin-left:0}h1{font-size:25px}}\r\n</style><style>\r\n:host{background:#090d15}header{background:#0c111c}section{background:#101724;border-color:#263145}.grid{grid-template-columns:minmax(0,1.9fr) minmax(290px,1fr)}#map{overflow:hidden;background:radial-gradient(ellipse at center,#15294377,transparent 68%),radial-gradient(#263446 1px,transparent 1px) 0 0/20px 20px,#0c1420}#network{max-height:410px}#alerts{max-height:434px;overflow:auto}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:22px}.metrics button{text-align:left;background:#101724;padding:16px;font-size:13px;color:#acbcd3}.metrics b{display:block;font-size:29px;margin-bottom:4px;color:#eef4ff}.metrics .on{border-color:#67dac7}.metrics button:nth-child(3) b{color:#ffc687}.metrics button:last-child b{color:#6ee7d4}.grid{margin:16px 0}#log{margin:16px 0}#feed{max-height:360px;overflow:auto}.event{display:grid;grid-template-columns:145px 105px 85px 1fr;gap:10px}.signal{stroke-dasharray:4 8;animation:move 2s linear infinite}@keyframes move{to{stroke-dashoffset:-48}}#caption{min-height:54px;line-height:1.5;margin:12px 0 0;color:#a8bad2}#caption b{color:#77e4d3}.focus rect{stroke-width:3;filter:drop-shadow(0 0 8px #67dac74d)}.focus text{fill:white}#filterbar{margin-bottom:15px}#filterbar button{padding:7px 11px}#feed small{line-height:1.6}#log h2{margin-right:auto}#alerts button{padding:13px 0}.rail{line-height:1.45}select{appearance:none;padding-right:30px;background:linear-gradient(45deg,transparent 50%,#a3b4cc 50%) right 15px center/5px 5px no-repeat,linear-gradient(135deg,#a3b4cc 50%,transparent 50%) right 10px center/5px 5px no-repeat,#151f2c}#map small{font-size:11px}\r\n@media(max-width:900px){.grid{grid-template-columns:1fr}.metrics{grid-template-columns:1fr 1fr}.event{grid-template-columns:1fr 1fr}.event span:last-child{grid-column:1/-1}.metrics button{padding:10px}#map{padding:10px}#map svg{width:100%}#feed{max-height:420px}}@media(prefers-reduced-motion:reduce){.signal{animation:none}}\r\n</style>\r\n<style>:host{display:block;min-height:100%;padding:1px 0;color:#edf2fa}:host([hidden]){display:none}main{margin:24px auto}button,select,input,textarea{max-width:100%}.row{overflow-wrap:anywhere}.row span:last-child{max-height:3em;overflow:hidden}.row span.em-implementacao{max-height:none;overflow:visible;color:#8fceff}#tag{display:none}.err{color:#ffad94}dialog{border:1px solid #32445b;color:#edf2fa}dialog h3{margin:0;font-size:18px}dialog .tvoltar{float:right;margin:0 0 10px 8px}dt{color:#6ee7d4;font:12px monospace;letter-spacing:1px;text-transform:uppercase}dd{margin:5px 0 16px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}.hint{color:#98a9be;font-size:13px}.tform label{display:block;color:#6ee7d4}.tform textarea{height:96px;color:white;margin-bottom:0}.tform input,.tform select{color:white}.tform select{display:block;margin:8px 0 16px}.tform button{background:#72e7d0;color:#061a18;font-weight:650}details{margin-top:18px}summary{cursor:pointer;color:#98a9be}#network{height:auto}#map,#tasks,.grid>section{min-width:0}.event{overflow-wrap:anywhere}.tmsg{display:block;margin-top:6px}#list{max-height:65vh;overflow:auto}#alerts article{padding:8px 0 18px;border-bottom:1px solid #2a394d}#alerts article .rail{border:none}#alerts .resposta{margin:0}.resposta textarea,#alerts .resposta textarea{display:block;height:96px;resize:vertical;padding:12px 14px;margin:0 0 12px;background:#151f2c;border:1px solid #2a384a;border-radius:9px;color:#edf2fa;line-height:1.4}.resposta button,#alerts .resposta button{padding:10px 14px;border:1px solid #72e7d0;background:#72e7d0;color:#061a18;font-weight:650;border-radius:9px}.resposta button:hover{color:#061a18;background:#91f3df}#alerts .hint,.feedback{font-size:12px;line-height:1.45;margin:7px 0 10px}#alerts{max-height:525px}#alerts button:disabled{opacity:.55}.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:16px}.card{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;background:#101724;border:1px solid #263145;border-top:3px solid var(--c);border-radius:14px;padding:14px;min-width:0}.card.on,.card:hover{border-color:var(--c);color:inherit}.card>b{font-size:17px;letter-spacing:2px;color:var(--c)}.card small{font:12px system-ui;letter-spacing:0;color:#98a9be}.card em{font-style:normal;font-size:12px;color:var(--s);border:1px solid var(--s);border-radius:20px;padding:1px 9px;margin:4px 0}.card .nums{display:flex;gap:12px;flex-wrap:wrap}.card .nums span{font-size:12px;color:#acbcd3}.card .nums b{display:block;font-size:20px;color:#eef4ff}.card .prod{font-size:11.5px;color:#8fa2ba}.card .nb{font-size:11.5px;color:#a9b6ff;margin-top:2px}.card .ic{display:block}@media(max-width:900px){.cards{grid-template-columns:1fr 1fr}}@media(max-width:420px){.card{padding:10px}.card .nums{gap:8px}}.timgs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.timgs img{max-width:150px;max-height:190px;border-radius:10px;border:1px solid #2a384a;display:block}.tdet .timgs img{max-width:230px;max-height:290px}</style><main><div class=flex><div><h1 id=title></h1><span role=status class=\"tmsg dim\"></span></div><button class=\"push cta\" id=\"nova\">+ Nova tarefa</button><button id=\"reload\">↻ Atualizar dados</button></div>\r\n<div class=metrics id=metrics></div><div class=cards id=cards></div><div class=grid><section id=map><div class=flex><h2>Agência Inteligente de Marketing</h2><small class=\"push mint\" id=count></small></div><svg viewBox=\"0 0 660 370\" id=network></svg><div class=flex><button id=play >Reproduzir histórico</button><button id=audit>Conferir fila</button><button class=push data-agent=\"-1\">Ver todos</button></div><div id=caption></div></section>\r\n<section><h2 class=gold id=dec></h2><div id=alerts></div></section></div>\r\n<section id=tasks><nav><h2>Fila de tarefas</h2><select id=status aria-label=Status><option>Todas</option><option>Abertas</option><option>Decisões</option><option>Concluídas</option></select><span id=tag class=mint></span><input id=search placeholder=\"Buscar tarefa ou ID\"></nav><div id=filterbar class=flex></div><div id=list></div></section><section id=log><nav><h2>Histórico de atividade</h2></nav><div id=feed></div><details><summary>Decisões registradas</summary><div class=tdeclista></div></details></section></main><dialog class=tdet></dialog>";
      el('nova').onclick=formNova;
      el('reload').onclick=carregar;
      el('status').onchange=el('search').oninput=table;
      el('play').onclick=replay;el('audit').onclick=audit;
      el('search').value=filtro.q;
      el('status').selectedIndex=filtro.st==='abertas'?1:0;
    }
    box.addEventListener('click',e=>{
      const b=e.target.closest('[data-row],[data-agent],[data-scope]');
      if(!b||!dados)return;
      if(b.hasAttribute('data-row'))detalhe(p.rows[Number(b.dataset.row)][0]);
      else if(b.hasAttribute('data-agent'))filterBy(agents[Number(b.dataset.agent)]||'');
      else scope(Number(b.dataset.scope));
    });
    box.addEventListener('keydown',e=>{if(e.target.matches('g[data-agent]')&&['Enter',' '].includes(e.key)){e.preventDefault();filterBy(agents[Number(e.target.dataset.agent)]||'')}});
    function show(title,body){painel('<h3>'+esc(title)+'</h3>'+body)}
    const agents=AGENTES,colors=agents.map(a=>INFO[a].cor),names=agents.map(a=>INFO[a].curto)
function stamp(v){let a=String(v).match(/(\d\d)\/(\d\d)\/(\d{4})(?: (\d\d):(\d\d))?/);return a?Number(a[3]+a[2]+a[1]+(a[4]||'00')+(a[5]||'00')):0}
function events(){return (p.hist||[]).filter(x=>p.rows.some(r=>r[0]===x[2]&&(!agent||agent===r[3]))).sort((a,b)=>stamp(b[0])-stamp(a[0]))}
function stop(){clearInterval(timer);timer=null;el('play').textContent='Reproduzir histórico'}
function scope(i){agent='';el('search').value='';el('status').selectedIndex=i;draw();el('tasks').scrollIntoView({behavior:'smooth'})}
function renderMap(active='',who=''){
let st=estados(dados);
let node=(x,y,w,a,b,c,i,focus)=>'<g transform="translate('+x+' '+y+')" class="'+(focus?'focus':'')+'" tabindex="0" role="button" data-agent="'+i+'"><rect width="'+w+'" height="76" rx="14" fill="#111e2e" stroke="'+c+'"/><text x="'+w/2+'" y="31" text-anchor="middle" fill="'+c+'" font-size="18" font-weight="700">'+esc(label(a))+'</text><text x="'+w/2+'" y="56" text-anchor="middle" fill="#ccd6e5" font-size="13">'+b+'</text></g>'
let svg='<circle cx="330" cy="174" r="145" fill="none" stroke="#263d54" stroke-dasharray="2 8"/>'
agents.forEach((a,i)=>{let rs=p.rows.filter(r=>r[3].split(/\s/)[0].toUpperCase()===a),k=rs.filter(done).length,c=colors[i],x=8+i*162,cx=x+75,hi=active===a||who===a||(!active&&a===agent),e=st[a]
svg+='<path d="M330 88 C330 140 '+cx+' 120 '+cx+' 170" stroke="'+c+'" stroke-width="'+(hi?3:1.5)+'" opacity="'+(hi?1:.55)+'" fill="none" class="'+(hi?'signal':'')+'"/>'+node(x,170,150,a,(rs.length-k)+' abertas · '+k+' feitas',c,i,hi)+'<text x="'+cx+'" y="266" text-anchor="middle" fill="'+c+'" font-size="12">'+esc(names[i])+'</text><rect x="'+(x+10)+'" y="279" width="130" height="6" rx="3" fill="#233246"/><rect x="'+(x+10)+'" y="279" width="'+(130*k/(rs.length||1))+'" height="6" rx="3" fill="'+c+'"/><text x="'+cx+'" y="306" text-anchor="middle" fill="#adbed0" font-size="12">'+(rs.length?Math.round(k/rs.length*100)+'% concluídas':'Sem tarefas')+'</text><circle cx="'+(cx-62)+'" cy="327" r="4" fill="'+(ESTADOS[e.estado]||'#98a9be')+'"/><text x="'+(cx-54)+'" y="331" fill="'+(ESTADOS[e.estado]||'#98a9be')+'" font-size="12">'+esc(e.estado)+'</text>'})
el('network').innerHTML=svg+node(218,10,224,'FILA',p.rows.length+' tarefas · '+(p.hist||[]).length+' registros','#8baee6',-1,!!active)
cards(st)}
function cards(st){
el('cards').innerHTML=agents.map((a,i)=>{let e=st[a],c=colors[i],ic=ICONES[a],g=INFO[a].cor2
return '<button type="button" class="card'+(agent===a?' on':'')+'" data-agent="'+i+'" style="--c:'+c+'"><span class="ic"><svg viewBox="-30 -30 60 60" width="40" height="40">'+(g?'<defs><linearGradient id="cg'+a+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+c+'"/><stop offset="1" stop-color="'+g+'"/></linearGradient></defs>':'')+'<circle r="28" fill="#0b1422" stroke="'+(g?'url(#cg'+a+')':c)+'"/><path d="'+ic+'" fill="'+(a==='GEMINI'?'url(#cg'+a+')':'none')+'" stroke="'+(g?'url(#cg'+a+')':c)+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><b>'+a+'</b><small>'+esc(INFO[a].cargo)+'</small><em style="--s:'+(ESTADOS[e.estado]||'#98a9be')+'">'+esc(e.estado)+'</em><span class="nums"><span><b>'+e.abertas+'</b>abertas</span><span><b>'+e.exec+'</b>em execução</span><span><b>'+e.feitas+'</b>concluídas</span></span><span class="prod">'+e.feitas7+' concluídas em 7 dias · '+e.atrasadas+' atrasadas · '+e.pct+'%</span>'+(a==='GEMINI'?'<span class="nb">'+(e.notebook?'Notebook Gemini disponível ↗':'Notebook Gemini: aguardando configuração')+'</span>':'')+'</button>'}).join('')
el('cards').querySelectorAll('.nb').forEach(n=>{let e=st.GEMINI;if(e.notebook)n.onclick=ev=>{ev.stopPropagation();window.open(e.notebook,'_blank','noopener')}})}
function replay(){if(timer){stop();renderMap();return}let ev=events().reverse();if(!ev.length)return;step=0;function tick(){let [d,w,id,e]=ev[step++],t=p.rows.find(r=>r[0]===id);renderMap(t[3],w);el('caption').innerHTML='<b>'+step+'/'+ev.length+' · '+fmt(d+' · '+w+' · '+id)+'</b><br>'+fmt(e);if(step>=ev.length)stop()}
el('play').textContent='Parar';timer=setInterval(tick,2200);tick()}
function logs(){
let ev=events();el('play').disabled=!ev.length;el('feed').innerHTML=ev.map(([d,w,id,e])=>'<button class="rail event" data-row="'+p.rows.findIndex(r=>r[0]===id)+'"><small>'+fmt(d)+'</small><b style="color:'+(colors[agents.indexOf(w)]||'#aabed5')+'">'+fmt(w)+'</b><small>'+fmt(id)+'</small><span>'+fmt(e)+'</span></button>').join('')||'<p class=dim>Sem eventos.</p>'
el('caption').textContent=ev.length?'Histórico da FILA · '+ev.length+' eventos de tarefas'+((p.hist||[]).length>ev.length?' (de '+(p.hist||[]).length+' registros no total; consultas e avisos sem tarefa ficam de fora)':'')+'. A reprodução destaca o agente responsável por cada tarefa.':'Nenhum evento disponível.'
el('filterbar').innerHTML=['Todos',...agents].map((a,i)=>'<button class="'+(agent===(agents[i-1]||'')?'on':'')+'" data-agent="'+(i-1)+'">'+label(a)+'</button>').join('')}
function audit(){let a=p.rows.filter(r=>!r[13]||r[13]==='—'||(!done(r)&&!stamp(r[9]))||(!done(r)&&stamp(r[9])&&stamp(r[9])<Number(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).replaceAll('-','')+'0000')))
show('Conferência da fila','<p>Checagem de preenchimento e prazos em Brasília. O conteúdo das evidências ainda exige revisão.</p>'+ (a.map(r=>'<button class=rail data-row="'+p.rows.indexOf(r)+'">'+fmt(r[0]+' · '+r[3])+'<br>'+[!r[13]||r[13]==='—'?'Evidência ausente':'',!done(r)&&!stamp(r[9])?'Sem prazo':'',!done(r)&&stamp(r[9])&&stamp(r[9])<Number(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).replaceAll('-','')+'0000')?'Prazo vencido':''].filter(Boolean).join(' · ')+'</button>').join('')||'Nenhuma pendência identificada.'))}
function filterBy(a){agent=a;el('search').value='';el('status').selectedIndex=0;draw()}
function draw(){
el('title').textContent='Sphere Joias';let open=p.rows.filter(r=>!done(r)),d=open.filter(decision)
el('count').textContent=open.length+' ABERTAS / '+p.rows.length+' TAREFAS'
el('dec').textContent='Decisões pendentes ('+d.length+')'
box.querySelectorAll('.feedback').forEach(x=>x.remove());
el('alerts').innerHTML=d.map(r=>'<article><button type="button" class="rail" data-row="'+p.rows.indexOf(r)+'"><small class=gold>'+fmt(r[0]+' · '+r[3])+' · Ver detalhes</small>'+fmt(r[6].slice(0,125))+(r[6].length>125?'…':'')+'</button>'+imagensHTML(r)+respostaHTML(r[0],r[8],r[3])+'</article>').join('')||'<p class=dim>Nenhuma decisão pendente.</p>';
el('alerts').querySelectorAll('form.resposta').forEach((f,i)=>ligarResposta(f,d[i][0],d[i][3],false));
stop();renderMap();logs()
el('metrics').innerHTML=[p.rows.length,open.length,d.length,p.rows.length-open.length].map((k,i)=>'<button data-scope="'+i+'"><b>'+k+'</b>'+['Total de tarefas','Em aberto','Aguardando decisão','Concluídas'][i]+'</button>').join('')
table()}
function table(){let s=el('status').selectedIndex,q=el('search').value.toLowerCase();el('tag').textContent=''
el('list').innerHTML=p.rows.map((r,i)=>({r,i})).filter(({r})=>(!agent||r[3]===agent)&&[true,!done(r),decision(r),done(r)][s]&&label(r.join(' ')).toLowerCase().includes(q)).sort((a,b)=>done(a.r)-done(b.r)).map(({r,i})=>'<button class="rail row" data-row="'+i+'"><small>'+fmt(r[0])+'</small><span class=clip>'+fmt(r[6])+'</span><span>'+fmt(r[3])+'</span><span class="'+(decision(r)?'gold':done(r)?'mint':r[8]===emImplementacao?'em-implementacao':'dim')+'">'+fmt(decision(r)?'Decisão pendente':r[8])+'</span></button>').join('')||'<p>Nenhuma tarefa para exibir.</p>'}

    function lista(){
      if(!dados)return;
      p.rows=dados.tarefas.map(t=>['ID','Data e hora de criação','IA solicitante','IA responsável','Prioridade','Categoria','Descrição da tarefa','Dependências','Status','Prazo','Data e hora de início','Última atualização','Resultado','Evidência','Próxima ação'].map(k=>String(t[k]??'')));
      p.hist=dados.historico.map(h=>[h.data,h.ia,h.id,h.evento]);
      draw();
      box.querySelector('.tdeclista').innerHTML=dados.decisoes.slice().reverse().map(d=>'<p><b>'+fmt(d.quando||d.data)+'</b> · '+fmt(d.por)+'<br>'+fmt(d.decisao)+'</p>').join('')||'<p>Nenhuma decisão.</p>';
    }
    function painel(html){
      const d=box.querySelector('.tdet');
      d.innerHTML='<button class="tvoltar" type="button">Fechar ×</button>'+html;
      d.querySelector('.tvoltar').onclick=()=>d.close();
      if(!d.open)d.showModal();
      d.scrollTop=0;return d;
    }
        async function carregar() {
      if (carregando) return; carregando = true; msg('Carregando a FILA…');
      try { const snapshot=await api({ acao: 'listar' }); if(!ag){carregando=false;return false} snapshot.tarefas.forEach(t=>{t.Status=statusVisivel(t.Status)}); dados=snapshot;rede.dados(dados);if(!box.firstChild){carregando=false;return true}msg('FILA · Atualizada às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})); lista(); }
      catch (e) { msg(e.message, true); carregando=false;return false; }
      carregando = false;return true;
    }
    const rascunhos = new Map(), enviando = new Set();
    function respostaHTML(id,status,agente){
      if(status.trim()===emImplementacao||fechada(status)||/^decidida\b/i.test(status.trim()))return '';
      const pendente=aguarda(status), decide=pendente&&dados.eu.titular;
      const aviso=decide?'Sua instrução vale como ordem. A tarefa ficará como Orientação Adicionada / aguardando execução.':pendente?'Este acesso permite enviar instruções. A decisão continua pendente até a confirmação do titular.':'A instrução será registrada nesta tarefa.';
      return `<form class="tform resposta" data-f="${decide?'decidir':'instrucao'}" data-task="${esc(id)}">
        ${decide?'':'<p class="hint">'+aviso+'</p>'}
        <textarea aria-label="${decide?'Decisão':'Instrução'} para ${esc(id)}" name="texto" minlength="3" maxlength="3000" required placeholder="${decide?'Informe sua decisão e o que o agente deve fazer.':'O que deve ser feito nesta tarefa?'}"></textarea>
        <button type="submit" class="btn">${decide?'Registrar decisão':'Registrar instrução'}</button></form>`;
    }
    function ligarResposta(f,id,agente,modal){
      if(!f)return;
      const input=f.querySelector('textarea');
      const related=()=>Array.from(box.querySelectorAll('form.resposta')).filter(x=>x.dataset.task===id);
      const lock=on=>related().forEach(x=>{x.querySelector('[type=submit]').disabled=on;x.querySelector('textarea').readOnly=on});
      input.value=rascunhos.get(id)?.text||'';
      if(enviando.has(id))lock(true);
      input.oninput=()=>{
        rascunhos.set(id,{text:input.value,rid:rid()});
        related().forEach(x=>{if(x!==f)x.querySelector('textarea').value=input.value});
      };
      f.onsubmit=async e=>{
        e.preventDefault();
        if(enviando.has(id))return;
        if(input.value.trim().length<3){alertaForm(f,'Escreva pelo menos três caracteres.');return}
        const draft=rascunhos.get(id)||{text:input.value,rid:rid()};
        rascunhos.set(id,draft);enviando.add(id);lock(true);
        const tarefa=dados.tarefas.find(x=>x['ID']===id), antes=tarefa&&tarefa.Status;
        const decide=f.dataset.f==='decidir'||(dados.eu.titular&&aguarda(antes));
        // fecha a caixa na hora e já mostra o novo status; a FILA é relida em seguida
        if(modal)box.querySelector('.tdet').close();
        related().forEach(x=>x.querySelector('textarea').value='');
        if(decide&&tarefa){tarefa.Status=emImplementacao;lista();}
        msg(id+' · Registrando…');
        try{
          await api({acao:f.dataset.f,tarefa:id,texto:draft.text,agente:agente,rid:draft.rid});
          rascunhos.delete(id);
          while(carregando)await new Promise(r=>setTimeout(r,300));
          const ok=await carregar();
          const notice=id+(decide?' · Decisão registrada. '+emImplementacao+'.':' · Instrução registrada.');
          msg(notice+(ok?'':' Atualize a fila para conferir.'));
          if(ag&&box.firstChild)el('dec').insertAdjacentHTML('afterend','<p role="status" class="mint feedback">'+esc(notice)+'</p>');
        }catch(err){
          if(decide&&tarefa){tarefa.Status=antes;lista();}
          msg(id+' · Não foi registrado: '+err.message+' Abra a tarefa e envie de novo (o texto foi mantido).',true);
          if(box.contains(f))alertaForm(f,err.message);
        }
        finally{enviando.delete(id);lock(false)}
      };
    }
    function detalhe(id) {
      const t = dados.tarefas.find((x) => x['ID'] === id); if (!t) return;
      const hist = dados.historico.filter((h) => (h.id || '').toUpperCase().split(/[\s,;/]+/).some((p) => p === id || id.endsWith('-' + p))).reverse();
      const ins = dados.instrucoes.filter((i) => i.tarefa === id).reverse();
      const status = t['Status'] || '';
      const agente = (t['IA responsável'] || 'JARVIS').trim().split(/\s/)[0];
      const nome = agente;
      const resumo = ['Descrição da tarefa', 'Status', 'Próxima ação'];
      const vistos = new Set([id,nome]);
      const campos = (keys) => keys.filter(k => {const s=label(t[k]).trim();if(!s||s==='—'||vistos.has(s))return false;vistos.add(s);return true}).map(k => `<dt>${esc(k)}</dt><dd>${fmt(t[k])}</dd>`).join('');
      const outros = ['Prazo','Última atualização','IA solicitante','Evidência','Categoria','Prioridade','Dependências','Resultado','Aprovação humana','Data de conclusão'];
      const resposta = respostaHTML(id,status,agente);
      const d = painel(`<h3>${esc(id)} · ${esc(nome)}</h3><dl class="tcampos">${campos(resumo)}</dl>
        ${imagensHTML(['','','','','','',t['Descrição da tarefa']||'','','','','','',t['Resultado']||'',t['Evidência']||'',t['Próxima ação']||''])}
        ${resposta}
        <dl class="tcampos">${campos(outros)}</dl>
        <details><summary>Instruções e histórico</summary><h4>Instruções</h4>${ins.map((i) => `<p><b>${esc(i.data)}</b> · ${esc(i.agente)}<br>${esc(i.instrucao)}</p>`).join('') || '<p class="hint">Nenhuma.</p>'}
        <h4>Histórico</h4>${hist.map((h) => `<p><b>${esc(h.data)}</b> · ${esc(h.ia)} · ${esc(h.evento)}<br><small>${esc(h.detalhe)}</small></p>`).join('') || '<p class="hint">Nenhum registro.</p>'}</details>`);
      ligarResposta(d.querySelector('form.resposta'),id,agente,true);
    }
    function formNova() {
      const d = painel(`<h3>Nova tarefa</h3><form class="tform" data-f="nova">
        <label>Descrição<textarea name="descricao" required minlength="5" maxlength="3000" placeholder="O que precisa ser feito, com o resultado esperado"></textarea></label>
        <div class="tgrid"><label>IA responsável<select name="responsavel"><option value="AUTO" selected>Automático (roteamento)</option><option value="JARVIS">JARVIS encaminha</option><option>CLAUDE</option><option>GEMINI</option><option>MUSE</option></select></label>
        <label>Prioridade<select name="prioridade"><option>Alta</option><option selected>Média</option><option>Baixa</option></select></label>
        <label>Prazo<input type="date" name="prazo"></label><label>Categoria<input name="categoria" maxlength="60" placeholder="Ex.: Marketing"></label></div>
        <p class="hint">Automático: imagem, vídeo, foto, edição, render e 3D vão ao GEMINI; site e código ao CLAUDE; publicação e atendimento ao MUSE. Se o pedido envolver mais de uma diretoria, vira uma tarefa por diretoria, em sequência (cada etapa depende da anterior). Sem correspondência, o JARVIS encaminha.</p>
        <button class="btn" type="submit">Criar tarefa</button></form>`);
      const f = d.querySelector('form');
      enviar(f, () => ({ acao: 'nova', descricao: f.descricao.value, responsavel: f.responsavel.value, prioridade: f.prioridade.value, prazo: f.prazo.value, categoria: f.categoria.value }),
        (r) => { d.close(); agent=''; filtro.st = 'abertas'; base(); lista(); msg(r.ids && r.ids.length > 1 ? `Tarefas ${r.ids.join(', ')} criadas (${r.responsaveis.join(' → ')}).` : `Tarefa ${r.id} criada${r.responsaveis ? ' para ' + r.responsaveis[0] : ''}.`); });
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
      abrir() { if (!box.firstChild) { base(); if (dados) lista(); } if (!dados) carregar(); },
      precarregar() { if (dados) rede.dados(dados); else if (ag && ag.api) carregar(); },
      filtrar(a) { if (!dados) return; filterBy(a || ''); el('tasks').scrollIntoView({ behavior: 'smooth' }); },
      fechar() { const d = box.querySelector('.tdet'); if(d){stop();d.close();d.innerHTML='';} },
      limpar() { rascunhos.clear(); enviando.clear(); clearInterval(timer); timer=null; agent=''; p={rows:[],hist:[]}; dados = null; box.innerHTML = ''; }
    };
  })();
  A.onAuthStateChanged(auth, (u) => { if (!u) { ag = null; T.limpar(); rede.fechar(); rede.dados(null); show('v-agencia', false); show('v-agview', false); } });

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
