#!/usr/bin/env python3
"""Gera o site da SPHERE Joias (páginas estáticas) a partir de data.json."""
import json, os, sys, html, shutil

DATA = json.load(open(sys.argv[1], encoding='utf8'))
OUT = sys.argv[2]
BASE = sys.argv[3] if len(sys.argv) > 3 else 'https://jplissari.github.io/SPHEREJOIAS/'
C, U = DATA['C'], DATA['U']
IG = 'https://www.instagram.com/spherejoias/'
DM = 'https://ig.me/m/spherejoias'
e = lambda s: html.escape(str(s), quote=True)

PRODUCTS = []
for ci, c in enumerate(C):
    for it in c['items']:
        ref, name, imgs, desc, mat = it
        PRODUCTS.append(dict(ref=ref, slug=ref.lower(), name=name, imgs=imgs, desc=desc, mat=mat, cat=c, ci=ci))
BYREF = {p['ref']: p for p in PRODUCTS}

GUIDES = []
for c in C:
    for g in ([] if c['id'] not in U else (U[c['id']] if isinstance(U[c['id']], list) else [U[c['id']]])):
        GUIDES.append(dict(g, cat=c))

NAV = [('', 'Início'), ('catalogo/', 'Catálogo'), ('guia/', 'Guia de uso'), ('sobre/', 'Sobre'), ('contato/', 'Como comprar')]

def page(path, title, desc, body, active=None, og_img='og.jpg', extra_head=''):
    depth = path.count('/')
    r = '../' * depth
    url = BASE + (path[:-len('index.html')] if path.endswith('index.html') else path)
    nav = ''.join(f'<a href="{r}{h}"{" aria-current=page" if h == active else ""}>{t}</a>' for h, t in NAV)
    fnav = ''.join(f'<a href="{r}{h}">{t}</a>' for h, t in NAV)
    full_title = title if 'SPHERE' in title else f'{title} · SPHERE Joias'
    doc = f'''<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(full_title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="SPHERE Joias">
<meta property="og:title" content="{e(full_title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{BASE}{og_img}"><meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#18cbcf">
<link rel="icon" type="image/png" href="{r}favicon.png"><link rel="apple-touch-icon" href="{r}favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Marcellus&family=Jost:wght@300;400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{r}assets/site.css">{extra_head}
</head><body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="top"><div class="bar">
  <a class="brand" href="{r or './'}"><img src="{r}img/logo-dark.png" alt="" width="40" height="40"><span>SPHERE <small>Joias</small></span></a>
  <button class="menu" aria-expanded="false" aria-controls="mainnav" aria-label="Abrir menu"><span></span><span></span><span></span></button>
  <nav id="mainnav" aria-label="Principal">{nav}<a class="pill" href="{DM}" target="_blank" rel="noopener">Pedir no Instagram</a></nav>
</div></header>
<main id="conteudo">
{body}
</main>
<footer class="foot"><div class="wrap">
  <div class="fbrand"><img src="{r}img/logo-light.png" alt="" width="72" height="72"><div><b>SPHERE Joias</b><span>Joias de bem-estar</span></div></div>
  <div class="fcol"><b>Coleções</b>{''.join(f'<a href="{r}catalogo/{c["id"]}/">{e(c["name"])}</a>' for c in C)}</div>
  <div class="fcol"><b>Site</b>{fnav}</div>
  <div class="fcol"><b>Fale com a gente</b><a href="{DM}" target="_blank" rel="noopener">Mensagem no Instagram</a><a href="{IG}" target="_blank" rel="noopener">@spherejoias</a></div>
  <p class="note">Preços sob consulta. As cores das pedras naturais variam de uma peça para outra, e cada joia é única. Os significados das pedras e dos óleos citados são associações tradicionais, não promessas terapêuticas. © 2026 SPHERE Joias.</p>
</div></footer>
<script src="{r}assets/site.js" defer></script>
</body></html>
'''
    dest = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(dest) or OUT, exist_ok=True)
    open(dest, 'w', encoding='utf8').write(doc)
    return url

def img(r, name, alt, cls='', lazy=True, sizes=''):
    return f'<img src="{r}img/{name}.jpg" alt="{e(alt)}"{f" class={cls}" if cls else ""}{" loading=lazy decoding=async" if lazy else ""}>'

