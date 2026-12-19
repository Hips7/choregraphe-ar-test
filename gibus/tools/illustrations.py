# Dessine les illustrations des cartes de pouvoir (fenêtre en arche de la carte tarot, 832 x 980).
# Usage : python -I tools/illustrations.py   (écrit fx/esprit-<style>.png ; lit les planches d'effets dans fx/)
# Chaque illustration : ciel sombre teinté, poussière d'étoiles, une image tirée de la planche d'effet du pouvoir en fond,
# puis un grand emblème lumineux dessiné ici (fleur, cristaux, œil de dragon, ailes).
import math, random, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np

W, H, S = 832, 980, 2                 # taille finale ; dessin en x2 puis réduit (bords lisses)
SW, SH = W * S, H * S
FX = os.path.join(os.path.dirname(__file__), '..', 'fx')


def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def fond(haut, bas, glow, gc=(0.5, 0.45), gr=0.55, seed=1):
    y = np.linspace(0, 1, SH)[:, None, None]
    a, b = np.array(rgb(haut), float), np.array(rgb(bas), float)
    img = a * (1 - y) + b * y
    img = np.broadcast_to(img, (SH, SW, 3)).copy()
    yy, xx = np.mgrid[0:SH, 0:SW]
    d = np.hypot(xx / SW - gc[0], (yy / SH - gc[1]) * SH / SW) / gr
    img += np.array(rgb(glow), float)[None, None, :] * np.clip(1 - d, 0, 1)[..., None] ** 2 * 0.9
    im = Image.fromarray(np.clip(img, 0, 255).astype('uint8')).convert('RGBA')
    r = random.Random(seed); dr = ImageDraw.Draw(im)
    for _ in range(420):
        x, yv, s = r.random() * SW, r.random() * SH, r.random() ** 3 * 3.2 + 0.6
        v = int(140 + r.random() * 115); dr.ellipse((x - s, yv - s, x + s, yv + s), fill=(v, v, min(255, v + 20), int(120 + r.random() * 135)))
    return im


def planche(nom, cols, rows, k, teinte=None, force=1.0):
    im = Image.open(os.path.join(FX, nom)).convert('RGBA'); w, h = im.size; cw, ch = w / cols, h / rows
    r, c = divmod(k, cols); cell = im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
    if teinte:
        a = np.array(cell).astype(float); lum = a[..., :3].mean(2, keepdims=True) / 255
        a[..., :3] = np.clip(np.array(rgb(teinte))[None, None, :] * lum * 1.6 + lum * 90, 0, 255); a[..., 3] *= force
        cell = Image.fromarray(a.astype('uint8'))
    return cell


def ajoute(base, calque, ou=(0, 0), additif=True):
    if additif:
        tmp = Image.new('RGBA', base.size, (0, 0, 0, 0)); tmp.alpha_composite(calque, ou)
        a = np.array(tmp).astype(float); rgbm = a[..., :3] * (a[..., 3:] / 255)
        b = np.array(base).astype(float); b[..., :3] = np.clip(b[..., :3] + rgbm, 0, 255)
        return Image.fromarray(b.astype('uint8'))
    base.alpha_composite(calque, ou); return base


def lueur(calque, rayon, couleur, force=1.0):
    a = calque.split()[3].filter(ImageFilter.GaussianBlur(rayon))
    g = Image.new('RGBA', calque.size, rgb(couleur) + (0,)); g.putalpha(a.point(lambda v: min(255, int(v * force))))
    return g


def degrade(masque, c_in, c_out, centre, rayon):
    yy, xx = np.mgrid[0:masque.size[1], 0:masque.size[0]]
    d = np.clip(np.hypot(xx - centre[0], yy - centre[1]) / rayon, 0, 1)[..., None]
    img = np.array(rgb(c_in), float) * (1 - d) + np.array(rgb(c_out), float) * d
    out = Image.fromarray(img.astype('uint8')).convert('RGBA'); out.putalpha(masque); return out


