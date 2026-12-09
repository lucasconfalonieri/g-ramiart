// Obras de la landing. Títulos provisorios (a confirmar con la artista).
// ratio = ancho / alto de la imagen ya enderezada (ver tools/meta.json).
// tech / size = soporte y medidas (se muestran junto al número de obra).
// sold: true = vendida (lleva el cartelito colgante "Vendido").
export const WORKS = [
  { slug: '01-jaguar-noche',   title: 'Jaguar en la noche',   ratio: 1.2698, tech: 'Cartón entelado', size: '30 × 20 cm' },
  { slug: '02-leon',           title: 'León',                 ratio: 0.8753, tech: 'Bastidor', size: '50 × 40 cm', sold: true },
  { slug: '03-jaguar-bosque',  title: 'Jaguar',               ratio: 0.8257, tech: 'Cartón entelado', size: '50 × 40 cm', sold: true },
  { slug: '04-salchicha',      title: 'Salchicha',            ratio: 0.7960, tech: 'Cartón entelado', size: '60 × 50 cm', sold: true },
  { slug: '05-lago-montanas',  title: 'Lago entre montañas',  ratio: 1.3982, tech: 'Bastidor', size: '70 × 50 cm' },
  { slug: '06-puente-cerezos', title: 'Puente entre cerezos', ratio: 1.5084, tech: 'Cartón entelado', size: '70 × 50 cm', sold: true },
  { slug: '07-jesus-luz',      title: 'Luz',                  ratio: 0.6453, tech: 'Bastidor', size: '60 × 40 cm', sold: true },
  { slug: '08-jesus-campo',    title: 'La mano tendida',      ratio: 0.7286, tech: 'Cartón entelado', size: '40 × 30 cm', sold: true },
  { slug: '09-buda',           title: 'Buda',                 ratio: 0.7411, tech: 'Cartón entelado', size: '24 × 18 cm' },
  { slug: '10-ganesha',        title: 'Ganesha',              ratio: 0.6698, tech: 'Bastidor', size: '30 × 20 cm' },
  { slug: '11-pareja-rio',     title: 'Río',                  ratio: 1.1914, tech: 'Cartón entelado', size: '25 × 30 cm', sold: true },
];

const WA = 'https://wa.me/5493794782206?text=';
const WA_TEXT = 'Hola! Vi tus obras en g.ramiart y quería consultarte.';
export const LINKS = {
  whatsapp: WA + encodeURIComponent(WA_TEXT),
  instagram: 'https://instagram.com/g.rami',
  tiktok: 'https://www.tiktok.com/@g.ramiart',
};

// WhatsApp con la obra ya mencionada (para las disponibles)
export const detail = w => `${w.tech} · ${w.size}`;
export const waFor = n => WA + encodeURIComponent(`Hola! Me interesa la obra N° ${String(n).padStart(2, '0')} de g.ramiart (${detail(WORKS[n - 1])}). ¿Está disponible?`);

export const img = (slug, small) => `/img/${slug}${small ? '-sm' : ''}.webp`;
