// Monstruito local: escritor (Transformers.js) + pintor (Diffusers.js), todo en el navegador.
const $ = (id) => document.getElementById(id);

const ESCRITOR_ID = new URLSearchParams(location.search).get('escritor') || 'onnx-community/Qwen2.5-0.5B-Instruct';
const PINTOR_ID = 'prism-ml/bonsai-image-ternary-4B-mlx-2bit';
const MAX_FICHAS = 60;   // palabras (fichas) por respuesta
const TOP_K = 40;        // cuántas fichas considera
const LADO = 512;        // tamaño de la pintura
const PASADAS = 4;

// ── Criaturas: mismo modelo, distinto carácter ──────────────────────────────
const CRIATURAS = [
  { id: 'brote', nombre: 'Brote', caracter: 'prudente: casi siempre pega la ficha más grande', temp: 0.35, color: '#2a9d8f', ojos: 2,
    sistema: 'Sos Brote, una criatura tranquila y prudente. Respondés en castellano rioplatense, corto y claro, en dos o tres oraciones.' },
  { id: 'chispa', nombre: 'Chispa', caracter: 'juguetona: a veces se tienta con otra ficha', temp: 0.8, color: '#f4a300', ojos: 3,
    sistema: 'Sos Chispa, una criatura juguetona. Respondés en castellano rioplatense, con humor y alguna imagen visual, en dos o tres oraciones.' },
  { id: 'niebla', nombre: 'Niebla', caracter: 'soñadora: se anima a las fichas chiquitas', temp: 1.15, color: '#9b7cf0', ojos: 1,
    sistema: 'Sos Niebla, una criatura soñadora y surrealista. Respondés en castellano como si contaras un sueño, en dos o tres oraciones.' },
  { id: 'grumo', nombre: 'Grumo', caracter: 'gruñona pero cariñosa', temp: 0.6, color: '#ff6b8b', ojos: 2, cejas: true,
    sistema: 'Sos Grumo, una criatura gruñona pero cariñosa. Respondés en castellano rioplatense con humor seco, en dos o tres oraciones.' },
];

function guardado(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; }
}