def card(p, r, lazy=True):
    c = p['cat']
    return (f'<a class="card" href="{r}joia/{p["slug"]}/" data-cat="{c["id"]}" data-q="{e((p["ref"]+" "+p["name"]+" "+p["mat"]+" "+p["desc"]+" "+c["name"]).lower())}">'
            f'<span class="ph">{img(r, p["imgs"][0], p["name"], lazy=lazy)}{img(r, p["imgs"][1], "", "alt", True) if len(p["imgs"]) > 1 else ""}<span class="ref">{p["ref"]}</span></span>'
            f'<span class="ct">{e(c["name"])}</span><h3>{e(p["name"])}</h3><span class="mat">{e(p["mat"])}</span></a>')

def guide_block(g, r, flip=False, link_cat=True):
    pics = ''.join(f'<div class="pic">{img(r, i, g["lbl"])}</div>' for i in g['img'])
    steps = ''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in g['s'])
    more = f'<a class="link" href="{r}catalogo/{g["cat"]["id"]}/">Ver {e(g["cat"]["name"])} →</a>' if link_cat else ''
    return (f'<section class="band use{" flip" if flip else ""}" id="{g["id"]}"><div class="wrap">'
            f'<div class="pics{" duo" if len(g["img"]) > 1 else ""}">{pics}<span class="lbl">{e(g["lbl"])}</span></div>'
            f'<div><p class="kick">{e(g["kick"])}</p><h2>{e(g["t"])}</h2><p class="lead">{e(g["lead"])}</p><ol>{steps}</ol>'
            f'<p class="small">{e(g["small"])}</p>{more}</div></div></section>')

urls = []
r0 = ''
# ---------- HOME ----------
feat = ['CP08', 'DF01', 'JP01', 'RL02', 'CP10', 'PS16', 'DR06', 'PP02']
pillars = [
    ('japamalas', 'Meditação', 'Japamalas de pedras naturais para contar mantras, respirar com calma e levar a prática no pescoço ou no pulso.', 'b30'),
    ('difusor', 'Aromaterapia', 'Difusores pessoais com pedra vulcânica: uma gota de óleo essencial e o aroma acompanha você o dia todo.', 'b52'),
    ('prata', 'Afeto e proteção', 'Chamadores de anjo, olho grego e o Colar Sol Eu te Amo: joias para presentear com significado.', 'c10'),
]
home = f'''
<section class="hero"><div class="htxt">
  <p class="eyebrow">Joias de bem-estar</p>
  <h1>Joias que cuidam<br>de quem usa</h1>
  <p class="lead">Japamalas de pedras naturais, difusores pessoais para aromaterapia e joias de prata para levar intenção e cuidado no dia a dia.</p>
  <div class="ctas"><a class="btn" href="catalogo/">Ver o catálogo</a><a class="btn ghost" href="{DM}" target="_blank" rel="noopener">Pedir no Instagram</a></div>
  <p class="meta"><span>{len(PRODUCTS)} joias</span><span>{len(C)} coleções</span><a href="{IG}" target="_blank" rel="noopener">@spherejoias</a></p>
</div><div class="hpic">
  <div class="hmain">{img(r0, "b37", "Modelo usando colar difusor dourado com pedra vulcânica", lazy=False)}</div>
  <div class="hstrip">{img(r0, "b30", "Japamala de amazonita", lazy=False)}{img(r0, "b20", "Mix de pulseiras de pedras naturais")}{img(r0, "b65", "Modelo usando colar relicário com olho de tigre")}</div>
</div></section>

<section class="band"><div class="wrap">
  <div class="shead"><h2>Três jeitos de se cuidar</h2><p>Cada coleção nasceu de um ritual simples: respirar, sentir um aroma, lembrar de alguém. A joia é o lembrete que fica com você.</p></div>
  <div class="pillars">{''.join(f'<a class="pillar" href="catalogo/{cid}/">{img(r0, im, t)}<div><h3>{t}</h3><p>{d}</p><span class="link">Ver coleção →</span></div></a>' for cid, t, d, im in pillars)}</div>
</div></section>

<section class="band soft"><div class="wrap">
  <div class="shead"><h2>Coleções</h2><p>Nove coleções, organizadas como no nosso Instagram.</p></div>
  <div class="cols">{''.join(f'<a class="col" href="catalogo/{c["id"]}/">{img(r0, c["img"], c["name"])}<span><b>{e(c["name"])}</b><small>{len(c["items"])} {"peças" if len(c["items"]) > 1 else "peça"}</small></span></a>' for c in C)}</div>
</div></section>

<section class="band"><div class="wrap">
  <div class="shead"><h2>Destaques</h2><p>Algumas das peças mais pedidas. Toque para ver mais fotos e detalhes.</p></div>
  <div class="grid">{''.join(card(BYREF[x], r0) for x in feat)}</div>
  <p class="center"><a class="btn" href="catalogo/">Ver todas as {len(PRODUCTS)} joias</a></p>
</div></section>

{guide_block(GUIDES[0], r0)}

<section class="band"><div class="wrap">
  <div class="shead"><h2>Como comprar</h2><p>Atendimento direto e pessoal, pelo Instagram.</p></div>
  <ol class="steps">
    <li><b>Escolha a joia</b><span>Navegue pelo catálogo e anote o código da peça, por exemplo JP01.</span></li>
    <li><b>Mande uma mensagem</b><span>Envie o código no direct do @spherejoias.</span></li>
    <li><b>Receba os detalhes</b><span>Respondemos com preço, disponibilidade e prazo de entrega.</span></li>
  </ol>
  <p class="center"><a class="btn" href="{DM}" target="_blank" rel="noopener">Falar no Instagram</a></p>
</div></section>
'''
urls.append(page('index.html', 'SPHERE Joias · Joias de bem-estar', 'SPHERE Joias: japamalas de pedras naturais, difusores pessoais para aromaterapia, chamadores de anjo, pulseiras de pedras e joias de prata.', home, ''))

