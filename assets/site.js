(() => {
  // Google Ads: conversões (só funciona se a tag estiver configurada)
  const track = (k) => {
    const A = window.SPHERE_ADS;
    if (typeof gtag !== 'function') return;
    const ref = (location.pathname.match(/joia\/([a-z0-9]+)/) || [])[1];
    const col = (document.querySelector('meta[name="sphere:colecao"]') || {}).content;
    gtag('event', k === 'orcamento' ? 'generate_lead' : k + '_click', { page_path: location.pathname, item_ref: ref ? ref.toUpperCase() : undefined, colecao: col || undefined });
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
    main.removeAttribute('srcset'); main.src = b.dataset.src;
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
    const q0 = new URLSearchParams(location.search).get('q'); if (q0) q.value = q0;
    run();
  }

  // SHA-256 simples, usado quando a página abre sem HTTPS (crypto.subtle indisponível)
  const sha256 = (str) => {
    const K = [], H = [], r = (x, n) => (x >>> n) | (x << (32 - n));
    let n = 2, c = 0;
    const isP = (k) => { for (let f = 2; f * f <= k; f++) if (k % f === 0) return false; return true; };
    while (c < 64) { if (isP(n)) { if (c < 8) H[c] = (Math.pow(n, 1 / 2) * 4294967296) | 0; K[c++] = (Math.pow(n, 1 / 3) * 4294967296) | 0; } n++; }
    const b = [...new TextEncoder().encode(str)], l = b.length * 8;
    b.push(0x80); while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
    for (let o = 0; o < b.length; o += 64) {
      const w = [];
      for (let i = 0; i < 64; i++) {
        if (i < 16) w[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
        else { const a = w[i - 15], d = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(d, 17) ^ r(d, 19) ^ (d >>> 10))) | 0; }
      }
      let [A, B, C, D, E, F, G, HH] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (HH + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0;
        const t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
        HH = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      [A, B, C, D, E, F, G, HH].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  };
  // orçamento
  const form = document.getElementById('orc');
  if (form && window.SPHERE) {
    const P = SPHERE.p, KEY = 'sphere-orcamento', itens = document.getElementById('itens'), tpl = document.getElementById('tpl-item');
    const prev = document.getElementById('preview'), err = document.getElementById('err');
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rows())); } catch {} };
    const rows = () => [...itens.querySelectorAll('.item')].map(i => ({ ref: i.querySelector('select').value, q: Math.max(1, parseInt(i.querySelector('input').value) || 1) }));
    const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const preco = r => (P[r] && P[r][2] != null ? +P[r][2] : null);
    const subtotal = () => rows().filter(r => r.ref).reduce((s, r) => s + (preco(r.ref) || 0) * r.q, 0);
    const noCarrinho = (ref) => { // GA4: joia colocada no carrinho
      if (!ref || !P[ref] || typeof gtag !== 'function') return;
      const it = { item_id: ref, item_name: P[ref][0], quantity: 1 }, v = preco(ref);
      if (v != null) it.price = v;
      gtag('event', 'add_to_cart', { currency: 'BRL', value: v || 0, items: [it] });
    };
    const addRow = (ref = '', q = 1) => {
      const n = tpl.content.firstElementChild.cloneNode(true), sel = n.querySelector('select'), im = n.querySelector('img'), ip = n.querySelector('.iprice');
      const pic = () => { im.src = sel.value ? '../img/' + P[sel.value][1] + '.jpg' : '../img/logo-dark.png'; const pr = preco(sel.value); ip.textContent = sel.value ? (pr == null ? 'sob consulta' : brl(pr) + (P[sel.value][3] ? '' : ' · esgotado')) : ''; };
      sel.value = ref; n.querySelector('input').value = q; pic();
      sel.addEventListener('change', () => { pic(); update(); noCarrinho(sel.value); });
      n.querySelector('input').addEventListener('input', update);
      n.querySelector('.rm').addEventListener('click', () => { n.remove(); if (!itens.children.length) addRow(); update(); });
      itens.appendChild(n); return sel;
    };
    const msg = () => {
      const f = new FormData(form), its = rows().filter(r => r.ref);
      const L = ['RESUMO DO PEDIDO', ''];
      its.forEach(r => L.push(`• ${r.q}x ${r.ref} - ${P[r.ref][0]}`));
      if (!its.length) L.push('• (joias a combinar)');
      L.push('');
      const add = (k, v) => { v = (v || '').trim(); if (v) L.push(`${k}: ${v}`); };
      add('Nome', f.get('nome')); add('Código do vendedor', (f.get('vendedor') || '').toUpperCase()); add('Cidade', f.get('cidade')); add('CEP', f.get('cep')); add('Entrega', f.get('entrega'));
      if (f.get('presente')) L.push('Para presente: sim');
      if (ofertaOk) { L.push(`Oferta da hora garantida: ${ofertaOk.o} – ${ofertaOk.n}${ofertaOk.r ? ' (' + ofertaOk.r + ')' : ''}, escolhida em ${new Date(ofertaOk.t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`); if (!cupomOk && f.get('envio')) L.push('Envio: ENVIO COM PREÇO ESPECIAL'); }
      if (cupomOk) { L.push(`Código promocional: ${cupomOk} (oferta de Natal)`); if (f.get('envio')) L.push('Envio: ENVIO COM PREÇO ESPECIAL'); }
      add('Observações', f.get('obs'));
      if (f.get('ofertas')) L.push('Quero receber ofertas: sim');
      return L.join('\n');
    };
    const update = () => { prev.textContent = msg(); save(); renderTotais(); };
    // ---- checkout: frete (Melhor Envio via backend) + pagamento (Mercado Pago) ----
    const CLI = window.SPHERE_CLI, fbox = document.getElementById('fretebox'), tbox = document.getElementById('totais');
    const berr = document.getElementById('buyerr'), bmsg = document.getElementById('buymsg'), buyBtn = document.getElementById('buy'), calcBtn = document.getElementById('calc');
    let freteSel = null, freteKey = '';
    const itensStr = () => rows().filter(r => r.ref).map(r => r.ref + ':' + r.q).join(',');
    const cep8 = () => (form.elements.cep.value || '').replace(/\D/g, '');
    // ---- endereço automático pelo CEP (ViaCEP): cliente só digita número e complemento ----
    let cepBuscado = '';
    async function preencherEndereco() {
      const cep = cep8();
      if (cep.length !== 8 || cep === cepBuscado) return;
      cepBuscado = cep;
      try {
        const r = await fetch('https://viacep.com.br/ws/' + cep + '/json/');
        const d = await r.json();
        if (!d || d.erro) return;
        const f = form.elements;
        if (d.logradouro) f.endereco.value = d.logradouro;
        if (d.bairro) f.bairro.value = d.bairro;
        if (d.localidade) { f.cidade_entrega.value = d.localidade; f.cidade.value = d.localidade + ' / ' + d.uf; }
        if (d.uf) f.uf.value = d.uf;
        if (f.numero && !f.numero.value) f.numero.focus();
      } catch (e) { /* CEP não encontrado: cliente preenche manualmente */ }
    }
    form.elements.cep.addEventListener('input', () => {
      const v = cep8().slice(0, 8);
      form.elements.cep.value = v.length > 5 ? v.slice(0, 5) + '-' + v.slice(5) : v;
      if (v.length === 8) preencherEndereco();
    });
    form.elements.cep.addEventListener('blur', preencherEndereco);
    function renderTotais() {
      if (freteSel && freteKey !== cep8() + '|' + itensStr()) { freteSel = null; fbox.hidden = true; }
      const sub = subtotal(), tem = rows().some(r => r.ref);
      if (!tem) { tbox.hidden = true; return; }
      tbox.hidden = false;
      document.getElementById('tsub').textContent = brl(sub);
      document.getElementById('tfrete').textContent = freteSel ? (freteSel.preco === 0 ? 'Grátis' : brl(freteSel.preco)) : 'calcule pelo CEP';
      document.getElementById('ttotal').textContent = brl(sub + (freteSel ? freteSel.preco : 0));
    }
    const bErro = t => { berr.textContent = t || ''; berr.hidden = !t; if (t) berr.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    async function calcularFrete() {
      bErro(''); bmsg.hidden = true;
      if (!rows().some(r => r.ref)) return bErro('Escolha pelo menos uma joia para calcular o frete.');
      if (cep8().length !== 8) { form.elements.cep.focus(); return bErro('Digite o CEP de entrega com 8 dígitos para calcular o frete.'); }
      calcBtn.disabled = true; calcBtn.textContent = 'Calculando…';
      try {
        const u = CLI + '?loja=frete&cep=' + cep8() + '&itens=' + encodeURIComponent(itensStr());
        const r = await fetch(u); const d = await r.json();
        if (!d.ok || !d.opcoes || !d.opcoes.length) throw new Error(d.erro || 'sem opções');
        freteKey = cep8() + '|' + itensStr(); freteSel = null;
        fbox.innerHTML = '<p class="hint"><b>Opções de entrega para o CEP ' + cep8().replace(/(\d{5})(\d{3})/, '$1-$2') + ':</b></p>' + d.opcoes.map((o, i) =>
          '<label class="freteopt"><input type="radio" name="freteopt" value="' + o.id + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + o.nome + '</b><small>' + o.prazo + '</small></span><b>' + (o.preco === 0 ? 'Grátis' : brl(o.preco)) + '</b></label>').join('');
        fbox.hidden = false;
        fbox.querySelectorAll('input').forEach(inp => inp.addEventListener('change', () => { freteSel = d.opcoes.find(o => o.id === inp.value); renderTotais(); }));
        freteSel = d.opcoes[0]; renderTotais();
      } catch (e) { bErro('Não foi possível calcular o frete agora. Confira o CEP e tente de novo, ou finalize pelo WhatsApp.'); }
      calcBtn.disabled = false; calcBtn.textContent = 'Calcular frete pelo CEP';
    }
    calcBtn.addEventListener('click', calcularFrete);
    form.elements.cep.addEventListener('blur', () => { if (cep8().length === 8 && rows().some(r => r.ref) && freteKey !== cep8() + '|' + itensStr()) calcularFrete(); });
    buyBtn.addEventListener('click', async () => {
      bErro(''); bmsg.hidden = true;
      const its = rows().filter(r => r.ref);
      const f = form.elements;
      if (!its.length) return bErro('Escolha pelo menos uma joia.');
      const semPreco = its.find(r => preco(r.ref) == null), esgotado = its.find(r => !P[r.ref][3]);
      if (semPreco) return bErro('A joia ' + semPreco.ref + ' está sob consulta. Finalize pelo WhatsApp para combinarmos o preço.');
      if (esgotado) return bErro('A joia ' + esgotado.ref + ' está esgotada no momento. Remova-a ou fale com a gente pelo WhatsApp sobre reposição.');
      if (!f.nome.value.trim()) { f.nome.focus(); return bErro('Preencha seu nome.'); }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) { f.email.focus(); return bErro('Digite um e-mail válido para receber a confirmação do pedido.'); }
      if (f.telefone.value.replace(/\D/g, '').length < 10) { f.telefone.focus(); return bErro('Digite seu WhatsApp com DDD.'); }
      if (cep8().length !== 8) { f.cep.focus(); return bErro('Digite o CEP de entrega com 8 dígitos.'); }
      if (!f.endereco.value.trim()) { f.endereco.focus(); return bErro('Preencha o endereço de entrega.'); }
      if (!f.numero.value.trim()) { f.numero.focus(); return bErro('Preencha o número do endereço.'); }
      if (!f.cidade_entrega.value.trim()) { f.cidade_entrega.focus(); return bErro('Preencha a cidade de entrega.'); }
      if (!f.uf.value) { f.uf.focus(); return bErro('Selecione o estado (UF) de entrega.'); }
      if (!freteSel || freteKey !== cep8() + '|' + itensStr()) { await calcularFrete(); if (!freteSel) return; }
      if (!f.aceite.checked) { f.aceite.focus(); return bErro('Para finalizar, aceite os termos de compra.'); }
      buyBtn.disabled = true; buyBtn.textContent = 'Criando seu pedido…';
      try {
        if (window.gtag) gtag('event', 'begin_checkout', { currency: 'BRL', value: subtotal() + freteSel.preco, items: rows().filter(r => r.ref).map(r => ({ item_id: r.ref, item_name: P[r.ref][0], price: preco(r.ref), quantity: r.q })) });
        const body = new URLSearchParams({
          loja: 'pedido', pagamento: 'mp', nome: f.nome.value.trim(), email: f.email.value.trim(),
          telefone: f.telefone.value.replace(/\D/g, ''), whatsapp: f.telefone.value.replace(/\D/g, ''), cep: cep8(), endereco: f.endereco.value.trim(),
          numero: f.numero.value.trim(), complemento: f.complemento.value.trim(), bairro: f.bairro.value.trim(),
          cidade: f.cidade_entrega.value.trim(), uf: f.uf.value, itens: itensStr(), frete: freteSel.id,
          aceite: 'sim', site: f.site.value || '', vendedor: (f.vendedor.value || '').toUpperCase(),
          presente: f.presente.checked ? 'sim' : '', obs: f.obs.value.trim(), cupom: cupomOk || ''
        });
        const r = await fetch(CLI, { method: 'POST', body });
        const d = await r.json();
        if (d && d.ok && d.pagar) { try { localStorage.removeItem(KEY); } catch {} location.href = d.pagar; return; }
        if (d && d.ok) {
          bmsg.innerHTML = '✓ Pedido <b>' + d.id + '</b> criado! O pagamento será combinado com você: <a href="https://wa.me/' + SPHERE.wa + '?text=' + encodeURIComponent('Olá! Acabei de fazer o pedido ' + d.id + ' no site da SPHERE Joias e quero combinar o pagamento.') + '" target="_blank" rel="noopener">chamar no WhatsApp</a>.';
          bmsg.hidden = false; bmsg.scrollIntoView({ behavior: 'smooth', block: 'center' });
          buyBtn.disabled = false; buyBtn.textContent = 'Finalizar compra e pagar'; return;
        }
        throw new Error((d && d.erro) || 'falha');
      } catch (e) {
        bErro('Não foi possível concluir agora. Tente novamente em instantes ou finalize pelo WhatsApp — suas joias já estão selecionadas.');
        buyBtn.disabled = false; buyBtn.textContent = 'Finalizar compra e pagar';
      }
    });
    // código promocional: compara o hash SHA-256, dentro do prazo
    let cupomOk = '', ofertaOk = null;
    try {
      const x = JSON.parse(localStorage.getItem('sphere-oferta'));
      if (x && Date.now() < new Date(x.fim).getTime() && Date.now() - x.t < 48 * 3600000) ofertaOk = x;
    } catch {}
    const PR = SPHERE.promo, cin = form.elements.cupom, cmsg = document.getElementById('cupmsg'), envio = document.getElementById('envio');
    const setCupom = (ok, text) => { cmsg.hidden = !text; cmsg.textContent = text || ''; cmsg.className = 'cupmsg' + (ok ? ' ok' : ' bad'); envio.hidden = !ok && !ofertaOk; update(); };
    const checar = async (quiet) => {
      const v = (cin.value || '').trim().toUpperCase().replace(/\s+/g, '');
      cupomOk = '';
      if (!v) return setCupom(false, '');
      if (!PR || Date.now() > new Date(PR.fim).getTime()) return setCupom(false, 'Este código já expirou. Fale com a gente pelo WhatsApp.');
      let h = '';
      try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)); h = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { h = sha256(v); }
      if (h === PR.h) { cupomOk = v; try { localStorage.setItem(KEY + '-cupom', v); } catch {} return setCupom(true, '✓ Código aplicado: oferta de Natal garantida. ' + (PR.prazo || '')); }
      if (!quiet) setCupom(false, 'Código não encontrado. Confira no post do Instagram.');
    };
    if (ofertaOk) {
      const b = document.getElementById('ofgar');
      b.querySelector('b').textContent = ofertaOk.o + ' – ' + ofertaOk.n; b.hidden = false; envio.hidden = false;
      b.querySelector('button').addEventListener('click', () => { ofertaOk = null; b.hidden = true; try { localStorage.removeItem('sphere-oferta'); } catch {} if (!cupomOk) envio.hidden = true; update(); });
    }
    document.getElementById('cupok').addEventListener('click', () => checar(false));
    cin.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); checar(false); } });
    cin.addEventListener('input', () => { if (cupomOk) { cupomOk = ''; setCupom(false, ''); } });
    const saved = load().filter(r => P[r.ref]);
    const qs = new URLSearchParams(location.search).get('add');
    if (qs && P[qs] && !saved.some(r => r.ref === qs)) { saved.push({ ref: qs, q: 1 }); noCarrinho(qs); }
    saved.length ? saved.forEach(r => addRow(r.ref, r.q)) : addRow();
    if (qs) history.replaceState(null, '', location.pathname);
    try { const c = localStorage.getItem(KEY + '-cupom'); if (c) { cin.value = c; checar(true); } } catch {}
    document.getElementById('add').addEventListener('click', () => { addRow().focus(); update(); });
    form.addEventListener('input', update);
    const optSync = () => {
      const o = form.elements.ofertas.checked, sv = form.elements.salvar.checked, h = document.getElementById('privhint');
      document.getElementById('optc').hidden = !(o || sv);
      h.textContent = (o || sv) ? h.dataset.sim : h.dataset.nao;
    };
    form.elements.ofertas.addEventListener('change', optSync); form.elements.salvar.addEventListener('change', optSync);
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const nome = form.elements.nome;
      if (!nome.value.trim()) { err.textContent = 'Preencha seu nome para enviarmos o orçamento.'; err.hidden = false; nome.focus(); return; }
      if (!rows().some(r => r.ref) && !form.elements.obs.value.trim()) { err.textContent = 'Escolha pelo menos uma joia ou descreva o que procura nas observações.'; err.hidden = false; itens.querySelector('select').focus(); return; }
      err.hidden = true;
      const querOf = form.elements.ofertas.checked, salvar = form.elements.salvar.checked;
      if (querOf || salvar) {
        const ct = form.elements.contato;
        if (!window.SPHERE_NORM || !window.SPHERE_NORM(ct.value)) { err.textContent = 'Digite seu WhatsApp com DDD ou seu e-mail (ou desmarque as opções de salvar e de ofertas).'; err.hidden = false; ct.focus(); return; }
        if (querOf) window.SPHERE_ENVIAR_CLIENTE({ nome: nome.value.trim(), contato: ct.value, origem: 'Orçamento', acao: 'cadastrar', oferta: rows().filter(r => r.ref).map(r => r.ref).join(', '), consentimento: 'marcou a opção no orçamento' });
        if (salvar) {
          const f = new FormData(form);
          window.SPHERE_ENVIAR_CLIENTE({ tipo: 'orcamento', nome: nome.value.trim(), contato: ct.value, cidade: f.get('cidade') || '', cep: f.get('cep') || '', entrega: f.get('entrega') || '',
            pecas: rows().filter(r => r.ref).map(r => `${r.q}x ${r.ref} - ${P[r.ref][0]}`).join('; '), presente: f.get('presente') ? 'Sim' : 'Não',
            oferta: ofertaOk ? ofertaOk.o + ' – ' + ofertaOk.n : '', cupom: cupomOk || '', envio: (cupomOk || ofertaOk) && f.get('envio') ? 'Envio com preço especial' : '',
            vendedor: (f.get('vendedor') || '').toUpperCase(), obs: f.get('obs') || '', ofertas: querOf ? 'Sim' : 'Não', consentimento: 'marcou Salvar meu orçamento' });
        }
      }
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
      $('.ofpic').href = o.p || o.l; $('.ofpic').target = o.p ? '_blank' : ''; $('.ighint').hidden = !o.p;
      $('.ofp').href = o.p || '#'; $('.ofp').hidden = !o.p;
      $('.ofpic img').src = o.i; $('.ofpic img').alt = o.n;
      $('.ofo').textContent = o.o;
      $('.ofn a').textContent = o.n; $('.ofn a').href = o.l;
      $('.oft').textContent = o.t;
      $('.ofw').href = o.w;
      $('.ofdots').innerHTML = D.of.map((_, k) => '<i' + (k === i ? ' class="on"' : '') + '></i>').join('');
      box.hidden = false;
    }
    box.classList.toggle('ultimos', (h + 1) * 3600000 - now < 600000);
    const left = Math.max(0, (h + 1) * 3600000 - now), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    $('.ofcd').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    return true;
  };
  // guarda a oferta da hora escolhida para o orçamento
  $('.ofw').addEventListener('click', () => {
    const o = D.of[cur];
    try { localStorage.setItem('sphere-oferta', JSON.stringify({ o: o.o, n: o.n, r: o.r, t: Date.now(), fim: D.fim })); } catch {}
  });
  if (show()) setInterval(show, 1000);
})();

