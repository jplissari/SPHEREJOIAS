#!/usr/bin/env python3
"""Gera o site da SPHERE Joias (páginas estáticas) a partir de data.json."""
import json, os, sys, html, shutil

DATA = json.load(open(sys.argv[1], encoding='utf8'))
OUT = sys.argv[2]
BASE = sys.argv[3] if len(sys.argv) > 3 else 'https://spherejoias.com.br/'
C, U = DATA['C'], DATA['U']
IG = 'https://www.instagram.com/spherejoias/'
EMAIL = 'contato@spherejoias.com.br'
DM = 'https://ig.me/m/spherejoias'
from urllib.parse import quote
WA_NUM = '5511914936106'
WA_SHOW = '(11) 91493-6106'
def wa(text='Olá! Vim pelo site da SPHERE Joias.'):
    return f'https://wa.me/{WA_NUM}?text={quote(text)}'
WA = wa()
# Medição: Google Analytics 4 (ga) e, quando houver, Google Ads (id AW-... e rótulos das conversões)
GA_ID = 'G-P8VT9YV1HW'
# Pinterest: código da meta tag p:domain_verify (reivindicar o site) e endereço do perfil, quando houver
PINTEREST_VERIFY = '8eb123c1425f2aa7bd92bcb68fbd5d51'
PINTEREST = 'https://br.pinterest.com/spherejoias/'
# YouTube: canal @spherejoias (ID UCJXjOrt6HoGDLq6XKZibdVg). Vazio = some dos ícones e do sameAs.
YOUTUBE = 'https://www.youtube.com/@spherejoias'
# Área de vendedores (Firebase: login + Firestore). Vazio = página mostra "em configuração".
# Lista de clientes (app da Web do Apps Script na planilha; veja _fonte/vendedores/clientes.gs)
CLIENTES_URL = 'https://script.google.com/macros/s/AKfycbyvHrvJcsgzUXBvhHrICj_qFSwSCAIvL_RVnMKBX9Habof8uO2eKTE4zbCkioIZeRGD/exec'
FIREBASE = {'apiKey': 'AIzaSyD1NXrxSEyFNpcihy1uZ2NpYU_-T5t6ZvY', 'authDomain': 'sphere-joias-vendedores.firebaseapp.com', 'projectId': 'sphere-joias-vendedores', 'appId': '1:840455687960:web:ade596f874a4bbc1cd986d'}
# Preços: _fonte/precos.json (copiados da planilha; joia sem preço continua "sob consulta" e fica fora do feed). PRECOS_PUBLICOS = True mostra o preço nas páginas das joias,
# põe a oferta no JSON-LD e gera o feed do Google Merchant Center (feed/google.xml). False = "sob consulta" e sem feed.
PRECOS_PUBLICOS = True
# Loja: carrinho, pagamento pelo PagBank (Mercado Pago opcional, desligado) e página "Meu pedido" (backend: _fonte/vendedores/loja.gs, no mesmo
# app da Web do CLIENTES_URL). Precisa de PRECOS_PUBLICOS = True. False = site segue só com orçamento pelo WhatsApp.
CARRINHO = False
if os.environ.get('SPHERE_PREVIA_LOJA'):  # prévia local da loja: SPHERE_PREVIA_LOJA=1
    PRECOS_PUBLICOS = CARRINHO = True
assert not CARRINHO or PRECOS_PUBLICOS, 'CARRINHO precisa de PRECOS_PUBLICOS = True'
ADS = {'id': '', 'whatsapp': '', 'orcamento': '', 'instagram': ''}
# Ícones das redes sociais (cabeçalho e rodapé)
SOCIAL_SVG = {
    'ig': '<path fill="currentColor" d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1.1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.7a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2zm0 8.4a3.3 3.3 0 1 1 0-6.6 3.3 3.3 0 0 1 0 6.6zm5.3-9.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/>',
    'pin': '<path fill="currentColor" d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.9 0 1.3.6 1.3 1.4 0 .9-.5 2.1-.8 3.3-.2 1 .5 1.8 1.5 1.8 1.8 0 3.1-1.9 3.1-4.6 0-2.4-1.7-4.1-4.2-4.1-2.9 0-4.5 2.1-4.5 4.4 0 .9.3 1.8.8 2.3.1.1.1.2.1.3l-.3 1.2c0 .2-.2.2-.4.1-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.3 6.5-5.4 6.5-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2.9-.9 2.1-1.3 2.8A10 10 0 1 0 12 2z"/>',
    'yt': '<path fill="currentColor" d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8C2 8.7 2 12 2 12s0 3.3.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.7 19 12 19 12 19s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.5.4-4.8.4-4.8s0-3.3-.4-4.8zM10 15V9l5.2 3L10 15z"/>',
}
def social_links(cls):
    redes = [(IG, 'Instagram da SPHERE Joias', 'ig'), (PINTEREST, 'Pinterest da SPHERE Joias', 'pin'), (YOUTUBE, 'YouTube da SPHERE Joias', 'yt')]
    return f'<span class="{cls}">' + ''.join(f'<a href="{u}" target="_blank" rel="noopener" aria-label="{t}" title="{t}"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20">{SOCIAL_SVG[k]}</svg></a>' for u, t, k in redes if u) + '</span>'
def ads_head():
    first = GA_ID or ADS['id']
    if not first:
        return ''
    cfg = json.dumps(ADS)
    conf = ''.join(f'gtag("config","{x}");' for x in (GA_ID, ADS['id']) if x)
    return (f'\n<script async src="https://www.googletagmanager.com/gtag/js?id={first}"></script>'
            f'\n<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag("js",new Date());{conf}window.SPHERE_ADS={cfg};</script>')
WA_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true" width="20" height="20"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.7c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7zm5.9-8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.7 5.8 5.1 2.2.9 3 1 4.1.8.7-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg>'
e = lambda s: html.escape(str(s), quote=True)

PRODUCTS = []
for ci, c in enumerate(C):
    for it in c['items']:
        ref, name, imgs, desc, mat = it
        PRODUCTS.append(dict(ref=ref, slug=ref.lower(), name=name, imgs=imgs, desc=desc, mat=mat, cat=c, ci=ci))
_PF = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'precos.json')
PRECOS = json.load(open(_PF, encoding='utf8'))['itens'] if os.path.exists(_PF) else {}
for p in PRODUCTS:
    x = PRECOS.get(p['ref']) or {}
    if PRECOS_PUBLICOS and x.get('preco'):
        p['price'] = float(x['preco'])
        p['stock'] = x.get('estoque')
def brl(v):
    return 'R$ ' + f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
SOLDOUT = '<span class="soldout" aria-hidden="true">Esgotado</span>'  # carimbo sobre a foto das joias com estoque 0
def in_stock(p):
    return p.get('stock') is None or p['stock'] > 0
BYREF = {p['ref']: p for p in PRODUCTS}

ORG_ID, SITE_ID = BASE + '#org', BASE + '#site'
GUIDES = []
for c in C:
    for g in ([] if c['id'] not in U else (U[c['id']] if isinstance(U[c['id']], list) else [U[c['id']]])):
        GUIDES.append(dict(g, cat=c))

# ---------- ARTIGOS (fonte) ----------
# Cada artigo é um arquivo _fonte/artigos/AAAA-MM-DD-slug.md com cabeçalho entre linhas ---.
# Só entram no site os artigos com data igual ou anterior a hoje (horário de Brasília).
import re, datetime, glob
try:
    from zoneinfo import ZoneInfo
    TODAY = datetime.datetime.now(ZoneInfo('America/Sao_Paulo')).date()
except Exception:
    TODAY = (datetime.datetime.utcnow() - datetime.timedelta(hours=3)).date()
if os.environ.get('SPHERE_HOJE'):  # prévia: SPHERE_HOJE=AAAA-MM-DD mostra artigos agendados até essa data
    TODAY = datetime.date.fromisoformat(os.environ['SPHERE_HOJE'])
ART_DIR = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'artigos')
ARTICLES = []
for fp in sorted(glob.glob(os.path.join(ART_DIR, '*.md'))):
    raw = open(fp, encoding='utf8').read()
    m = re.match(r'^---\s*\n(.*?)\n---\s*\n(.*)$', raw, re.S)
    if not m:
        continue
    meta = {}
    for line in m.group(1).splitlines():
        if ':' in line:
            k, v = line.split(':', 1)
            meta[k.strip()] = v.strip()
    d = datetime.date.fromisoformat(meta['data'])
    if d > TODAY or meta.get('rascunho', '').lower() in ('sim', 'true'):
        continue
    slug = re.sub(r'^\d{4}-\d{2}-\d{2}-', '', os.path.basename(fp)[:-3])
    refs = [x.strip().upper() for x in meta.get('joias', '').split(',') if x.strip().upper() in BYREF]
    ARTICLES.append(dict(slug=slug, t=meta['titulo'], desc=meta['descricao'], date=d, capa=meta.get('capa') or BYREF[refs[0]]['imgs'][0],
                         cat=meta.get('categoria', 'Bem-estar'), tags=[x.strip() for x in meta.get('tags', '').split(',') if x.strip()],
                         refs=refs, md=m.group(2).strip()))
ARTICLES.sort(key=lambda a: a['date'], reverse=True)
MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
def data_br(d):
    return f'{d.day} de {MESES[d.month - 1]} de {d.year}'

NAV = [('', 'Início'), ('catalogo/', 'Catálogo'), ('guia/', 'Guia de uso'), ('artigos/', 'Artigos'), ('sobre/', 'Sobre'), ('orcamento/', 'Carrinho'), ('contato/', 'Como comprar')]