# ---------- CATÁLOGO ----------
chips = '<button class="chip" aria-pressed="true" data-f="">Todas</button>' + ''.join(f'<button class="chip" aria-pressed="false" data-f="{c["id"]}">{e(c["name"])}</button>' for c in C)
cat_body = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Catálogo</p>
  <h1>Catálogo 2026</h1>
  <p class="lead">{len(PRODUCTS)} joias em {len(C)} coleções. Preços sob consulta: envie o código da peça no Instagram.</p>
  <div class="filters"><label class="search"><span class="sr">Buscar</span><input type="search" id="q" placeholder="Buscar por nome, pedra ou código"></label><div class="chips" role="group" aria-label="Filtrar por coleção">{chips}</div></div>
</div></section>
<section class="band tight"><div class="wrap">
  <div class="grid" id="all">{''.join(card(p, '../') for p in PRODUCTS)}</div>
  <p class="empty" id="empty" hidden>Nenhuma joia encontrada. Tente outra palavra.</p>
</div></section>'''
urls.append(page('catalogo/index.html', 'Catálogo', f'Catálogo SPHERE Joias 2026: {len(PRODUCTS)} joias de bem-estar em {len(C)} coleções.', cat_body, 'catalogo/'))

for ci, c in enumerate(C):
    r = '../../'
    items = [p for p in PRODUCTS if p['cat'] is c]
    gs = [g for g in GUIDES if g['cat'] is c]
    other = ''.join(f'<a href="../{x["id"]}/"{" aria-current=page" if x is c else ""}>{e(x["name"])}</a>' for x in C)
    body = f'''
<section class="band phead coll"><div class="wrap">
  <div><p class="crumbs"><a href="{r}">Início</a> / <a href="../">Catálogo</a> / {e(c["name"])}</p>
  <h1>{e(c["name"])}</h1><p class="lead">{e(c["intro"])}</p><p class="count">{len(items)} {"peças" if len(items) > 1 else "peça"}</p></div>
  <div class="cimg">{img(r, c["img"], c["name"], lazy=False)}</div>
</div></section>
<nav class="subnav" aria-label="Coleções"><div class="wrap">{other}</div></nav>
<section class="band tight"><div class="wrap"><div class="grid">{''.join(card(p, r) for p in items)}</div></div></section>
{''.join(guide_block(g, r, i % 2 == 1, False) for i, g in enumerate(gs))}'''
    urls.append(page(f'catalogo/{c["id"]}/index.html', c['name'], c['intro'], body, 'catalogo/', og_img=f'img/{c["img"]}.jpg'))

# ---------- PRODUTOS ----------
for p in PRODUCTS:
    r = '../../'
    c = p['cat']
    sib = [x for x in PRODUCTS if x['cat'] is c and x is not p]
    rel = sib[:4] if len(sib) >= 3 else sib + [x for x in PRODUCTS if x['cat'] is not c and x['ci'] in (p['ci'] - 1, p['ci'] + 1)][:4 - len(sib)]
    gs = [g for g in GUIDES if g['cat'] is c]
    gs = [g for g in gs if p['ref'] in g['lbl']] or gs
    thumbs = ''.join(f'<button type="button" aria-pressed="{"true" if i == 0 else "false"}" data-src="{r}img/{x}.jpg" aria-label="Foto {i+1}">{img(r, x, "")}</button>' for i, x in enumerate(p['imgs'])) if len(p['imgs']) > 1 else ''
    guide = ''.join(f'<a class="glink" href="{r}guia/#{g["id"]}"><b>{e(g["kick"])}</b>{e(g["t"])} →</a>' for g in gs)
    ld = {"@context": "https://schema.org", "@type": "Product", "name": p['name'], "sku": p['ref'], "description": p['desc'], "material": p['mat'],
          "image": [f'{BASE}img/{x}.jpg' for x in p['imgs']], "brand": {"@type": "Brand", "name": "SPHERE Joias"}, "category": c['name']}
    body = f'''
