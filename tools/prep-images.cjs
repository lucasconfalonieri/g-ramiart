// Endereza cada foto de la obra (corrección de perspectiva) y exporta los tamaños web.
// Uso: poner las fotos originales en imgs/ y correr  npm run images
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'imgs');
const OUT = path.join(ROOT, 'public', 'img');
fs.mkdirSync(OUT, { recursive: true });

// corners: TL, TR, BR, BL in original pixel coords (null = use whole image)
const works = [
  { slug: '01-jaguar-noche',   file: 'WhatsApp Image 2026-11-26 at 17.47.54 (1).jpeg', q: null },
  { slug: '02-leon',           file: 'WhatsApp Image 2026-11-26 at 17.47.56.jpeg',     q: [[191,592],[2866,529],[2880,3564],[292,3569]] },
  { slug: '03-jaguar-bosque',  file: 'WhatsApp Image 2026-11-26 at 17.47.56 (2).jpeg', q: [[250,282],[2721,240],[2663,3110],[424,3110]] },
  { slug: '04-salchicha',      file: 'WhatsApp Image 2026-11-26 at 17.47.56 (1).jpeg', q: [[46,228],[2862,204],[2989,3819],[64,3824]] },
  { slug: '05-lago-montanas',  file: 'WhatsApp Image 2026-11-26 at 17.47.54.jpeg',     q: [[20,22],[1252,13],[1245,880],[48,893]] },
  { slug: '06-puente-cerezos', file: 'WhatsApp Image 2026-11-26 at 17.47.55 (2).jpeg', q: [[64,50],[946,46],[970,640],[54,648]] },
  { slug: '07-jesus-luz',      file: 'WhatsApp Image 2026-11-26 at 17.47.54 (2).jpeg', q: null },
  { slug: '08-jesus-campo',    file: 'WhatsApp Image 2026-12-01 at 00.22.55.jpeg',     q: [[182,922],[1988,885],[2060,3365],[264,3384]] },
  { slug: '09-buda',           file: 'WhatsApp Image 2026-11-26 at 17.47.55 (1).jpeg', q: [[118,228],[724,228],[726,1048],[118,1045]] },
  { slug: '10-ganesha',        file: 'WhatsApp Image 2026-11-26 at 17.47.56 (3).jpeg', q: [[5,140],[930,132],[958,1530],[10,1540]] },
  { slug: '11-pareja-rio',     file: 'WhatsApp Image 2026-11-26 at 17.47.55.jpeg',     q: [[0,0],[1550,0],[1550,1301],[0,1301]] },
];

// Solve homography H mapping (x,y) in dst rect -> (u,v) in src quad.
function homography(dst, src) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = dst[i], [u, v] = src[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  // Gaussian elimination
  const n = 8;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const h = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * h[c];
    h[i] = s / A[i][i];
  }
  return [...h, 1];
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

async function warp(file, q) {
  const img = sharp(path.join(SRC, file)).rotate();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;
  const w = Math.round((dist(q[0], q[1]) + dist(q[3], q[2])) / 2);
  const h = Math.round((dist(q[0], q[3]) + dist(q[1], q[2])) / 2);
  const M = homography([[0, 0], [w, 0], [w, h], [0, h]], q);
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = M[6] * x + M[7] * y + 1;
      let u = (M[0] * x + M[1] * y + M[2]) / d;
      let v = (M[3] * x + M[4] * y + M[5]) / d;
      u = Math.min(Math.max(u, 0), W - 1.001); v = Math.min(Math.max(v, 0), H - 1.001);
      const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
      const i00 = (y0 * W + x0) * C, i10 = i00 + C, i01 = i00 + W * C, i11 = i01 + C;
      const o = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) {
        out[o + c] = (data[i00 + c] * (1 - fx) + data[i10 + c] * fx) * (1 - fy)
                   + (data[i01 + c] * (1 - fx) + data[i11 + c] * fx) * fy;
      }
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } });
}

(async () => {
  const meta = [];
  for (const wk of works) {
    const base = wk.q ? await warp(wk.file, wk.q) : sharp(path.join(SRC, wk.file)).rotate();
    const buf = await base.png().toBuffer();
    const m = await sharp(buf).metadata();
    await sharp(buf).resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 }).toFile(path.join(OUT, wk.slug + '.webp'));
    await sharp(buf).resize({ width: 700, height: 700, fit: 'inside' })
      .webp({ quality: 78 }).toFile(path.join(OUT, wk.slug + '-sm.webp'));
    meta.push({ slug: wk.slug, w: m.width, h: m.height, ratio: +(m.width / m.height).toFixed(4) });
    console.log(wk.slug, m.width, 'x', m.height);
  }
  fs.writeFileSync(path.join(__dirname, 'meta.json'), JSON.stringify(meta, null, 2)); // ratios para src/data.js
})();
