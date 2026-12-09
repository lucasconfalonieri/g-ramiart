import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORKS, LINKS, img } from './data.js';
import { fillIcons } from './icons.js';

const $ = s => document.querySelector(s);
const N = WORKS.length;
const SMALL = Math.min(innerWidth, innerHeight) < 700;
const TOUCH = matchMedia('(pointer: coarse)').matches;
// "kick" marca actividad: el render se pausa solo cuando no hay nada moviéndose ni interacción (ahorra batería y calor)
let lastActive = performance.now();
function kick() { lastActive = performance.now(); }
for (const ev of ['scroll', 'pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(ev, kick, { passive: true });
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// ---------- Contenido fijo ----------
document.querySelectorAll('[data-link]').forEach(a => { a.href = LINKS[a.dataset.link]; });
fillIcons();
document.documentElement.style.setProperty('--n', N);
$('.year').textContent = new Date().getFullYear();
$('#srList').innerHTML = WORKS.map(w => `<li>${w.title}</li>`).join('');

// ---------- Render (si no hay WebGL, se muestra una grilla simple) ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true });
} catch {
  document.body.classList.add('no-webgl');
  $('#fallbackGrid').innerHTML = WORKS.map(w =>
    `<figure${w.sold ? ' class="sold"' : ''}><img src="${img(w.slug, true)}" alt="${w.title}" loading="lazy"></figure>`).join('');
  throw new Error('WebGL no disponible: se muestra la grilla');
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0b09);
scene.fog = new THREE.Fog(0x0d0b09, 6, 15);
const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;   // reflejos suaves en la madera
scene.environment = envMap;
scene.environmentIntensity = 0.35;
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 60);

scene.add(new THREE.AmbientLight(0xfff1dc, 0.6));
const key = new THREE.SpotLight(0xffe2b8, 70, 22, Math.PI / 5, 0.6, 1.6);
key.position.set(0, 4, 9); scene.add(key, key.target);

// ---------- Carga con barra de progreso ----------
const manager = new THREE.LoadingManager();
manager.onProgress = (_, done, total) => { $('.loader .bar b').style.transform = `scaleX(${done / total})`; };
let loaded = false;
manager.onLoad = () => { loaded = true; kick(); setTimeout(() => $('.loader').classList.add('done'), 300); };
const loader = new THREE.TextureLoader(manager);

// ---------- Marco de madera ----------
const woodTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#b58b5a'; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${90 + Math.random() * 40},${55 + Math.random() * 25},25,${0.15 + Math.random() * 0.25})`;
    g.lineWidth = 0.5 + Math.random() * 2; g.beginPath();
    const y = Math.random() * 64; g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 2.5);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
