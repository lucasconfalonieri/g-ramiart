# g.ramiart

Landing de las pinturas de g.ramiart: una espiral 3D de lienzos con marco de madera que se recorre con el scroll. Tocás un cuadro y la cámara se acerca; tocás otra vez y ves el detalle.

## Desarrollo

```bash
npm install
npm run dev       # servidor local
npm run build     # genera dist/ (lo que publica Vercel)
```

## Obras

- Imágenes web en `public/img/` (`NN-nombre.webp` + versión liviana `-sm.webp`).
- Títulos y proporciones en `src/data.js`.
- Para procesar fotos nuevas: ponerlas en `imgs/`, cargar sus esquinas en `tools/prep-images.cjs` y correr `npm run images`.
- `tools/make-og.cjs` genera `public/og.jpg` (la vista previa al compartir el link).

## Contacto

WhatsApp, Instagram y TikTok se configuran en `src/data.js` (`LINKS`).
