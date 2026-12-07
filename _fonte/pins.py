#!/usr/bin/env python3
"""Gera as imagens verticais (1000x1500) usadas nos Pins do Pinterest: img/pin/<ref>.jpg.

    python3 _fonte/pins.py _fonte/data.json .

Só recria a imagem quando a foto da joia é mais nova que o pin (ou o pin não existe).
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

DATA = json.load(open(sys.argv[1], encoding='utf8'))
OUT = sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
W, H, PH = 1000, 1500, 1060          # tamanho do pin e altura da foto
TEAL, DEEP, INK, MUTE, SOFT = (24, 203, 207), (11, 127, 131), (47, 55, 57), (93, 104, 106), (236, 249, 249)
serif = lambda s: ImageFont.truetype(os.path.join(HERE, 'Marcellus.ttf'), s)
def sans(s, w=400):
    f = ImageFont.truetype(os.path.join(HERE, 'Jost.ttf'), s)
    try: f.set_variation_by_axes([w])
    except Exception: pass
    return f
LOGO = Image.open(os.path.join(OUT, 'img/logo-dark.png')).convert('RGBA').resize((76, 76), Image.LANCZOS)

def wrap(d, text, font, maxw):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) <= maxw: cur = t
        else: lines.append(cur); cur = w
    return lines + [cur]

def make(ref, name, photo, cat, mat, dest):
    im = Image.new('RGB', (W, H), 'white')
    ph = ImageOps.fit(Image.open(photo).convert('RGB'), (W, PH), Image.LANCZOS, centering=(0.5, 0.45))
    im.paste(ph, (0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, PH, W, PH + 8], fill=TEAL)
    # selo com o código da peça sobre a foto
    f = sans(30, 500); tw = d.textlength(ref, font=f)
    d.rounded_rectangle([W - 60 - tw - 44, 50, W - 60, 106], 28, fill=(255, 255, 255))
    d.text((W - 60 - tw - 22, 78), ref, font=f, fill=DEEP, anchor='lm')
    y = PH + 52
    d.text((70, y), cat.upper(), font=sans(28, 500), fill=DEEP); y += 50
    fs = 64
    while True:
        ft = serif(fs); ls = wrap(d, name, ft, W - 140)
        if len(ls) <= 2 or fs <= 46: break
        fs -= 4
    for l in ls[:2]:
        d.text((70, y), l, font=ft, fill=INK); y += int(fs * 1.18)
    d.text((70, y + 6), mat, font=sans(30), fill=MUTE)
    # rodapé: marca e endereço
    d.rectangle([0, H - 150, W, H], fill=SOFT)
    im.paste(LOGO, (70, H - 113), LOGO)
    d.text((166, H - 92), 'SPHERE Joias', font=serif(40), fill=INK, anchor='lm')
    d.text((166, H - 50), 'Joias de bem-estar · spherejoias.com.br', font=sans(27), fill=MUTE, anchor='lm')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    im.save(dest, quality=86, optimize=True, progressive=True)

n = 0
for c in DATA['C']:
    for ref, name, imgs, desc, mat, *_ in c['items']:
        src = os.path.join(OUT, 'img', imgs[0] + '.jpg')
        dest = os.path.join(OUT, 'img', 'pin', ref.lower() + '.jpg')
        if not os.path.exists(dest) or os.path.getmtime(src) > os.path.getmtime(dest):
            make(ref, name, src, c['name'], mat, dest); n += 1
print(n, 'pins gerados')
