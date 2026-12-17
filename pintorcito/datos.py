"""Garabatos sintéticos de 8 clases, 32x32, tinta (1) sobre papel (0)."""
import math
import numpy as np
import cairocffi as cairo

CLASES = ["sol", "luna", "estrella", "corazón", "casa", "árbol", "pez", "flor"]
G = 64   # se dibuja a 64 y se reduce a 32
N = 32


def temblor(rng, pts, amp):
    pts = np.asarray(pts, float)
    return pts + rng.normal(0, amp, pts.shape)


def trazo(ctx, rng, pts, cerrar=False, amp=0.9):
    pts = temblor(rng, pts, amp)
    ctx.move_to(*pts[0])
    for p in pts[1:]:
        ctx.line_to(*p)
    if cerrar:
        ctx.close_path()
    ctx.stroke()


def circulo(cx, cy, r, n=28, a0=0.0, a1=2 * math.pi):
    return [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(a0, a1, n)]


def sol(ctx, rng):
    r = rng.uniform(9, 13)
    trazo(ctx, rng, circulo(32, 32, r), True)
    k = rng.integers(7, 12)
    for i in range(k):
        a = 2 * math.pi * i / k + rng.uniform(-.15, .15)
        r1, r2 = r + 3, r + rng.uniform(8, 13)
        trazo(ctx, rng, [(32 + r1 * math.cos(a), 32 + r1 * math.sin(a)), (32 + r2 * math.cos(a), 32 + r2 * math.sin(a))])


def luna(ctx, rng):
    r = rng.uniform(17, 22)
    d = rng.uniform(.55, .85) * r
    h = math.sqrt(r * r - d * d / 4)
    f = math.atan2(h, d / 2)
    ext = circulo(32 - d / 3, 32, r, 30, f, 2 * math.pi - f)
    inn = circulo(32 - d / 3 + d, 32, r, 24, math.pi + f, math.pi - f)
    trazo(ctx, rng, ext + inn, True)


def estrella(ctx, rng):
    R, r = rng.uniform(19, 25), rng.uniform(7, 10)
    a0 = -math.pi / 2
    pts = [(32 + (R if i % 2 == 0 else r) * math.cos(a0 + i * math.pi / 5),
            32 + (R if i % 2 == 0 else r) * math.sin(a0 + i * math.pi / 5)) for i in range(10)]
    trazo(ctx, rng, pts, True)


def corazon(ctx, rng):
    s = rng.uniform(1.15, 1.5)
    pts = []
    for t in np.linspace(0, 2 * math.pi, 40):
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((32 + s * x, 30 - s * y))
    trazo(ctx, rng, pts, True)


def casa(ctx, rng):
    w, h = rng.uniform(26, 34), rng.uniform(18, 24)
    x0, y1 = 32 - w / 2, 52
    y0 = y1 - h
    techo = y0 - rng.uniform(12, 17)
    trazo(ctx, rng, [(x0, y0), (x0, y1), (x0 + w, y1), (x0 + w, y0)])
    trazo(ctx, rng, [(x0 - 3, y0 + 1), (32, techo), (x0 + w + 3, y0 + 1)])
    pw = rng.uniform(6, 8)
    trazo(ctx, rng, [(32 - pw / 2, y1), (32 - pw / 2, y1 - 11), (32 + pw / 2, y1 - 11), (32 + pw / 2, y1)], amp=.6)


def arbol(ctx, rng):
    tw = rng.uniform(4, 7)
    trazo(ctx, rng, [(32 - tw / 2, 56), (32 - tw / 2, 38)])
    trazo(ctx, rng, [(32 + tw / 2, 56), (32 + tw / 2, 38)])
    if rng.random() < .5:
        trazo(ctx, rng, circulo(32, 24, rng.uniform(13, 17), 32), True)
    else:
        trazo(ctx, rng, [(32 - 18, 40), (32, 6), (32 + 18, 40)], True)


def pez(ctx, rng):
    L, H = rng.uniform(17, 22), rng.uniform(9, 13)
    cx = 28
    cuerpo = [(cx + L * math.cos(t), 32 + H * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 34)]
    trazo(ctx, rng, cuerpo, True)
    cola = cx - L
    trazo(ctx, rng, [(cola + 2, 32), (cola - 10, 22), (cola - 10, 42)], True)
    ctx.arc(cx + L * .55, 29, 1.6, 0, 7)
    ctx.fill()


def flor(ctx, rng):
    k = rng.integers(5, 8)
    rc = rng.uniform(4, 6)
    cy = 24
    trazo(ctx, rng, circulo(32, cy, rc, 16), True)
    for i in range(k):
        a = 2 * math.pi * i / k
        pc = (32 + (rc + 6) * math.cos(a), cy + (rc + 6) * math.sin(a))
        pts = [(pc[0] + 6 * math.cos(t) * math.cos(a) - 3.5 * math.sin(t) * math.sin(a),
                pc[1] + 6 * math.cos(t) * math.sin(a) + 3.5 * math.sin(t) * math.cos(a)) for t in np.linspace(0, 2 * math.pi, 16)]
        trazo(ctx, rng, pts, True, amp=.5)
    trazo(ctx, rng, [(32, cy + rc + 12), (33, 60)])


DIBUJOS = [sol, luna, estrella, corazon, casa, arbol, pez, flor]


def dibujar(clase, rng):
    sup = cairo.ImageSurface(cairo.FORMAT_A8, G, G)
    ctx = cairo.Context(sup)
    ctx.translate(32 + rng.uniform(-4, 4), 32 + rng.uniform(-4, 4))
    ctx.rotate(rng.uniform(-.25, .25))
    s = rng.uniform(.95, 1.2)
    ctx.scale(s, s)
    ctx.translate(-32, -32)
    ctx.set_line_width(rng.uniform(2.6, 4.2))
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    DIBUJOS[clase](ctx, rng)
    sup.flush()
    a = np.frombuffer(sup.get_data(), np.uint8).reshape(G, sup.get_stride())[:, :G].astype(np.float32) / 255
    return a.reshape(N, 2, N, 2).mean((1, 3))


def lote(n, seed=0):
    rng = np.random.default_rng(seed)
    y = rng.integers(0, len(CLASES), n)
    x = np.stack([dibujar(int(c), rng) for c in y])
    return x, y


if __name__ == "__main__":
    from PIL import Image
    rng = np.random.default_rng(1)
    filas = [np.concatenate([dibujar(c, rng) for _ in range(8)], 1) for c in range(8)]
    img = (1 - np.concatenate(filas, 0)) * 255
    Image.fromarray(img.astype(np.uint8)).resize((512, 512), Image.NEAREST).save("/home/claude/pintorcito/muestras.png")