def finir(im, nom):
    im = im.resize((W, H), Image.LANCZOS).convert('RGB'); p = os.path.join(FX, f'esprit-{nom}.png'); im.save(p, optimize=True); print(p, im.size)


def rot(pts, a, cx, cy): ca, sa = math.cos(a), math.sin(a); return [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts]


# ---------- 1. Tempête de Sakura ----------
def petale(L, Wd):
    pts = []
    for i in range(41):
        t = i / 40; w = math.sin(math.pi * min(t, 0.93) / 0.93 * 0.5 + 0.0) * Wd if t < 0.5 else Wd * (0.55 + 0.45 * math.cos((t - 0.5) / 0.5 * math.pi * 0.5))
        pts.append((w, -t * L))
    pts = pts + [(0.0, -L * 0.86)] + [(-x, y) for x, y in reversed(pts)]
    return pts


def sakura():
    im = fond('#14061a', '#2a0c26', '#b02a6e', gc=(0.5, 0.46), gr=0.62, seed=11)
    for k, (x, y, s) in enumerate([(-200, -120, 2.6), (380, 520, 2.2)]):
        f = planche('petales.png', 8, 8, 20 + k * 13, '#ff6fae', 0.9); f = f.resize((int(f.width * s), int(f.height * s)))
        im = ajoute(im, f, (int(x), int(y)))
    cx, cy = SW // 2, int(SH * 0.47)
    fl = Image.new('RGBA', (SW, SH), (0, 0, 0, 0)); m = Image.new('L', (SW, SH), 0); dm = ImageDraw.Draw(m)
    for i in range(5):
        dm.polygon(rot(petale(560, 250), i * 2 * math.pi / 5, cx, cy), fill=255)
    fl = degrade(m, '#fff4fa', '#e0447f', (cx, cy), 600)
    ve = ImageDraw.Draw(fl)
    for i in range(5):                  # nervures
        a = i * 2 * math.pi / 5 - math.pi / 2
        ve.line([(cx + math.cos(a) * 60, cy + math.sin(a) * 60), (cx + math.cos(a) * 430, cy + math.sin(a) * 430)], fill=(255, 210, 230, 110), width=5)
    im.alpha_composite(lueur(fl, 60, '#ff5fa2', 1.3)); im.alpha_composite(fl)
    d = ImageDraw.Draw(im)
    for i in range(14):                 # étamines dorées
        a = i / 14 * 2 * math.pi; r = 150 + (i % 3) * 30; x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        d.line([(cx, cy), (x, y)], fill=(255, 214, 120, 255), width=7); d.ellipse((x - 16, y - 16, x + 16, y + 16), fill=(255, 226, 140, 255))
    d.ellipse((cx - 70, cy - 70, cx + 70, cy + 70), fill=(255, 190, 90, 255))
    r = random.Random(5)
    for _ in range(16):                 # pétales qui tombent
        x, y, s, a = r.random() * SW, r.random() * SH, 0.12 + r.random() * 0.16, r.random() * 6.3
        mm = Image.new('L', (SW, SH), 0); ImageDraw.Draw(mm).polygon(rot(petale(560 * s, 250 * s), a, x, y), fill=230)
        p = degrade(mm, '#ffe3ef', '#f26aa0', (x, y), 560 * s); im.alpha_composite(lueur(p, 14, '#ff5fa2', 0.8)); im.alpha_composite(p)
    finir(im, 'sakura')


