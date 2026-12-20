// comun/js/imagenes.js
// Foto de cada producto. Se busca en este orden:
//   1) Supabase Storage (bucket publico "productos"): <codigo>.jpg y <codigo>_m.jpg
//   2) La carpeta del proyecto en GitHub: imagenes/productos/<codigo>.jpg
//   3) La imagen referencial (sin foto).
// Si una fuente no tiene la foto, la pagina pasa sola a la siguiente.
//
// Miniatura: para catalogos y listas (pesa muy poco). Foto normal: para el detalle.
//
// OJO: Storage y GitHub Pages distinguen mayusculas y minusculas.
// El archivo debe llamarse EXACTAMENTE como el codigo (P0012.jpg, no p0012.jpg).

import { supabase } from './supabase.js';
import { urlDe } from './rutas.js';

export const IMAGEN_REFERENCIAL = urlDe('comun/img/sin-imagen.svg');
export const BUCKET_FOTOS = 'productos';

// Solo estos caracteres sirven para el nombre de una foto en Storage.
export function codigoValidoParaFoto(codigo) {
    return /^[A-Za-z0-9._-]{1,30}$/.test(String(codigo || ''));
}

// Nombre del archivo dentro del bucket: "345312349.jpg" o "345312349_m.jpg"
export function claveFotoProducto(codigo, miniatura = false) {
    return `${codigo}${miniatura ? '_m' : ''}.jpg`;
}

export function urlFotoStorage(codigo, miniatura = false) {
    if (!codigoValidoParaFoto(codigo)) return null;
    const { data } = supabase.storage.from(BUCKET_FOTOS).getPublicUrl(claveFotoProducto(codigo, miniatura));
    return data && data.publicUrl ? data.publicUrl : null;
}

export function urlImagenProducto(codigo) {
    return urlDe(`imagenes/productos/${encodeURIComponent(codigo)}.jpg`);
}

// Devuelve un <img> listo para insertar en la pagina.
export function crearImagenProducto(codigo, textoAlternativo = '', { miniatura = false } = {}) {
    const fuentes = [];
    const mini = miniatura ? urlFotoStorage(codigo, true) : null;
    const normal = urlFotoStorage(codigo, false);
    if (mini) fuentes.push(mini);
    if (normal) fuentes.push(normal);
    fuentes.push(urlImagenProducto(codigo));
    fuentes.push(IMAGEN_REFERENCIAL);

    const img = document.createElement('img');
    img.className = 'imagen-producto';
    img.alt = textoAlternativo;
    img.loading = 'lazy';
    let i = 0;
    img.addEventListener('error', () => {
        i += 1;
        if (i < fuentes.length) img.src = fuentes[i];
    });
    img.src = fuentes[0];
    return img;
}