// Todo el marco (listones claros, listón interno oscuro y el bastidor) es UNA sola malla por cuadro:
// el tono de cada parte va en colores por vértice que tiñen la veta. Así cada cuadro son 2 llamadas
// de dibujo (marco + pintura) en vez de 14, que es lo que más pesa en el celular.
const frameMat = new THREE.MeshStandardMaterial({ map: woodTex, vertexColors: true, roughness: 0.65 });
const frameLite = new THREE.MeshLambertMaterial({ map: woodTex, vertexColors: true });   // versión liviana
const base = new THREE.Color(0xb58b5a);
const tint = hex => { const c = new THREE.Color(hex); return [c.r / base.r, c.g / base.g, c.b / base.b]; };
const T_WOOD = [1, 1, 1], T_DARK = tint(0x5a3d22), T_SIDE = tint(0x2a241d);
function box(w, h, d, x, y, z, rgb) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) col.set(rgb, k * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function bars(out, W, H, fw, depth, z, rgb) {
  out.push(box(W + fw * 2, fw, depth, 0, H / 2 + fw / 2, z, rgb), box(W + fw * 2, fw, depth, 0, -H / 2 - fw / 2, z, rgb),
           box(fw, H, depth, -W / 2 - fw / 2, 0, z, rgb), box(fw, H, depth, W / 2 + fw / 2, 0, z, rgb));
}
function frameGeometry(wd, h) {
  const parts = [box(wd, h, 0.06, 0, 0, 0.01, T_SIDE)];          // bastidor (atrás del lienzo)
  bars(parts, wd, h, 0.035, 0.1, 0.02, T_DARK);                    // listón interno
  bars(parts, wd + 0.07, h + 0.07, 0.15, 0.12, 0, T_WOOD);         // marco
  return mergeGeometries(parts);
}
const PAD = 0.37; // lo que suma el marco alrededor del cuadro

// ---------- Espiral de cuadros ----------
const R = 3.4, STEP = (Math.PI * 2) / 6.5, DY = 0.95, GROW = 1.12;
const helix = new THREE.Group(); scene.add(helix);
const items = WORKS.map((w, i) => {
  const h = 2.2, wd = h * w.ratio;
  const tex = loader.load(img(w.slug, SMALL));
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = SMALL ? 4 : 8;
  const mats = { std: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), lite: new THREE.MeshLambertMaterial({ map: tex }) };
  const art = new THREE.Mesh(new THREE.PlaneGeometry(wd, h), mats.std);
  art.position.z = 0.041;   // apenas delante del bastidor
  const g = new THREE.Group();
  const a = i * STEP;
  g.position.set(Math.sin(a) * R, -i * DY, Math.cos(a) * R);
  g.rotation.y = a;
  const frame = new THREE.Mesh(frameGeometry(wd, h), frameMat);
  g.add(art, frame);
  g.traverse(o => { if (o.isMesh) o.userData.i = i; });   // tocar el cuadro o el marco cuenta igual
  helix.add(g);
  return { g, art, frame, mats, wd, h, slug: w.slug, hi: !SMALL };
});
// En el celular se cargan versiones livianas; al acercarse a un cuadro se trae la imagen en alta
const hiLoader = new THREE.TextureLoader();
function loadHi(it) {
  if (it.hi) return; it.hi = true;
  hiLoader.load(img(it.slug), tex => {
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    it.mats.std.map.dispose();
    for (const m of [it.mats.std, it.mats.lite]) { m.map = tex; m.needsUpdate = true; }
    kick();
  });
}