def page(path, title, desc, body, active=None, og_img='og.jpg', extra_head='', ld=None, crumbs=None, og_type='website', robots='index,follow,max-image-preview:large,max-snippet:-1'):
    depth = path.count('/')
    r = '../' * depth
    url = BASE + (path[:-len('index.html')] if path.endswith('index.html') else path)
    nav = ''.join(f'<a href="{r}{h}"{" aria-current=page" if h == active else ""}>{t}</a>' for h, t in NAV)
    fnav = ''.join(f'<a href="{r}{h}">{t}</a>' for h, t in NAV)
    full_title = title if 'SPHERE' in title else f'{title} · SPHERE Joias'
    graph = list(ld or [])
    if crumbs:
        graph.append({'@type': 'BreadcrumbList', '@id': url + '#breadcrumb', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': BASE + h} for i, (n, h) in enumerate([('Início', '')] + crumbs)]})
    if path != '404.html':
        graph.append({'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': full_title, 'description': desc, 'inLanguage': 'pt-BR',
                      'isPartOf': {'@id': SITE_ID}, 'publisher': {'@id': ORG_ID}, 'primaryImageOfPage': BASE + og_img,
                      **({'breadcrumb': {'@id': url + '#breadcrumb'}} if crumbs else {})})
    ldtag = f'\n<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)}</script>' if graph else ''
    doc = f'''<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(full_title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="robots" content="{robots}">
<meta property="og:type" content="{og_type}"><meta property="og:site_name" content="SPHERE Joias"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="{e(full_title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{BASE}{og_img}"><meta property="og:url" content="{url}">
<meta property="og:image:alt" content="{e(title)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(full_title)}"><meta name="twitter:description" content="{e(desc)}"><meta name="twitter:image" content="{BASE}{og_img}">
<link rel="alternate" type="text/plain" title="Resumo para IAs (llms.txt)" href="{BASE}llms.txt">
<link rel="alternate" type="application/rss+xml" title="Artigos SPHERE Joias" href="{BASE}artigos/feed.xml">
<link rel="alternate" type="application/rss+xml" title="Joias SPHERE (RSS)" href="{BASE}feed/joias.xml">{f'<meta name="p:domain_verify" content="{PINTEREST_VERIFY}">' if PINTEREST_VERIFY else ''}
<meta name="theme-color" content="#18cbcf">
<link rel="icon" type="image/png" href="{r}favicon.png"><link rel="apple-touch-icon" href="{r}favicon.png">
<link rel="preload" href="{r}assets/fonts/jost.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="{r}assets/fonts/marcellus.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{r}assets/site.css">{ads_head()}{extra_head}{ldtag}
</head><body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="top"><div class="bar">
  <a class="brand" href="{r or './'}"><img src="{r}img/logo-dark.png" alt="" width="40" height="40"><span>SPHERE <small>Joias</small></span></a>{f'<a class="cartlink" href="{r}carrinho/" aria-label="Carrinho de compras"><svg viewBox="0 0 24 24" aria-hidden="true" width="24" height="24"><path fill="currentColor" d="M7 4V3a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v1h3a1 1 0 0 1 1 1.1l-1.4 14A2 2 0 0 1 17.6 21H6.4a2 2 0 0 1-2-1.9L3 5.1A1 1 0 0 1 4 4h3zm2 0h6V4H9zm-4 2 1.3 13h11.4L19 6h-2v2h-2V6H9v2H7V6H5z"/></svg><span class="cartn" hidden>0</span></a>' if CARRINHO else ''}
  <button class="menu" aria-expanded="false" aria-controls="mainnav" aria-label="Abrir menu"><span></span><span></span><span></span></button>
  <nav id="mainnav" aria-label="Principal">{nav}{social_links('social')}<a class="pill wa" href="{WA}" target="_blank" rel="noopener">{WA_ICON}WhatsApp</a></nav>
</div></header>
<main id="conteudo">
{body}
</main>
<footer class="foot"><div class="wrap">
  <div class="fbrand"><img src="{r}img/logo-light.png" alt="" width="72" height="72"><div><b>SPHERE Joias</b><span>Joias de bem-estar</span></div></div>
  <div class="fcol"><b>Coleções</b>{''.join(f'<a href="{r}catalogo/{c["id"]}/">{e(c["name"])}</a>' for c in C)}</div>
  <div class="fcol"><b>Site</b>{fnav}</div>
  <div class="fcol"><b>Fale com a gente</b><a href="{WA}" target="_blank" rel="noopener">WhatsApp</a><a href="{DM}" target="_blank" rel="noopener">Mensagem no Instagram</a><a href="{IG}" target="_blank" rel="noopener">@spherejoias</a>{f'<a href="{PINTEREST}" target="_blank" rel="noopener">Pinterest</a>' if PINTEREST else ''}{f'<a href="{YOUTUBE}" target="_blank" rel="noopener" aria-label="YouTube da SPHERE Joias">YouTube</a>' if YOUTUBE else ''}<a href="mailto:{EMAIL}">{EMAIL}</a>{social_links('social fsocial')}</div>
  <p class="note">{('Preços em reais. Pagamento pelo PagBank (Pix, cartão ou boleto), frete calculado pelo CEP no carrinho.' if CARRINHO else 'Preços em reais, frete a combinar. Peças sem preço: sob consulta.') if PRECOS_PUBLICOS else 'Preços sob consulta.'} As cores das pedras naturais variam de uma peça para outra, e cada joia é única. Os significados das pedras e dos óleos citados são associações tradicionais, não promessas terapêuticas. © 2026 SPHERE Joias. <a href="{r}trocas/">Trocas e devoluções</a> · {f'<a href="{r}termos/">Termos de compra</a> · <a href="{r}pedido/">Meu pedido</a> · ' if CARRINHO else ''}<a href="{r}privacidade/">Privacidade e descadastro</a></p>
</div></footer>
<script>window.SPHERE_CLI={json.dumps(CLIENTES_URL)};</script>
<a class="vendfloat" href="{r}vendedores/" rel="nofollow" aria-label="Área de vendedores" title="Área de vendedores"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3H9zm3 4a1.5 1.5 0 0 1 .8 2.8V18h-1.6v-1.2A1.5 1.5 0 0 1 12 14z"/></svg></a>
<script src="{r}assets/site.js" defer></script>{f'<script src="{r}assets/loja.js" defer></script>' if CARRINHO else ''}
</body></html>
'''
    dest = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(dest) or OUT, exist_ok=True)
    open(dest, 'w', encoding='utf8').write(doc)
    return url

try:
    from PIL import Image
except ImportError:
    Image = None
_ISZ = {}
def _imginfo(name):
    # tamanho da foto + versão pequena (img/s/, 480 px) para celular; criada sozinha quando entra foto nova
    if name in _ISZ:
        return _ISZ[name]
    src, res = os.path.join(OUT, 'img', name + '.jpg'), None
    if Image and os.path.exists(src):
        with Image.open(src) as im:
            w, h = im.size
            res = (w, h, w > 560)
            if res[2]:
                dst = os.path.join(OUT, 'img', 's', name + '.jpg')
                if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
                    os.makedirs(os.path.dirname(dst), exist_ok=True)
                    im.convert('RGB').resize((480, round(h * 480 / w)), Image.LANCZOS).save(dst, quality=80, optimize=True, progressive=True)
    _ISZ[name] = res
    return res

def img(r, name, alt, cls='', lazy=True, sizes=None):
    info = _imginfo(name)
    sizes = sizes or ('(max-width: 700px) 50vw, 340px' if lazy else '(max-width: 700px) 100vw, 50vw')
    wh = f' width="{info[0]}" height="{info[1]}"' if info else ''
    ss = f' srcset="{r}img/s/{name}.jpg 480w, {r}img/{name}.jpg {info[0]}w" sizes="{sizes}"' if info and info[2] else ''
    return f'<img src="{r}img/{name}.jpg"{ss}{wh} alt="{e(alt)}"{f" class={cls}" if cls else ""}{" loading=lazy decoding=async" if lazy else " fetchpriority=high"}>'

def card(p, r, lazy=True):
    c = p['cat']
    return (f'<a class="card{"" if in_stock(p) else " out"}" href="{r}joia/{p["slug"]}/" data-cat="{c["id"]}" data-q="{e((p["ref"]+" "+p["name"]+" "+p["mat"]+" "+p["desc"]+" "+c["name"]).lower())}">'
            f'<span class="ph">{img(r, p["imgs"][0], p["name"], lazy=lazy)}{img(r, p["imgs"][1], "", "alt", True) if len(p["imgs"]) > 1 else ""}<span class="ref">{p["ref"]}</span>{SOLDOUT if not in_stock(p) else ""}</span>'
            f'<span class="ct">{e(c["name"])}</span><h3>{e(p["name"])}</h3><span class="mat">{e(p["mat"])}</span></a>')

def cat_articles(c):
    refs = {x['ref'] for x in PRODUCTS if x['cat'] is c}
    hits = [(sum(x in refs for x in a['refs']), a) for a in ARTICLES if a['refs']]
    hits = [(n, a) for n, a in hits if n >= 2 or a['refs'][0] in refs]
    return [a for n, a in sorted(hits, key=lambda h: -h[0])]

def guide_block(g, r, flip=False, link_cat=True):
    arts = cat_articles(g['cat'])[:1]
    pics = ''.join(f'<div class="pic">{img(r, i, g["lbl"])}</div>' for i in g['img'])
    steps = ''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in g['s'])
    more = f'<a class="link" href="{r}catalogo/{g["cat"]["id"]}/">Ver {e(g["cat"]["name"])} →</a>' if link_cat else ''
    return (f'<section class="band use{" flip" if flip else ""}" id="{g["id"]}"><div class="wrap">'
            f'<div class="pics{" duo" if len(g["img"]) > 1 else ""}">{pics}<span class="lbl">{e(g["lbl"])}</span></div>'
            f'<div><p class="kick">{e(g["kick"])}</p><h2>{e(g["t"])}</h2><p class="lead">{e(g["lead"])}</p><ol>{steps}</ol>'
            f'<p class="small">{e(g["small"])}</p>{more}'
            + ''.join(f' <a class="link" href="{r}artigos/{a["slug"]}/">Leia o artigo: {e(a["t"])} →</a>' for a in arts)
            + '</div></div></section>')

# títulos de busca das coleções (o H1 continua o nome da coleção)
SEO_T = {'japamalas': 'Japamalas de pedras naturais', 'difusor': 'Colares difusores para aromaterapia',
         'prata': 'Chamadores de anjo de prata (bola de harmonia)', 'colares-prata': 'Colares de prata delicados',
         'relicario': 'Relicário de pedras naturais', 'dourados': 'Pingentes dourados, chakras e signos',
         'pulseiras': 'Pulseiras de pedras naturais', 'pulseiras-prata': 'Pulseiras e braceletes de prata',
         'brincos': 'Brincos com pedras naturais'}

urls = []
r0 = ''
# ---------- OFERTA DA HORA ----------
def oferta_block():
    fp = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'ofertas.json')
    if not os.path.exists(fp):
        return ''
    O = json.load(open(fp, encoding='utf8'))
    lst = []
    for o in O['ofertas']:
        p = BYREF.get(o.get('ref') or '')
        nome = o.get('nome') or (p['name'] if p else '')
        link = o.get('link') or (f'joia/{p["ref"].lower()}/' if p else 'catalogo/')
        msg = f'Olá! Vi a oferta da hora no site: {o["oferta"]} – {nome}' + (f' ({p["ref"]})' if p else '') + '. Ainda está valendo?'
        lst.append({'n': nome, 'o': o['oferta'], 't': o['texto'], 'i': f'img/ofertas/{o["img"]}.jpg', 'p': o.get('post') or '', 'l': link, 'r': p['ref'] if p else '', 'w': 'orcamento/' + (f'?add={p["ref"]}' if p else '')})
    data = json.dumps({'fim': O['fim'], 'of': lst}, ensure_ascii=False)
    return f'''
<section class="band tight oferta-band" id="oferta" hidden><div class="wrap">
  <div class="oferta">
    <a class="ofpic" href=""><img src="" alt="" width="540" height="675"><span class="ighint">Ver no Instagram</span></a>
    <div class="oftxt">
      <p class="eyebrow">{e(O["titulo"])}</p>
      <h2 class="ofo"></h2>
      <p class="ofn"><a href=""></a></p>
      <p class="oft"></p>
      <p class="ofurg">⏳ Esta oferta muda em <b class="ofcd">--:--</b></p>
      <div class="ctas"><a class="btn big ofw" href="">Quero esta oferta</a><a class="btn ghost ofp" href="" target="_blank" rel="noopener" hidden>Ver o post</a></div>
      <p class="ofcod">Clique em <b>Quero esta oferta</b> antes que ela mude: a oferta fica garantida no seu carrinho, com <b>envio com preço especial</b>.</p>
      <p class="ofprazo">🚚 {e(O.get("prazo",""))}</p>
      <p class="ofclock">A cada hora, uma oferta nova</p>
      <div class="ofdots" aria-hidden="true"></div>
      <form class="news" data-origem="Oferta da hora" novalidate>
        <p class="ntit">📩 <b>Receba as próximas ofertas</b> antes de todo mundo</p>
        <div class="nrow"><label class="sr" for="news-of">Seu WhatsApp ou e-mail</label><input id="news-of" name="contato" placeholder="Seu WhatsApp ou e-mail" autocomplete="email" inputmode="email"><input name="site" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true"><button class="btn" type="submit">Quero receber</button></div>
        <p class="nmsg" role="status" hidden></p>
        <p class="nlgpd">Ao enviar, você aceita receber ofertas da SPHERE Joias por WhatsApp ou e-mail. Dá para sair quando quiser, respondendo SAIR ou na página de <a href="privacidade/">privacidade</a>.</p>
      </form>
    </div>
  </div>
</div></section>
<script>window.SPHERE_OFERTAS={data};</script>'''

