// comun/js/busqueda.js
// Busqueda flexible de productos: sin tildes ni mayusculas, palabra por palabra y en cualquier orden,
// con equivalencias comunes ("inka" = "inca", "litro y medio" = "1.5 l").
// Funciones puras: no tocan la pagina ni la base de datos.

const RELLENO = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'con', 'en', 'por', 'para', 'al', 'a']);

// Palabras que se escriben distinto pero son lo mismo (ya sin tildes ni plural)
const SINONIMOS = { inka: 'inca', kola: 'cola', coka: 'coca', galletita: 'galleta', refresco: 'gaseosa', soda: 'gaseosa' };

// Frases habladas que se convierten en medida. Se aplican de la mas larga a la mas corta.
const FRASES = [
    [/\bdos litros y medio\b/g, ' 2.5l '],
    [/\btres litros y medio\b/g, ' 3.5l '],
    [/\blitro y medio\b/g, ' 1.5l '],
    [/\bmedio litro\b/g, ' 500ml '],
    [/\bun cuarto de litro\b/g, ' 250ml '],
    [/\b(?:un|1) litro\b/g, ' 1l '],
    [/\bdos litros\b/g, ' 2l '],
    [/\btres litros\b/g, ' 3l '],
    [/\bcuatro litros\b/g, ' 4l '],
    [/\bcinco litros\b/g, ' 5l ']
];

const cache = new Map();

// Deja el texto listo para comparar: devuelve la lista de palabras normalizadas.
export function palabras(texto) {
    const clave = String(texto ?? '');
    if (cache.has(clave)) return cache.get(clave);

    let t = clave.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    t = t.replace(/(\d),(\d)/g, '$1.$2');                         // 1,5 -> 1.5
    for (const [patron, cambio] of FRASES) t = t.replace(patron, cambio);
    t = t.replace(/(\d)\s*(?:litros?|lts?|lt|l)\b/g, '$1l');       // 1.5 L, 1.5 lt, 1.5 litros -> 1.5l
    t = t.replace(/(\d)\s*(?:mililitros?|mls?)\b/g, '$1ml');       // 500 ml -> 500ml
    t = t.replace(/(\d)\s*(?:kilos?|kgs?)\b/g, '$1kg');            // 2 kilos -> 2kg
    t = t.replace(/(\d)\s*(?:gramos?|grs?|g)\b/g, '$1g');          // 200 gr -> 200g
    t = t.replace(/[^a-z0-9.]+/g, ' ').replace(/(^|\s)\.+|\.+(?=\s|$)/g, ' '); // signos fuera, puntos sueltos fuera

    const lista = [];
    for (let w of t.split(/\s+/)) {
        if (!w || RELLENO.has(w)) continue;
        if (!/\d/.test(w)) {
            if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1);   // galletas -> galleta
            if (SINONIMOS[w]) w = SINONIMOS[w];
        }
        lista.push(w);
    }
    if (cache.size > 5000) cache.clear();
    cache.set(clave, lista);
    return lista;
}

// true si TODAS las palabras de la busqueda aparecen en alguno de los campos.
export function coincide(busqueda, ...campos) {
    const quiero = palabras(busqueda);
    if (!quiero.length) return true;
    const tengo = palabras(campos.filter((c) => c !== null && c !== undefined).join(' ')).join(' ');
    return quiero.every((w) => tengo.includes(w));
}