// ---------- Cartel "VENDIDO" en el marco de las obras vendidas ----------
// Tres estilos para elegir con ?cartel=placa | cinta | colgante (por defecto: placa)
const CARTEL = new URLSearchParams(location.search).get('cartel') || 'placa';
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// texto con espaciado entre letras (no todos los navegadores lo soportan en canvas)
function spaced(g, text, cx, cy, gap) {
  const ws = [...text].map(ch => g.measureText(ch).width);
  let x = cx - (ws.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  g.textAlign = 'left'; g.textBaseline = 'middle';
  [...text].forEach((ch, k) => { g.fillText(ch, x, cy); x += ws[k] + gap; });
}
const FRAME_OUT = 0.185;   // cuánto sobresale el marco desde el borde de la pintura
const SIGNS = {
  // Placa dorada atornillada en el listón de abajo, como las chapitas de los museos
  placa: () => {
    const tex = canvasTex(640, 160, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#ecd08c'); grd.addColorStop(0.45, '#c99a4b'); grd.addColorStop(1, '#94692a');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(70,45,10,.6)'; g.lineWidth = 5; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = 'rgba(70,45,10,.55)';
      for (const x of [34, w - 34]) { g.beginPath(); g.arc(x, h / 2, 7, 0, Math.PI * 2); g.fill(); }   // tornillos
      g.fillStyle = '#3b2a0e'; g.font = '700 62px Manrope, sans-serif';
      spaced(g, 'VENDIDO', w / 2, h / 2 + 3, 16);
    });
    const front = new THREE.MeshLambertMaterial({ map: tex }), side = new THREE.MeshLambertMaterial({ color: 0x9c7430 });
    const geo = new THREE.BoxGeometry(0.74, 0.185, 0.02);
    return it => {
      const m = new THREE.Mesh(geo, [side, side, side, side, front, side]);
      m.position.set(0, -it.h / 2 - 0.11, 0.07);
      return m;
    };
  },
  // Cinta roja cruzando la esquina superior derecha del marco
  cinta: () => {
    const a1 = 0.4, a2 = 0.72, r2 = Math.SQRT2;
    const tex = canvasTex(1024, 220, (g, w, h) => {
      g.fillStyle = '#a8231b'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,240,220,.85)'; g.fillRect(0, 16, w, 4); g.fillRect(0, h - 20, w, 4);
      g.fillStyle = '#fbefe0'; g.font = '700 84px Manrope, sans-serif';
      spaced(g, 'VENDIDO', w / 2, h / 2 + 4, 12);
    });
    // trapecio que sigue el corte de la esquina; la textura se alinea con la diagonal
    const pts = [[-a2, 0], [0, -a2], [0, -a1], [-a1, 0]];
    const pos = [], uv = [];
    for (const [x, y] of pts) {
      const s = (x - y) / r2, t = (x + y) / r2;
      pos.push(x, y, 0); uv.push((s + a2 / r2) / (2 * a2 / r2), (t + a2 / r2) / ((a2 - a1) / r2));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    return it => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(it.wd / 2 + FRAME_OUT, it.h / 2 + FRAME_OUT, 0.066);
      return m;
    };
  },
  // Cartelito de papel colgando de un clavito en la esquina inferior derecha
  colgante: () => {
    const W = 0.66, H = 0.34, hole = 0.12;   // hole = posición del agujerito (fracción del ancho)
    const tex = canvasTex(500, 260, (g, w, h) => {
      g.fillStyle = '#f1e8d8'; g.beginPath();
      // la punta y el agujerito quedan a la derecha: el cartel cuelga hacia adentro del cuadro y no se sale de la pantalla
      g.moveTo(0, 0); g.lineTo(w - 70, 0); g.lineTo(w, h / 2); g.lineTo(w - 70, h); g.lineTo(0, h); g.closePath(); g.fill();
      g.fillStyle = 'rgba(120,90,50,.18)'; g.fillRect(0, h - 10, w - 70, 10);
      g.fillStyle = '#0d0b09'; g.beginPath(); g.arc(w * (1 - hole), h / 2, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2b2116'; g.font = 'italic 300 96px Fraunces, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Vendido', w * 0.42, h / 2 + 4);
    });
    const tagMat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const tagGeo = new THREE.PlaneGeometry(W, H).translate(-W * (0.5 - hole), 0, 0);  // el origen queda en el agujerito
    const strMat = new THREE.MeshLambertMaterial({ color: 0x3a2c1c });
    const strGeo = new THREE.BoxGeometry(0.008, 0.2, 0.004).translate(0, -0.1, 0);
    const nail = new THREE.SphereGeometry(0.018, 12, 8);
    return it => {
      const grp = new THREE.Group();
      grp.position.set(it.wd / 2 - 0.05, -it.h / 2 - 0.11, 0.075);
      const n = new THREE.Mesh(nail, new THREE.MeshLambertMaterial({ color: 0x8a6a3a }));
      const swing = new THREE.Group();
      const str = new THREE.Mesh(strGeo, strMat);
      const tag = new THREE.Mesh(tagGeo, tagMat);
      tag.position.y = -0.2; tag.rotation.z = 0.38;
      swing.add(str, tag);
      grp.add(n, swing);
      grp.userData.swing = swing;
      return grp;
    };
  },
};
const signs = [];
(async () => {
  // esperar las tipografías para dibujar el texto con la fuente correcta
  await Promise.all([document.fonts.load('700 62px Manrope'), document.fonts.load('italic 300 96px Fraunces')]).catch(() => {});
  const make = (SIGNS[CARTEL] || SIGNS.placa)();
  items.forEach((it, i) => {
    if (!WORKS[i].sold) return;
    const s = make(it);
    s.traverse(o => { if (o.isMesh) o.userData.i = i; });
    it.g.add(s); signs.push(s);
  });
  kick();
})();

// Polvo dorado flotando en la luz
const P = SMALL ? 300 : 600, pos = new Float32Array(P * 3);
for (let i = 0; i < P; i++) { pos[i * 3] = (Math.random() - .5) * 16; pos[i * 3 + 1] = (Math.random() - .5) * 14; pos[i * 3 + 2] = (Math.random() - .5) * 12; }
const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
  new THREE.PointsMaterial({ color: 0xc99a4b, size: 0.025, transparent: true, opacity: 0.55, depthWrite: false }));
scene.add(dust);

