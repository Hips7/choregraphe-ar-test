# Fabrique une planche d'effet légère pour le téléphone à partir d'une grande planche d'images animées (grille régulière).
# Usage : python -I tools/fabriquer-atlas.py source.png colonnes lignes images largeur_case_sortie sortie.png
# Les cases vides de fin sont retirées, les cases réduites et recollées en une grille compacte (la même largeur de colonnes).
import sys, math
from PIL import Image
import numpy as np
src, C, R, N, W, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
im = Image.open(src).convert('RGBA'); w, h = im.size; cw, ch = w / C, h / R
H = round(W * ch / cw)
cols = min(N, C); rows = math.ceil(N / cols)
sheet = Image.new('RGBA', (cols * W, rows * H), (0, 0, 0, 0))
for k in range(N):
    r, c = divmod(k, C)
    cell = im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))).resize((W, H), Image.LANCZOS)
    sheet.paste(cell, ((k % cols) * W, (k // cols) * H))
sheet.save(out, optimize=True)
print(out, sheet.size, N, 'images', round(__import__('os').path.getsize(out) / 1e6, 2), 'Mo')