# ---------- ARTIGOS (funções) ----------
def md_inline(t, r):
    t = e(t)
    def link(m):
        txt, href = m.group(1), html.unescape(m.group(2))
        if href.startswith('joia:'):
            href = f'{r}joia/{href[5:].strip().lower()}/'
        elif href.startswith('colecao:'):
            href = f'{r}catalogo/{href[8:].strip()}/'
        elif href.startswith('guia:'):
            href = f'{r}guia/#{href[5:].strip()}'
        elif href.startswith('/'):
            href = r + href[1:]
        ext = href.startswith('http') and not href.startswith(BASE)
        return f'<a href="{e(href)}"{" target=_blank rel=noopener" if ext else ""}>{txt}</a>'
    t = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link, t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])', r'<em>\1</em>', t)
    return t

def md_html(md, r):
    out, para, lst = [], [], None
    def flush():
        nonlocal para, lst
        if para:
            out.append('<p>' + md_inline(' '.join(para), r) + '</p>')
            para = []
        if lst:
            tag = lst[0]
            out.append(f'<{tag}>' + ''.join(f'<li>{md_inline(x, r)}</li>' for x in lst[1]) + f'</{tag}>')
            lst = None
    for line in md.splitlines():
        s = line.strip()
        m = re.match(r'^\[\[joias:\s*(.+?)\]\]$', s)
        f = re.match(r'^!\[([^\]]*)\]\(foto:([\w-]+)\)$', s)
        if f:
            # foto no meio do texto: uma linha só com ![legenda](foto:nome), nome = arquivo de img/ sem .jpg
            flush(); cap = html.unescape(f.group(1))
            out.append(f'<figure class="afoto">{img(r, f.group(2), cap, sizes="(max-width: 700px) 100vw, 680px")}'
                       + (f'<figcaption>{e(cap)}</figcaption>' if cap else '') + '</figure>')
        elif not s:
            flush()
        elif m:
            flush()
            ps = [BYREF[x.strip().upper()] for x in m.group(1).split(',') if x.strip().upper() in BYREF]
            out.append(f'<div class="grid artgrid">{"".join(card(p, r) for p in ps)}</div>')
        elif s.startswith('### '):
            flush(); out.append(f'<h3>{md_inline(s[4:], r)}</h3>')
        elif s.startswith('## '):
            flush(); t = s[3:]
            out.append(f'<h2 id="{re.sub(r"[^a-z0-9]+", "-", html.unescape(t).lower()).strip("-")[:60]}">{md_inline(t, r)}</h2>')
        elif s.startswith('> '):
            flush(); out.append(f'<blockquote>{md_inline(s[2:], r)}</blockquote>')
        elif re.match(r'^[-*] ', s) or re.match(r'^\d+\. ', s):
            tag = 'ul' if s[0] in '-*' else 'ol'
            if para:
                flush()
            if not lst or lst[0] != tag:
                flush(); lst = (tag, [])
            lst[1].append(re.sub(r'^([-*]|\d+\.) ', '', s))
        else:
            if lst:
                flush()
            para.append(s)
    flush()
    return '\n'.join(out)

def md_text(md):
    md = re.sub(r'(?m)^\s*!\[[^\]]*\]\(foto:[\w-]+\)\s*$', '', md)
    t = re.sub(r'\[\[joias:\s*(.+?)\]\]', lambda m: 'Joias: ' + ', '.join(f'{x.strip()} {BYREF[x.strip().upper()]["name"]}' for x in m.group(1).split(',') if x.strip().upper() in BYREF), md)
    def link(m):
        href = m.group(2)
        if href.startswith('joia:'):
            href = f'{BASE}joia/{href[5:].strip().lower()}/'
        elif href.startswith('colecao:'):
            href = f'{BASE}catalogo/{href[8:].strip()}/'
        elif href.startswith('guia:'):
            href = f'{BASE}guia/#{href[5:].strip()}'
        elif href.startswith('/'):
            href = BASE + href[1:]
        return f'[{m.group(1)}]({href})'
    return re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link, t)

def art_card(a, r, lazy=True):
    return (f'<a class="acard" href="{r}artigos/{a["slug"]}/"><span class="ph">{img(r, a["capa"], a["t"], lazy=lazy)}</span>'
            f'<span class="ct">{e(a["cat"])} · <time datetime="{a["date"]}">{data_br(a["date"])}</time></span><h3>{e(a["t"])}</h3><p>{e(a["desc"])}</p></a>')

def pin_image(a):
    """Imagem vertical 1000x1500 para o Pinterest (gerada uma vez, se o Pillow estiver instalado)."""
    dest = os.path.join(OUT, 'img', 'artigos', a['slug'] + '.jpg')
    if os.path.exists(dest):
        return True
    try:
        from PIL import Image, ImageDraw, ImageFont, ImageOps
    except ImportError:
        return False
    fdir = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'fontes')
    W, H, PH = 1000, 1500, 1000
    im = Image.new('RGB', (W, H), '#073c3e')
    photo = ImageOps.fit(Image.open(os.path.join(OUT, 'img', a['capa'] + '.jpg')).convert('RGB'), (W, PH), Image.LANCZOS)
    im.paste(photo, (0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, PH, W, PH + 8], fill='#18cbcf')
    title = ImageFont.truetype(os.path.join(fdir, 'Marcellus-Regular.ttf'), 76)
    small = ImageFont.truetype(os.path.join(fdir, 'Jost.ttf'), 30)
    try:
        small.set_variation_by_axes([500])
    except Exception:
        pass
    t = a['t'].split(':')[0] if len(a['t']) > 60 and ':' in a['t'] else a['t']
    words, lines = t.split(), ['']
    for w in words:
        test = (lines[-1] + ' ' + w).strip()
        if d.textlength(test, font=title) > W - 120:
            lines.append(w)
        else:
            lines[-1] = test
    lines = lines[:4]
    y = PH + 50
    d.text((60, y), a['cat'].upper(), font=small, fill='#18cbcf')
    y += 56
    for ln in lines:
        d.text((60, y), ln, font=title, fill='white')
        y += 90
    d.text((60, H - 70), 'spherejoias.com.br', font=small, fill='#bfeeee')
    logo = Image.open(os.path.join(OUT, 'img', 'logo-light.png')).convert('RGBA')
    logo.thumbnail((90, 90))
    im.paste(logo, (W - 60 - logo.width, H - 50 - logo.height), logo)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    im.save(dest, quality=86, optimize=True, progressive=True)
    return True

# ---------- HOME ----------
feat = ['CP08', 'DF01', 'JP01', 'RL02', 'CP10', 'PS16', 'DR06', 'PP02']
pillars = [
    ('japamalas', 'Meditação', 'Japamalas de pedras naturais para contar mantras, respirar com calma e levar a prática no pescoço ou no pulso.', 'b30'),
    ('difusor', 'Aromaterapia', 'Difusores pessoais com pedra vulcânica: uma gota de óleo essencial e o aroma acompanha você o dia todo.', 'b52'),
    ('prata', 'Afeto e proteção', 'Chamadores de anjo, olho grego e o Colar Sol Eu te Amo: joias para presentear com significado.', 'c10'),
]
home_arts = (('<section class="band soft"><div class="wrap"><div class="shead"><h2>Artigos</h2><p>Rituais, significados e ideias de presente. Um texto novo toda semana.</p></div><div class="agrid">'
             + ''.join(art_card(a, r0) for a in ARTICLES[:3]) + '</div><p class="center"><a class="btn ghost" href="artigos/">Ver todos os artigos</a></p></div></section>') if ARTICLES else '')
home = f'''
<section class="hero"><div class="htxt">
  <p class="eyebrow">Joias de bem-estar</p>
  <h1>Joias que cuidam<br>de quem usa</h1>
  <p class="lead">Japamalas de pedras naturais, difusores pessoais para aromaterapia e joias de prata para levar intenção e cuidado no dia a dia.</p>
  <div class="ctas"><a class="btn" href="catalogo/">Ver o catálogo</a><a class="btn ghost" href="{WA}" target="_blank" rel="noopener">Pedir pelo WhatsApp</a></div>
  <p class="meta"><span>{len(PRODUCTS)} joias</span><span>{len(C)} coleções</span><a href="{IG}" target="_blank" rel="noopener">@spherejoias</a></p>
</div><div class="hpic">
  <div class="hmain">{img(r0, "b37", "Modelo usando colar difusor dourado com pedra vulcânica", lazy=False)}</div>
  <div class="hstrip">{img(r0, "b30", "Japamala de amazonita", lazy=False)}{img(r0, "b20", "Mix de pulseiras de pedras naturais")}{img(r0, "b65", "Modelo usando colar relicário com olho de tigre")}</div>
</div></section>
{oferta_block()}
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
{home_arts}

<section class="band"><div class="wrap">
  <div class="shead"><h2>Como comprar</h2><p>Atendimento direto e pessoal, pelo WhatsApp ou pelo Instagram.</p></div>
  <ol class="steps">
    <li><b>Escolha a joia</b><span>Navegue pelo catálogo e anote o código da peça, por exemplo JP01.</span></li>
    <li><b>Mande uma mensagem</b><span>Envie o código pelo WhatsApp ou no direct do @spherejoias.</span></li>
    <li><b>Receba os detalhes</b><span>Respondemos com preço, disponibilidade e prazo de entrega.</span></li>
  </ol>
  <p class="center"><a class="btn wab" href="{WA}" target="_blank" rel="noopener">{WA_ICON}Falar no WhatsApp</a> <a class="btn ghost" href="{DM}" target="_blank" rel="noopener">Falar no Instagram</a></p>
</div></section>
'''
ORG = {'@type': ['Organization', 'OnlineStore'], '@id': ORG_ID, 'name': 'SPHERE Joias', 'alternateName': 'SPHERE', 'url': BASE,
       'logo': {'@type': 'ImageObject', 'url': BASE + 'img/logo-dark.png'}, 'image': BASE + 'og.jpg', 'slogan': 'Joias de bem-estar',
       'description': 'Marca brasileira de joias de bem-estar: japamalas de pedras naturais, difusores pessoais para aromaterapia, chamadores de anjo, relicários, pulseiras de pedras naturais e joias de prata e douradas. Vendas pelo WhatsApp e pelo Instagram, com envio para todo o Brasil.',
       'sameAs': [IG] + ([PINTEREST] if PINTEREST else []) + ([YOUTUBE] if YOUTUBE else []), 'areaServed': {'@type': 'Country', 'name': 'Brasil'},
       'email': EMAIL, 'contactPoint': [{'@type': 'ContactPoint', 'contactType': 'customer service', 'email': EMAIL, 'url': WA, 'availableLanguage': 'Portuguese', 'areaServed': 'BR'},
                        {'@type': 'ContactPoint', 'contactType': 'sales', 'url': DM, 'availableLanguage': 'Portuguese', 'areaServed': 'BR'}],
       'knowsAbout': ['japamala', 'aromaterapia', 'difusor pessoal', 'chamador de anjo', 'pedras naturais', 'joias de prata', 'relicário', 'olho grego'],
       'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Catálogo SPHERE Joias', 'url': BASE + 'catalogo/',
                           'itemListElement': [{'@type': 'OfferCatalog', 'name': c['name'], 'url': f'{BASE}catalogo/{c["id"]}/'} for c in C]}}
SITE = {'@type': 'WebSite', '@id': SITE_ID, 'url': BASE, 'name': 'SPHERE Joias', 'inLanguage': 'pt-BR', 'publisher': {'@id': ORG_ID},
        'potentialAction': {'@type': 'SearchAction', 'target': {'@type': 'EntryPoint', 'urlTemplate': BASE + 'catalogo/?q={search_term_string}'}, 'query-input': 'required name=search_term_string'}}
urls.append(page('index.html', 'Japamalas, difusores e joias de prata · SPHERE Joias', 'SPHERE Joias: japamalas de pedras naturais, difusores pessoais para aromaterapia, chamadores de anjo, pulseiras de pedras e joias de prata.', home, '', ld=[ORG, SITE]))

