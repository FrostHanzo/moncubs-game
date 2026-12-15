"""MonCubs cover image (itch.io 630x500), title logo, and game icon, built from the game's own pixel art."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, random

A = '/tmp/art/'
FONT = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'


def load(n): return Image.open(A + n + '.png').convert('RGBA')


def up(im, s): return im.resize((im.width * s, im.height * s), Image.NEAREST)


def pixel_text(text, size, fill_top, fill_bot, outline=(40, 24, 40, 255), shadow=(20, 12, 30, 255), thick=2):
    """Crisp pixel lettering: rendered small, hard-edged, gradient-filled, outlined, with a drop shadow."""
    f = ImageFont.truetype(FONT, size)
    l, t, r, b = f.getbbox(text)
    w, h = r - l + 2 * thick + 6, b - t + 2 * thick + 6
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).text((thick + 2 - l, thick + 2 - t), text, font=f, fill=255)
    mask = mask.point(lambda v: 255 if v > 110 else 0)
    # gradient fill
    fill = Image.new('RGBA', (w, h))
    for y in range(h):
        k = y / max(1, h - 1)
        c = tuple(int(fill_top[i] * (1 - k) + fill_bot[i] * k) for i in range(3)) + (255,)
        ImageDraw.Draw(fill).line([(0, y), (w, y)], fill=c)
    # a light shine stripe in the top third
    shine = Image.new('L', (w, h), 0)
    sh_y = int(h * 0.30)
    ImageDraw.Draw(shine).rectangle([0, sh_y, w, sh_y], fill=255)
    out = Image.new('RGBA', (w + 3, h + 3), (0, 0, 0, 0))
    grow = mask.filter(ImageFilter.MaxFilter(2 * thick + 1))
    out.paste(Image.new('RGBA', (w, h), shadow), (3, 3), grow)
    out.paste(Image.new('RGBA', (w, h), outline), (0, 0), grow)
    out.paste(fill, (0, 0), mask)
    shine_m = Image.composite(shine, Image.new('L', (w, h), 0), mask)
    return out


def shadow_under(canvas, cx, cy, rx, ry, alpha=90):
    s = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(s).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(10, 30, 10, alpha))
    canvas.alpha_composite(s)


def star(d, x, y, r, col):
    pts = []
    for i in range(8):
        a = i * math.pi / 4
        rr = r if i % 2 == 0 else r * 0.35
        pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr))
    d.polygon(pts, fill=col)


# ---------------------------------------------------------------- the logo
logo = pixel_text('MonCubs', 34, (255, 226, 92), (255, 128, 40))
logo3 = up(logo, 3)
# a little Catch Orb tucked by the "s"
orb = load('orb')
logo_full = Image.new('RGBA', (logo3.width + 40, logo3.height + 10), (0, 0, 0, 0))
logo_full.alpha_composite(logo3, (0, 6))
logo_full.alpha_composite(up(orb, 3), (logo3.width - 14, 0))
logo_full.save('/tmp/art/MonCubs_logo.png')

# ---------------------------------------------------------------- the cover (630 x 500)
W, H = 630, 500
r1 = load('route1')
bg = up(r1.crop((598, 40, 808, 207)), 3).crop((0, 0, W, H))
cover = bg.copy()
# soften the top so the logo reads, and the bottom so the MonCubs pop
grad = Image.new('RGBA', (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(grad)
for y in range(H):
    a = 0
    if y < 190: a = int(150 * (1 - y / 190) ** 1.3)
    if y > 330: a = max(a, int(70 * ((y - 330) / 170)))
    gd.line([(0, y), (W, y)], fill=(18, 22, 48, a))
cover.alpha_composite(grad)

# logo
lx = (W - logo_full.width) // 2 + 10
cover.alpha_composite(logo_full, (lx, 26))
sub = pixel_text('A MONSTER-CATCHING ADVENTURE', 9, (255, 255, 255), (210, 230, 255), thick=1)
sub2 = up(sub, 2)
cover.alpha_composite(sub2, ((W - sub2.width) // 2, 26 + logo_full.height + 6))

# the three starters
d = ImageDraw.Draw(cover)
starters = [('mon2', 112, 410, 4), ('mon0', 315, 432, 5), ('mon1', 518, 410, 4)]   # Thornling, Cindercub (front), Driplet
for name, cx, base, s in starters:
    m = up(load(name), s)
    shadow_under(cover, cx, base - 6, m.width * 0.32, 12)
    cover.alpha_composite(m, (cx - m.width // 2, base - m.height))

# an orb flying in with a sparkle trail, and a shiny glint
orb4 = up(orb, 4)
trail = []
for i, (x, y) in enumerate(trail):
    star(d, x, y, 7 - i * 2, (255, 240, 170, 255 - i * 70))
for (x, y, r) in [(70, 250, 9), (590, 300, 7), (250, 300, 6), (420, 270, 8)]:
    star(d, x, y, r, (255, 246, 190, 230))

# a thin frame
fr = ImageDraw.Draw(cover)
fr.rectangle([0, 0, W - 1, H - 1], outline=(24, 20, 40, 255), width=4)
fr.rectangle([4, 4, W - 5, H - 5], outline=(255, 214, 90, 255), width=2)
cover.convert('RGB').save('/tmp/art/MonCubs_cover.png')

# ---------------------------------------------------------------- the game icon (window / .exe / itch app)
def make_icon(size):
    px = 56                                     # drawn at 56x56 pixels (the cub at its real size), then scaled up
    grad = Image.new('RGBA', (px, px))
    g = ImageDraw.Draw(grad)
    for y in range(px):
        k = y / (px - 1)
        c = (int(92 * (1 - k) + 40 * k), int(190 * (1 - k) + 110 * k), int(255 * (1 - k) + 210 * k), 255)
        g.line([(0, y), (px, y)], fill=c)
    # soft rays behind the cub
    rays = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    g = ImageDraw.Draw(rays)
    for i in range(12):
        a0 = i * math.pi / 6
        g.polygon([(px / 2, px * 0.58), (px / 2 + math.cos(a0) * 60, px * 0.58 + math.sin(a0) * 60),
                   (px / 2 + math.cos(a0 + 0.22) * 60, px * 0.58 + math.sin(a0 + 0.22) * 60)], fill=(255, 255, 255, 46))
    grad.alpha_composite(rays)
    mask = Image.new('L', (px, px), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, px - 1, px - 1], radius=11, fill=255)
    badge = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    badge.paste(grad, (0, 0), mask)
    ImageDraw.Draw(badge).rounded_rectangle([0, 0, px - 1, px - 1], radius=11, outline=(28, 30, 60, 255), width=2)
    cub = load('mon0')
    cub = cub.crop(cub.getbbox())
    badge.alpha_composite(cub, ((px - cub.width) // 2, px - cub.height - 4))
    badge.alpha_composite(load('orb'), (px - 19, 3))
    return badge.resize((size, size), Image.NEAREST)


make_icon(560).save('/tmp/art/MonCubs_icon.png')
make_icon(280).save('/tmp/art/MonCubs_icon_256.png')
print('done', cover.size, logo_full.size)
