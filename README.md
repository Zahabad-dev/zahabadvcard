# Ficha de contacto - Zahabad (Codeva)

PWA estática en Vercel: https://zahabad-codeva.vercel.app · también abre desde https://www.codevasoluciones.com/hola (QR de los stickers).

## Archivos

- `index.html`, `styles.css`, `script.js`: la ficha (WhatsApp, guardar contacto, compartir, QR, NFC)
- `escena.js`: logo en 3D ya compilado. **No editar:** se cambia `fuente/escena.js` y se corre `sh fuente/compilar.sh` (toma three.js de `codeva-web` y esbuild de `consultorio-dental`)
- `fuente/logo.js`: trazo del logo sacado de `mark.png`
- `qr/`: los tres QR fijos (tarjeta, sitio, portafolio); funcionan sin internet
- `trabajos/`: avances sin sonido del portafolio de codeva-web
- `fonts/`: Anton e Inter dentro del proyecto
- `vercel.json`: cabeceras de seguridad (todo se sirve desde el propio sitio) y caché

`qr.png` es de otra tarjeta (Missael): no usarlo; no se publica.

## Actualizar

Al cambiar CSS o JS, subir la versión `?v=` en `index.html` y `sw.js`, junto con `CACHE_NAME`, y hacer push a `main`.