// ---------- Responsive ----------
// El dibujo 3D siempre copia el tamaño REAL del canvas en pantalla (si no, se ve estirado).
// Pasa al abrir desde WhatsApp/Instagram: el navegador interno se abre con animación y la pantalla
// cambia de tamaño mientras carga. Por eso se vigila el canvas con ResizeObserver y además en cada frame.
// El canvas mide el alto "grande" de la pantalla (100lvh): la barra del navegador al scrollear no lo cambia.
let vw = 0, vh = 0, maxS = 1, lastW = 0;
function syncSize() {
  const c = renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
  if (w === vw && h === vh) return;
  vw = w; vh = h;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 50 : 42;
  camera.updateProjectionMatrix();
  kick();
}
// el largo del scroll se recalcula solo si cambia el ancho (la barra del navegador no lo mueve)
const updateScrollLength = () => { maxS = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
addEventListener('resize', () => {
  if (innerWidth !== lastW) { lastW = innerWidth; updateScrollLength(); }
  syncSize();
});
new ResizeObserver(syncSize).observe(renderer.domElement);
syncSize(); lastW = innerWidth; updateScrollLength();
addEventListener('load', updateScrollLength);

// ---------- Calidad adaptable ----------
// alta: resolución 2x (compu) o 1.5x (celular), materiales con reflejos y polvo dorado
// media: resolución 1.25x · liviana: resolución 1x, materiales simples y sin polvo
// Arranca en alta; si el equipo no sostiene ~48 fps mientras se mueve, baja un escalón solo (nunca vuelve a subir).
// Se puede forzar con ?q=alta | media | liviana
const LEVELS = [
  { name: 'alta',    dpr: SMALL ? 1.5 : 2, rich: true },
  { name: 'media',   dpr: 1.25,            rich: true },
  { name: 'liviana', dpr: 1,               rich: false },
];
const forced = LEVELS.findIndex(l => l.name === new URLSearchParams(location.search).get('q'));
let level = -1;
function setQuality(n) {
  level = n; const L = LEVELS[n];
  renderer.setPixelRatio(Math.min(devicePixelRatio, L.dpr));
  renderer.setSize(vw, vh, false);
  scene.environment = L.rich ? envMap : null;
  dust.visible = L.rich;
  items.forEach(it => { it.art.material = L.rich ? it.mats.std : it.mats.lite; it.frame.material = L.rich ? frameMat : frameLite; });
  kick();
}
setQuality(forced >= 0 ? forced : 0);
let win = { t: 0, f: 0, bad: 0 }, hold = 2.5;
function adapt(dt) {
  if (forced >= 0 || level >= LEVELS.length - 1 || !loaded || focus) return;
  // pestaña oculta o un frame muy largo (p. ej. volver de otra app): no cuenta como lentitud del equipo
  if (document.hidden || dt > 0.2) { win = { t: 0, f: 0, bad: 0 }; return; }
  if (hold > 0) { hold -= dt; return; }          // tiempo de gracia tras cargar o cambiar de nivel
  win.t += dt; win.f++;
  if (win.t < 1.5) return;
  win.bad = win.f / win.t < 48 ? win.bad + 1 : 0;
  win.t = 0; win.f = 0;
  if (win.bad >= 2) { win.bad = 0; hold = 2; setQuality(level + 1); }
}
// Distancia de cámara para que el cuadro (con marco) ocupe fh del alto y fw del ancho
function fitDist(it, fh, fw) {
  const W = (it.wd + PAD) * GROW, H = (it.h + PAD) * GROW;
  const tv = Math.tan(camera.fov * Math.PI / 360);
  return Math.max(H / (2 * tv * fh), W / (2 * tv * camera.aspect * fw));
}

// ---------- Scroll → espiral (fluido, con una pausa suave en cada cuadro) ----------
const INTRO = 0.07, OUTRO = 0.93;
// Pausa suave: cerca de cada cuadro el giro va más lento, pero nunca se frena del todo,
// así apenas movés el dedo algo responde (antes había un tramo quieto que se sentía como retraso).
// HOLD = cuánto se frena junto a cada cuadro (0 = nada, 1 = se detiene).
const HOLD = TOUCH ? 0.55 : 0.7;
const soft = r => r - HOLD * Math.sin(2 * Math.PI * r) / (2 * Math.PI);
const maxScroll = () => maxS;
const scrollForIndex = i => Math.ceil((INTRO + (i / (N - 1)) * (OUTRO - INTRO)) * maxScroll());
let target = 0, current = 0, introT = 0, intro = 0, mx = 0, my = 0, focus = null, gate = false;
const el = { intro: $('.intro'), outro: $('.outro'), info: $('.info'), hint: $('.hint') };
el.hint.textContent = TOUCH ? 'Deslizá ← → · tocá para acercarte' : 'Clic en el cuadro para acercarte';
function onScroll() {
  const p = scrollY / maxScroll();
  const r = clamp((p - INTRO) / (OUTRO - INTRO), 0, 1) * (N - 1);
  target = Math.min(soft(r), N - 1);
  introT = Math.min(p / INTRO, 1);
  const o = clamp((p - OUTRO) / (1 - OUTRO), 0, 1);
  const inGallery = p > INTRO * 0.5 && o < 0.3;
  el.intro.style.opacity = focus ? 0 : 1 - introT;
  el.outro.style.opacity = o; el.outro.classList.toggle('live', o > 0.5);
  el.info.style.opacity = el.hint.style.opacity = inGallery && !focus ? 1 : 0;
  if (scrollY <= 1 && !focus) lockGate();
}
addEventListener('scroll', onScroll, { passive: true });

// ---------- Entrada guiada ----------
// En la portada la página no scrollea: el primer gesto hacia abajo (dedo, rueda o teclado) lleva directo
// al primer cuadro y la cámara entra volando. Así un deslizamiento fuerte no se pasa de largo.
// Al volver arriba del todo, la portada se "traba" de nuevo para el próximo ingreso.
function lockGate() { if (gate || focus) return; gate = true; document.documentElement.style.overflow = 'hidden'; }
function openGate(i = 0) {
  if (!gate) return; gate = false;
  document.documentElement.style.overflow = '';
  window.scrollTo({ top: scrollForIndex(i), behavior: 'instant' });
  onScroll();
}
let touchY = null;
addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => {
  if (gate && touchY !== null && touchY - e.touches[0].clientY > 24) { touchY = null; openGate(); }
}, { passive: true });
addEventListener('wheel', e => { if (gate && e.deltaY > 4) openGate(); }, { passive: true });
addEventListener('keydown', e => {
  if (gate && ['ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); openGate(); }
});

let shown = -1;
function setInfo(i) {
  if (i === shown) return; shown = i;
  // por ahora solo el número de cuadro (los títulos están en data.js para cuando se definan)
  $('.info .cur').textContent = String(i + 1).padStart(2, '0');
  $('.info .tot').textContent = `/ ${String(N).padStart(2, '0')}`;
  $('.info').animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'ease-out' });
}

