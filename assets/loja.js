/* SPHERE Joias · loja: carrinho (localStorage), checkout (Apps Script + Mercado Pago) e Meu pedido */
(() => {
  const K = 'sphere-carrinho', L = window.SPHERE_LOJA || null;
  const root = (document.querySelector('link[rel=icon]') || {}).getAttribute?.('href')?.replace('favicon.png', '') || '/';
  const get = () => { try { return (JSON.parse(localStorage.getItem(K)) || []).filter(x => x && x.ref && x.q > 0); } catch { return []; } };
  const set = (c) => { try { localStorage.setItem(K, JSON.stringify(c)); } catch {} badge(); };
  const count = () => get().reduce((s, x) => s + x.q, 0);
  const brl = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+,)/g, '.');
  const track = (n, p) => { if (typeof gtag === 'function') gtag('event', n, p || {}); };
  function badge() { document.querySelectorAll('.cartn').forEach(b => { const n = count(); b.textContent = n; b.hidden = !n; }); }
  function add(ref, q = 1) {
    const c = get(), i = c.find(x => x.ref === ref);
    if (i) i.q = Math.min(20, i.q + q); else c.push({ ref, q });
    set(c);
  }
  badge();
  window.addEventListener('storage', e => { if (e.key === K) badge(); });

  // botão "Adicionar ao carrinho" nas páginas das joias
  document.querySelectorAll('[data-cart]').forEach(b => b.addEventListener('click', () => {
    add(b.dataset.cart); track('add_to_cart', { items: [{ item_id: b.dataset.cart }] });
    let t = document.querySelector('.ctoast');
    if (!t) { t = document.createElement('div'); t.className = 'ctoast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = `<span>✓ Joia adicionada ao carrinho</span><a href="${root}carrinho/">Ver carrinho</a>`;
    clearTimeout(t._h); t._h = setTimeout(() => t.remove(), 5000);
  }));

  if (!L) return;
  const api = (q) => fetch(L.api + '?' + new URLSearchParams(q)).then(r => r.json());

  /* ---------- CARRINHO ---------- */
  const form = document.getElementById('checkout');
  if (form) {
    const box = document.getElementById('c-itens'), vazio = document.getElementById('c-vazio'), fr = document.getElementById('c-fretes');
    const err = document.getElementById('c-err'), btn = document.getElementById('c-pagar'), F = form.elements;
    let fretes = [], cepFretes = '';
    const pagbox = document.getElementById('c-pagto');
    const meios = (lista) => { // escolha entre Mercado Pago e PagBank, só quando os dois estão ligados
      const nomes = { mp: ['Mercado Pago', 'Pix, cartão em até 6x ou boleto'], pagbank: ['PagBank', 'Pix, cartão em até 6x ou boleto'] };
      lista = lista.filter(x => nomes[x]);
      if (!pagbox) return;
      pagbox.hidden = lista.length < 2;
      pagbox.querySelector('.fretes').innerHTML = lista.map((m, i) => `<label class="fr"><input type="radio" name="pagamento" value="${m}"${i === 0 ? ' checked' : ''}><span><b>${nomes[m][0]}</b><small>${nomes[m][1]}</small></span></label>`).join('');
    };
    const itens = () => get().filter(x => L.p[x.ref]);
    const sub = () => itens().reduce((s, x) => s + x.q * L.p[x.ref][2], 0);
    const freteSel = () => fretes.find(o => o.id === (form.querySelector('input[name=frete]:checked') || {}).value);
    const totais = () => {
      const f = freteSel();
      document.getElementById('c-sub').textContent = brl(sub());
      document.getElementById('c-frete').textContent = f ? (f.preco ? brl(f.preco) : 'grátis') : 'calcule pelo CEP';
      document.getElementById('c-total').textContent = brl(sub() + (f ? f.preco : 0));
    };
    const render = () => {
      const c = itens();
      set(c);
      vazio.hidden = !!c.length;
      box.innerHTML = c.map(x => { const p = L.p[x.ref]; return `<div class="citem" data-ref="${x.ref}"><img src="../img/${p[1]}.jpg" alt=""><div><a href="../joia/${p[4]}/">${p[0]}</a><small>${x.ref} · ${brl(p[2])}${p[3] ? '' : ' · esgotada'}</small></div><div class="qty"><button type="button" data-d="-1" aria-label="Menos">−</button><span>${x.q}</span><button type="button" data-d="1" aria-label="Mais">+</button></div><button type="button" class="rm" aria-label="Remover">×</button></div>`; }).join('');
      totais();
    };
    box.addEventListener('click', ev => {
      const row = ev.target.closest('.citem'); if (!row) return;
      const c = get(), i = c.find(x => x.ref === row.dataset.ref); if (!i) return;
      if (ev.target.classList.contains('rm')) i.q = 0; else if (ev.target.dataset.d) i.q = Math.max(0, Math.min(20, i.q + Number(ev.target.dataset.d)));
      set(c.filter(x => x.q > 0)); render();
      if (cepFretes) calc(true);
    });
    const cepNum = () => F.cep.value.replace(/\D/g, '');
    async function calc(silencioso) {
      const cep = cepNum();
      if (cep.length !== 8) { if (!silencioso) fr.innerHTML = '<p class="hint">Digite um CEP com 8 números.</p>'; return; }
      if (!itens().length) { fr.innerHTML = '<p class="hint">Adicione joias ao carrinho para calcular o frete.</p>'; return; }
      fr.innerHTML = '<p class="hint">Calculando o frete…</p>';
      const antes = (freteSel() || {}).id;
      try {
        const r = await api({ loja: 'frete', cep, itens: itens().map(x => x.ref + ':' + x.q).join(',') });
        if (!r.ok) throw new Error(r.erro);
        fretes = r.opcoes; cepFretes = cep; meios(r.pagamentos || []);
        fr.innerHTML = fretes.map((o, i) => `<label class="fr"><input type="radio" name="frete" value="${o.id}"${o.id === antes || (!antes && i === 0) ? ' checked' : ''}><span><b>${o.nome}</b><small>${o.prazo || ''}</small></span><b>${o.preco ? brl(o.preco) : 'Grátis'}</b></label>`).join('');
      } catch (x) { fretes = []; fr.innerHTML = `<p class="err">${x.message || 'Não deu para calcular o frete agora. Tente de novo em instantes.'}</p>`; }
      totais();
    }
    async function viacep(cep) {
      try {
        const r = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
        if (r.erro) return;
        if (!F.endereco.value) F.endereco.value = r.logradouro || '';
        if (!F.bairro.value) F.bairro.value = r.bairro || '';
        F.cidade.value = r.localidade || F.cidade.value; F.uf.value = r.uf || F.uf.value;
        (F.endereco.value ? F.numero : F.endereco).focus();
      } catch {}
    }
    F.cep.addEventListener('input', () => {
      let v = cepNum().slice(0, 8); F.cep.value = v.length > 5 ? v.slice(0, 5) + '-' + v.slice(5) : v;
      if (v.length === 8 && v !== cepFretes) { viacep(v); calc(); }
    });
    document.getElementById('c-calc').addEventListener('click', () => calc());
    fr.addEventListener('change', totais);
    // dados salvos neste aparelho para a próxima compra (só no navegador da pessoa)
    const DK = 'sphere-checkout', campos = ['nome', 'email', 'whatsapp', 'cep', 'endereco', 'numero', 'complemento', 'bairro', 'cidade', 'uf'];
    try { const d = JSON.parse(localStorage.getItem(DK) || '{}'); campos.forEach(k => { if (d[k] && !F[k].value) F[k].value = d[k]; }); } catch {}
    try { const v = JSON.parse(localStorage.getItem('sphere-vendedor') || 'null'); if (v && Date.now() - v.t < 30 * 864e5) F.vendedor.value = v.c; } catch {}
    render();
    if (cepNum().length === 8) calc(true);
    track('view_cart', { value: sub(), currency: 'BRL' });

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const fail = (m, el) => { err.hidden = false; err.textContent = m; if (el) el.focus(); };
      err.hidden = true;
      if (!itens().length) return fail('Seu carrinho está vazio.');
      for (const k of ['cep', 'endereco', 'numero', 'cidade', 'uf', 'nome', 'email']) if (!F[k].value.trim()) return fail('Preencha os campos com *.', F[k]);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F.email.value.trim())) return fail('Confira o e-mail.', F.email);
      if (!freteSel()) return fail('Escolha uma forma de envio (calcule o frete pelo CEP).', F.cep);
      if (!F.aceite.checked) return fail('Para continuar, aceite os termos de compra.', F.aceite);
      const d = {}; campos.forEach(k => { d[k] = F[k].value.trim(); });
      try { localStorage.setItem(DK, JSON.stringify(d)); } catch {}
      const body = new URLSearchParams({ ...d, loja: 'pedido', cpf: F.cpf.value, vendedor: F.vendedor.value.toUpperCase(), obs: F.obs.value, site: F.site.value,
        presente: F.presente.checked ? 'sim' : '', aceite: 'sim', pagamento: (form.querySelector('input[name=pagamento]:checked') || {}).value || '', frete: freteSel().id, itens: itens().map(x => x.ref + ':' + x.q).join(',') });
      btn.disabled = true; btn.textContent = 'Criando seu pedido…';
      try {
        const r = await (await fetch(L.api, { method: 'POST', body })).json();
        if (!r.ok) throw new Error(r.erro || 'erro');
        if (F.ofertas.checked && window.SPHERE_ENVIAR_CLIENTE) window.SPHERE_ENVIAR_CLIENTE({ nome: d.nome, contato: d.email, origem: 'Carrinho', acao: 'cadastrar', consentimento: 'marcou receber ofertas no carrinho' });
        track('begin_checkout', { value: r.total, currency: 'BRL', transaction_id: r.id });
        set([]);
        if (r.pagar) { btn.textContent = 'Abrindo a página de pagamento…'; location.href = r.pagar; return; }
        // pagamento ainda sem Mercado Pago: pedido gravado, pagamento combinado pelo WhatsApp
        const msg = `Olá! Fiz o pedido ${r.id} no site (total ${brl(r.total)}). Como faço o pagamento?`;
        const done = document.getElementById('c-feito');
        done.querySelector('.vbox').innerHTML = `<h2>Pedido ${r.id} recebido!</h2><p>Total: <b>${brl(r.total)}</b>. Chame a gente no WhatsApp para combinar o pagamento. Assim que ele for confirmado, você recebe um e-mail e acompanha tudo em Meu pedido.</p><p><a class="btn wab" target="_blank" rel="noopener" href="https://wa.me/${L.wa}?text=${encodeURIComponent(msg)}">Combinar pagamento no WhatsApp</a> <a class="btn ghost" href="../pedido/?p=${r.id}&k=${r.k}">Ver meu pedido</a></p>`;
        form.closest('section').hidden = true; done.hidden = false; done.scrollIntoView();
      } catch (x) {
        btn.disabled = false; btn.textContent = 'Ir para o pagamento';
        fail(x.message && x.message !== 'erro' && !/fetch|JSON/i.test(x.message) ? x.message : 'Não deu para criar o pedido agora. Tente de novo ou fale com a gente pelo WhatsApp.');
      }
    });
  }

  /* ---------- MEU PEDIDO ---------- */
  const busca = document.getElementById('p-busca');
  if (busca) {
    const res = document.getElementById('p-res'), err = document.getElementById('p-err');
    const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    // etapas: [título, data, texto enquanto é a etapa atual]
    const ETAPAS = [['Pedido recebido', 'pedido', ''], ['Pagamento confirmado', 'pago', 'Aguardando a confirmação do pagamento.'],
      ['Postado', 'postado', 'Pagamento confirmado. Estamos preparando suas joias para postar.'], ['Entregue', 'entregue', 'A caminho do seu endereço.']];
    const show = (r) => {
      const st = r.status, cancel = st === 'Cancelado';
      const feitas = { 'Aguardando pagamento': 1, 'Aguardando postagem': 2, 'Postado': 3, 'Entregue': 4 }[st] || 1;
      const lis = ETAPAS.map(([t, k, aguardando], i) => {
        const ok = i < feitas, now = i === feitas;
        let extra = ok && r.datas[k] ? `<small>${r.datas[k]}</small>` : '';
        if (now && aguardando) extra += `<small>${aguardando}</small>`;
        if (i === 2 && r.rastreio) extra += `<small>Código de rastreio: <b>${esc(r.rastreio)}</b> · <a href="${esc(r.link)}" target="_blank" rel="noopener">acompanhar a entrega</a></small>`;
        return `<li class="${ok ? 'ok' : ''}${now ? ' now' : ''}"><b>${t}</b>${extra}</li>`;
      }).join('');
      res.innerHTML = `<div class="pbox"><h2>Pedido ${esc(r.id)}</h2><p>Olá, ${esc(r.cliente)}! Situação: <b>${esc(st)}</b></p>${cancel ? '<p>Este pedido foi cancelado. Se tiver dúvidas, fale com a gente.</p>' : `<ol class="ptl">${lis}</ol>`}
        <h3>Joias</h3><ul>${r.itens.map(i => `<li>${esc(i)}</li>`).join('')}</ul><p>Frete (${esc(r.envio)}): ${brl(r.frete)}<br><b>Total: ${brl(r.total)}</b></p></div>`;
      res.hidden = false;
    };
    const buscar = async (q) => {
      err.hidden = true;
      try { const r = await api({ loja: 'pedido', ...q }); if (!r.ok) throw new Error(r.erro); show(r); busca.hidden = !!q.k; }
      catch (x) { err.hidden = false; err.textContent = x.message && !/fetch|JSON/i.test(x.message) ? x.message : 'Não deu para consultar agora. Tente de novo em instantes.'; }
    };
    const u = new URLSearchParams(location.search);
    if (u.get('p') && u.get('k')) { busca.elements.p.value = u.get('p'); buscar({ p: u.get('p'), k: u.get('k') }); if (u.get('status') === 'approved' || u.get('collection_status') === 'approved') track('purchase', { transaction_id: u.get('p'), currency: 'BRL' }); }
    busca.addEventListener('submit', ev => { ev.preventDefault(); buscar({ p: busca.elements.p.value.trim().toUpperCase(), email: busca.elements.email.value.trim().toLowerCase() }); });
  }
})();
