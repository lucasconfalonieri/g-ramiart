// Genera public/og.jpg (vista previa al compartir el link en WhatsApp / redes)
const sharp = require('sharp');
const path = require('path');
const IMG = path.join(__dirname, '..', 'public', 'img');
(async () => {
  const W = 1200, H = 630, pick = ['03-jaguar-bosque', '02-leon', '10-ganesha'];
  const tiles = [];
  for (let k = 0; k < pick.length; k++) {
    const art = await sharp(path.join(IMG, pick[k] + '-sm.webp')).resize(230, 290, { fit: 'cover' }).toBuffer();
    const framed = await sharp(art).extend({ top: 14, bottom: 14, left: 14, right: 14, background: '#b58b5a' }).png().toBuffer();
    tiles.push({ input: framed, left: 555 + k * 180, top: k === 1 ? 140 : 190 });
  }
  const text = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <text x="70" y="300" font-family="Georgia, serif" font-size="96" fill="#efe6d8" font-weight="300">g.rami<tspan fill="#c99a4b" font-style="italic">art</tspan></text>
    <text x="74" y="360" font-family="Arial, sans-serif" font-size="26" fill="#a99d8c" letter-spacing="3">PINTURA SOBRE LIENZO</text>
  </svg>`);
  await sharp({ create: { width: W, height: H, channels: 3, background: '#0d0b09' } })
    .composite([...tiles, { input: text, left: 0, top: 0 }])
    .jpeg({ quality: 86 }).toFile(path.join(__dirname, '..', 'public', 'og.jpg'));
  console.log('og.jpg listo');
})();
