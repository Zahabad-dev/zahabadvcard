#!/bin/sh
# Junta fuente/escena.js con three.js y deja escena.js en la raíz. Usa las librerías ya instaladas en otros proyectos.
cd "$(dirname "$0")"
NODE_PATH=../../codeva-web/node_modules node ../../consultorio-dental/node_modules/esbuild/bin/esbuild escena.js --bundle --minify --format=esm --target=es2020 --legal-comments=inline --outfile=../escena.js
