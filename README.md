# Monstruito local

Una criatura que escribe y pinta adentro de tu compu. Te toca una por sorteo; si te gusta, la pasás.

- **Escritor**: Qwen2.5 0.5B Instruct, con Transformers.js (unos 500 MB).
- **Pintor**: Bonsai Image, con Diffusers.js (unos 4 GB). Necesita Chrome o Edge con WebGPU.

## Como carpeta

1. Doble clic en `abrir.bat` (Windows) o `abrir.command` (Mac). Necesita Python instalado.
   Se abre `http://localhost:8765` en el navegador.
2. Tocá **Despertar al escritor** y **Despertar al pintor**. La primera vez bajan los modelos y quedan guardados en el navegador.
3. Apagá el wifi: sigue funcionando.

Para que funcione sin internet **desde el primer momento** (por ejemplo, para pasarla en un pendrive):
`python bajar_modelos.py` baja los modelos a `models/` y la página los usa de ahí.

No se puede abrir `index.html` con doble clic: WebGPU y los módulos de JavaScript exigen que la página venga de `localhost` o de `https`.

## Como link

Subí esta carpeta (sin `models/`) a GitHub Pages u otro hosting estático con https.
Quien la abre baja los modelos una vez; después la página y los modelos quedan en su navegador y anda sin internet.
Si el navegador se queda sin espacio, puede borrar lo guardado y habría que volver a bajarlo.

## Qué hay adentro

- `index.html`, `app.js`: la página.
- `sw.js`: guarda la página y las librerías para abrir sin internet.
- `lib/`: Transformers.js 4.3.2, Diffusers.js 0.0.1-preview.2, ONNX Runtime (wasm) y las fuentes. Todo local, nada de CDN.
- `servidor.py`: servidor local con soporte para archivos grandes.
- `bajar_modelos.py`: baja los modelos a `models/`.