<section class="band prod"><div class="wrap">
  <p class="crumbs"><a href="{r}">Início</a> / <a href="{r}catalogo/">Catálogo</a> / <a href="{r}catalogo/{c["id"]}/">{e(c["name"])}</a> / {e(p["name"])}</p>
  <div class="pgrid">
    <div class="gallery"><div class="gmain">{img(r, p["imgs"][0], p["name"], lazy=False)}</div><div class="gthumbs">{thumbs}</div></div>
    <div class="pinfo">
      <span class="ref">{p["ref"]}</span>
      <h1>{e(p["name"])}</h1>
      <p class="pdesc">{e(p["desc"])}</p>
      <dl><dt>Coleção</dt><dd><a href="{r}catalogo/{c["id"]}/">{e(c["name"])}</a></dd><dt>Material</dt><dd>{e(p["mat"])}</dd><dt>Preço</dt><dd>Sob consulta</dd></dl>
      <a class="btn wide" href="{DM}" target="_blank" rel="noopener">Pedir no Instagram</a>
      <button type="button" class="btn ghost wide copy" data-copy="Olá! Tenho interesse na joia {p["ref"]} - {e(p["name"])}.">Copiar mensagem com o código</button>
      <p class="hint">Envie o código <b>{p["ref"]}</b> no direct do @spherejoias e receba preço, disponibilidade e prazo de entrega.</p>
      <p class="cintro">{e(c["intro"])}</p>
      {guide}
    </div>
  </div>
</div></section>
<section class="band soft"><div class="wrap"><div class="shead"><h2>Você também pode gostar</h2></div><div class="grid">{''.join(card(x, r) for x in rel)}</div></div></section>'''
    urls.append(page(f'joia/{p["slug"]}/index.html', f'{p["name"]} ({p["ref"]})', f'{p["name"]}: {p["desc"]}', body, 'catalogo/',
                     og_img=f'img/{p["imgs"][0]}.jpg', extra_head=f'\n<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'))

# ---------- GUIA ----------
r = '../'
toc = ''.join(f'<a href="#{g["id"]}">{e(g["t"])}</a>' for g in GUIDES)
gbody = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Guia de uso</p>
  <h1>Guia de uso e cuidados</h1>
  <p class="lead">Rituais, combinações e cuidados para aproveitar cada peça por muito mais tempo.</p>
  <div class="gtoc">{toc}</div>
</div></section>
{''.join(guide_block(g, r, i % 2 == 1) for i, g in enumerate(GUIDES))}'''
urls.append(page('guia/index.html', 'Guia de uso e cuidados', 'Como usar japamalas, difusores pessoais, relicários e pulseiras, e como cuidar das suas joias.', gbody, 'guia/'))

# ---------- SOBRE ----------
sobre = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Sobre</p>
  <h1>Sobre a SPHERE</h1>
  <p class="lead">A SPHERE Joias nasceu da ideia de que uma joia pode ser mais do que um enfeite: pode ser um lembrete diário de cuidado, intenção e afeto.</p>