// ---------- Modo "de cerca" ----------
// nivel 1: el cuadro llena la pantalla · nivel 2: acercamiento al punto tocado (se recorre con el mouse o arrastrando)
let pan = { u: 0, v: 0 };
const tip = $('.focus-ui .tip');
const TIP1 = 'Tocá para ver el detalle';
const TIP2 = SMALL ? 'Arrastrá para recorrer · tocá para alejar' : 'Mové el mouse para recorrer · clic para alejar';
function enterFocus(i) {
  focus = { i, level: 1, u: 0, v: 0 }; pan = { u: 0, v: 0 };
  loadHi(items[i]);
  document.body.classList.add('focus'); document.body.classList.remove('deep');
  document.documentElement.style.overflow = 'hidden';
  tip.textContent = TIP1;
  onScroll();
}
function exitFocus() {
  if (!focus) return; focus = null;
  document.body.classList.remove('focus', 'deep');
  document.documentElement.style.overflow = '';
  onScroll();
}
$('.focus-ui .x').onclick = exitFocus;
addEventListener('keydown', e => { if (e.key === 'Escape') exitFocus(); });
addEventListener('wheel', e => { if (focus && Math.abs(e.deltaY) > 8) exitFocus(); }, { passive: true });

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e) {
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(helix.children, true)[0];
}
function onTap(e) {
  const hit = pick(e);
  if (!focus) {
    if (!hit) return;
    const i = hit.object.userData.i;
    // en la portada (o si tocás otro cuadro) no se abre: la página baja hasta ese cuadro
    if (introT > 0.95 && i === Math.round(current) && Math.abs(target - i) < 0.2) enterFocus(i);
    else if (gate) openGate(i);
    else window.scrollTo({ top: scrollForIndex(i), behavior: 'smooth' });
    return;
  }
  if (!hit || hit.object.userData.i !== focus.i) return exitFocus();       // tocar afuera = volver
  if (focus.level === 1) {
    const it = items[focus.i], local = it.art.worldToLocal(hit.point.clone());
    focus.level = 2; focus.u = clamp(local.x / it.wd, -0.5, 0.5); focus.v = clamp(local.y / it.h, -0.5, 0.5); pan = { u: 0, v: 0 };
    document.body.classList.add('deep'); tip.textContent = TIP2;
  } else {
    focus.level = 1; document.body.classList.remove('deep'); tip.textContent = TIP1;
  }
}