# ---------- CATÁLOGO ----------
chips = '<button class="chip" aria-pressed="true" data-f="">Todas</button>' + ''.join(f'<button class="chip" aria-pressed="false" data-f="{c["id"]}">{e(c["name"])}</button>' for c in C)
cat_body = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Catálogo</p>
  <h1>Catálogo 2026</h1>
  <p class="lead">{len(PRODUCTS)} joias em {len(C)} coleções. {'Veja o preço na página de cada joia e peça pelo WhatsApp.' if PRECOS_PUBLICOS else 'Preços sob consulta: envie o código da peça no Instagram.'}</p>
  <div class="filters"><label class="search"><span class="sr">Buscar</span><input type="search" id="q" placeholder="Buscar por nome, pedra ou código"></label><div class="chips" role="group" aria-label="Filtrar por coleção">{chips}</div></div>
</div></section>
<section class="band tight"><div class="wrap">
  <div class="grid" id="all">{''.join(card(p, '../') for p in PRODUCTS)}</div>
  <p class="empty" id="empty" hidden>Nenhuma joia encontrada. Tente outra palavra.</p>
</div></section>'''
def item_list(name, ps):
    return {'@type': 'ItemList', 'name': name, 'numberOfItems': len(ps), 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'url': f'{BASE}joia/{x["slug"]}/', 'name': f'{x["name"]} ({x["ref"]})'} for i, x in enumerate(ps)]}
urls.append(page('catalogo/index.html', 'Catálogo', f'Catálogo SPHERE Joias 2026: {len(PRODUCTS)} joias de bem-estar em {len(C)} coleções.', cat_body, 'catalogo/',
                 crumbs=[('Catálogo', 'catalogo/')], ld=[item_list('Catálogo SPHERE Joias', PRODUCTS)]))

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
    arts = cat_articles(c)[:3]
    if arts:
        body += ('<section class="band tight"><div class="wrap"><div class="shead"><h2>Artigos sobre ' + e(c['name'].lower()) + '</h2></div><div class="glinks">'
                 + ''.join(f'<a class="glink" href="{r}artigos/{a["slug"]}/"><b>Artigo</b>{e(a["t"])} →</a>' for a in arts) + '</div></div></section>')
    urls.append(page(f'catalogo/{c["id"]}/index.html', SEO_T.get(c['id'], c['name']), c['intro'], body, 'catalogo/', og_img=f'img/{c["img"]}.jpg',
                     extra_head=f'\n<meta name="sphere:colecao" content="{c["id"]}">',
                     crumbs=[('Catálogo', 'catalogo/'), (c['name'], f'catalogo/{c["id"]}/')], ld=[item_list(c['name'], items)]))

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
    guide += ''.join(f'<a class="glink" href="{r}artigos/{a["slug"]}/"><b>Artigo</b>{e(a["t"])} →</a>' for a in [a for a in ARTICLES if p['ref'] in a['refs']][:2])
    purl = f'{BASE}joia/{p["slug"]}/'
    ld = {"@type": "Product", "@id": purl + '#product', "url": purl, "name": p['name'], "sku": p['ref'], "mpn": p['ref'], "description": p['desc'], "material": p['mat'],
          "image": [f'{BASE}img/{x}.jpg' for x in p['imgs']], "brand": {"@type": "Brand", "name": "SPHERE Joias"}, "manufacturer": {"@id": ORG_ID},
          "category": f"Joias > {c['name']}", "isRelatedTo": [{"@id": f'{BASE}joia/{x["slug"]}/#product'} for x in rel],
          "additionalProperty": [{"@type": "PropertyValue", "name": "Coleção", "value": c['name']}, {"@type": "PropertyValue", "name": "Preço", "value": "Sob consulta pelo WhatsApp ou Instagram"}]}
    if p.get('price'):
        ld['offers'] = {"@type": "Offer", "price": f"{p['price']:.2f}", "priceCurrency": "BRL", "availability": "https://schema.org/" + ("InStock" if in_stock(p) else "OutOfStock"),
                        "itemCondition": "https://schema.org/NewCondition", "url": purl, "seller": {"@id": ORG_ID}}
        ld['additionalProperty'] = ld['additionalProperty'][:1]
    body = f'''
<section class="band prod"><div class="wrap">
  <p class="crumbs"><a href="{r}">Início</a> / <a href="{r}catalogo/">Catálogo</a> / <a href="{r}catalogo/{c["id"]}/">{e(c["name"])}</a> / {e(p["name"])}</p>
  <div class="pgrid">
    <div class="gallery"><div class="gmain{"" if in_stock(p) else " out"}">{img(r, p["imgs"][0], p["name"], lazy=False)}{"" if in_stock(p) else SOLDOUT}</div><div class="gthumbs">{thumbs}</div></div>
    <div class="pinfo">
      <span class="ref">{p["ref"]}</span>
      <h1>{e(p["name"])}</h1>
      <p class="pdesc">{e(p["desc"])}</p>
      <dl><dt>Coleção</dt><dd><a href="{r}catalogo/{c["id"]}/">{e(c["name"])}</a></dd><dt>Material</dt><dd>{e(p["mat"])}</dd><dt>Preço</dt><dd>{f'<b class="price">{brl(p["price"])}</b>' + ('' if in_stock(p) else ' <small>(esgotado, consulte reposição)</small>') if p.get('price') else 'Sob consulta'}</dd></dl>
      {f'<button type="button" class="btn wide buy" data-cart="{p["ref"]}">Adicionar ao carrinho</button>' + chr(10) + '      ' if CARRINHO and p.get('price') and in_stock(p) else ''}<a class="btn wide wab" href="{e(wa(f'Olá! Tenho interesse na joia {p["ref"]} - {p["name"]}. {BASE}joia/{p["slug"]}/'))}" target="_blank" rel="noopener">{WA_ICON}Pedir pelo WhatsApp</a>
      <a class="btn ghost wide" href="{r}orcamento/?add={p["ref"]}" rel="nofollow">{'+ Adicionar ao orçamento' if CARRINHO else 'Adicionar ao carrinho'}</a>
      <a class="btn ghost wide" href="{DM}" target="_blank" rel="noopener">Pedir no Instagram</a>
      <button type="button" class="linkbtn copy" data-copy="Olá! Tenho interesse na joia {p["ref"]} - {e(p["name"])}.">Copiar mensagem com o código para o Instagram</button>
      <p class="hint">O WhatsApp já abre com o código <b>{p["ref"]}</b>. Respondemos com preço, disponibilidade e prazo de entrega.</p>
      <p class="cintro">{e(c["intro"])}</p>
      {guide}
    </div>
  </div>
</div></section>
<section class="band soft"><div class="wrap"><div class="shead"><h2>Você também pode gostar</h2></div><div class="grid">{''.join(card(x, r) for x in rel)}</div></div></section>'''
    urls.append(page(f'joia/{p["slug"]}/index.html', f'{p["name"]} ({p["ref"]})', f'{p["name"]}: {p["desc"]}', body, 'catalogo/',
                     og_img=f'img/{p["imgs"][0]}.jpg', og_type='product', ld=[ld], extra_head=f'\n<meta name="sphere:colecao" content="{c["id"]}">',
                     crumbs=[('Catálogo', 'catalogo/'), (c['name'], f'catalogo/{c["id"]}/'), (p['name'], f'joia/{p["slug"]}/')]))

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
howtos = [{'@type': 'HowTo', '@id': f'{BASE}guia/#{g["id"]}', 'name': g['t'], 'description': g['lead'], 'image': f'{BASE}img/{g["img"][0]}.jpg',
           'about': g['lbl'], 'step': [{'@type': 'HowToStep', 'position': i + 1, 'name': a, 'text': b} for i, (a, b) in enumerate(g['s'])]} for g in GUIDES]
urls.append(page('guia/index.html', 'Guia de uso e cuidados', 'Como usar japamalas, difusores pessoais, relicários e pulseiras, e como cuidar das suas joias.', gbody, 'guia/',
                 crumbs=[('Guia de uso', 'guia/')], ld=howtos))

# ---------- ARTIGOS (páginas) ----------
shutil.rmtree(os.path.join(OUT, 'artigos'), ignore_errors=True)
ART_URLS = []
for i, a in enumerate(ARTICLES):
    r = '../../'
    a['pin'] = pin_image(a)
    words = len(re.sub(r'\[\[.*?\]\]|!\[.*?\]\(foto:.*?\)|[#*>\[\]()]', ' ', a['md']).split())
    mins = max(2, round(words / 200))
    ps = [BYREF[x] for x in a['refs']]
    more = [x for x in ARTICLES if x is not a][:3]
    aurl = f'{BASE}artigos/{a["slug"]}/'
    msg = wa(f'Olá! Li o artigo "{a["t"]}" no site e quero saber mais.')
    body = f'''
<article class="band post"><div class="wrap narrow">
  <p class="crumbs"><a href="{r}">Início</a> / <a href="{r}artigos/">Artigos</a> / {e(a["cat"])}</p>
  <p class="eyebrow">{e(a["cat"])}</p>
  <h1>{e(a["t"])}</h1>
  <p class="lead">{e(a["desc"])}</p>
  <p class="pmeta">Por SPHERE Joias · <time datetime="{a["date"]}">{data_br(a["date"])}</time> · {mins} min de leitura</p>
  <figure class="pcover">{img(r, a["capa"], a["t"], lazy=False)}</figure>
  <div class="prose">
{md_html(a["md"], r)}
  </div>
  <div class="cta-box"><div><h2>Gostou de alguma joia?</h2><p>Mande o código da peça e respondemos com preço, disponibilidade e prazo.</p></div><div class="ctas"><a class="btn wab" href="{e(msg)}" target="_blank" rel="noopener">{WA_ICON}WhatsApp</a><a class="btn ghost light" href="{r}orcamento/{"?add=" + ",".join(a["refs"][:1]) if a["refs"] else ""}">Montar carrinho</a></div></div>
  {f'<p class="ptags">{"".join(f"<span>{e(t)}</span>" for t in a["tags"])}</p>' if a["tags"] else ''}
</div></article>
{f"""<section class="band soft"><div class="wrap"><div class="shead"><h2>Joias deste artigo</h2></div><div class="grid">{"".join(card(p, r) for p in ps[:8])}</div></div></section>""" if ps and '[[joias:' not in a['md'] else ''}
{f"""<section class="band"><div class="wrap"><div class="shead"><h2>Leia também</h2></div><div class="agrid">{"".join(art_card(x, r) for x in more)}</div></div></section>""" if more else ''}'''
    ld = {'@type': 'BlogPosting', '@id': aurl + '#article', 'url': aurl, 'headline': a['t'][:110], 'description': a['desc'], 'inLanguage': 'pt-BR',
          'image': [f'{BASE}img/{a["capa"]}.jpg'] + ([f'{BASE}img/artigos/{a["slug"]}.jpg'] if a['pin'] else []),
          'datePublished': a['date'].isoformat(), 'dateModified': a['date'].isoformat(), 'author': {'@id': ORG_ID}, 'publisher': {'@id': ORG_ID},
          'mainEntityOfPage': {'@id': aurl + '#webpage'}, 'isPartOf': {'@id': BASE + 'artigos/#blog'}, 'articleSection': a['cat'], 'keywords': ', '.join(a['tags']),
          'wordCount': words, 'mentions': [{'@id': f'{BASE}joia/{p["slug"]}/#product'} for p in ps]}
    ART_URLS.append(page(f'artigos/{a["slug"]}/index.html', a['t'], a['desc'], body, 'artigos/', og_img=f'img/{a["capa"]}.jpg', og_type='article', ld=[ld],
                         crumbs=[('Artigos', 'artigos/'), (a['t'], f'artigos/{a["slug"]}/')],
                         extra_head=f'\n<meta property="article:published_time" content="{a["date"]}"><meta property="article:section" content="{e(a["cat"])}">'))
r = '../'
blog = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Artigos</p>
  <h1>Artigos</h1>
  <p class="lead">Rituais de bem-estar, significado das pedras, aromaterapia e ideias de presente. Um texto novo toda semana.</p>
</div></section>
<section class="band tight"><div class="wrap">
  {f'<div class="agrid">{"".join(art_card(a, r, i > 2) for i, a in enumerate(ARTICLES))}</div>' if ARTICLES else '<p class="lead">O primeiro artigo sai em breve.</p>'}
  <p class="center small"><a href="feed.xml">Receba automaticamente os artigos</a></p>
</div></section>'''
urls.append(page('artigos/index.html', 'Artigos', 'Artigos da SPHERE Joias sobre japamala, aromaterapia, pedras naturais, chamador de anjo e presentes com significado.', blog, 'artigos/',
                 crumbs=[('Artigos', 'artigos/')], ld=[{'@type': 'Blog', '@id': BASE + 'artigos/#blog', 'url': BASE + 'artigos/', 'name': 'Artigos SPHERE Joias', 'inLanguage': 'pt-BR', 'publisher': {'@id': ORG_ID},
                 'blogPost': [{'@id': f'{BASE}artigos/{a["slug"]}/#article'} for a in ARTICLES]}]))
