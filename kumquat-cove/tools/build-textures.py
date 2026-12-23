"""Packs avatar atlases and scanned materials into small web images. python3 build-textures.py <rocketbox> <ambientcg-raw> <out>"""
import glob, os, re, sys
from PIL import Image
RB, RAW, OUT = sys.argv[1:4]
cast = dict(re.findall(r"(\w+): \['(\w+)'", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build-people.mjs')).read().split('const CAST')[1].split('};')[0]))
for i, (k, f) in enumerate(cast.items()):
    s = 1024 if i < 6 else 512; t = f'{RB}/Assets/Avatars/Adults/{f}/Textures/'; g = lambda n: Image.open(glob.glob(f'{t}*_{n}_color.tga')[0]).convert('RGBA')
    a = Image.new('RGBA', (s * 3 // 2, s)); b = g('body').resize((s, s), Image.LANCZOS); b.putalpha(255); h = g('head').resize((s // 2, s // 2), Image.LANCZOS); h.putalpha(255)
    a.paste(b, (0, 0)); a.paste(h, (s, 0)); 
    if glob.glob(f'{t}*_opacity_color.tga'): a.paste(g('opacity').resize((s // 2, s // 2), Image.LANCZOS), (s, s // 2))
    a.save(f'{OUT}/{k}.webp', quality=80, alpha_quality=80, method=6, exact=True)

# ---- scanned materials (ambientCG, CC0) and skies (Poly Haven, CC0) ----
import math, random
def m(name, kind): return Image.open(glob.glob(f'{RAW}/{name}/*_{kind}.jpg')[0])
def jpg(im, n, s, q=78): im.convert('RGB').resize((s, s) if isinstance(s, int) else s, Image.LANCZOS).save(f'{OUT}/{n}.jpg', quality=q, optimize=True, progressive=True)
for n, src, s, nrm in [('brick', 'Bricks097', 768, 1), ('brickw', 'Bricks060', 512, 1), ('plaster', 'Plaster001', 512, 1), ('concrete', 'Concrete034', 512, 0), ('lime', 'Concrete048', 512, 0), ('roof', 'RoofingTiles013A', 512, 1), ('roofred', 'RoofingTiles012A', 512, 1), ('planks', 'Planks037A', 512, 1), ('cobble', 'PavingStones070', 512, 1), ('asphalt', 'Asphalt031', 768, 1), ('grass', 'Grass001', 1024, 1), ('sand', 'Ground080', 768, 1), ('bark', 'Bark014', 256, 0)]:
    jpg(m(src, 'Color'), n, s); nrm and jpg(m(src, 'NormalGL'), n + '_n', 512, 72)
R = random.Random(5)
from PIL import ImageDraw, ImageFilter, ImageChops
sl = m('Concrete034', 'Color').convert('RGB').resize((768, 768)); ht = Image.new('L', (768, 768), 200); dh = ImageDraw.Draw(ht); tn = Image.new('L', (768, 768), 200); dt = ImageDraw.Draw(tn)
for a in range(4):
    for b in range(4): dt.rectangle([a * 192, b * 192, a * 192 + 191, b * 192 + 191], fill=R.randint(172, 232))
for k in range(5):
    p = k * 192
    for w, v in ((9, 150), (4, 60)): dh.line([(p, 0), (p, 768)], fill=v, width=w); dh.line([(0, p), (768, p)], fill=v, width=w)
j = ht.filter(ImageFilter.GaussianBlur(1)); jpg(ImageChops.multiply(ImageChops.multiply(sl, Image.merge('RGB', [tn] * 3)), Image.merge('RGB', [j.point(lambda v: min(255, int(v * 1.27)))] * 3)).point(lambda v: min(255, int(v * 1.35))), 'paving', 768)
h = ht.filter(ImageFilter.GaussianBlur(2)); px = h.load(); nm = Image.new('RGB', (768, 768)); q = nm.load()
for y in range(768):
    for x in range(768):
        dx, dy = (px[(x - 1) % 768, y] - px[(x + 1) % 768, y]) / 90, (px[x, (y + 1) % 768] - px[x, (y - 1) % 768]) / 90; l = math.sqrt(dx * dx + dy * dy + 1); q[x, y] = (int((dx / l * .5 + .5) * 255), int((dy / l * .5 + .5) * 255), int((1 / l * .5 + .5) * 255))
jpg(nm, 'paving_n', 512, 80)
for n, src, em in [('f18', 'Facade018A', 'Facade018B'), ('f20', 'Facade020A', 'Facade020B'), ('f06', 'Facade006', None), ('f25', 'Facade025A', 'Facade025B')]:
    jpg(m(src, 'Color'), n, 1024); jpg(m(src, 'NormalGL'), n + '_n', 512, 74)
    r, k = m(src, 'Roughness').convert('L').resize((512, 512)), m(src, 'Metalness').convert('L').resize((512, 512)); jpg(Image.merge('RGB', (Image.new('L', (512, 512), 255), r, k)), n + '_r', 512)
    if em: e = m(em, 'Emission')
    else:
        e = Image.new('RGB', (560, 512))
        for a in range(14):
            for b in range(8):
                if R.random() < .4: e.paste(R.choice([(255, 226, 170), (240, 240, 225), (255, 205, 130)]), (a * 40 + 2, b * 64 + 3, a * 40 + 38, b * 64 + 47))
    jpg(e, n + '_e', 512, 74)
# a leafy branch card, built from one scanned leaf
leaf = m('Leaf001', 'Color').convert('RGB'); leaf.putalpha(m('Leaf001', 'Opacity').convert('L')); half = leaf.crop((0, 0, leaf.width // 2, leaf.height)); half = half.crop(half.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
card = Image.new('RGBA', (512, 512), (70, 105, 40, 0))
for i in range(150):
    s = R.randint(62, 92); l = half.resize((int(s * half.width / half.height), s), Image.LANCZOS); f = .45 + .6 * i / 150 + R.random() * .12; c = l.split(); l = Image.merge('RGBA', [c[0].point(lambda v: min(255, int(v * f * .92))), c[1].point(lambda v: min(255, int(v * f * .9))), c[2].point(lambda v: min(255, int(v * f * .7))), c[3]]); l = l.rotate(R.random() * 360, expand=True, resample=Image.BICUBIC)
    a, d = R.random() * math.tau, 195 * math.sqrt(R.random()); card.alpha_composite(l, (max(0, min(511 - l.width, int(256 + math.cos(a) * d - l.width / 2))), max(0, min(511 - l.height, int(256 + math.sin(a) * d - l.height / 2)))))
card.save(f'{OUT}/leaves.webp', quality=80, exact=True)
# palm frond: spine with tapering leaflets
from PIL import ImageDraw
fr = Image.new('RGBA', (256 * 2, 1024 * 2), (90, 120, 50, 0)); d = ImageDraw.Draw(fr)
for i in range(74):
    y = 1980 - i * 25; ln = 235 * math.sin(math.pi * min(1, (i + 7) / 84) ** .8) + 12
    for s in (-1, 1):
        g = R.randint(92, 140); tip = (256 + s * ln, y - ln * .62 + R.randint(-14, 14)); d.polygon([(256, y + 9), (256 + s * ln * .45, y - ln * .2 - 9), tip, (256 + s * ln * .45, y - ln * .2 + 12), (256, y - 9)], fill=(int(g * .74), g, int(g * .36), 255))
d.polygon([(246, 2047), (266, 2047), (259, 130), (253, 130)], fill=(150, 142, 82, 255)); fr.resize((256, 1024), Image.LANCZOS).save(f'{OUT}/frond.webp', quality=80, exact=True)
for n, src in [('day', 'kloofendal_48d_partly_cloudy_puresky'), ('dusk', 'qwantani_sunset_puresky')]:
    s = Image.open(f'{RAW}/../{src}.jpg').convert('RGB'); jpg(s, 'env_' + n, (512, 256), 88); s = s.resize((4096, 2048), Image.LANCZOS).crop((0, 0, 4096, 1152)); s.save(f'{OUT}/sky_{n}.jpg', quality=76, optimize=True, progressive=True)
