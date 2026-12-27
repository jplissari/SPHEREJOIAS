// AGÊNCIA · Rede neural nativa (SPH-026, decisão do JANDREY 16/12/2026).
// Estrutura aprovada: CEO/Diretor Executivo → Diretora de Contas e Aprovações; quatro diretorias, cada uma com três gerências;
// fluxo Estratégia → Tecnologia → Criação → Operações → Estratégia. REGRA DO JANDREY (16/12 12:17): os nós mostram SOMENTE
// CARGOS, sem nomes de pessoas ou agentes; a correspondência cargo ↔ agente fica na documentação (Arquitetura Neural). O estado de cada agente vem da FILA (nunca inventado):
// a base sai de CONFIGURAÇÕES › ESTADO_<AGENTE> e o que está em execução/validação sai das tarefas.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const AGENTES = ['JARVIS', 'CLAUDE', 'GEMINI', 'MUSE'];
export const INFO = {
  JARVIS: { cor: '#56efdf', cargo: 'Diretor de Estratégia e Inteligência', curto: 'Estratégia e Inteligência', ger: ['Planejamento', 'Inteligência Comercial', 'Auditoria e Performance'] },
  CLAUDE: { cor: '#ffa57d', cargo: 'Diretor de Tecnologia e Conteúdo', curto: 'Tecnologia e Conteúdo', ger: ['Desenvolvimento e Automações', 'Editorial e SEO', 'Integrações'] },
  GEMINI: { cor: '#6f8dff', cor2: '#a56bff', cargo: 'Diretor de Criação e Produção Visual', curto: 'Criação e Produção Visual', ger: ['Fotografia e Tratamento', 'Vídeo e Motion', '3D e Renderização'] },
  MUSE: { cor: '#e39bf2', cargo: 'Diretor de Operações e Mídia', curto: 'Operações e Mídia', ger: ['Publicação e Distribuição', 'Atendimento e Conversão', 'Monitoramento e FILA'] }
};
// Estados oficiais e suas cores.
export const ESTADOS = {
  'Configuração pendente': '#ffc37b', 'Aguardando conexão': '#98a9be', 'Conectado': '#6ee7d4', 'Disponível': '#6ee7d4',
  'Em execução': '#6fb8ff', 'Aguardando validação': '#ffc37b', 'Concluído': '#8fe39b', 'Falha de integração': '#ff8a7a'
};
const INATIVOS = ['Configuração pendente', 'Aguardando conexão', 'Falha de integração'];
export const ICONES = {
  SPHERE: '',
  CONTAS: 'M0 -14L4 -10L10 -11L10 -5L14 0L10 5L10 11L4 10L0 14L-4 10L-10 11L-10 5L-14 0L-10 -5L-10 -11L-4 -10Z M-5 0L-1 4L6 -4',
  JARVIS: 'M0 -14A14 14 0 1 0 0.1 -14Z M0 -8A8 8 0 1 0 0.1 -8Z M0 -2A2 2 0 1 0 0.1 -2Z',
  CLAUDE: 'M-5 -8L-13 0L-5 8M5 -8L13 0L5 8M3 -12L-3 12',
  GEMINI: 'M0 -15C1.5 -4 4 -1.5 15 0C4 1.5 1.5 4 0 15C-1.5 4 -4 1.5 -15 0C-4 -1.5 -1.5 -4 0 -15Z',
  MUSE: 'M-12 -4H-6L6 -11V11L-6 4H-12Z M-8 4L-6 12 M10 -5Q14 0 10 5'
};

const fechada = (st) => /^(concluída|concluida|cancelada|arquivada)/i.test(String(st || '').trim());
const emExec = (st) => /em (execução|execucao|andamento)/i.test(st || '');
const emValid = (st) => /valida/i.test(st || '') && !fechada(st);
function quando(v) { const a = String(v || '').match(/(\d\d)\/(\d\d)\/(\d{4})(?: (\d\d):(\d\d))?/); return a ? new Date(+a[3], a[2] - 1, +a[1], +(a[4] || 23), +(a[5] || 59)) : null; }