urls += ART_URLS
# RSS (também usado pelo Pinterest para publicar cada artigo como Pin)
from email.utils import format_datetime
def rss_item(a):
    pin = f'img/artigos/{a["slug"]}.jpg' if a['pin'] else f'img/{a["capa"]}.jpg'
    size = os.path.getsize(os.path.join(OUT, pin))
    when = format_datetime(datetime.datetime.combine(a['date'], datetime.time(9, 0), tzinfo=datetime.timezone(datetime.timedelta(hours=-3))))
    link = f'{BASE}artigos/{a["slug"]}/'
    desc = f'<p><img src="{BASE}{pin}" alt="{e(a["t"])}"></p><p>{e(a["desc"])}</p>'
    return (f'<item><title>{e(a["t"])}</title><link>{link}</link><guid isPermaLink="true">{link}</guid><pubDate>{when}</pubDate>'
            f'<category>{e(a["cat"])}</category><description><![CDATA[{desc}]]></description>'
            f'<enclosure url="{BASE}{pin}" length="{size}" type="image/jpeg"/><media:content url="{BASE}{pin}" medium="image" type="image/jpeg"/></item>\n')
os.makedirs(os.path.join(OUT, 'artigos'), exist_ok=True)
open(os.path.join(OUT, 'artigos', 'feed.xml'), 'w', encoding='utf8').write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">\n<channel>'
    f'<title>Artigos SPHERE Joias</title><link>{BASE}artigos/</link><description>Joias de bem-estar: japamala, aromaterapia, pedras naturais e presentes com significado.</description>'
    f'<language>pt-br</language><atom:link href="{BASE}artigos/feed.xml" rel="self" type="application/rss+xml"/>'
    f'<image><url>{BASE}img/logo-dark.png</url><title>Artigos SPHERE Joias</title><link>{BASE}artigos/</link></image>\n'
    + ''.join(rss_item(a) for a in ARTICLES[:30]) + '</channel></rss>\n')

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
urls.append(page('sobre/index.html', 'Sobre a SPHERE', 'Conheça a SPHERE Joias, joias de bem-estar com pedras naturais, aromaterapia e prata.', sobre, 'sobre/',
                 crumbs=[('Sobre', 'sobre/')], ld=[{'@type': 'AboutPage', 'url': BASE + 'sobre/', 'about': {'@id': ORG_ID}}]))

# ---------- CONTATO ----------
faq = [
    ('Quanto custam as joias?', 'Os preços são informados pelo WhatsApp ou pelo Instagram. Envie o código da peça (por exemplo, JP01) e respondemos com valor e disponibilidade.'),
    ('As pedras são todas iguais à foto?', 'As pedras são naturais, então cor e desenho variam de uma peça para outra. Se quiser, pedimos uma foto da peça disponível.'),
    ('Como uso o difusor pessoal?', 'Pingue de 1 a 3 gotas de óleo essencial na pedra vulcânica, espere secar e feche o pingente. O passo a passo está no Guia de uso.'),
    ('Posso montar um kit de presente?', 'Sim. Fale com a gente pelo WhatsApp ou pelo Instagram e montamos um kit com as peças que você escolher.'),
    ('Como cuido das minhas joias?', 'Guarde cada peça separada, aplique perfume e cremes antes de colocar a joia e limpe com flanela seca. Veja mais no Guia de uso.'),
]
contato = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Como comprar</p>
  <h1>Como comprar</h1>
  <p class="lead">Atendimento direto e pessoal pelo WhatsApp ou pelo Instagram @spherejoias.</p>
</div></section>
<section class="band tight"><div class="wrap">
  <ol class="steps">
    <li><b>Escolha a joia</b><span>Navegue pelo <a href="../catalogo/">catálogo</a> e anote o código da peça, ou monte tudo na página de <a href="../orcamento/">orçamento</a>.{' Se preferir, compre direto pelo <a href="../carrinho/">carrinho</a>, com Pix, cartão ou boleto, e acompanhe a entrega em <a href="../pedido/">Meu pedido</a>.' if CARRINHO else ''}</span></li>
    <li><b>Mande uma mensagem</b><span>Envie o código pelo WhatsApp ou no direct do @spherejoias. Na página de cada joia, o botão do WhatsApp já abre a conversa com o código da peça.</span></li>
    <li><b>Receba os detalhes</b><span>Respondemos com preço, disponibilidade e prazo de entrega.</span></li>
  </ol>
  <div class="cta-box"><div><h2>Fale com a gente</h2><p>Tire dúvidas, peça fotos de uma peça ou monte um presente. Também pelo e-mail <a href="mailto:{EMAIL}">{EMAIL}</a>.</p></div><div class="ctas"><a class="btn wab" href="{WA}" target="_blank" rel="noopener">{WA_ICON}WhatsApp</a><a class="btn ghost light" href="{DM}" target="_blank" rel="noopener">Instagram</a></div></div>
</div></section>
<section class="band soft"><div class="wrap narrow">
  <h2>Perguntas frequentes</h2>
  {''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in faq)}
</div></section>'''
urls.append(page('contato/index.html', 'Como comprar', 'Como comprar uma joia SPHERE: escolha a peça, envie o código no WhatsApp ou no Instagram e receba preço e prazo.', contato, 'contato/',
                 crumbs=[('Como comprar', 'contato/')], ld=[{'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq]}]))

# ---------- ORÇAMENTO ----------
import hashlib
_OF = json.load(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'ofertas.json'), encoding='utf8'))
PROMO = json.dumps({'h': hashlib.sha256(_OF['codigo'].strip().upper().encode()).hexdigest(), 'fim': _OF['fim'], 'prazo': _OF.get('prazo', '')}, ensure_ascii=False) if _OF.get('codigo') else 'null'
opts = ''.join(f'<optgroup label="{e(c["name"])}">' + ''.join(f'<option value="{p["ref"]}">{p["ref"]} · {e(p["name"])}</option>' for p in PRODUCTS if p['cat'] is c) + '</optgroup>' for c in C)
pdata = json.dumps({p['ref']: [p['name'], p['imgs'][0], p.get('price'), 1 if in_stock(p) else 0] for p in PRODUCTS}, ensure_ascii=False)
orc = f'''
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Carrinho</p>
  <h1>Seu carrinho SPHERE</h1>
  <p class="lead">Escolha as joias, calcule o frete pelo seu CEP e finalize a compra com pagamento seguro pelo Mercado Pago (Pix, cartão ou boleto). Se preferir atendimento, envie pelo WhatsApp.</p>
</div></section>
<section class="band tight"><div class="wrap orc">
  <form id="orc" novalidate>
    <fieldset><legend>1. Joias</legend>
      <div id="itens"></div>
      <template id="tpl-item"><div class="item"><img alt="" src="../img/logo-dark.png"><label><span class="sr">Joia</span><select><option value="">Escolha uma joia…</option>{opts}</select></label><label class="qtd"><span class="sr">Quantidade</span><input type="number" min="1" max="99" value="1" inputmode="numeric"></label><button type="button" class="rm" aria-label="Remover joia">×</button><span class="iprice"></span></div></template>
      <button type="button" class="btn ghost" id="add">+ Adicionar outra joia</button>
      <p class="hint">Não encontrou o que procura? Descreva nas observações. <a href="../catalogo/">Ver catálogo</a></p>
    </fieldset>
    <fieldset><legend>2. Seus dados</legend>
      <div class="row2">
        <label>Nome *<input name="nome" required autocomplete="name"></label>
        <label>Cidade / UF<input name="cidade" autocomplete="address-level2" placeholder="Ex.: São Paulo / SP"></label>
        
        <label><span>Código do vendedor <small class="opt">(opcional)</small></span><input name="vendedor" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" placeholder="Se alguém te indicou, coloque o código aqui"></label>
        <label>Como prefere receber?<select name="entrega"><option>Envio pelos Correios / transportadora</option><option>Combinar retirada</option><option>Ainda não sei</option></select></label>
      </div>
    </fieldset>
    <fieldset><legend>3. Detalhes</legend>
      <label class="check"><input type="checkbox" name="presente"> É para presente (embalagem especial)</label>
      <div class="ofgar" id="ofgar" hidden>🎄 <span>Oferta da hora garantida: <b></b></span><button type="button" class="linkbtn">remover</button></div>
      <div class="cupom"><label>Código promocional<span class="cupin"><input name="cupom" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Digite o código do post"><button type="button" class="btn ghost" id="cupok">Aplicar</button></span></label>
        <p class="cupmsg" id="cupmsg" role="status" hidden></p>
        <label class="check envio" id="envio" hidden><input type="checkbox" name="envio" checked> <span><b>ENVIO COM PREÇO ESPECIAL</b><small>Liberado pelo código de Natal. O valor do frete é confirmado no atendimento.</small></span></label>
      </div>
      <label>Observações<textarea name="obs" rows="4" placeholder="Cor da pedra, data em que precisa receber, ideia de kit…"></textarea></label>
      <label class="check optin"><input type="checkbox" name="ofertas"> <span><b>Quero receber ofertas e novidades da SPHERE</b><small>Por WhatsApp ou e-mail. Dá para sair quando quiser.</small></span></label>
      <label class="check optin"><input type="checkbox" name="salvar"> <span><b>Salvar meu orçamento na SPHERE</b><small>Guardamos seus dados e as peças escolhidas para agilizar o atendimento e acompanhar o pedido.</small></span></label>
      <label id="optc" hidden>Seu WhatsApp ou e-mail<input name="contato" placeholder="(11) 90000-0000 ou nome@email.com" autocomplete="email"></label>
    </fieldset>
    <fieldset><legend>4. Entrega e pagamento</legend>
      <div class="row2">
        <label>E-mail *<input name="email" type="email" autocomplete="email" placeholder="nome@email.com"></label>
        <label>WhatsApp (com DDD) *<input name="telefone" inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000"></label>
        <label>CEP *<input name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000"></label>
        <label>Endereço *<input name="endereco" autocomplete="street-address" placeholder="Preenchido pelo CEP"></label>
        <label>Número *<input name="numero" autocomplete="off" placeholder="123"></label>
        <label>Complemento<input name="complemento" autocomplete="off" placeholder="Apto, bloco… (opcional)"></label>
        <label>Bairro<input name="bairro" autocomplete="off"></label>
        <label>Cidade *<input name="cidade_entrega" autocomplete="address-level2"></label>
        <label>UF *<select name="uf"><option value="">Selecione…</option><option>AC</option><option>AL</option><option>AP</option><option>AM</option><option>BA</option><option>CE</option><option>DF</option><option>ES</option><option>GO</option><option>MA</option><option>MT</option><option>MS</option><option>MG</option><option>PA</option><option>PB</option><option>PR</option><option>PE</option><option>PI</option><option>RJ</option><option>RN</option><option>RS</option><option>RO</option><option>RR</option><option>SC</option><option>SP</option><option>SE</option><option>TO</option></select></label>
      </div>
      <button type="button" class="btn ghost" id="calc">Calcular frete pelo CEP</button>
      <div id="fretebox" hidden></div>
      <div class="totais" id="totais" hidden>
        <p><span>Subtotal das joias</span><b id="tsub"></b></p>
        <p><span>Frete</span><b id="tfrete"></b></p>
        <p class="ttot"><span>Total</span><b id="ttotal"></b></p>
        <p class="hint">Pagamento pelo Mercado Pago: Pix, cartão de crédito (parcelado) ou boleto. O prazo de entrega conta a partir da confirmação do pagamento.</p>
      </div>
      <label class="check"><input type="checkbox" name="aceite"> <span>Li e aceito os termos de compra, <a href="../trocas/" target="_blank" rel="noopener">trocas e devoluções</a> e a <a href="../privacidade/" target="_blank" rel="noopener">política de privacidade</a>. *</span></label>
      <input type="text" name="site" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="err" id="buyerr" role="alert" hidden></p>
      <button class="btn big" type="button" id="buy">Finalizar compra e pagar</button>
      <p class="okmsg" id="buymsg" role="status" hidden></p>
    </fieldset>
    <p class="err" id="err" role="alert" hidden></p>
    <p class="hint" id="waalt">Prefere atendimento antes de pagar? Envie seu pedido pelo WhatsApp:</p>
    <button class="btn wab big" type="submit">{WA_ICON}Enviar pelo WhatsApp</button>
    <p class="hint" id="privhint" data-nao="Seus dados não ficam salvos no site: vão só na mensagem que você envia pelo seu WhatsApp." data-sim="Seus dados serão salvos com segurança pela SPHERE, só para o que você marcou acima.">Seus dados não ficam salvos no site: vão só na mensagem que você envia pelo seu WhatsApp.</p>
    <p class="hint"><a href="../privacidade/">Privacidade e descadastro</a></p>
  </form>
  <aside class="resumo"><h2>Prévia da mensagem</h2><pre id="preview"></pre></aside>