// ---------- Gestos: tocar, deslizar izquierda/derecha y arrastrar el detalle ----------
// Deslizar en horizontal gira la espiral siguiendo el dedo; al soltar va al cuadro más cercano
// (o al siguiente/anterior si fue un deslizamiento rápido). El scroll vertical sigue funcionando igual.
let down = null, swipe = null;
const swipeWidth = () => Math.min(vw, 720) * 0.55;   // cuánto hay que mover el dedo para pasar un cuadro
renderer.domElement.addEventListener('pointerdown', e => {
  const t = performance.now();
  down = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: t, v: 0, u: pan.u, v0: pan.v, moved: false };
});
addEventListener('pointermove', e => {
  mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y, t = performance.now();
  if (Math.hypot(dx, dy) > 8) down.moved = true;
  // velocidad horizontal (px/ms), suavizada
  if (t > down.lt) { down.v = down.v * 0.6 + ((e.clientX - down.lx) / (t - down.lt)) * 0.4; down.lx = e.clientX; down.lt = t; }
  if (focus && focus.level === 2) {
    if (down.moved && e.pointerType !== 'mouse') { pan.u = down.u - dx / innerWidth * 0.5; pan.v = down.v0 + dy / innerHeight * 0.5; }
    return;
  }
  if (!swipe && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    if (gate) { openGate(); down = null; return; }               // en la portada, deslizar también entra
    swipe = { base: focus ? focus.i : clamp(Math.round(current), 0, N - 1), off: 0 };
    try { renderer.domElement.setPointerCapture(e.pointerId); } catch {}
  }
  if (swipe) { swipe.off = -dx / swipeWidth(); kick(); }
});
function endSwipe() {
  const fast = Math.abs(down.v) > 0.35;
  const atEnd = !focus && swipe.base === N - 1 && swipe.off > 0.3;  // pasar el último lleva al contacto
  // rápido = pasa al siguiente/anterior aunque el dedo se haya movido poco; lento = el más cercano
  let dest = fast ? swipe.base - Math.sign(down.v) * Math.max(1, Math.round(Math.abs(swipe.off)))
                  : Math.round(swipe.base + swipe.off);
  dest = clamp(dest, 0, N - 1);
  swipe = null;
  if (atEnd) { window.scrollTo({ top: maxScroll(), behavior: 'smooth' }); return; }
  if (focus) { focus.i = dest; loadHi(items[dest]); }
  window.scrollTo({ top: scrollForIndex(dest), behavior: 'instant' });
  onScroll();
}
addEventListener('pointerup', e => {
  if (swipe && down) endSwipe();
  else if (down && !down.moved && e.target === renderer.domElement) onTap(e);
  down = null;
});
addEventListener('pointercancel', () => { down = null; swipe = null; });

// ---------- Medidor de rendimiento (agregar ?debug a la URL) ----------
const DEBUG = new URLSearchParams(location.search).has('debug');
const dbg = DEBUG && Object.assign(document.body.appendChild(document.createElement('pre')), {
  style: 'position:fixed;left:8px;top:64px;z-index:99;margin:0;padding:8px 10px;font:11px/1.4 monospace;color:#9f9;background:rgba(0,0,0,.75);border-radius:6px;pointer-events:none',
});
let fFrames = 0, fT0 = performance.now(), fWorst = 0, fLast = performance.now();
function meter() {
  const now = performance.now(), dt = now - fLast; fLast = now;
  fFrames++; fWorst = Math.max(fWorst, dt);
  if (now - fT0 >= 1000) {
    const fps = fFrames * 1000 / (now - fT0), info = renderer.info.render;
    dbg.textContent = `fps ${fps.toFixed(0)}  peor ${fWorst.toFixed(0)}ms  calidad ${LEVELS[level].name}\ndraw calls ${info.calls}  tris ${info.triangles}\ndpr ${renderer.getPixelRatio()}  canvas ${renderer.domElement.width}x${renderer.domElement.height}`;
    window.__perf = { fps, worst: fWorst, calls: info.calls, tris: info.triangles };
    fFrames = 0; fT0 = now; fWorst = 0;
  }
}

