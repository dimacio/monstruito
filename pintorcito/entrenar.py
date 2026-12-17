"""Difusión condicional chiquita (DDPM, predicción de ruido) para los garabatos de datos.py."""
import math
import sys
import time
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from datos import lote, CLASES

torch.set_num_threads(2)
T = 1000
NC = len(CLASES)          # la clase NC = "sin pista" (para guía sin clasificador)


def cosas_de_ruido():
    s = 0.008
    t = torch.linspace(0, T, T + 1) / T
    f = torch.cos((t + s) / (1 + s) * math.pi / 2) ** 2
    abar = (f / f[0]).clamp(1e-5, 1)
    return abar[1:]          # abar[t] para t = 0..T-1


def emb_tiempo(t, dim):
    mitad = dim // 2
    fr = torch.exp(-math.log(10000) * torch.arange(mitad, dtype=torch.float32) / mitad)
    a = t[:, None].float() * fr[None]
    return torch.cat([a.sin(), a.cos()], 1)


class Bloque(nn.Module):
    def __init__(self, ci, co, de):
        super().__init__()
        self.n1, self.c1 = nn.GroupNorm(8, ci), nn.Conv2d(ci, co, 3, padding=1)
        self.e = nn.Linear(de, co)
        self.n2, self.c2 = nn.GroupNorm(8, co), nn.Conv2d(co, co, 3, padding=1)
        self.s = nn.Conv2d(ci, co, 1) if ci != co else nn.Identity()

    def forward(self, x, e):
        h = self.c1(F.silu(self.n1(x))) + self.e(e)[:, :, None, None]
        h = self.c2(F.silu(self.n2(h)))
        return h + self.s(x)


class Red(nn.Module):
    def __init__(self, c=(32, 64, 96), de=128):
        super().__init__()
        self.de = de
        self.t = nn.Sequential(nn.Linear(de, de), nn.SiLU(), nn.Linear(de, de))
        self.y = nn.Embedding(NC + 1, de)
        self.entrada = nn.Conv2d(1, c[0], 3, padding=1)
        self.b1 = Bloque(c[0], c[0], de)
        self.d1 = nn.Conv2d(c[0], c[1], 3, stride=2, padding=1)    # 32 → 16
        self.b2 = Bloque(c[1], c[1], de)
        self.d2 = nn.Conv2d(c[1], c[2], 3, stride=2, padding=1)    # 16 → 8
        self.b3 = Bloque(c[2], c[2], de)
        self.m = Bloque(c[2], c[2], de)
        self.u3 = Bloque(c[2] * 2, c[2], de)
        self.s2 = nn.ConvTranspose2d(c[2], c[1], 4, 2, 1)            # 8 → 16
        self.u2 = Bloque(c[1] * 2, c[1], de)
        self.s1 = nn.ConvTranspose2d(c[1], c[0], 4, 2, 1)            # 16 → 32
        self.u1 = Bloque(c[0] * 2, c[0], de)
        self.salida = nn.Sequential(nn.GroupNorm(8, c[0]), nn.SiLU(), nn.Conv2d(c[0], 1, 3, padding=1))

    def forward(self, x, t, y):
        e = self.t(emb_tiempo(t, self.de)) + self.y(y)
        h1 = self.b1(self.entrada(x), e)
        h2 = self.b2(self.d1(h1), e)
        h3 = self.b3(self.d2(h2), e)
        h = self.m(h3, e)
        h = self.u3(torch.cat([h, h3], 1), e)
        h = self.u2(torch.cat([self.s2(h), h2], 1), e)
        h = self.u1(torch.cat([self.s1(h), h1], 1), e)
        return self.salida(h)


if __name__ == "__main__":
    pasos = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    torch.manual_seed(0)
    abar = cosas_de_ruido()
    t0 = time.time()
    X, Y = lote(60000, seed=7)
    X = torch.from_numpy(X * 2 - 1).float()[:, None]          # tinta = 1, papel = -1
    Y = torch.from_numpy(Y).long()
    print(f"datos listos en {time.time() - t0:.0f}s", flush=True)
    red = Red()
    print("parámetros:", sum(p.numel() for p in red.parameters()), flush=True)
    opt = torch.optim.AdamW(red.parameters(), lr=2e-3, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=2e-3, total_steps=pasos, pct_start=0.05)
    ema = Red(); ema.load_state_dict(red.state_dict()); [p.requires_grad_(False) for p in ema.parameters()]
    B = 128
    t0 = time.time()
    for paso in range(1, pasos + 1):
        i = torch.randint(0, len(X), (B,))
        x0, y = X[i], Y[i].clone()
        y[torch.rand(B) < 0.12] = NC
        t = torch.randint(0, T, (B,))
        ruido = torch.randn_like(x0)
        a = abar[t][:, None, None, None]
        xt = a.sqrt() * x0 + (1 - a).sqrt() * ruido
        perdida = F.mse_loss(red(xt, t, y), ruido)
        opt.zero_grad(); perdida.backward(); nn.utils.clip_grad_norm_(red.parameters(), 1.0); opt.step(); sched.step()
        with torch.no_grad():
            for pe, p in zip(ema.parameters(), red.parameters()):
                pe.mul_(0.999).add_(p, alpha=0.001)
        if paso % 200 == 0:
            print(f"paso {paso}  pérdida {perdida.item():.4f}  {time.time() - t0:.0f}s", flush=True)
        if paso % 2000 == 0 or paso == pasos:
            torch.save(ema.state_dict(), "/home/claude/pintorcito/ema.pt")
    print("fin", flush=True)