function dibujo(c) {
  const ojos = [];
  const xs = c.ojos === 1 ? [100] : c.ojos === 2 ? [78, 122] : [64, 100, 136];
  const r = c.ojos === 1 ? 24 : 15;
  for (const x of xs) ojos.push(`<circle cx="${x}" cy="92" r="${r}" fill="#fff" stroke="#1d1a2f" stroke-width="4"/><circle cx="${x + 3}" cy="95" r="${r * 0.45}" fill="#1d1a2f"/>`);
  const cejas = c.cejas ? '<path d="M62 70l26 8M138 70l-26 8" stroke="#1d1a2f" stroke-width="6" stroke-linecap="round"/>' : '';
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
    <path d="M100 22c44 0 70 34 70 78 0 40-14 78-26 78-8 0-10-14-18-14s-10 14-26 14-18-14-26-14-10 14-18 14c-12 0-26-38-26-78 0-44 26-78 70-78z" fill="${c.color}" stroke="#1d1a2f" stroke-width="5"/>
    ${ojos.join('')}${cejas}
    <path d="M80 130q20 16 40 0" fill="none" stroke="#1d1a2f" stroke-width="5" stroke-linecap="round"/></svg>`;
}

// ── Sorteo ──────────────────────────────────────────────────────────────────
let cri;
async function sortear() {
  const previa = CRIATURAS.find((c) => c.id === guardado('monstruito.criatura'));
  const pintar = (c) => {
    $('bicho').innerHTML = dibujo(c);
    $('cabeza').style.setProperty('--cri', c.color);
    $('nombre').textContent = c.nombre;
  };
  if (previa) { cri = previa; }
  else {
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let i = 0; i < (quieto ? 0 : 14); i++) { pintar(CRIATURAS[i % CRIATURAS.length]); await new Promise((r) => setTimeout(r, 60 + i * 12)); }
    cri = CRIATURAS[Math.floor(Math.random() * CRIATURAS.length)];
    guardado('monstruito.criatura', cri.id);
  }
  pintar(cri);
  $('caracter').textContent = `Es ${cri.caracter}. Vive adentro de tu compu: escribe palabra por palabra y pinta a partir del ruido. Si apagás internet, sigue acá.`;
}

$('pasar').addEventListener('click', async () => {
  const link = location.href.split('#')[0];
  try { await navigator.clipboard.writeText(link); $('pasado').textContent = ' Link copiado. Si le gusta a alguien, que lo pase.'; }
  catch { $('pasado').textContent = ' ' + link; }
});

// ── Estado ──────────────────────────────────────────────────────────────────
const marcar = (id, txt, on) => { $(id).textContent = txt; $(id).classList.toggle('on', !!on); };
const red = () => marcar('st-red', navigator.onLine ? 'Internet: prendida' : 'Internet: apagada', !navigator.onLine);
addEventListener('online', red); addEventListener('offline', red); red();

let hayGPU = false;
async function revisarGPU() {
  try { hayGPU = !!(navigator.gpu && (await navigator.gpu.requestAdapter())); } catch { hayGPU = false; }
  marcar('st-gpu', hayGPU ? 'Placa de video: sí' : 'Placa de video: no (más lento)', hayGPU);
  if (!hayGPU) $('msg-pin').textContent = 'Este navegador no ofrece WebGPU: el pintor no va a poder despertar. El escritor sí, más lento.';
}

// ¿Hay modelos en la carpeta? (versión carpeta, después de correr bajar_modelos.py)
let modelosEnCarpeta = false;
async function revisarCarpeta() {
  try { const r = await fetch('./models/LISTO.txt', { cache: 'no-store' }); modelosEnCarpeta = r.ok; } catch { modelosEnCarpeta = false; }
}
// fetch que primero busca el archivo en ./models/ y si no está va a Hugging Face
async function fetchLocalPrimero(url, init) {
  const m = String(url).match(/^https:\/\/huggingface\.co\/([^/]+\/[^/]+)\/resolve\/[^/]+\/([^?]+)/);
  if (m && modelosEnCarpeta) {
    try { const r = await fetch(`./models/${m[1]}/${m[2]}`, init); if (r.ok) return r; } catch {}
  }
  return fetch(url, init);
}

function progreso(barraId, partes) {
  let a = 0, b = 0;
  for (const p of partes.values()) { a += p.loaded || 0; b += p.total || 0; }
  const barra = $(barraId); barra.hidden = false;
  barra.firstElementChild.style.width = b ? `${Math.min(100, (100 * a) / b).toFixed(1)}%` : '5%';
  return b ? `${(a / 1e6).toFixed(0)} de ${(b / 1e6).toFixed(0)} MB` : '';
}

// ── Escritor ────────────────────────────────────────────────────────────────
let T, tok, modelo, finIds = new Set(), corta = false;

$('despertar-esc').addEventListener('click', async () => {
  $('despertar-esc').disabled = true;
  try {
    T = await import('./lib/transformers.min.js');
    T.env.backends.onnx.wasm.wasmPaths = new URL('./lib/ort/', location.href).href;
    T.env.allowLocalModels = modelosEnCarpeta;
    T.env.localModelPath = './models/';
    T.env.allowRemoteModels = true;
    const partes = new Map();
    const cb = (e) => { if (e.status === 'progress') { partes.set(e.file, e); $('msg-esc').textContent = 'Bajando su memoria: ' + progreso('barra-esc', partes); } };
    $('msg-esc').textContent = 'Despertando…';
    tok = await T.AutoTokenizer.from_pretrained(ESCRITOR_ID, { progress_callback: cb });
    modelo = await T.AutoModelForCausalLM.from_pretrained(ESCRITOR_ID, {
      device: hayGPU ? 'webgpu' : 'wasm', dtype: hayGPU ? 'q4f16' : 'q8', progress_callback: cb,
    });
    for (const t of ['<|im_end|>', '<|endoftext|>']) {
      const ids = tok.encode(t, { add_special_tokens: false });
      if (ids.length === 1) finIds.add(ids[0]);
    }
    if (tok.eos_token_id != null) finIds.add(tok.eos_token_id);
    $('barra-esc').hidden = true;
    $('msg-esc').textContent = 'Despierto. Ya podés apagar internet.';
    marcar('st-esc', 'Escritor: despierto', true);
    $('escribir').disabled = false; $('desde-texto').disabled = false;
  } catch (e) {
    console.error(e);
    $('msg-esc').textContent = 'No pudo despertar: ' + (e.message || e);
    $('despertar-esc').disabled = false;
  }
});

function aFloat(h) { // float16 guardado como entero → número
  const s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff;
  if (e === 0) return s * 2 ** -14 * (f / 1024);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * 2 ** (e - 15) * (1 + f / 1024);
}
function ultimaFila(logits) {
  const [, n, V] = logits.dims, off = (n - 1) * V, d = logits.data;
  const fila = d.subarray(off, off + V);
  if (fila instanceof Uint16Array) return Float32Array.from(fila, aFloat);
  return fila;
}
function candidatas(fila, temp) {
  const top = []; // [indice, valor], de mayor a menor
  for (let i = 0; i < fila.length; i++) {
    const v = fila[i];
    if (top.length < TOP_K) { top.push([i, v]); if (top.length === TOP_K) top.sort((a, b) => b[1] - a[1]); }
    else if (v > top[TOP_K - 1][1]) {
      let j = TOP_K - 1; while (j > 0 && top[j - 1][1] < v) { top[j] = top[j - 1]; j--; } top[j] = [i, v];
    }
  }
  if (top.length < TOP_K) top.sort((a, b) => b[1] - a[1]);
  const max = top[0][1];
  const pesos = top.map(([, v]) => Math.exp((v - max) / temp));
  const suma = pesos.reduce((a, b) => a + b, 0);
  return top.map(([id], k) => ({ id, p: pesos[k] / suma }));
}
function muestrear(c) {
  let r = Math.random();
  for (const x of c) { r -= x.p; if (r <= 0) return x; }
  return c[0];
}
function liberar(salida) {
  for (const [k, v] of Object.entries(salida)) {
    if (k === 'logits') continue;
    try { if (v?.dispose) v.dispose(); else if (v && typeof v === 'object') for (const t of Object.values(v)) t?.dispose?.(); } catch {}
  }
}

function mostrarFichas(c) {
  const caja = $('fichas'); caja.textContent = '';
  const p0 = c[0].p;
  return c.slice(0, 5).map((x) => {
    const b = document.createElement('button');
    b.className = 'ficha';
    const raw = tok.decode([x.id], { skip_special_tokens: false });
    b.textContent = finIds.has(x.id) ? '(fin)' : (raw.trim() ? raw.trim() : '·');
    const esc = 0.8 + 0.8 * Math.sqrt(x.p / p0);
    b.style.fontSize = `${(16 * esc).toFixed(1)}px`;
    b.style.padding = `${(5 * esc).toFixed(0)}px ${(10 * esc).toFixed(0)}px`;
    b.dataset.id = x.id;
    caja.append(b);
    return b;
  });
}
function esperarEleccion(botones, c) {
  return new Promise((res) => {
    for (const b of botones) b.onclick = () => res(c.find((x) => x.id === +b.dataset.id));
    $('parar').onclick = () => { corta = true; res(null); };
  });
}

$('parar').addEventListener('click', () => { corta = true; });
$('escribir').addEventListener('click', async () => {
  const pregunta = $('pregunta').value.trim(); if (!pregunta) return;
  $('escribir').disabled = true; $('parar').disabled = false; corta = false;
  const hoja = $('hoja'); hoja.textContent = '';
  try {
    const msgs = [{ role: 'system', content: cri.sistema }, { role: 'user', content: pregunta }];
    let ids = tok.apply_chat_template(msgs, { add_generation_prompt: true, return_tensor: false, return_dict: false });
    if (Array.isArray(ids[0])) ids = ids[0];
    ids = Array.from(ids, Number);
    const nuevos = [];
    for (let paso = 0; paso < MAX_FICHAS && !corta; paso++) {
      const n = ids.length;
      const input_ids = new T.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, n]);
      const attention_mask = new T.Tensor('int64', new BigInt64Array(n).fill(1n), [1, n]);
      const salida = await modelo({ input_ids, attention_mask });
      const c = candidatas(ultimaFila(salida.logits), cri.temp);
      liberar(salida);
      const botones = mostrarFichas(c);
      const elegida = $('yo-elijo').checked ? await esperarEleccion(botones, c) : muestrear(c);
      if (!elegida) break;
      botones.find((b) => +b.dataset.id === elegida.id)?.classList.add('elegida');
      if (finIds.has(elegida.id)) break;
      ids.push(elegida.id); nuevos.push(elegida.id);
      const decir = (xs) => (xs.length ? tok.decode(xs, { skip_special_tokens: true }) : '');
      const antes = decir(nuevos.slice(0, -1));
      const todo = decir(nuevos);
      hoja.textContent = antes;
      const b = document.createElement('b'); b.textContent = todo.slice(antes.length); hoja.append(b);
      if (!$('yo-elijo').checked) await new Promise((r) => setTimeout(r, 120));
    }
    if (nuevos.length) hoja.textContent = tok.decode(nuevos, { skip_special_tokens: true });
  } catch (e) {
    console.error(e); hoja.textContent = 'Se trabó: ' + (e.message || e);
  }
  $('escribir').disabled = false; $('parar').disabled = true;
});

// El escritor traduce al idioma del pintor (inglés, corto)
async function traducir(texto) {
  const msgs = [
    { role: 'system', content: 'Turn the text into a short English description of a picture to paint, at most 25 words. Reply with the description only.' },
    { role: 'user', content: texto },
  ];
  const entrada = tok.apply_chat_template(msgs, { add_generation_prompt: true, return_dict: true });
  const out = await modelo.generate({ ...entrada, max_new_tokens: 50, do_sample: false });
  const nIn = entrada.input_ids.dims[1];
  return tok.batch_decode(out.slice(null, [nIn, null]), { skip_special_tokens: true })[0].trim();
}

// ── Pintor ──────────────────────────────────────────────────────────────────
const ESTILOS = ['acuarela', 'grabado', 'óleo', 'tinta china', 'collage'];
const ESTILOS_EN = { 'acuarela': 'watercolor', 'grabado': 'woodcut print', 'óleo': 'oil painting', 'tinta china': 'ink drawing', 'collage': 'paper collage' };
let estilo = 'acuarela';
$('estilos').innerHTML = ESTILOS.map((e) => `<button class="chip" aria-pressed="${e === estilo}" data-e="${e}">${e}</button>`).join('');
$('estilos').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-e]'); if (!b) return;
  estilo = b.dataset.e;
  for (const x of $('estilos').children) x.setAttribute('aria-pressed', x.dataset.e === estilo);
});
$('pasadas').innerHTML = '<i></i>'.repeat(PASADAS);
const marcarPasadas = (k) => [...$('pasadas').children].forEach((i, j) => i.classList.toggle('hecha', j < k));

let D, pipe;
$('despertar-pin').addEventListener('click', async () => {
  $('despertar-pin').disabled = true;
  try {
    D = await import('./lib/diffusers.min.js');
    const ok = await D.DiffusionPipeline.checkAvailability(PINTOR_ID);
    if (!ok.ok) throw new Error(ok.reason || 'esta placa de video no alcanza');
    const partes = new Map();
    pipe = await D.DiffusionPipeline.from_pretrained(PINTOR_ID, {
      fetch: fetchLocalPrimero,
      progress_callback: (e) => {
        if (e.phase === 'download' && e.total) { partes.set(e.component, e); $('msg-pin').textContent = 'Bajando su memoria: ' + progreso('barra-pin', partes); }
        else if (e.phase === 'loaded') $('msg-pin').textContent = `Listo: ${e.component}`;
      },
    });
    $('barra-pin').hidden = true;
    $('msg-pin').textContent = 'Despierto. Ya podés apagar internet.';
    marcar('st-pin', 'Pintor: despierto', true);
    $('pintar').disabled = false;
  } catch (e) {
    console.error(e);
    $('msg-pin').textContent = 'No pudo despertar: ' + (e.message || e);
    $('despertar-pin').disabled = false;
  }
});

$('desde-texto').addEventListener('click', () => {
  const t = $('hoja').textContent.trim();
  if (t) $('pedido').value = t;
});

// Estática animada mientras pinta
const lienzo = $('lienzo'), ctx = lienzo.getContext('2d');
const ruido = document.createElement('canvas'); ruido.width = ruido.height = LADO;
function sembrarRuido() {
  const c = ruido.getContext('2d'), img = c.createImageData(LADO, LADO);
  for (let i = 0; i < img.data.length; i += 4) { const g = Math.random() * 255; img.data[i] = g; img.data[i + 1] = Math.random() * 255; img.data[i + 2] = g; img.data[i + 3] = 255; }
  c.putImageData(img, 0, 0);
}
let estatica = 0;
function animarEstatica() { sembrarRuido(); ctx.drawImage(ruido, 0, 0); estatica = requestAnimationFrame(animarEstatica); }

async function revelar(bitmap) { // recreación lenta del camino ruido → imagen
  sembrarRuido();
  const dur = 2600, t0 = performance.now();
  await new Promise((fin) => {
    const cuadro = (ahora) => {
      const t = Math.min(1, (ahora - t0) / dur);
      ctx.filter = `blur(${((1 - t) * 18).toFixed(1)}px)`; ctx.drawImage(bitmap, 0, 0, LADO, LADO);
      ctx.filter = 'none'; ctx.globalAlpha = (1 - t) ** 1.5; ctx.drawImage(ruido, 0, 0); ctx.globalAlpha = 1;
      marcarPasadas(Math.ceil(t * PASADAS));
      t < 1 ? requestAnimationFrame(cuadro) : fin();
    };
    requestAnimationFrame(cuadro);
  });
}

$('pintar').addEventListener('click', async () => {
  const pedido = $('pedido').value.trim(); if (!pedido) return;
  $('pintar').disabled = true; $('guardar').hidden = true; marcarPasadas(0);
  try {
    let prompt = pedido;
    if (modelo) { $('msg-pin').textContent = 'El escritor se lo traduce al pintor…'; prompt = await traducir(pedido); }
    prompt = `${prompt}, ${ESTILOS_EN[estilo]}`;
    $('msg-pin').textContent = `Pintando: "${prompt}"`;
    animarEstatica();
    const { images } = await pipe({
      prompt, width: LADO, height: LADO, num_inference_steps: PASADAS,
      generator: new D.Generator().manual_seed(Math.floor(Math.random() * 1e9)),
      progress_callback: (etapa, paso) => { if (etapa === 'denoise' && paso) marcarPasadas(paso); },
    });
    cancelAnimationFrame(estatica);
    const blob = await images[0].toBlob();
    await revelar(await createImageBitmap(blob));
    const a = $('guardar'); a.href = URL.createObjectURL(blob); a.hidden = false;
    $('msg-pin').textContent = 'Terminó. Cada vez sale distinta: el ruido de partida es otro.';
  } catch (e) {
    cancelAnimationFrame(estatica); console.error(e);
    $('msg-pin').textContent = 'Se trabó: ' + (e.message || e);
  }
  $('pintar').disabled = false;
});

// ── Ilustración: cuatro pasadas sobre una forma simple ──────────────────────
function tira() {
  const caja = $('tira'), N = 96;
  const forma = document.createElement('canvas'); forma.width = forma.height = N;
  const f = forma.getContext('2d');
  f.fillStyle = '#2747d6'; f.fillRect(0, 0, N, N);
  f.fillStyle = '#ffd23f'; f.beginPath(); f.arc(N / 2, N * 0.42, N * 0.2, 0, 7); f.fill();
  f.fillStyle = '#e83f6f'; f.fillRect(0, N * 0.72, N, N * 0.28);
  const base = f.getImageData(0, 0, N, N).data;
  [1, 0.7, 0.4, 0].forEach((nivel) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'), img = x.createImageData(N, N);
    for (let i = 0; i < img.data.length; i += 4) {
      for (let k = 0; k < 3; k++) img.data[i + k] = base[i + k] * (1 - nivel) + Math.random() * 255 * nivel;
      img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0); caja.append(c);
  });
}

// ── Arranque ────────────────────────────────────────────────────────────────
tira();
sembrarRuido(); ctx.drawImage(ruido, 0, 0);
sortear();
revisarGPU();
revisarCarpeta();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