// ---------- Loop ----------
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(0, 3, R + 16), camLook = new THREE.Vector3(0, -3, R - 2);
const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
let camZ = R + 7;
// suavizado independiente de los fps: si el teléfono baja a 30 fps, el movimiento no se vuelve lento
let dt = 1 / 60;
const sm = k => 1 - Math.pow(1 - k, dt * 60);
let anim = 0, wasActive = false;
const SLOW = DEBUG ? +new URLSearchParams(location.search).get('slow') || 0 : 0;   // ?debug&slow=25 simula un equipo lento
function tick() {
  requestAnimationFrame(tick);
  syncSize();   // red de seguridad por si el navegador no avisó el cambio de tamaño
  const rawDt = clock.getDelta();
  dt = Math.min(rawDt, 0.1);
  const t = anim;
  const goal = swipe ? clamp(swipe.base + swipe.off, -0.35, N - 0.65) : focus ? focus.i : target;
  // con el dedo el seguimiento es casi directo (iOS/Android ya suavizan el scroll); con la rueda, algo más suave
  current += (goal - current) * sm(focus ? 0.07 : TOUCH ? 0.3 : 0.12);
  helix.rotation.y = -current * STEP;
  helix.position.y = current * DY;
  const ai = clamp(Math.round(current), 0, N - 1), it = items[ai];
  setInfo(ai);
  items.forEach((x, i) => {
    const act = Math.max(0, 1 - Math.abs(i - current) * 1.6);   // 1 = cuadro al frente
    x.g.scale.setScalar(1 + act * (GROW - 1));
    x.g.position.y = -i * DY + Math.sin(t * 0.8 + i) * 0.04 * (1 - act);
  });

  intro += (introT - intro) * sm(0.06);
  const far = 1 - intro;   // al principio la cámara está lejos viendo toda la espiral
  scene.fog.near = 6 + far * 8; scene.fog.far = 15 + far * 12;
  const tv = Math.tan(camera.fov * Math.PI / 360);

  if (focus && focus.level === 2) {
    const d = fitDist(it, 0.92, 0.94) / 2.6;   // detalle ~2.6x
    const mu = SMALL ? 0 : mx * 0.6, mv = SMALL ? 0 : -my * 0.6;
    const u = clamp(focus.u + pan.u + mu, -0.42, 0.42), v = clamp(focus.v + pan.v + mv, -0.42, 0.42);
    const x = u * it.wd * GROW, y = v * it.h * GROW;
    wantPos.set(x, y, R + d); wantLook.set(x, y, R);
  } else if (focus) {
    const d = fitDist(it, 0.86, 0.86);
    wantPos.set(mx * 0.12, -my * 0.08, R + d); wantLook.set(0, 0, R);
  } else {
    camZ += (R + fitDist(it, 0.6, SMALL ? 0.86 : 0.62) - camZ) * sm(0.05);
    const lift = (camZ - R) * tv * 0.08;   // deja aire abajo para el título
    wantPos.set(mx * 0.8, -my * 0.5 - lift + far * 3.2, camZ + far * 9);
    wantLook.set(0, -lift - far * 3.5, R - 2);
  }
  const k = focus ? 0.08 : 0.2;
  camPos.lerp(wantPos, sm(k)); camLook.lerp(wantLook, sm(k));
  camera.position.copy(camPos); camera.lookAt(camLook);

  // ¿hay algo moviéndose? si no, y nadie toca nada hace 1.5 s, no se vuelve a dibujar el mismo cuadro
  const moving = Math.abs(goal - current) > 1e-3 || Math.abs(introT - intro) > 1e-3 ||
    camPos.distanceToSquared(wantPos) > 1e-6 || camLook.distanceToSquared(wantLook) > 1e-6;
  if (!moving && performance.now() - lastActive > 1500) {
    wasActive = false;
    if (DEBUG) dbg.dataset.pausa = '1';
    return;
  }
  anim += dt;
  dust.rotation.y = t * 0.02; dust.position.y = Math.sin(t * 0.2) * 0.2;
  for (let k = 0; k < signs.length; k++) { const sw = signs[k].userData.swing; if (sw) sw.rotation.z = Math.sin(t * 1.4 + k) * 0.05; }   // el cartelito se hamaca apenas
  if (SLOW) { const s0 = performance.now(); while (performance.now() - s0 < SLOW); }
  renderer.render(scene, camera);
  if (wasActive) adapt(rawDt);       // solo se mide con frames seguidos (no justo después de una pausa)
  wasActive = true;
  if (DEBUG) meter();
}
onScroll();
tick();
window.__q = () => ({ level: LEVELS[level].name, dpr: renderer.getPixelRatio(), paused: !wasActive });
