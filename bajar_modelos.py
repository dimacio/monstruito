"""Baja los modelos a la carpeta models/ para usar el monstruito sin internet desde el principio.

Uso:  python bajar_modelos.py            (escritores + pintor grande, unos 6 GB)
      python bajar_modelos.py escritor   (solo los escritores, unos 1,7 GB)

No es obligatorio: sin esto, la página baja los modelos la primera vez y los guarda en el navegador.
"""
import os
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELOS = os.path.join(AQUI, "models")

ESCRITOR_CHICO = ("onnx-community/Qwen2.5-0.5B-Instruct", ["*.json", "onnx/model_quantized.onnx*"])   # celular / sin GPU
ESCRITOR_GRANDE = ("onnx-community/Qwen2.5-1.5B-Instruct", ["*.json", "onnx/model_q4f16.onnx*"])   # compu con GPU
PINTOR = ("prism-ml/bonsai-image-ternary-4B-mlx-2bit", None)

try:
    from huggingface_hub import snapshot_download
except ImportError:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--user", "huggingface_hub"])
    from huggingface_hub import snapshot_download

lista = [ESCRITOR_CHICO, ESCRITOR_GRANDE] + ([] if "escritor" in sys.argv[1:] else [PINTOR])
for repo, patrones in lista:
    print(f"Bajando {repo} …")
    snapshot_download(repo_id=repo, local_dir=os.path.join(MODELOS, repo), allow_patterns=patrones)

with open(os.path.join(MODELOS, "LISTO.txt"), "w") as f:
    f.write("modelos en la carpeta\n")
print("Listo. Abrí el monstruito con abrir (o python servidor.py).")