</div></section>
<script>window.SPHERE={{wa:"{WA_NUM}",p:{pdata},promo:{PROMO}}};</script>'''
urls.append(page('orcamento/index.html', 'Carrinho', 'Monte seu carrinho de joias SPHERE, calcule o frete e pague com segurança pelo Mercado Pago.', orc, 'orcamento/',
                 # Links ?add=REF levam a joia para o orçamento; essa versão não deve entrar na busca (a ficha da joia é a página indexada).
                 extra_head='<script>if(/[?&]add=/.test(location.search)){var m=document.querySelector(\'meta[name=robots]\');if(m)m.content=\'noindex,follow\'}</script>', crumbs=[('Carrinho', 'orcamento/')]))


# ---------- LOJA: CARRINHO, MEU PEDIDO E TERMOS (só com CARRINHO = True) ----------
LOJA_ENDERECO = 'R. Ernesto Marsiaj, 612 - Petrópolis, Caxias do Sul - RS, CEP 95070-530'  # Decreto 7.962/2013: endereço físico de quem vende
if CARRINHO:
    UF = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split()
    lp = {p['ref']: [p['name'], p['imgs'][0], p['price'], 1 if in_stock(p) else 0, p['slug']] for p in PRODUCTS if p.get('price')}
    LOJA_JS = f'<script>window.SPHERE_LOJA={{api:{json.dumps(CLIENTES_URL)},wa:"{WA_NUM}",p:{json.dumps(lp, ensure_ascii=False)}}};</script>'
    car = f"""
<section class="band phead"><div class="wrap">
  <p class="crumbs"><a href="../">Início</a> / Carrinho</p>
  <h1>Seu carrinho</h1>
  <p class="lead">Confira as joias, calcule o frete pelo CEP e pague com segurança pelo PagBank: Pix, cartão de crédito ou boleto.</p>
</div></section>
<section class="band tight"><div class="wrap orc loja">
  <form id="checkout" novalidate>
    <fieldset><legend>1. Joias</legend>
      <div id="c-itens"></div>
      <p class="hint" id="c-vazio" hidden>Seu carrinho está vazio. <a href="../catalogo/">Ver o catálogo</a></p>
      <p class="hint"><a href="../catalogo/">+ Continuar comprando</a></p>
    </fieldset>
    <fieldset><legend>2. Entrega</legend>
      <div class="row2">
        <label>CEP *<span class="cupin"><input name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9" required><button type="button" class="btn ghost" id="c-calc">Calcular frete</button></span></label>
        <label>Rua *<input name="endereco" autocomplete="address-line1" required></label>
        <label>Número *<input name="numero" autocomplete="address-line2" required></label>
        <label>Complemento<input name="complemento" placeholder="Apto, bloco…"></label>
        <label>Bairro<input name="bairro"></label>
        <label>Cidade *<input name="cidade" autocomplete="address-level2" required></label>
        <label>Estado *<select name="uf" autocomplete="address-level1" required><option value="">UF</option>{''.join(f'<option>{u}</option>' for u in UF)}</select></label>
      </div>
      <div id="c-fretes" class="fretes" role="radiogroup" aria-label="Forma de envio"><p class="hint">Digite o CEP para ver as opções de envio e os prazos.</p></div>
    </fieldset>
    <fieldset><legend>3. Seus dados</legend>
      <div class="row2">
        <label>Nome completo *<input name="nome" required autocomplete="name"></label>
        <label>E-mail *<input name="email" type="email" required autocomplete="email" placeholder="Para receber o acompanhamento"></label>
        <label>WhatsApp<input name="whatsapp" inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000"></label>
        <label><span>CPF <small class="opt">(algumas transportadoras pedem)</small></span><input name="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00"></label>
        <label><span>Código do vendedor <small class="opt">(opcional)</small></span><input name="vendedor" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30"></label>
      </div>
      <label class="check"><input type="checkbox" name="presente"> É para presente (embalagem especial)</label>
      <label>Observações<textarea name="obs" rows="3" placeholder="Cor da pedra preferida, recado para o cartão…"></textarea></label>
      <label class="check optin"><input type="checkbox" name="ofertas"> <span><b>Quero receber ofertas e novidades da SPHERE</b><small>Por e-mail ou WhatsApp. Dá para sair quando quiser.</small></span></label>
      <label class="check optin"><input type="checkbox" name="aceite" required> <span><b>Li e aceito os <a href="../termos/" target="_blank">termos de compra</a></b><small>Inclui a <a href="../trocas/" target="_blank">política de trocas</a> e a de <a href="../privacidade/" target="_blank">privacidade</a>.</small></span></label>
      <input name="site" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
    </fieldset>
    <fieldset id="c-pagto" hidden><legend>4. Pagamento</legend><div class="fretes" role="radiogroup" aria-label="Forma de pagamento"></div></fieldset>
    <p class="err" id="c-err" role="alert" hidden></p>
    <button class="btn big wide" type="submit" id="c-pagar">Ir para o pagamento</button>
    <p class="hint">Você será levado ao ambiente seguro do PagBank. Os dados do cartão não passam pelo nosso site.</p>
  </form>
  <aside class="resumo"><h2>Resumo</h2>
    <dl class="tot"><dt>Joias</dt><dd id="c-sub">R$ 0,00</dd><dt>Frete</dt><dd id="c-frete">calcule pelo CEP</dd><dt class="big">Total</dt><dd class="big" id="c-total">R$ 0,00</dd></dl>
    <p class="hint">Pix, cartão de crédito em até 6x ou boleto, pelo PagBank.</p>
    <p class="hint">Postamos em até 2 dias úteis depois da confirmação do pagamento. Você acompanha tudo em <a href="../pedido/">Meu pedido</a>.</p>
  </aside>
</div></section>
<section class="band tight" id="c-feito" hidden><div class="wrap narrow vbox"></div></section>
{LOJA_JS}"""
    page('carrinho/index.html', 'Carrinho', 'Seu carrinho de compras na SPHERE Joias.', car, robots='noindex,follow', crumbs=[('Carrinho', 'carrinho/')])
    ped = f"""
<section class="band phead"><div class="wrap narrow">
  <p class="crumbs"><a href="../">Início</a> / Meu pedido</p>
  <h1>Meu pedido</h1>
  <p class="lead">Acompanhe o pagamento, a postagem e a entrega das suas joias.</p>
</div></section>
<section class="band tight"><div class="wrap narrow">
  <form id="p-busca" class="vbox orc1" novalidate>
    <div class="row2"><label>Número do pedido<input name="p" placeholder="SPH-1001" autocapitalize="characters" required></label>
    <label>E-mail usado na compra<input name="email" type="email" autocomplete="email" required></label></div>
    <p class="err" id="p-err" role="alert" hidden></p>
    <button class="btn" type="submit">Ver meu pedido</button>
  </form>
  <div id="p-res" hidden></div>
  <p class="hint">Dúvidas sobre o pedido? Fale com a gente pelo <a href="{e(wa('Olá! Tenho uma dúvida sobre o meu pedido.'))}" target="_blank" rel="noopener">WhatsApp</a> ou pelo e-mail <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>
</div></section>
{LOJA_JS}"""
    page('pedido/index.html', 'Meu pedido', 'Acompanhe seu pedido na SPHERE Joias.', ped, robots='noindex,follow', crumbs=[('Meu pedido', 'pedido/')])
    termos = f"""
<section class="band phead"><div class="wrap narrow">
  <p class="crumbs"><a href="../">Início</a> / Termos de compra</p>
  <h1>Termos de compra</h1>
  <p class="lead">As regras das compras feitas no site da SPHERE Joias, de acordo com o Código de Defesa do Consumidor e o Decreto 7.962/2013 (comércio eletrônico).</p>
</div></section>
<section class="band tight"><div class="wrap narrow prose">
  <h2>Quem vende</h2>
  <p>SPHERE Joias, joias de bem-estar. Endereço: {LOJA_ENDERECO}. Atendimento pelo <a href="{WA}" target="_blank" rel="noopener">WhatsApp</a>, pelo direct do <a href="{IG}" target="_blank" rel="noopener">@spherejoias</a> e pelo e-mail <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>
  <h2>Preços e disponibilidade</h2>
  <p>Os preços estão em reais e valem para compras pelo site. O valor final, com o frete, aparece no carrinho antes do pagamento. Como trabalhamos com pedras naturais, cada joia é única: cor e desenho podem variar um pouco em relação à foto. Se uma peça esgotar depois do pagamento, avisamos você e oferecemos outra peça ou a devolução integral do valor.</p>
  <h2>Pagamento</h2>
  <p>O pagamento é feito pelo PagBank, por Pix, cartão de crédito (em até 6 vezes) ou boleto. O pedido só é confirmado depois que o pagamento é aprovado. Pedidos não pagos em até 3 dias são cancelados automaticamente.</p>
  <h2>Envio e prazos</h2>
  <p>Enviamos para todo o Brasil pelos Correios ou outras transportadoras, calculados pelo Melhor Envio. Você escolhe a forma de envio no carrinho e vê o preço e o prazo antes de pagar. Postamos em até 2 dias úteis depois da confirmação do pagamento; o prazo da transportadora começa a contar na postagem. Assim que postarmos, você recebe o código de rastreio por e-mail e pode acompanhar em <a href="../pedido/">Meu pedido</a>.</p>
  <p>Confira o endereço com atenção. Se o pacote voltar por endereço incorreto ou ausência repetida, combinamos um novo envio, com novo frete.</p>
  <h2>Acompanhamento</h2>
  <p>Cada etapa é avisada por e-mail: pagamento confirmado, pedido postado (com o código de rastreio) e pedido entregue.</p>
  <h2>Desistência, trocas e garantia</h2>
  <p>Você pode desistir em até 7 dias depois de receber, e toda joia tem garantia de 90 dias contra defeito de fabricação. Veja como funciona na página de <a href="../trocas/">trocas e devoluções</a>.</p>
  <h2>Seus dados</h2>
  <p>Usamos seus dados só para processar o pagamento, entregar e atender o pedido. Veja a <a href="../privacidade/">política de privacidade</a>.</p>
</div></section>"""
    urls.append(page('termos/index.html', 'Termos de compra', 'Termos de compra da SPHERE Joias: preços, pagamento pelo PagBank, envio, prazos e acompanhamento do pedido.', termos, None, crumbs=[('Termos de compra', 'termos/')]))

# ---------- ÁREA DE VENDEDORES (privada: login Firebase, dados no Firestore) ----------
fotos = {p['ref']: p['imgs'][0] for p in PRODUCTS}
ven = f"""<section class="band phead"><div class="wrap narrow"><p class="kick">Acesso restrito</p><h1>Área de vendedores</h1>
<p class="lead" id="v-lead">Preços, estoque e fotos atualizados da tabela da SPHERE.</p></div></section>
<section class="band tight"><div class="wrap">
  <div id="v-carregando" class="vbox"><p>Carregando…</p></div>
  <form id="v-login" class="vbox" hidden novalidate>
    <h2>Entrar</h2>
    <label>E-mail<input type="email" name="email" autocomplete="username" required></label>
    <label>Senha<input type="password" name="senha" autocomplete="current-password" required></label>
    <p class="err" id="v-err" role="alert" hidden></p>
    <button class="btn wide" type="submit">Entrar</button>
    <p class="hint"><button type="button" class="linkbtn" id="v-esqueci">Esqueci minha senha / primeiro acesso</button></p>
    <p class="hint">O acesso é liberado pela SPHERE. Ainda não tem? Fale com a gente pelo <a href="{WA}" target="_blank" rel="noopener">WhatsApp</a>.</p>
  </form>
  <div id="v-painel" hidden>
    <div class="vtop"><p>Olá, <b id="v-quem"></b>. <span id="v-atual"></span></p><button class="btn ghost" id="v-sair" type="button">Sair</button></div>
    <button class="vagencia" id="v-agencia" type="button" hidden><svg viewBox="0 0 24 24" aria-hidden="true" width="34" height="34"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="4.5" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="19.5" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="20.5" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.2 7.2 9.4 10M17.8 7.2 14.6 10M12 15.2v3.3" stroke="currentColor" stroke-width="1.6"/></svg><span><b>AGÊNCIA</b><small id="v-agtitulo">Agência Inteligente de Marketing — Publicação MUSE</small></span></button>
    <div class="vagview" id="v-agview" hidden><div class="vagbar"><b id="v-agnome"></b><nav class="vagtabs" aria-label="Agência"><button type="button" class="on" data-ag="rede" aria-pressed="true">Rede neural</button><button type="button" data-ag="tarefas" aria-pressed="false">Tarefas</button></nav><span id="v-agatual"></span><button class="btn ghost" type="button" id="v-agfechar">Fechar</button></div><div class="vrede" id="v-rede"></div><div class="vtar" id="v-tarefas" hidden></div></div>
    <div class="vlink" id="v-link" hidden>
      <p><b>Seu link de vendedor</b> · código <b id="v-cod"></b></p>
      <p class="hint">Mande este link para seus clientes: o orçamento que eles enviarem pelo site já vai com o seu código.</p>
      <div class="vlinkrow"><input id="v-url" readonly aria-label="Seu link de vendedor"><button class="btn" type="button" id="v-copiar">Copiar</button><a class="btn wab" id="v-wa" target="_blank" rel="noopener">{WA_ICON}Enviar no WhatsApp</a></div>
    </div>
    <div class="vfiltro">
      <label><span class="sr">Buscar</span><input type="search" id="v-busca" placeholder="Buscar por código, nome, pedra…"></label>
      <label><span class="sr">Coleção</span><select id="v-cat"><option value="">Todas as coleções</option>{''.join(f'<option>{e(c["name"])}</option>' for c in C)}</select></label>
      <label class="check"><input type="checkbox" id="v-disp"> Só com estoque</label>
    </div>
    <p class="vresumo" id="v-resumo"></p>
    <div class="vlista" id="v-lista"></div>
  </div>
  <p class="err" id="v-semacesso" hidden>Este e-mail ainda não está liberado para a área de vendedores. Fale com a SPHERE.</p>
</div></section>
<script>window.SPHERE_V={{fb:{json.dumps(FIREBASE)},fotos:{json.dumps(fotos)}}};</script>
<script type="module" src="../assets/vendedores.js"></script>"""
page('vendedores/index.html', 'Área de vendedores', 'Acesso restrito para vendedores da SPHERE Joias.', ven, robots='noindex,nofollow')

# ---------- PRIVACIDADE ----------
PRIV_LOJA = '''  <h2>Compras pelo site</h2>
  <p>Quando você compra pelo carrinho, guardamos o que é preciso para entregar o pedido e cumprir a lei: nome, e-mail, WhatsApp, CPF (se informado), endereço de entrega, joias compradas, valores, forma de envio, código do vendedor e código de rastreio. A base legal é a execução do contrato de compra e o cumprimento de obrigações legais e fiscais (art. 7º, II e V, da LGPD).</p>
  <p>Compartilhamos só o necessário com quem participa da venda: o <b>PagBank</b>, que processa o pagamento (os dados do seu cartão são digitados no ambiente deles e nunca chegam até nós), e a transportadora escolhida (Correios ou outra, pelo <b>Melhor Envio</b>), que recebe nome, endereço e, quando exigido, CPF para a etiqueta. Os pedidos ficam guardados em planilha do Google com acesso restrito à SPHERE, pelo prazo exigido pela legislação fiscal e de defesa do consumidor (até 5 anos).</p>
  <p>Usamos seu e-mail para avisar cada etapa do pedido (pagamento confirmado, postagem e entrega). Isso não te inscreve em ofertas: para receber ofertas, é preciso marcar a opção no carrinho.</p>
