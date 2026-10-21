"""Generate PWA icons from simple dial geometry. No build/runtime dependency."""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parent.parent / 'public'

def render(size, maskable=False):
    # Supersample this small code-native icon for clean edges.
    scale = 2
    n = size * scale
    bg, paper, ink, accent, ring = (244, 241, 233), (247, 243, 230), (53, 64, 53), (167, 91, 67), (184, 183, 161)
    radius = .32 if maskable else .36
    strokes = []
    def line(x1, y1, x2, y2, width, color):
        strokes.append((x1, y1, x2, y2, width, color))
    for i in range(10):
        a = i * math.tau / 10
        line(.5 + math.sin(a)*(radius-.045), .5-math.cos(a)*(radius-.045), .5+math.sin(a)*(radius-.085), .5-math.cos(a)*(radius-.085), .009, ink)
    line(.5, .5, .43, .33, .018, ink)
    line(.5, .5, .68, .37, .014, ink)
    line(.5, .5, .60, .71, .007, accent)
    def color_at(x, y):
        d = math.hypot(x-.5, y-.5)
        color = bg
        if d < radius: color = paper
        if abs(d-radius) < .006: color = ink
        if abs(d-(radius-.045)) < .003: color = ring
        for x1, y1, x2, y2, width, c in strokes:
            dx, dy = x2-x1, y2-y1
            t = max(0, min(1, ((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy)))
            if math.hypot(x-x1-t*dx, y-y1-t*dy) < width/2: color = c
        if d < .023: color = accent
        return color
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            samples = [color_at((x*scale+sx+.5)/n, (y*scale+sy+.5)/n) for sx in range(scale) for sy in range(scale)]
            rows.extend(round(sum(c[k] for c in samples)/len(samples)) for k in range(3))
    def chunk(kind, content):
        return struct.pack('!I', len(content)) + kind + content + struct.pack('!I', zlib.crc32(kind+content) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b'')
    name = 'icon-maskable.png' if maskable else f'icon-{size}.png'
    (ROOT / name).write_bytes(png)

if __name__ == '__main__':
    ROOT.mkdir(exist_ok=True)
    render(192)
    render(512)
    render(512, True)
