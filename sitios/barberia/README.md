# Sitio de la barbería

Proyecto independiente del ERP: no usa base de datos ni variables de entorno.

## Publicar en Vercel
1. Vercel → Add New → Project → importa este mismo repositorio.
2. **Root Directory:** `sitios/barberia`. Framework Preset: Other.
3. Deploy. El sitio queda en la raíz del dominio y el QR en `/qr`.

## Editar datos
Solo `public/config.js`: nombre, WhatsApp, dirección, servicios, precios y horario.
Cuando sean reales, cambia `borrador` a `false`.

## Probar en local
Abre `public/index.html` con cualquier servidor estático (por ejemplo `npx serve public`).
El QR (`/api/qr`) solo funciona desplegado en Vercel o con `npx vercel dev`.
