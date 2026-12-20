// comun/js/imagenes.js
// Foto de cada producto desde Supabase Storage o imagen referencial.

import { supabase } from './supabase.js';
import { urlDe } from './rutas.js';

export const IMAGEN_REFERENCIAL = urlDe('comun/img/sin-imagen.svg');
export const BUCKET_FOTOS = 'productos';

// Controla la versión de las fotos nuevas para evitar imágenes antiguas por caché.
const versionesFoto = new Map();

export function marcarFotoNueva(codigo) {
    versionesFoto.set(String(codigo), Date.now());
}

// Solo estos caracteres sirven para el nombre de una foto en Storage.
export function codigoValidoParaFoto(codigo) {
    return /^[A-Za-z0-9._-]{1,30}$/.test(String(codigo || ''));
}

// Nombre del archivo dentro del bucket.
export function claveFotoProducto(codigo, miniatura = false) {
    return `${codigo}${miniatura ? '_m' : ''}.jpg`;
}

export function urlFotoStorage(codigo, miniatura = false) {
    if (!codigoValidoParaFoto(codigo)) return null;

    const { data } = supabase.storage
        .from(BUCKET_FOTOS)
        .getPublicUrl(claveFotoProducto(codigo, miniatura));

    if (!data || !data.publicUrl) return null;

    const version = versionesFoto.get(String(codigo));

    return version
        ? `${data.publicUrl}?v=${version}`
        : data.publicUrl;
}

export function urlImagenProducto(codigo) {
    return urlDe(`imagenes/productos/${encodeURIComponent(codigo)}.jpg`);
}

// Devuelve un <img> listo para insertar en la página.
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

        if (i < fuentes.length) {
            img.src = fuentes[i];
        }
    });

    img.src = fuentes[0];

    return img;
}
