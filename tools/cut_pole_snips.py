"""Pole snips tool icon (36x36) from the big snips in tools/weed_source/wetland_weeds_tool.webp (magenta background), colour to alpha.
The real tool is a very long thin diagonal, which turned into a 1 to 2 px line at icon size and looked too pixelated next to the other tools.
So the middle of the pole is cut out and the grip slid up to meet the head (along the pole's own slope): a short, bold snips that fills the icon.
Run from the repo root."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import resharpen as R
CUT = (0.36, 0.74)            # the part of the pole (top to bottom) that is removed
a = np.array(Image.open('tools/weed_source/wetland_weeds_tool.webp').convert('RGB')).astype(int)
M = np.array([255.0, 0.0, 255.0]); P = a.astype(float)
ch = np.stack([np.where(P[..., 0] < 255, (255 - P[..., 0]) / 255, 0), np.where(P[..., 1] > 0, P[..., 1] / 255, 0), np.where(P[..., 2] < 255, (255 - P[..., 2]) / 255, 0)], -1)
al = ch.max(-1); plant = np.clip((P - M) / np.maximum(al[..., None], 1e-3) + M, 0, 255); mag = al < 0.5
band = ndi.binary_dilation(mag, iterations=3) & ~mag; a = np.where(band[..., None], plant, a).astype(int)
fg = ~mag; fg[545:, :] = False; fg[:, 600:] = False; fg[:, :160] = False          # the big snips only (not the small one on the left)
l, k = ndi.label(ndi.binary_dilation(fg, iterations=6)); sz = ndi.sum(fg, l, range(1, k + 1)); i = int(np.argmax(sz)) + 1
sl = ndi.find_objects(l)[i - 1]; m = (l[sl] == i) & fg[sl]
I = Image.fromarray(np.dstack([a[sl], m * 255]).astype(np.uint8), 'RGBA'); arr = np.array(I.crop(I.getbbox())); H, W = arr.shape[:2]
cx = lambda y: np.nonzero(arr[y, :, 3] > 0)[0].mean()
y1, y2 = int(H * .45), int(H * .75); slope = (cx(y1) - cx(y2)) / (y2 - y1)          # pixels the pole moves right per pixel up
ya, yb = int(H * CUT[0]), int(H * CUT[1]); dx = int(round((yb - ya) * slope))
top, bot = arr[:ya], arr[yb:]
out = np.zeros((top.shape[0] + bot.shape[0], W + abs(dx) + 2, 4), np.uint8); out[:top.shape[0], :W] = top
pad = np.zeros_like(out); pad[top.shape[0]:, dx:dx + W] = bot; mk = pad[..., 3] > 0; out[mk] = pad[mk]
J = Image.fromarray(out); J = J.crop(J.getbbox())
w = min(34, max(6, round(J.width * 34 / J.height))); T = R.sh(J, w, colors=40, h=round(J.height * w / J.width))
can = Image.new('RGBA', (36, 36), (0, 0, 0, 0)); can.paste(T, ((36 - T.width) // 2, (36 - T.height) // 2), T); can.save('assets/ui/tool_pole_snips.png'); print('tool_pole_snips', can.size)