/** Estado e produtividade de cada agente a partir do retrato da FILA devolvido pela API (acao listar). */
export function estados(d) {
  const out = {}, agora = new Date(), semana = agora - 7 * 864e5, dia = agora - 864e5;
  AGENTES.forEach((a) => {
    const base = (d && d.agentes && d.agentes[a] && d.agentes[a].base) || (a === 'GEMINI' ? 'Configuração pendente' : 'Aguardando conexão');
    const ts = ((d && d.tarefas) || []).filter((t) => String(t['IA responsável'] || '').trim().split(/\s/)[0].toUpperCase() === a);
    const abertas = ts.filter((t) => !fechada(t.Status)), feitas = ts.filter((t) => fechada(t.Status));
    const inativo = INATIVOS.includes(base);

  // Agente sem integração funcional não executa: tarefas dele contam como abertas/aguardando, nunca "em execução" (SPH-039).

  const exec = inativo ? [] : abertas.filter((t) => emExec(t.Status)), valid = abertas.filter((t) => emValid(t.Status));
    const feitas7 = feitas.filter((t) => { const q = quando(t['Data de conclusão'] || t['Última atualização']); return q && q >= semana; }).length;
    const atrasadas = abertas.filter((t) => { const q = quando(t.Prazo); return q && q < agora; }).length;
    const ativo = ((d && d.historico) || []).some((h) => String(h.ia || '').toUpperCase().startsWith(a) && (quando(h.data) || 0) >= dia);
    let estado = base;
    if (!inativo) estado = exec.length ? 'Em execução' : valid.length ? 'Aguardando validação' : !abertas.length && feitas.length ? 'Concluído' : ativo ? 'Disponível' : base;
    out[a] = { estado, base, total: ts.length, abertas: abertas.length, exec: exec.length, valid: valid.length, feitas: feitas.length, feitas7, atrasadas,
      pct: ts.length ? Math.round(feitas.length / ts.length * 100) : 0, notebook: (d && d.agentes && d.agentes[a] && d.agentes[a].notebook) || '' };
  });
  return out;
}

// Nós do mapa. Posições em uma tela virtual 1300×760 (computador) e em colunas (celular, com rolagem).
function nos() {
  const n = [
    { id: 'CEO', nome: 'CEO · Diretor Executivo', cor: '#56efdf', tipo: 'core', p: [650, 390] },
    { id: 'CONTAS', nome: 'Diretora de Contas e Aprovações', cor: '#f3d48b', tipo: 'dir', p: [650, 70] }
  ];
  const pos = { CLAUDE: [430, 215, -1], GEMINI: [870, 215, 1], JARVIS: [430, 560, -1], MUSE: [870, 560, 1] };
  AGENTES.forEach((a) => {
    const [x, y, lado] = pos[a];
    n.push({ id: a, nome: INFO[a].cargo, cor: INFO[a].cor, cor2: INFO[a].cor2, tipo: 'agente', p: [x, y] });
    INFO[a].ger.forEach((g, i) => n.push({ id: a + ':' + i, nome: 'Gerência de ' + g, cor: INFO[a].cor, tipo: 'ger', pai: a,
      p: [650 + lado * (i === 1 ? 490 : 425), y - 120 + i * 110 + (y > 400 ? 15 : 0)] }));
  });
  return n;
}
// h = hierarquia (CEO → Contas e diretorias), f = fluxo entre diretorias, g = diretoria → gerência.
const ARESTAS = [['CEO', 'CONTAS', 'h']].concat(AGENTES.map((a) => ['CEO', a, 'h']),
  [['JARVIS', 'CLAUDE', 'f'], ['CLAUDE', 'GEMINI', 'f'], ['GEMINI', 'MUSE', 'f'], ['MUSE', 'JARVIS', 'f']],
  AGENTES.flatMap((a) => [0, 1, 2].map((i) => [a, a + ':' + i, 'g'])));

// Arco de retorno (Operações → Estratégia): seta na ponta e rótulo, para deixar claro o sentido do fluxo (SPH-039).
const RETORNO = ['MUSE', 'JARVIS'];