''' if CARRINHO else ''
priv = f'''
<section class="band phead"><div class="wrap narrow">
  <p class="crumbs"><a href="../">Início</a> / Privacidade</p>
  <h1>Privacidade e descadastro</h1>
  <p class="lead">Como a SPHERE Joias cuida dos seus dados, de acordo com a LGPD (Lei 13.709/2018).</p>
</div></section>
<section class="band tight"><div class="wrap narrow prose">
  <h2>O que guardamos</h2>
  <p>Para enviar ofertas, guardamos seu nome e seu WhatsApp ou e-mail só quando você pede para recebê-las, na Oferta da hora da página inicial ou no Orçamento. Também registramos a data e onde você se cadastrou.</p>
  <h2>Para que usamos</h2>
  <p>Para enviar ofertas, lançamentos e novidades da SPHERE Joias. Não vendemos nem repassamos seus dados a ninguém.</p>
  <h2>Orçamentos</h2>
  <p>O orçamento é enviado por você, pelo seu WhatsApp. O site só guarda as informações do orçamento (nome, contato, cidade, CEP, peças, código do vendedor e observações) se você marcar a opção "Salvar meu orçamento na SPHERE". Usamos esses dados apenas para atender e acompanhar o seu pedido.</p>
{PRIV_LOJA}  <h2>Medição de visitas</h2>
  <p>Usamos o Google Analytics para contar visitas e cliques de forma estatística, sem identificar você.</p>
  <h2>Seus direitos</h2>
  <p>Você pode pedir para ver, corrigir ou apagar seus dados quando quiser, pelo WhatsApp, pelo direct do @spherejoias ou pelo e-mail <a href="mailto:{EMAIL}">{EMAIL}</a>. Para parar de receber ofertas, responda SAIR em qualquer mensagem ou use o formulário abaixo.</p>
  <h2 id="sair">Não quero mais receber ofertas</h2>
  <form class="news" data-origem="Privacidade" data-acao="descadastrar" novalidate>
    <div class="nrow"><label class="sr" for="news-sair">Seu WhatsApp ou e-mail</label><input id="news-sair" name="contato" placeholder="Seu WhatsApp ou e-mail" autocomplete="email"><input name="site" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true"><button class="btn ghost" type="submit">Descadastrar</button></div>
    <p class="nmsg" role="status" hidden></p>
  </form>
</div></section>'''
urls.append(page('privacidade/index.html', 'Privacidade e descadastro', 'Como a SPHERE Joias cuida dos seus dados (LGPD) e como parar de receber ofertas.', priv, None, crumbs=[('Privacidade', 'privacidade/')]))

# ---------- TROCAS E DEVOLUÇÕES ----------
# Regras no mínimo da lei (Jandrey, 10/12): sem troca por gosto além dos 7 dias de arrependimento.
trocas = f'''
<section class="band phead"><div class="wrap narrow">
  <p class="crumbs"><a href="../">Início</a> / Trocas e devoluções</p>
  <h1>Trocas e devoluções</h1>
  <p class="lead">Queremos que você ame a sua joia. Se não for assim, veja como trocar ou devolver, de acordo com o Código de Defesa do Consumidor.</p>
</div></section>
<section class="band tight"><div class="wrap narrow prose">
  <h2>Desistiu da compra? Você tem 7 dias</h2>
  <p>Como a compra é feita a distância (pelo site, WhatsApp ou Instagram), você pode desistir em até <b>7 dias corridos depois de receber</b> a joia, sem precisar explicar o motivo (art. 49 do Código de Defesa do Consumidor). Devolvemos todo o valor pago, inclusive o frete de envio, e <b>o frete de devolução fica por nossa conta</b>.</p>
  <h2>Veio com defeito?</h2>
  <p>Toda joia tem <b>garantia de 90 dias</b> contra defeito de fabricação (art. 26 do CDC), contados a partir do recebimento. Se acontecer, fale com a gente: temos até 30 dias para resolver o problema. Se não for resolvido nesse prazo, você escolhe entre trocar por uma peça igual, receber o valor de volta ou ficar com a peça com desconto (art. 18 do CDC). O frete nos dois sentidos é por nossa conta. A garantia não cobre desgaste natural do banho, quebra por queda ou mau uso, nem contato com perfume, cloro, água do mar ou produtos de limpeza (veja o <a href="../guia/">guia de cuidados</a>).</p>
  <h2>Troca ou devolução em até 30 dias</h2>
  <p>Além do prazo de 7 dias do Código de Defesa do Consumidor, a SPHERE Joias oferece <b>até 30 dias corridos, contados do recebimento</b>, para você trocar ou devolver a sua joia. Para isso, o produto precisa estar <b>na embalagem original, sem sinais de uso</b>, com todos os itens que o acompanham (pedras extras, refis de feltro, tassel e certificados, quando houver).</p>
  <p>Na troca, você escolhe outra peça do mesmo valor ou acerta a diferença. Na devolução, devolvemos o valor do produto pela mesma forma de pagamento. Do 8º ao 30º dia, o frete de devolução fica por conta do cliente e o envio da peça trocada fica por nossa conta; em caso de defeito ou erro nosso, todos os fretes são por nossa conta. Peças personalizadas ou sob encomenda só são trocadas em caso de defeito.</p>
  <h2>Bom saber</h2>
  <ul>
    <li>Em qualquer troca ou devolução, envie a joia na embalagem original e com os itens que a acompanham (pedras extras, refis de feltro, tassel). Produto com sinais de uso ou sem a embalagem original pode ser recusado, salvo em caso de defeito.</li>
    <li>As pedras naturais variam de cor e de desenho de uma peça para outra. Essa variação faz parte da joia e não é considerada defeito.</li>
  </ul>
  <h2>Como pedir</h2>
  <ol>
    <li>Chame a gente no <a href="{e(wa('Olá! Quero trocar ou devolver uma joia da SPHERE.'))}" target="_blank" rel="noopener">WhatsApp</a>, no direct do <a href="{DM}" target="_blank" rel="noopener">@spherejoias</a> ou pelo e-mail <a href="mailto:{EMAIL}">{EMAIL}</a>, com o código da peça e o motivo.</li>
    <li>Enviamos as instruções de postagem. Na desistência em até 7 dias e nos casos de defeito ou erro nosso, o código de postagem dos Correios é sem custo para você.</li>
    <li>Ao receber a joia, conferimos e, em até 7 dias úteis, enviamos a peça trocada ou devolvemos o valor pela mesma forma de pagamento.</li>
  </ol>
