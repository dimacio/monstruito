import torch, numpy as np
from entrenar import Red, cosas_de_ruido, NC
from datos import CLASES
red = Red(); red.load_state_dict(torch.load('/home/claude/pintorcito/ema.pt')); red.eval()
x = torch.randn(2, 1, 32, 32); t = torch.tensor([500, 500]); y = torch.tensor([0, NC])
torch.onnx.export(red, (x, t, y), '/home/claude/monstruito/lib/pintorcito.onnx', input_names=['x', 't', 'y'], output_names=['eps'],
                  dynamic_axes={'x': {0: 'b'}, 't': {0: 'b'}, 'y': {0: 'b'}, 'eps': {0: 'b'}}, opset_version=17, dynamo=False)
print('exportado')