/* Lista de clientes: cadastro e descadastro de ofertas */
(() => {
  const URL_ = window.SPHERE_CLI;
  const norm = (v) => {
    v = (v || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return v.toLowerCase();
    let d = v.replace(/\D/g, '');
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return d.length >= 12 && d.length <= 13 ? '+' + d : '';
  };
  const enviar = (dados) => {
    if (!URL_) return Promise.resolve(false);
    const b = new URLSearchParams(dados);
    return fetch(URL_, { method: 'POST', mode: 'no-cors', body: b }).then(() => true).catch(() => false);
  };
  window.SPHERE_ENVIAR_CLIENTE = (dados) => { const c = norm(dados.contato); if (!c) return null; dados.contato = c; return enviar(dados); };
  window.SPHERE_NORM = norm;
  document.querySelectorAll('form.news').forEach(f => {
    const msg = f.querySelector('.nmsg'), inp = f.querySelector('[name=contato]'), btn = f.querySelector('button');
    const say = (t, ok) => { msg.hidden = false; msg.textContent = t; msg.className = 'nmsg ' + (ok ? 'ok' : 'bad'); };
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      const c = norm(inp.value), sair = f.dataset.acao === 'descadastrar';
      if (!c) return say('Digite um WhatsApp com DDD ou um e-mail válido.', false);
      if (f.elements.site.value) return say('Pronto!', true);
      btn.disabled = true;
      const D = window.SPHERE_OFERTAS, h = Math.floor(Date.now() / 3600000);
      const of = D && D.of.length ? D.of[h % D.of.length] : null;
      const ok = await enviar({ contato: c, origem: f.dataset.origem, acao: sair ? 'descadastrar' : 'cadastrar', oferta: of && !sair ? of.o + ' – ' + of.n : '', consentimento: 'aceitou receber ofertas (' + f.dataset.origem + ')' });
      btn.disabled = false;
      if (!ok) return say('Não deu para enviar agora. Tente de novo ou fale com a gente pelo WhatsApp.', false);
      inp.value = '';
      say(sair ? 'Pronto, você não vai mais receber nossas ofertas.' : '✓ Pronto! Você vai receber as próximas ofertas da SPHERE.', true);
      if (!sair && typeof gtag === 'function') gtag('event', 'sign_up', { method: f.dataset.origem });
    });
  });
})();