</div></section>'''
urls.append(page('trocas/index.html', 'Trocas e devoluções', 'Política de trocas e devoluções da SPHERE Joias: troca ou devolução em até 30 dias na embalagem original, 7 dias para desistir da compra (CDC) e garantia de 90 dias contra defeito.', trocas, None, crumbs=[('Trocas e devoluções', 'trocas/')]))

# ---------- 404 ----------
nf = f'''<section class="band phead"><div class="wrap"><h1>Página não encontrada</h1><p class="lead">O endereço pode ter mudado. Que tal ver o catálogo?</p><p><a class="btn" href="{BASE}catalogo/">Ver o catálogo</a> <a class="btn ghost" href="{BASE}">Ir para o início</a></p></div></section>'''
page('404.html', 'Página não encontrada', 'Página não encontrada.', nf)
# 404 is served at any depth: make its links absolute
s = open(os.path.join(OUT, '404.html'), encoding='utf8').read()
for a in ('href="assets/', 'src="assets/', 'href="favicon', 'src="img/', 'href="catalogo/', 'href="guia/', 'href="sobre/', 'href="contato/', 'href="artigos/', 'href="orcamento/'):
    s = s.replace(a, a.replace('"', '"' + BASE, 1))
s = s.replace('href="./"', f'href="{BASE}"').replace('<a href="">', f'<a href="{BASE}">')
open(os.path.join(OUT, '404.html'), 'w', encoding='utf8').write(s)

import datetime
HOJE = datetime.date.today().isoformat()
PIMG = {f'{BASE}joia/{p["slug"]}/': p for p in PRODUCTS}
def sm(u):
    x = PIMG.get(u)
    imgs = ''.join(f'<image:image><image:loc>{BASE}img/{i}.jpg</image:loc></image:image>' for i in x['imgs']) if x else ''
    return f'<url><loc>{u}</loc><lastmod>{HOJE}</lastmod>{imgs}</url>\n'
open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + ''.join(sm(u) for u in urls) + '</urlset>\n')
BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'Googlebot', 'CCBot', 'meta-externalagent']
open(os.path.join(OUT, 'robots.txt'), 'w').write('# SPHERE Joias: todo o conteúdo pode ser lido por buscadores e assistentes de IA.\n'
    + ''.join(f'User-agent: {b}\n' for b in BOTS) + 'Allow: /\n\nUser-agent: *\nAllow: /\n\n' + f'Sitemap: {BASE}sitemap.xml\n# Resumo para IAs: {BASE}llms.txt\n')
INTRO = ('SPHERE Joias é uma marca brasileira de joias de bem-estar. Vende japamalas de pedras naturais, difusores pessoais para aromaterapia, '
         'chamadores de anjo (bolas de harmonia), relicários com pedras, pulseiras de pedras naturais e joias de prata e douradas. ' +
         ('Os preços aparecem na página de cada joia; o cliente envia' if PRECOS_PUBLICOS else 'Os preços são sob consulta: o cliente envia') + ' o código da peça (por exemplo, JP01) pelo WhatsApp ou pelo Instagram @spherejoias, '
         'ou monta um orçamento no site, e recebe preço, disponibilidade e prazo. Envio para todo o Brasil.')
L = [f'# SPHERE Joias', '', f'> {INTRO}', '',
     '## Páginas principais', f'- [Início]({BASE}): apresentação da marca e destaques',
     f'- [Catálogo]({BASE}catalogo/): {len(PRODUCTS)} joias em {len(C)} coleções, com busca',
     f'- [Carrinho]({BASE}orcamento/): monte seu carrinho, calcule o frete e pague com segurança',
     f'- [Como comprar]({BASE}contato/): passo a passo e perguntas frequentes',
     f'- [Guia de uso e cuidados]({BASE}guia/): como usar japamala, difusor, relicário, pulseiras e como cuidar das joias',
     f'- [Artigos]({BASE}artigos/): textos semanais sobre japamala, aromaterapia, pedras naturais e presentes', f'- [Sobre]({BASE}sobre/): quem é a SPHERE', f'- [Instagram]({IG})', f'- [YouTube]({YOUTUBE})', f'- E-mail: {EMAIL}', '', '## Coleções']
L += [f'- [{c["name"]}]({BASE}catalogo/{c["id"]}/): {c["intro"]}' for c in C]
if ARTICLES:
    L += ['', '## Artigos'] + [f'- [{a["t"]}]({BASE}artigos/{a["slug"]}/): {a["desc"]}' for a in ARTICLES]
L += ['', '## Mais detalhes', f'- [Catálogo completo em texto]({BASE}llms-full.txt): todas as joias com código, material e descrição, guias e perguntas frequentes']
open(os.path.join(OUT, 'llms.txt'), 'w', encoding='utf8').write('\n'.join(L) + '\n')
F = [f'# SPHERE Joias: catálogo completo', '', f'> {INTRO}', '', f'Site: {BASE}', f'Instagram: {IG}', f'YouTube: {YOUTUBE}', f'E-mail: {EMAIL}', f'Atendimento: WhatsApp ({WA}), direct do Instagram ({DM}) e e-mail ({EMAIL})', ('Preços: na página de cada joia, em reais.' if PRECOS_PUBLICOS else 'Preços: sob consulta.'), '']
for c in C:
    F += [f'## {c["name"]}', '', c['intro'], f'Página: {BASE}catalogo/{c["id"]}/', '']
    for x in PRODUCTS:
        if x['cat'] is c:
            F += [f'### {x["ref"]} · {x["name"]}', f'- Material: {x["mat"]}', f'- Descrição: {x["desc"]}', f'- Página: {BASE}joia/{x["slug"]}/', f'- Foto: {BASE}img/{x["imgs"][0]}.jpg', '']
F += ['## Guia de uso e cuidados', '']
for g in GUIDES:
    F += [f'### {g["t"]} ({g["lbl"]})', g['lead']] + [f'{i+1}. {a}: {b}' for i, (a, b) in enumerate(g['s'])] + [g['small'], '']
F += ['## Perguntas frequentes', ''] + [f'**{q}**\n{a}\n' for q, a in faq]
for a in ARTICLES:
    F += [f'## Artigo: {a["t"]}', f'Publicado em {data_br(a["date"])} · {BASE}artigos/{a["slug"]}/', '', md_text(a['md']), '']
F += ['## Observação', 'As cores das pedras naturais variam de uma peça para outra. Os significados das pedras e dos óleos são associações tradicionais, não promessas terapêuticas.']
open(os.path.join(OUT, 'llms-full.txt'), 'w', encoding='utf8').write('\n'.join(F) + '\n')

# ---------- RSS (Pinterest publica um Pin por item novo; um feed por pasta) ----------
from email.utils import format_datetime
def rss(fname, title, desc, link, ps):
    t0 = datetime.datetime(2026, 12, 7, 12, 0, tzinfo=datetime.timezone.utc)
    items = ''
    for i, x in enumerate(ps):
        u = f'{BASE}joia/{x["slug"]}/'
        pin = f'img/pin/{x["slug"]}.jpg'
        im = BASE + (pin if os.path.exists(os.path.join(OUT, pin)) else f'img/{x["imgs"][0]}.jpg')
        d = f'{x["desc"]} {x["mat"]}. Coleção {x["cat"]["name"]}, código {x["ref"]}. Joias de bem-estar SPHERE: peça o preço pelo WhatsApp ou monte seu orçamento no site.'
        items += (f'<item><title>{e(x["name"])} ({x["ref"]}) · SPHERE Joias</title><link>{u}</link><guid isPermaLink="true">{u}</guid>'
                  f'<description>{e(d)}</description><category>{e(x["cat"]["name"])}</category><pubDate>{format_datetime(t0 - datetime.timedelta(minutes=i))}</pubDate>'
                  f'<enclosure url="{im}" type="image/jpeg" length="{os.path.getsize(os.path.join(OUT, im[len(BASE):]))}"/>'
                  f'<media:content url="{im}" medium="image" type="image/jpeg"/></item>\n')
    x = (f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n'
         f'<title>{e(title)}</title><link>{link}</link><description>{e(desc)}</description><language>pt-BR</language>'
         f'<atom:link href="{BASE}feed/{fname}" rel="self" type="application/rss+xml"/>'
         f'<image><url>{BASE}favicon.png</url><title>{e(title)}</title><link>{link}</link></image>\n{items}</channel></rss>\n')
    os.makedirs(os.path.join(OUT, 'feed'), exist_ok=True)
    open(os.path.join(OUT, 'feed', fname), 'w', encoding='utf8').write(x)
rss('joias.xml', 'SPHERE Joias: todas as joias', 'Joias de bem-estar: japamalas, difusores pessoais, chamadores de anjo, relicários, pulseiras e joias de prata.', BASE + 'catalogo/', PRODUCTS)
for c in C:
    rss(f'{c["id"]}.xml', f'{c["name"]} · SPHERE Joias', c['intro'], f'{BASE}catalogo/{c["id"]}/', [x for x in PRODUCTS if x['cat'] is c])

# ---------- GOOGLE MERCHANT CENTER (Google Shopping) ----------
# Feed RSS 2.0 com atributos g:. Só sai com PRECOS_PUBLICOS = True, porque o Google exige preço igual ao da página.
GCAT = {'pulseiras': 191, 'pulseiras-prata': 191, 'brincos': 194}  # 196 = Colares, 191 = Pulseiras, 194 = Brincos, 188 = Joias
gfile = os.path.join(OUT, 'feed', 'google.xml')
if PRECOS_PUBLICOS:
    gi = ''
    for x in [p for p in PRODUCTS if p.get('price')]:
        u = f'{BASE}joia/{x["slug"]}/'
        title = f'{x["name"]} · SPHERE Joias'
        desc = f'{x["desc"]} Material: {x["mat"]}. Coleção {x["cat"]["name"]}, código {x["ref"]}.'
        cat = 188 if x['ref'] == 'RL05' else GCAT.get(x['cat']['id'], 196)
        extra = ''.join(f'<g:additional_image_link>{BASE}img/{i}.jpg</g:additional_image_link>' for i in x['imgs'][1:10])
        gi += (f'<item><g:id>{x["ref"]}</g:id><title>{e(title[:150])}</title><description>{e(desc[:5000])}</description><link>{u}</link>'
               f'<g:image_link>{BASE}img/{x["imgs"][0]}.jpg</g:image_link>{extra}'
               f'<g:availability>{"in_stock" if in_stock(x) else "out_of_stock"}</g:availability><g:price>{x["price"]:.2f} BRL</g:price>'
               f'<g:brand>SPHERE Joias</g:brand><g:condition>new</g:condition><g:identifier_exists>no</g:identifier_exists><g:mpn>{x["ref"]}</g:mpn>'
               f'<g:google_product_category>{cat}</g:google_product_category><g:product_type>Joias &gt; {e(x["cat"]["name"])}</g:product_type>'
               f'<g:gender>female</g:gender><g:age_group>adult</g:age_group><g:material>{e(x["mat"][:200])}</g:material></item>\n')
    os.makedirs(os.path.dirname(gfile), exist_ok=True)
    open(gfile, 'w', encoding='utf8').write('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>\n'
        f'<title>SPHERE Joias</title><link>{BASE}</link><description>Joias de bem-estar SPHERE: produtos para o Google Merchant Center</description>\n{gi}</channel></rss>\n')
elif os.path.exists(gfile):
    os.remove(gfile)
print(len(urls), 'páginas')
