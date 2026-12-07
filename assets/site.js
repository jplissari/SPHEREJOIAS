(() => {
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
})();
