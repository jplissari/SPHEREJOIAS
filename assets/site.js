(() => {
  // Google Ads: conversões (só funciona se a tag estiver configurada)
  const track = (k) => {
    const A = window.SPHERE_ADS;
    if (typeof gtag !== 'function') return;
    const ref = (location.pathname.match(/joia\/([a-z0-9]+)/) || [])[1];
    gtag('event', k === 'orcamento' ? 'generate_lead' : k + '_click', { page_path: location.pathname, item_ref: ref ? ref.toUpperCase() : undefined });
    if (A && A.id && A[k]) gtag('event', 'conversion', { send_to: A.id + '/' + A[k] });
  };
  document.addEventListener('click', ev => {
    const a = ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    if (a.href.includes('wa.me/')) track('whatsapp');
    else if (/ig\.me|instagram\.com/.test(a.href)) track('instagram');
  }, true);
  // menu (celular)
  const menu = document.querySelector('.menu'), nav = document.getElementById('mainnav');
  if (menu) menu.addEventListener('click', () => {
    const o = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', o); nav.classList.toggle('open', o);
    menu.setAttribute('aria-label', o ? 'Fechar menu' : 'Abrir menu');
  });

  // links antigos do catálogo (ex.: /#japamalas) levam para a coleção
  const legacy = ['japamalas','difusor','prata','colares-prata','relicario','dourados','pulseiras','pulseiras-prata','brincos'];
  const h = location.hash.slice(1);
  if (document.querySelector('.hero') && h) {
    if (legacy.includes(h)) location.replace('catalogo/' + h + '/');
    else if (/^(usar-|cuidados)/.test(h)) location.replace('guia/#' + h);
  }

  // galeria do produto
  const main = document.querySelector('.gmain img');
  document.querySelectorAll('.gthumbs button').forEach(b => b.addEventListener('click', () => {
    main.src = b.dataset.src;
    document.querySelectorAll('.gthumbs button').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));

  // copiar mensagem
  document.querySelectorAll('.copy').forEach(b => b.addEventListener('click', async () => {
    const t = b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Mensagem copiada. Cole no direct!'; }
    catch { b.textContent = b.dataset.copy; }
    b.classList.add('done'); setTimeout(() => { b.textContent = t; b.classList.remove('done'); }, 3500);
  }));

  // filtro do catálogo
  const all = document.getElementById('all');
  if (all) {
    const q = document.getElementById('q'), chips = document.querySelectorAll('.chip'), empty = document.getElementById('empty');
    let f = new URLSearchParams(location.search).get('c') || '';
    const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const run = () => {
      const t = norm(q.value.trim()); let n = 0;
      all.querySelectorAll('.card').forEach(c => {
        const ok = (!f || c.dataset.cat === f) && (!t || norm(c.dataset.q).includes(t));
        c.hidden = !ok; if (ok) n++;
      });
      empty.hidden = n > 0;
      chips.forEach(c => c.setAttribute('aria-pressed', c.dataset.f === f));
    };
    chips.forEach(c => c.addEventListener('click', () => { f = c.dataset.f; run(); }));
    q.addEventListener('input', run);
    run();
  }
  // orçamento
  const form = document.getElementById('orc');
  if (form && window.SPHERE) {
    const P = SPHERE.p, KEY = 'sphere-orcamento', itens = document.getElementById('itens'), tpl = document.getElementById('tpl-item');
    const prev = document.getElementById('preview'), err = document.getElementById('err');
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rows())); } catch {} };
    const rows = () => [...itens.querySelectorAll('.item')].map(i => ({ ref: i.querySelector('select').value, q: Math.max(1, parseInt(i.querySelector('input').value) || 1) }));
    const addRow = (ref = '', q = 1) => {
      const n = tpl.content.firstElementChild.cloneNode(true), sel = n.querySelector('select'), im = n.querySelector('img');
      const pic = () => { im.src = sel.value ? '../img/' + P[sel.value][1] + '.jpg' : '../img/logo-dark.png'; };
      sel.value = ref; n.querySelector('input').value = q; pic();
      sel.addEventListener('change', () => { pic(); update(); });
      n.querySelector('input').addEventListener('input', update);
      n.querySelector('.rm').addEventListener('click', () => { n.remove(); if (!itens.children.length) addRow(); update(); });
      itens.appendChild(n); return sel;
    };
    const msg = () => {
      const f = new FormData(form), its = rows().filter(r => r.ref);
      const L = ['Olá! Gostaria de um orçamento SPHERE Joias:', ''];
      its.forEach(r => L.push(`• ${r.q}x ${r.ref} - ${P[r.ref][0]}`));
      if (!its.length) L.push('• (joias a combinar)');
      L.push('');
      const add = (k, v) => { v = (v || '').trim(); if (v) L.push(`${k}: ${v}`); };
      add('Nome', f.get('nome')); add('Cidade', f.get('cidade')); add('CEP', f.get('cep')); add('Entrega', f.get('entrega'));
      if (f.get('presente')) L.push('Para presente: sim');
      add('Observações', f.get('obs'));
      return L.join('\n');
    };
    const update = () => { prev.textContent = msg(); save(); };
    const saved = load().filter(r => P[r.ref]);
    const qs = new URLSearchParams(location.search).get('add');
    if (qs && P[qs] && !saved.some(r => r.ref === qs)) saved.push({ ref: qs, q: 1 });
    saved.length ? saved.forEach(r => addRow(r.ref, r.q)) : addRow();
    if (qs) history.replaceState(null, '', location.pathname);
    document.getElementById('add').addEventListener('click', () => { addRow().focus(); update(); });
    form.addEventListener('input', update);
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const nome = form.elements.nome;
      if (!nome.value.trim()) { err.textContent = 'Preencha seu nome para enviarmos o orçamento.'; err.hidden = false; nome.focus(); return; }
      if (!rows().some(r => r.ref) && !form.elements.obs.value.trim()) { err.textContent = 'Escolha pelo menos uma joia ou descreva o que procura nas observações.'; err.hidden = false; itens.querySelector('select').focus(); return; }
      err.hidden = true;
      track('orcamento');
      window.open('https://wa.me/' + SPHERE.wa + '?text=' + encodeURIComponent(msg()), '_blank', 'noopener');
    });
    update();
  }
})();

/* Oferta da hora (página inicial): muda a cada hora cheia, até a data de fim */
(() => {
  const D = window.SPHERE_OFERTAS, box = document.getElementById('oferta');
  if (!D || !box || !D.of.length) return;
  const fim = new Date(D.fim).getTime(), $ = (s) => box.querySelector(s);
  let cur = -1;
  const show = () => {
    const now = Date.now();
    if (now > fim) { box.hidden = true; return false; }
    const h = Math.floor(now / 3600000), i = h % D.of.length, o = D.of[i];
    if (i !== cur) {
      cur = i;
      $('.ofpic').href = o.p; $('.ofp').href = o.p;
      $('.ofpic img').src = o.i; $('.ofpic img').alt = o.n;
      $('.ofo').textContent = o.o;
      $('.ofn a').textContent = o.n; $('.ofn a').href = o.l;
      $('.oft').textContent = o.t;
      $('.ofw').href = o.w;
      $('.ofdots').innerHTML = D.of.map((_, k) => '<i' + (k === i ? ' class="on"' : '') + '></i>').join('');
      box.hidden = false;
    }
    const left = Math.max(0, (h + 1) * 3600000 - now), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    $('.ofcd').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    return true;
  };
  if (show()) setInterval(show, 1000);
})();