/* Link de vendedor: ?vendedor=XX guarda o código por 30 dias e preenche o Orçamento */
(() => {
  const K = 'sphere-vendedor', q = new URLSearchParams(location.search).get('vendedor');
  try {
    if (q && /^[A-Za-z0-9_-]{2,30}$/.test(q)) {
      localStorage.setItem(K, JSON.stringify({ c: q.toUpperCase(), t: Date.now() }));
      if (typeof gtag === 'function') gtag('event', 'vendedor_link', { vendedor: q.toUpperCase() });
      const u = new URL(location.href); u.searchParams.delete('vendedor'); history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
    const v = JSON.parse(localStorage.getItem(K) || 'null');
    const inp = document.querySelector('#orc input[name=vendedor]');
    if (v && Date.now() - v.t < 30 * 864e5 && inp && !inp.value) { inp.value = v.c; inp.dispatchEvent(new Event('input', { bubbles: true })); }
  } catch {}
})();

/* GA4: joia vista (view_item), com código, nome e preço da própria página */
(() => {
  const m = location.pathname.match(/\/joia\/([a-z0-9]+)\//);
  if (!m || typeof gtag !== 'function') return;
  let pr = {};
  try { pr = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find(x => x['@type'] === 'Product') || {}; } catch {}
  const it = { item_id: m[1].toUpperCase(), item_name: pr.name || document.title }, v = pr.offers && parseFloat(pr.offers.price);
  if (v) it.price = v;
  gtag('event', 'view_item', { currency: 'BRL', value: v || 0, items: [it] });
})();

/* Meu pedido: retorno do Mercado Pago (?p=pedido&k=chave) ou busca por número + e-mail */
(() => {
  const busca = document.getElementById('p-busca');
  if (!busca) return;
  const res = document.getElementById('p-res'), err = document.getElementById('p-err'), F = busca.elements;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const ETAPAS = [['Pedido recebido', 'pedido', ''], ['Pagamento confirmado', 'pago', 'Aguardando a confirmação do pagamento.'],
    ['Postado', 'postado', 'Pagamento confirmado. Estamos preparando suas joias para postar.'], ['Entregue', 'entregue', 'A caminho do seu endereço.']];
  const show = (r) => {
    const st = r.status, D = r.datas || {};
    const feitas = { 'Aguardando pagamento': 1, 'Aguardando postagem': 2, 'Postado': 3, 'Entregue': 4 }[st] || (D.pago ? 2 : 1);
    const lis = ETAPAS.map(([t, k, aguardando], i) => {
      const ok = i < feitas, now = i === feitas;
      let x = ok && D[k] ? `<small>${esc(D[k])}</small>` : '';
      if (now && aguardando) x += `<small>${aguardando}</small>`;
      if (i === 2 && r.rastreio) x += `<small>Código de rastreio: <b>${esc(r.rastreio)}</b>${/^https:/.test(r.link || '') ? ` · <a href="${esc(r.link)}" target="_blank" rel="noopener">acompanhar a entrega</a>` : ''}</small>`;
      return `<li class="${ok ? 'ok' : ''}${now ? ' now' : ''}"><b>${t}</b>${x}</li>`;
    }).join('');
    res.innerHTML = `<div class="pbox"><h2>Pedido ${esc(r.id)}</h2><p>Olá, ${esc(r.cliente)}! Situação: <b>${esc(st)}</b></p>${st === 'Cancelado' ? '<p>Este pedido foi cancelado. Se tiver dúvidas, fale com a gente.</p>' : `<ol class="ptl">${lis}</ol>`}
      <h3>Joias</h3><ul>${(r.itens || []).map(i => `<li>${esc(i)}</li>`).join('')}</ul><p>Frete (${esc(r.envio)}): ${brl(r.frete)}<br><b>Total: ${brl(r.total)}</b></p></div>`;
    res.hidden = false;
  };
  // GA4: venda paga, uma vez por pedido, só com o pagamento confirmado pela loja
  const vendaPaga = (r) => {
    if (!(r.datas && r.datas.pago) || r.status === 'Cancelado' || typeof gtag !== 'function') return;
    const K = 'sphere-compra-' + r.id;
    try { if (localStorage.getItem(K)) return; localStorage.setItem(K, '1'); } catch {}
    const items = (r.itens || []).map(l => String(l).match(/^(\d+)x (\S+) (.*?)(?: \(R\$ ?([\d.,]+)\))?$/)).filter(Boolean)
      .map(m => ({ item_id: m[2], item_name: m[3], quantity: +m[1], ...(m[4] ? { price: +m[4].replace(/\./g, '').replace(',', '.') } : {}) }));
    gtag('event', 'purchase', { transaction_id: r.id, currency: 'BRL', value: Number(r.total) || 0, shipping: Number(r.frete) || 0, items });
  };
  const buscar = async (q, tentativas = 0) => {
    err.hidden = true;
    try {
      const r = await fetch(window.SPHERE_CLI + '?' + new URLSearchParams({ loja: 'pedido', ...q })).then(x => x.json());
      if (!r.ok) throw new Error(r.erro || '');
      show(r); vendaPaga(r); if (q.k) busca.hidden = true;
      // o aviso do Mercado Pago pode levar alguns segundos: confere de novo algumas vezes
      if (tentativas > 0 && r.status === 'Aguardando pagamento') setTimeout(() => buscar(q, tentativas - 1), 8000);
    } catch (x) {
      if (!res.hidden) return; // já mostrou o pedido: uma falha na reconferência não apaga nada
      err.textContent = x.message && !/fetch|JSON|token/i.test(x.message) ? x.message : 'Não deu para consultar agora. Tente de novo em instantes.';
      err.hidden = false; busca.hidden = false;
    }
  };
  const u = new URLSearchParams(window.SPHERE_PED || '');
  if (u.get('p')) F.p.value = u.get('p');
  if (u.get('p') && u.get('k')) buscar({ p: u.get('p'), k: u.get('k') }, (u.get('status') || u.get('collection_status')) === 'approved' ? 5 : 0);
  busca.addEventListener('submit', ev => {
    ev.preventDefault();
    const p = F.p.value.trim().toUpperCase(), email = F.email.value.trim().toLowerCase();
    if (!p || !email) { err.textContent = 'Digite o número do pedido e o e-mail usado na compra.'; err.hidden = false; return; }
    res.hidden = true; buscar({ p, email });
  });
})();


(function(){var s=document.createElement('script');s.dataset.bot='6b1d6892370bdba3debd11fc';s.dataset.zindex='99999';s.src='https://panel.chatfuel.com/widgets/chat-widget/chat-widget.js';s.async=true;s.defer=true;document.head.appendChild(s);})();
