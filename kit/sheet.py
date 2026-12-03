import sys, glob
from PIL import Image, ImageDraw
d = sys.argv[1]; out = sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
fs = sorted(glob.glob(d + '/f_*.jpg'))
w = 270; h = 480
rows = (len(fs) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * (h + 24)), 'black'); dr = ImageDraw.Draw(S)
for i, f in enumerate(fs):
    im = Image.open(f).resize((w, h)); x = (i % cols) * w; y = (i // cols) * (h + 24)
    S.paste(im, (x, y + 24)); dr.text((x + 4, y + 4), '%.2fs' % (int(f[-9:-4]) / 30), fill='white')
S.save(out)