# ---------- 2. Colère de la Montagne ----------
def montagne():
    im = fond('#04110e', '#0b231c', '#1f8f6a', gc=(0.5, 0.36), gr=0.6, seed=22)
    lune = Image.new('L', (SW, SH), 0); ImageDraw.Draw(lune).ellipse((SW / 2 - 330, 260, SW / 2 + 330, 920), fill=255)
    l = degrade(lune, '#f4fff9', '#7fd6b6', (SW / 2 - 80, 480), 520); im.alpha_composite(lueur(l, 70, '#5fe0b0', 0.9)); im.alpha_composite(l)
    f = planche('rochers.png', 7, 6, 22, '#4fe3ae', 0.8); f = f.resize((int(f.width * 2.6), int(f.height * 2.6))); im = ajoute(im, f, (SW // 2 - f.width // 2, int(SH * 0.5)))
    r = random.Random(3); d = ImageDraw.Draw(im)
    base = int(SH * 0.86)
    pics = [(-0.36, 0.42, 0.12), (-0.2, 0.62, 0.11), (0.0, 0.78, 0.14), (0.19, 0.6, 0.11), (0.35, 0.46, 0.12), (-0.48, 0.3, 0.09), (0.47, 0.32, 0.09)]
    pics.sort(key=lambda p: p[1])
    for x, h, w in pics:                # cristaux : face claire / face sombre, arête lumineuse
        X, top, half = SW / 2 + x * SW, base - h * SH * 0.82, w * SW
        tx = X + (r.random() - 0.5) * half * 0.4
        d.polygon([(X - half, base), (tx, top), (X + half * 0.1, base)], fill=(120, 236, 196, 255))
        d.polygon([(X + half * 0.1, base), (tx, top), (X + half, base)], fill=(16, 92, 70, 255))
        d.line([(tx, top), (X + half * 0.1, base)], fill=(225, 255, 244, 255), width=6)
    sol = Image.new('RGBA', (SW, SH), (0, 0, 0, 0)); ImageDraw.Draw(sol).rectangle((0, base - 6, SW, base + 10), fill=(140, 255, 210, 255))
    im.alpha_composite(lueur(sol, 40, '#3fe0a8', 1.4)); im.alpha_composite(sol)
    d.rectangle((0, base + 10, SW, SH), fill=(4, 14, 11, 255))
    finir(im, 'montagne')


# ---------- 3. Dragon de Foudre ----------
def eclair(d, a, b, prof, larg, coul, r):
    pts = [a]
    for i in range(1, 9):
        t = i / 9; pts.append((a[0] + (b[0] - a[0]) * t + (r.random() - 0.5) * prof, a[1] + (b[1] - a[1]) * t + (r.random() - 0.5) * prof))
    pts.append(b); d.line(pts, fill=coul, width=larg, joint='curve')


def foudre():
    im = fond('#0a0620', '#140a30', '#6a3cff', gc=(0.5, 0.45), gr=0.62, seed=33)
    f = planche('foudre.png', 6, 4, 6, '#9f7bff', 1.0); f = f.resize((int(f.width * 3.4), int(f.height * 3.4))); im = ajoute(im, f, (SW // 2 - f.width // 2, int(SH * 0.45) - f.height // 2))
    cx, cy = SW // 2, int(SH * 0.47)
    ec = Image.new('RGBA', (SW, SH), (0, 0, 0, 0)); de = ImageDraw.Draw(ec); r = random.Random(9)
    for k in range(9):
        a = k / 9 * 2 * math.pi + 0.2; eclair(de, (cx + math.cos(a) * 380, cy + math.sin(a) * 300), (cx + math.cos(a) * 820, cy + math.sin(a) * 900), 120, 9, (215, 200, 255, 255), r)
    im.alpha_composite(lueur(ec, 22, '#8f5cff', 1.6)); im.alpha_composite(ec)
    oeil = Image.new('L', (SW, SH), 0); do = ImageDraw.Draw(oeil)          # œil en amande
    pts = [(cx + 520 * math.cos(t), cy + 250 * math.sin(t) * (1 - 0.35 * abs(math.cos(t)))) for t in np.linspace(0, 2 * math.pi, 120)]
    do.polygon(pts, fill=255)
    iris = degrade(oeil, '#fff6b0', '#3b1aa8', (cx, cy), 380)
    contour = Image.new('RGBA', (SW, SH), (0, 0, 0, 0)); ImageDraw.Draw(contour).line(pts + [pts[0]], fill=(240, 230, 255, 255), width=14)
    im.alpha_composite(lueur(iris, 60, '#a07bff', 1.3)); im.alpha_composite(iris)
    di = ImageDraw.Draw(im)
    for k in range(48):                  # stries de l'iris
        a = k / 48 * 2 * math.pi; di.line([(cx + math.cos(a) * 90, cy + math.sin(a) * 90), (cx + math.cos(a) * 230, cy + math.sin(a) * 210)], fill=(255, 240, 170, 90), width=4)
    pup = [(cx, cy - 235), (cx + 46, cy), (cx, cy + 235), (cx - 46, cy)]
    di.polygon(pup, fill=(8, 4, 20, 255))
    di.ellipse((cx - 150, cy - 120, cx - 95, cy - 65), fill=(255, 255, 255, 230))
    im.alpha_composite(lueur(contour, 18, '#c9b5ff', 1.2)); im.alpha_composite(contour)
    finir(im, 'foudre')


# ---------- 4. Ailes du Vent ----------
def plume(L, Wd):
    return [(Wd * math.sin(math.pi * t) ** 0.7 * (1 if s > 0 else -1), -L * t) for s in (1, -1) for t in (np.linspace(0, 1, 30) if s > 0 else np.linspace(1, 0, 30))]


def vent():
    im = fond('#03141a', '#062430', '#1aa6b8', gc=(0.5, 0.5), gr=0.6, seed=44)
    f = planche('saut.png', 6, 5, 9, '#7ff3ec', 0.9); f = f.resize((int(f.width * 4.2), int(f.height * 4.2))); im = ajoute(im, f, (SW // 2 - f.width // 2, int(SH * 0.62) - f.height // 2))
    d = ImageDraw.Draw(im)
    for k, (r0, w) in enumerate([(700, 10), (560, 7), (860, 6)]):     # courants d'air
        d.arc((SW / 2 - r0, SH * 0.5 - r0 * 0.55, SW / 2 + r0, SH * 0.5 + r0 * 0.55), 200 + k * 10, 330 + k * 8, fill=(170, 250, 245, 150), width=w)
    cx, cy = SW // 2, int(SH * 0.52)
    ail = Image.new('RGBA', (SW, SH), (0, 0, 0, 0))
    for cote in (-1, 1):
        for i in range(11):
            t = i / 10; a = cote * math.radians(28 + t * 92); L = 820 - 430 * t; Wd = 62 + 26 * t
            m = Image.new('L', (SW, SH), 0); ImageDraw.Draw(m).polygon(rot(plume(L, Wd), a, cx + cote * 60, cy), fill=255)
            ox, oy = cx + cote * 60 + math.sin(a) * L * 0.7, cy - math.cos(a) * L * 0.7
            p = degrade(m, '#ffffff', '#2bc9c9', (cx, cy), L * 1.1); ail.alpha_composite(p)
            ImageDraw.Draw(ail).line(rot([(0, 0), (0, -L * 0.97)], a, cx + cote * 60, cy), fill=(10, 70, 80, 160), width=4)
    im.alpha_composite(lueur(ail, 50, '#46e6dc', 1.3)); im.alpha_composite(ail)
    st = Image.new('RGBA', (SW, SH), (0, 0, 0, 0)); ds = ImageDraw.Draw(st)
    ds.polygon([(cx, cy - 170), (cx + 60, cy), (cx, cy + 170), (cx - 60, cy)], fill=(255, 255, 255, 255)); ds.polygon([(cx - 150, cy), (cx, cy - 45), (cx + 150, cy), (cx, cy + 45)], fill=(255, 255, 255, 255))
    im.alpha_composite(lueur(st, 30, '#bffcf6', 1.8)); im.alpha_composite(st)
    finir(im, 'vent')


if __name__ == '__main__':
    sakura(); montagne(); foudre(); vent()