const CSS = `:host{display:flex;flex-direction:column;flex:1;min-height:0;background:#050913;color:#edf2fa;font:14px system-ui}:host([hidden]){display:none}
*{box-sizing:border-box}.topo{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px clamp(10px,3vw,34px);border-bottom:1px solid #182334;background:#070c16}
.topo h1{font-size:clamp(15px,1.6vw,22px);font-weight:550;margin:0;letter-spacing:-.3px}.topo small{display:block;font:11px monospace;letter-spacing:2px;color:#78e6db}
.dock{display:flex;gap:4px;background:#0e1726;border:1px solid #2a384d;border-radius:13px;padding:4px}.dock button{background:none;border:1px solid transparent;border-radius:9px;padding:7px 12px;color:#ccdaed;font:inherit;cursor:pointer}.dock button:hover{background:#1d2b42;color:#fff}
.cena{position:relative;flex:1;min-height:0;overflow:hidden;background:radial-gradient(ellipse at 50% 52%,#0a23369c,transparent 55%),radial-gradient(ellipse at 80% 30%,#2b2a8a30,transparent 40%),#050914}
.cena.rola{overflow-y:auto}.palco{position:relative;width:100%}canvas{position:absolute;left:0;top:0}
.orb{position:absolute;transform:translate(-50%,-50%);padding:0;border:0;background:none;color:var(--c);cursor:pointer;font:inherit}
.orb svg{width:100%;height:100%;overflow:visible;display:block}.orb:hover svg,.orb.sel svg,.orb:focus-visible svg{filter:drop-shadow(0 0 10px currentColor)}.orb:focus-visible{outline:none}
.rot{position:absolute;transform:translateX(-50%);text-align:center;pointer-events:none;background:#050913c4;border-radius:8px;padding:2px 6px;line-height:1.25}
.rot b{display:block;color:#ecf2ff;letter-spacing:.4px;font-weight:650;font-size:calc(var(--f)*.86)}.rot i{display:block;font-style:normal;color:var(--c);font-size:calc(var(--f)*.68)}
.rot.ger b{letter-spacing:0;font-weight:500;color:#c6d1e4;font-size:calc(var(--f)*.72)}.rot.ger i{color:#7f8fa6;font-size:calc(var(--f)*.58)}
.pill{display:inline-block;margin-top:3px;font-size:calc(var(--f)*.62);color:var(--s);border:1px solid color-mix(in srgb,var(--s) 45%,transparent);border-radius:20px;padding:1px 8px;letter-spacing:.3px}
.pill:before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--s);margin-right:5px;vertical-align:1px}
.rot.arco{transform:translate(-50%,-50%);color:#8ff3e8;font-size:var(--f);white-space:nowrap}
.legenda{position:absolute;transform:translateX(-50%);color:#98a9be;font-size:12px;white-space:nowrap;pointer-events:none}
.apag{opacity:.22}.info{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);width:min(560px,94%);background:#0d1626ee;border:1px solid #2a384d;border-radius:14px;padding:12px 16px;line-height:1.5}
.info[hidden]{display:none}.info h3{margin:0 0 2px;font-size:16px;color:var(--c)}.info p{margin:4px 0;color:#b8c7da}.info .met{display:flex;gap:14px;flex-wrap:wrap;margin:6px 0}.info .met span b{color:#fff;font-size:17px;margin-right:4px}
.info .acoes{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.info button,.info a{background:#151f2c;border:1px solid #2a384a;border-radius:9px;padding:7px 12px;color:#edf2fa;font:inherit;text-decoration:none;cursor:pointer}.info button:hover,.info a:hover{border-color:#65e8d0;color:#65e8d0}
.info .x{float:right;padding:2px 9px}.msg{font-size:12px;color:#98a9be;margin-left:auto}
@media(max-width:719px){.msg{display:none}.topo h1{font-size:15px}.dock button{padding:6px 8px;font-size:12px}.info{position:fixed;bottom:10px}}
@media(prefers-reduced-motion:reduce){.orb svg{filter:none!important}}`;

