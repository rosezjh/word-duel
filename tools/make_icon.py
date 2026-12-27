from PIL import Image, ImageDraw, ImageFont
import math, glob
S = 512
img = Image.new('RGBA', (S, S), (0,0,0,0))
d = ImageDraw.Draw(img)
for y in range(S):
    t = y / S
    r = int(43 + (116-43)*t); g = int(27 + (29-27)*t); b = int(94 + (140-94)*t)
    d.line([(0,y),(S,y)], fill=(r,g,b,255))
# 漂浮字母
fonts = glob.glob('/usr/share/fonts/**/*.ttf', recursive=True)
def font(size):
    for f in fonts:
        if 'DejaVuSans-Bold' in f: return ImageFont.truetype(f, size)
    return ImageFont.load_default()
for ch, x, y, s, a in [('A',60,60,64,90),('b',410,52,56,80),('C',72,392,52,70),('z',424,398,58,80)]:
    d.text((x,y), ch, font=font(s), fill=(255,255,255,a))
# 打开的书
d.polygon([(256,168),(150,132),(150,356),(256,392)], fill=(255,255,255,255))
d.polygon([(256,168),(362,132),(362,356),(256,392)], fill=(238,242,255,255))
d.line([(256,168),(256,392)], fill=(151,117,250,255), width=7)
for i in range(4):
    y = 196 + i*42
    d.line([(178,y),(232,y+16)], fill=(160,175,205,255), width=11)
    d.line([(280,y+16),(334,y)], fill=(160,175,205,255), width=11)
# 金星
cx, cy, R, r = 256, 128, 58, 24
pts = []
for i in range(10):
    ang = -math.pi/2 + i*math.pi/5; rad = R if i % 2 == 0 else r
    pts.append((cx + rad*math.cos(ang), cy + rad*math.sin(ang)))
d.polygon(pts, fill=(255,201,61,255), outline=(224,138,46,255), width=6)
# VS 徽章
d.ellipse([330,330,466,466], fill=(255,61,119,255), outline=(255,255,255,255), width=9)
d.text((398,398), 'VS', font=font(62), fill=(255,255,255,255), anchor='mm')
mask = Image.new('L',(S,S),0)
ImageDraw.Draw(mask).rounded_rectangle([0,0,S,S], radius=96, fill=255)
img.putalpha(mask)
img.save('/home/hatch/workspace/word-duel/android/res/drawable/ic_launcher.png')
print('icon saved')
