
// comun/js/rutas.js
// Calcula direcciones a partir de la raiz del proyecto, sin importar
// si el sitio esta en 127.0.0.1:5500 (Live Server) o en GitHub Pages
// (https://usuario.github.io/bodeja-J-y-L/).

// Este archivo esta en comun/js/, la raiz del proyecto esta dos carpetas arriba.
const RAIZ = new URL('../../', import.meta.url);

export function urlDe(ruta) {
    return new URL(ruta, RAIZ).href;
}