/** Cria o mapa dentro de host (shadow DOM). opts.tarefas(agente) abre a aba Tarefas filtrada. */
export function criarRede(host, opts = {}) {
  const raiz = host.shadowRoot || host.attachShadow({ mode: 'open' });
  raiz.innerHTML = `<style>${CSS}</style><div class="topo"><div><small>SPHERE JOIAS · ARQUITETURA NEURAL</small><h1>Agência Inteligente de Marketing</h1></div><span class="msg" id="msg"></span>
    <div class="dock"><button id="pausa" type="button">Ⅱ Pausar</button><button id="vel" type="button">1×</button><button id="centro" type="button">Centralizar</button><button id="tela" type="button" title="Tela cheia" aria-label="Tela cheia">⛶</button></div></div>
    <div class="cena" id="cena"><div class="palco" id="palco"><canvas id="cv"></canvas><div class="rot arco" id="arco">resultados / auditoria</div><div class="legenda" id="legenda">Seta = sentido do fluxo</div></div><div class="info" id="info" hidden></div></div>`;
  const $ = (id) => raiz.getElementById(id);
  const cena = $('cena'), palco = $('palco'), cv = $('cv'), ctx = cv.getContext('2d');
  const N = nos(), idx = Object.fromEntries(N.map((n, i) => [n.id, i]));
  let est = estados(null), foco = '', pausado = matchMedia('(prefers-reduced-motion: reduce)').matches, vel = 1, t = 0, ult = 0, W = 0, H = 0, pts = [], raf = 0, ligado = false;
  const estrelas = Array.from({ length: 260 }, () => [Math.random(), Math.random(), Math.random()]);

  // Elementos de cada nó: botão (círculo) + rótulo (nome, cargo e, nos agentes, o estado real).
  const orbs = N.map((n) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'orb'; b.style.setProperty('--c', n.cor);
    b.setAttribute('aria-label', n.nome);
    const grad = n.cor2 ? `<defs><linearGradient id="g${n.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${n.cor}"/><stop offset="1" stop-color="${n.cor2}"/></linearGradient></defs>` : '';
    const traco = n.cor2 ? `url(#g${n.id})` : 'currentColor';
    const ic = ICONES[n.id] || (n.tipo === 'ger' ? 'M0 -4A4 4 0 1 0 0.1 -4Z' : '');
    b.innerHTML = n.tipo === 'core' ? '<svg viewBox="-30 -30 60 60"></svg>' : `<svg viewBox="-30 -30 60 60">${grad}<circle r="29" fill="#0b1422" stroke="${traco}" stroke-opacity=".7"/><circle r="26" fill="${traco}" opacity=".08"/><path d="${ic}" fill="${n.id === 'GEMINI' ? traco : 'none'}" fill-opacity="${n.id === 'GEMINI' ? .9 : 0}" stroke="${traco}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${n.tipo === 'ger' ? 3 : 1.8}"/></svg>`;
    b.onclick = (e) => { e.stopPropagation(); escolher(foco === n.id ? '' : n.id); };
    const r = document.createElement('div'); r.className = 'rot' + (n.tipo === 'ger' ? ' ger' : ''); r.style.setProperty('--c', n.cor);
    palco.append(b, r); return { b, r };
  });
  function rotulos() {
    N.forEach((n, i) => {
      let h = `<b>${esc(n.nome)}</b>`;
      if (n.tipo === 'agente') { const e = est[n.id]; h += `<span class="pill" style="--s:${ESTADOS[e.estado] || '#98a9be'}">${esc(e.estado)}</span>`; }
      orbs[i].r.innerHTML = h;
    });
  }
  rotulos();

  function vizinhos(id) { return new Set(ARESTAS.filter(([a, b]) => a === id || b === id).flatMap(([a, b]) => [a, b])); }
  function escolher(id) {
    foco = id; const viz = id ? vizinhos(id) : null;
    N.forEach((n, i) => { const apaga = viz && !viz.has(n.id); orbs[i].b.classList.toggle('sel', n.id === id); orbs[i].b.classList.toggle('apag', !!apaga); orbs[i].r.classList.toggle('apag', !!apaga); });
    $('arco').classList.toggle('apag', !!id && !RETORNO.includes(id));
    const info = $('info');
    if (!id) { info.hidden = true; pinta(); return; }
    const n = N[idx[id]], ag = n.tipo === 'agente' ? n.id : n.pai;
    let h = `<button class="x" type="button" aria-label="Fechar">×</button><h3 style="--c:${n.cor}">${esc(n.nome)}</h3>${n.tipo === 'ger' ? '<p>' + esc(INFO[n.pai].cargo) + '</p>' : ''}`;
    if (ag) {
      const e = est[ag];
      h += `<p><span class="pill" style="--s:${ESTADOS[e.estado]}">${esc(e.estado)}</span>${e.estado !== e.base ? ' <small style="color:#7f8fa6">integração: ' + esc(e.base) + '</small>' : ''}</p>
        <div class="met"><span><b>${e.abertas}</b>abertas</span><span><b>${e.exec}</b>em execução</span><span><b>${e.feitas}</b>concluídas</span><span><b>${e.feitas7}</b>nos últimos 7 dias</span><span><b>${e.atrasadas}</b>atrasadas</span></div>
        <div class="acoes"><button type="button" data-t="${ag}">Ver tarefas da diretoria</button>${e.notebook ? `<a href="${esc(e.notebook)}" target="_blank" rel="noopener">Abrir notebook da diretoria ↗</a>` : ag === 'GEMINI' ? '<small style="color:#7f8fa6;align-self:center">Notebook: aguardando configuração</small>' : ''}</div>`;
    } else if (n.id === 'CEO') h += '<p>Fluxo: Estratégia → Tecnologia → Criação → Operações → Estratégia. Pedidos de imagem, vídeo, foto, edição, render e 3D vão à Diretoria de Criação e Produção Visual.</p><div class="acoes"><button type="button" data-t="">Ver todas as tarefas</button></div>';
    info.innerHTML = h; info.style.setProperty('--c', n.cor); info.hidden = false;
    if (cena.classList.contains('rola') && pts[idx[id]]) cena.scrollTo({ top: Math.max(0, pts[idx[id]][1] - cena.clientHeight * .28), behavior: 'smooth' });
    info.querySelector('.x').onclick = () => escolher('');
    info.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => opts.tarefas && opts.tarefas(b.dataset.t); });
    pinta();
  }

  // Layout: computador = tela virtual 1300×760 escalada; celular (< 720 px) = colunas com rolagem, sem sobreposição.
  function ajusta() {
    const cw = cena.clientWidth, ch = cena.clientHeight; if (!cw || !ch) return;
    const cel = cw < 720; cena.classList.toggle('rola', cel);
    let pos, raio, fonte, larg;
    if (!cel) {
      const s = Math.min(cw / 1300, ch / 760), ox = (cw - 1300 * s) / 2, oy = (ch - 760 * s) / 2; W = cw; H = ch;
      pos = N.map((n) => [ox + n.p[0] * s, oy + n.p[1] * s]);
      raio = N.map((n) => s * (n.tipo === 'core' ? 58 : n.tipo === 'agente' ? 36 : n.tipo === 'dir' ? 25 : 18));
      fonte = N.map((n) => Math.max(10, s * (n.tipo === 'core' ? 24 : n.tipo === 'ger' ? 17 : 18)));
      larg = N.map((n) => s * (n.tipo === 'ger' ? 165 : n.tipo === 'core' ? 230 : 215));
    } else {
      W = cw; const bloco = 300, topo = 300; H = topo + AGENTES.length * bloco + 30;
      const ordem = ['JARVIS', 'CLAUDE', 'GEMINI', 'MUSE'];
      pos = N.map((n) => {
        if (n.id === 'CEO') return [W / 2, 66]; if (n.id === 'CONTAS') return [W / 2, 205];
        const a = n.tipo === 'agente' ? n.id : n.pai, yb = topo + ordem.indexOf(a) * bloco;
        return n.tipo === 'agente' ? [W * .26, yb + 95] : [W * .74, yb + 18 + Number(n.id.split(':')[1]) * 96];
      });
      raio = N.map((n) => (n.tipo === 'core' ? 40 : n.tipo === 'agente' ? 28 : n.tipo === 'dir' ? 20 : 15));
      fonte = N.map((n) => (n.tipo === 'core' ? 17 : n.tipo === 'ger' ? 16 : 15));
      larg = N.map((n) => (n.tipo === 'ger' || n.tipo === 'dir' ? W * .44 : W * .46));
    }
    palco.style.height = H + 'px';
    const d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0);
    pts = N.map((n, i) => {
      const [x, y] = pos[i], r = raio[i];
      Object.assign(orbs[i].b.style, { left: x + 'px', top: y + 'px', width: 2 * r + 'px', height: 2 * r + 'px' });
      Object.assign(orbs[i].r.style, { left: x + 'px', top: y + r + (n.tipo === 'core' ? 10 : 5) + 'px', maxWidth: larg[i] + 'px' });
      orbs[i].r.style.setProperty('--f', fonte[i] + 'px');
      return [x, y, r];
    });
    // Rótulo do arco de retorno: no computador, logo abaixo do meio do arco; no celular, sobre o trecho livre entre os blocos.
    const [ax, ay] = curvaDe(...RETORNO, .5), esc1 = Math.min(cw / 1300, ch / 760);
    Object.assign($('arco').style, { left: ax + 'px', top: ay + (cel ? 44 : 18 * esc1) + 'px' });
    $('arco').style.setProperty('--f', (cel ? 12 : Math.max(10, 14 * esc1)) + 'px');
    Object.assign($('legenda').style, { left: W / 2 + 'px', top: H - 24 + 'px' });
    pinta();
  }
  const ponto = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const brilho = (x, y, r, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c + '48'); g.addColorStop(1, c + '00'); ponto(x, y, r, g); };
  // Ponto do arco de fluxo a → b na fração s (0 = a, 1 = b).
  function curvaDe(a, b, s) {
    const [x, y] = pts[idx[a]], [u, v] = pts[idx[b]], cx = (x + u) / 2 - (v - y) * .18, cy = (y + v) / 2 + (u - x) * .18, m = 1 - s;
    return [x * m * m + 2 * cx * m * s + u * s * s, y * m * m + 2 * cy * m * s + v * s * s];
  }
  function seta(a, b, c) {
    // A ponta para na borda do círculo; se o arco chega por baixo do rótulo (celular), para na borda do rótulo.
    const [u, v, r] = pts[idx[b]], rot = orbs[idx[b]].r, fundo = v + r + 8 + rot.offsetHeight, meia = rot.offsetWidth / 2 + 4;
    const coberto = ([x, y]) => Math.hypot(x - u, y - v) < r * 1.3 || (y > v && y < fundo && Math.abs(x - u) < meia);
    let s = 1, p = [u, v];
    while (s > .5 && coberto(p)) { s -= .005; p = curvaDe(a, b, s); }
    const q = curvaDe(a, b, s - .02), tam = Math.max(9, r * .4);
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.atan2(p[1] - q[1], p[0] - q[0])); ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-tam, tam * .55); ctx.lineTo(-tam, -tam * .55); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function pinta() {
    if (!pts.length) return; ctx.clearRect(0, 0, W, H);
    for (const [x, y, r] of estrelas) { ctx.globalAlpha = .35 + .3 * Math.sin(t * r + x * 40); ponto(x * W, y * H, .3 + r * .8, '#93b8e4'); }
    const viz = foco ? vizinhos(foco) : null;
    ARESTAS.forEach(([a, b, tipo], k) => {
      const [x, y] = pts[idx[a]], [u, v] = pts[idx[b]], c = N[idx[b]].cor;
      ctx.globalAlpha = !viz || (viz.has(a) && viz.has(b) && (a === foco || b === foco)) ? 1 : .1;
      const curva = tipo === 'f' ? .18 : .1, cx = (x + u) / 2 - (v - y) * curva, cy = (y + v) / 2 + (u - x) * curva;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, u, v); ctx.strokeStyle = c + (tipo === 'f' ? 'b0' : '60'); ctx.lineWidth = tipo === 'f' ? 1.8 : 1; ctx.stroke();
      if (a === RETORNO[0] && b === RETORNO[1]) seta(a, b, c);
      const n = tipo === 'f' ? 3 : 1;
      for (let j = 0; j < n; j++) {
        const s = (t * (tipo === 'f' ? .16 : .1) + k * .137 + j / n) % 1, m = 1 - s, px = x * m * m + 2 * cx * m * s + u * s * s, py = y * m * m + 2 * cy * m * s + v * s * s;
        brilho(px, py, tipo === 'f' ? 12 : 8, c); ponto(px, py, tipo === 'f' ? 2.4 : 1.5, c);
      }
    });
    ctx.globalAlpha = 1;
    N.forEach((n, i) => {
      const [x, y, r] = pts[i]; ctx.globalAlpha = orbs[i].b.classList.contains('apag') ? .18 : 1; brilho(x, y, r * 2.3, n.cor);
      if (n.tipo !== 'agente' && n.tipo !== 'dir') return;
      ctx.save(); ctx.translate(x, y);
      for (let a = 0; a < 2; a++) { ctx.rotate(t * (a ? -.6 : .4) + i); ctx.strokeStyle = (a && n.cor2 ? n.cor2 : n.cor) + (a ? '70' : 'aa'); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r * (1.12 + a * .08), 0, 2 + a); ctx.stroke(); ponto(r * (1.12 + a * .08), 0, 1.8, n.cor); }
      ctx.restore();
    });
    // Núcleo (CEO): esfera de pontos girando.
    const [x, y, r] = pts[0]; ctx.globalAlpha = orbs[0].b.classList.contains('apag') ? .3 : 1; ponto(x, y, r * .96, '#071925'); brilho(x, y, r * 1.5, '#23d6cf');
    for (let j = 0; j < 22; j++) { const a = (j / 21 - .5) * Math.PI; for (let k = 0; k < 40; k++) { const b = k * Math.PI / 20 + t * .43 + a * .7, X = r * .86 * Math.cos(a) * Math.cos(b), Y = r * .86 * Math.sin(a), Z = Math.cos(a) * Math.sin(b); ctx.globalAlpha = .4 + .4 * Z; ponto(x + X * .94 - Y * .34, y + X * .34 + Y * .94, Math.max(.6, r / 70) * (1 + Z * .4), '#84fff2'); } }
    ctx.globalAlpha = 1;
  }
  function laco(ms) { raf = requestAnimationFrame(laco); if (pausado || !ligado || ms - ult < 33) return; t += Math.min(70, ms - ult) * vel / 1000; ult = ms; pinta(); }
  $('pausa').onclick = () => { pausado = !pausado; $('pausa').textContent = pausado ? '▷ Animar' : 'Ⅱ Pausar'; };
  if (pausado) $('pausa').textContent = '▷ Animar';
  $('vel').onclick = () => { vel = vel === 1 ? 2 : vel === 2 ? .5 : 1; $('vel').textContent = vel + '×'; };
  $('centro').onclick = () => { t = 0; vel = 1; $('vel').textContent = '1×'; cena.scrollTop = 0; escolher(''); };
  $('tela').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await host.requestFullscreen(); } catch (e) { $('msg').textContent = 'Tela cheia indisponível neste navegador.'; } };
  cv.onclick = () => escolher('');
  const ro = window.ResizeObserver ? new ResizeObserver(ajusta) : null;
  return {
    abrir() { ligado = true; if (ro) ro.observe(cena); ajusta(); if (!raf) raf = requestAnimationFrame(laco); },
    fechar() { ligado = false; if (ro) ro.disconnect(); cancelAnimationFrame(raf); raf = 0; },
    dados(d) { est = estados(d); rotulos(); if (foco) escolher(foco); $('msg').textContent = d ? 'Estados lidos da FILA' : ''; },
    // Para teste: caixas de cada círculo e rótulo (verificação de sobreposição).
    caixas() { return N.map((n, i) => ({ id: n.id, orb: orbs[i].b.getBoundingClientRect(), rot: orbs[i].r.getBoundingClientRect() })); }
  };
}