</div></section>
<section class="band"><div class="wrap about">
  <div class="apics">{img(r, "b81", "Japamala de amazonita com tassel")}{img(r, "b52", "Colar difusor dourado")}{img(r, "b62", "Colar de prata")}</div>
  <div class="atxt">
    <h2>Joias de bem-estar</h2>
    <p>Reunimos peças que conversam com pequenos rituais do dia a dia: o japamala que acompanha a meditação, o difusor pessoal que leva o aroma preferido para perto, o chamador de anjo que embala com um som suave, o relicário que troca de pedra conforme a intenção do dia.</p>
    <p>Trabalhamos com pedras naturais, prata e metais dourados. Como cada pedra é única, as cores e os desenhos variam de uma peça para outra, e é isso que torna cada joia especial.</p>
    <h2>O que acreditamos</h2>
    <ul class="vals">
      <li><b>Intenção</b><span>Cada coleção tem um propósito: respirar, perfumar, proteger, presentear.</span></li>
      <li><b>Natureza</b><span>Pedras naturais e pedra vulcânica, com a beleza das suas variações.</span></li>
      <li><b>Afeto</b><span>Joias pensadas para presentear quem você ama, ou para cuidar de você.</span></li>
      <li><b>Atendimento próximo</b><span>Conversa direta pelo Instagram, do pedido à entrega.</span></li>
    </ul>
    <p><a class="btn" href="../catalogo/">Conheça as coleções</a></p>
  </div>
</div></section>'''
urls.append(page('sobre/index.html', 'Sobre a SPHERE', 'Conheça a SPHERE Joias, joias de bem-estar com pedras naturais, aromaterapia e prata.', sobre, 'sobre/'))

# ---------- CONTATO ----------
faq = [
    ('Quanto custam as joias?', 'Os preços são informados pelo Instagram. Envie o código da peça (por exemplo, JP01) no direct do @spherejoias.'),
    ('As pedras são todas iguais à foto?', 'As pedras são naturais, então cor e desenho variam de uma peça para outra. Se quiser, pedimos uma foto da peça disponível.'),
    ('Como uso o difusor pessoal?', 'Pingue de 1 a 3 gotas de óleo essencial na pedra vulcânica, espere secar e feche o pingente. O passo a passo está no Guia de uso.'),
    ('Posso montar um kit de presente?', 'Sim. Fale com a gente pelo Instagram e montamos um kit com as peças que você escolher.'),
    ('Como cuido das minhas joias?', 'Guarde cada peça separada, aplique perfume e cremes antes de colocar a joia e limpe com flanela seca. Veja mais no Guia de uso.'),
]
contato = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Como comprar</p>
  <h1>Como comprar</h1>
  <p class="lead">Atendimento direto e pessoal pelo Instagram @spherejoias.</p>
</div></section>
<section class="band tight"><div class="wrap">
  <ol class="steps">
    <li><b>Escolha a joia</b><span>Navegue pelo <a href="../catalogo/">catálogo</a> e anote o código da peça, por exemplo JP01.</span></li>
    <li><b>Mande uma mensagem</b><span>Envie o código no direct do @spherejoias. Na página de cada joia há um botão que copia a mensagem pronta.</span></li>
    <li><b>Receba os detalhes</b><span>Respondemos com preço, disponibilidade e prazo de entrega.</span></li>
  </ol>
  <div class="cta-box"><div><h2>Fale com a gente</h2><p>Tire dúvidas, peça fotos de uma peça ou monte um presente.</p></div><a class="btn" href="{DM}" target="_blank" rel="noopener">Mensagem no Instagram</a></div>
</div></section>
<section class="band soft"><div class="wrap narrow">
  <h2>Perguntas frequentes</h2>
  {''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in faq)}
</div></section>'''
urls.append(page('contato/index.html', 'Como comprar', 'Como comprar uma joia SPHERE: escolha a peça, envie o código no Instagram e receba preço e prazo.', contato, 'contato/'))

# ---------- 404 ----------
nf = f'''<section class="band phead"><div class="wrap"><h1>Página não encontrada</h1><p class="lead">O endereço pode ter mudado. Que tal ver o catálogo?</p><p><a class="btn" href="{BASE}catalogo/">Ver o catálogo</a> <a class="btn ghost" href="{BASE}">Ir para o início</a></p></div></section>'''
page('404.html', 'Página não encontrada', 'Página não encontrada.', nf)
# 404 is served at any depth: make its links absolute
s = open(os.path.join(OUT, '404.html'), encoding='utf8').read()
for a in ('href="assets/', 'src="assets/', 'href="favicon', 'src="img/', 'href="catalogo/', 'href="guia/', 'href="sobre/', 'href="contato/'):
    s = s.replace(a, a.replace('"', '"' + BASE, 1))
s = s.replace('href="./"', f'href="{BASE}"').replace('<a href="">', f'<a href="{BASE}">')
open(os.path.join(OUT, '404.html'), 'w', encoding='utf8').write(s)

open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{u}</loc></url>\n' for u in urls) + '</urlset>\n')
open(os.path.join(OUT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n')
print(len(urls), 'páginas')
