// Obras de la landing. Títulos provisorios (a confirmar con la artista).
// ratio = ancho / alto de la imagen ya enderezada (ver tools/meta.json).
export const WORKS = [
  { slug: '01-jaguar-noche',   title: 'Jaguar en la noche',   ratio: 1.2698 },
  { slug: '02-leon',           title: 'León',                 ratio: 0.8753 },
  { slug: '03-jaguar-bosque',  title: 'Jaguar',               ratio: 0.8257 },
  { slug: '04-salchicha',      title: 'Salchicha',            ratio: 0.7960 },
  { slug: '05-lago-montanas',  title: 'Lago entre montañas',  ratio: 1.3982 },
  { slug: '06-puente-cerezos', title: 'Puente entre cerezos', ratio: 1.5084 },
  { slug: '07-jesus-luz',      title: 'Luz',                  ratio: 0.6453 },
  { slug: '08-jesus-campo',    title: 'La mano tendida',      ratio: 0.7286 },
  { slug: '09-buda',           title: 'Buda',                 ratio: 0.7411 },
  { slug: '10-ganesha',        title: 'Ganesha',              ratio: 0.6698 },
  { slug: '11-pareja-rio',     title: 'Río',                  ratio: 1.1914 },
];

const WA_TEXT = 'Hola! Vi tus obras en g.ramiart y quería consultarte.';
export const LINKS = {
  whatsapp: `https://wa.me/5493794782206?text=${encodeURIComponent(WA_TEXT)}`,
  instagram: 'https://instagram.com/g.rami',
  tiktok: 'https://www.tiktok.com/@g.ramiart',
};

export const img = (slug, small) => `/img/${slug}${small ? '-sm' : ''}.webp`;
