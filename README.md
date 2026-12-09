# g.ramiart

**🌐 [gramiart.com.ar](https://gramiart.com.ar)**

Landing de las pinturas de g.ramiart: una espiral 3D de lienzos con marco de madera que se recorre con el scroll. Tocás un cuadro y la cámara se acerca; tocás otra vez y ves el detalle.

## Publicación

- Dominio: **gramiart.com.ar** (registrado en NIC Argentina, delegado a `ns1.vercel-dns.com` / `ns2.vercel-dns.com`).
- `www.gramiart.com.ar` redirige al dominio principal (ver `vercel.json`).
- Hosting en Vercel: cada push a `main` se publica solo.
- La vista previa al compartir (`og:url` / `og:image` en `index.html`) apunta a `https://gramiart.com.ar`.

## Desarrollo

```bash
npm install
npm run dev       # servidor local
npm run build     # genera dist/ (lo que publica Vercel)
```

Parámetros útiles en la URL:

- `?debug`: medidor de fps, llamadas de dibujo y nivel de calidad.
- `?q=alta|media|liviana`: fuerza un nivel de calidad (normalmente se ajusta solo según los fps).
- `?debug&slow=30`: simula un equipo lento para probar la bajada de calidad.

## Obras

- Imágenes web en `public/img/` (`NN-nombre.webp` + versión liviana `-sm.webp`).
- Títulos, proporciones, soporte (`tech`) y medidas (`size`) en `src/data.js`. Por ahora los títulos no se muestran: se ve el número de cuadro con el soporte y las medidas, que también van en el mensaje de WhatsApp.
- Obra vendida: agregar `sold: true` en `src/data.js` → le aparece el cartelito colgante "Vendido". Las demás muestran el botón "Consultar" (WhatsApp con el número de obra).
- Para procesar fotos nuevas: ponerlas en `imgs/`, cargar sus esquinas en `tools/prep-images.cjs` y correr `npm run images`.
- `tools/make-og.cjs` genera `public/og.jpg` (la vista previa al compartir el link).

## Contacto

WhatsApp, Instagram y TikTok se configuran en `src/data.js` (`LINKS`).
