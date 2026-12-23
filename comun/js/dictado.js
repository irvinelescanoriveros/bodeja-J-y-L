
// comun/js/dictado.js
// Entiende una frase dictada o escrita y la separa en producto,
// cantidad, costo y vencimiento.
// Lo usan Nueva compra e Inventario inicial.
import { palabras, coincide } from './busqueda.js';

const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, setiembre: 9, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
const MES_RE = Object.keys(MESES).join('|');

const UNI = { cero: 0, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
const DEC = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const CENT = { cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };

function sinTildes(t) {
    return String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// "cuarenta y cinco" -> 45.
function menorACien(p, i) {
    const a = p[i];
    if (a in UNI) return [UNI[a], 1];
    if (a in DEC) {
        if (p[i + 1] === 'y' && p[i + 2] in UNI && UNI[p[i + 2]] >= 1 && UNI[p[i + 2]] <= 9) return [DEC[a] + UNI[p[i + 2]], 3];
        return [DEC[a], 1];
    }
    return null;
}

function numeroEnLetras(p, i) {
    if (p[i] === 'dos' && p[i + 1] === 'mil') {
        const resto = menorACien(p, i + 2);
        return resto ? [2000 + resto[0], 2 + resto[1]] : [2000, 2];
    }
    if (p[i] in CENT) {
        const resto = menorACien(p, i + 1);
        return resto && p[i] !== 'cien' ? [CENT[p[i]] + resto[0], 1 + resto[1]] : [CENT[p[i]], 1];
    }
    return menorACien(p, i);
}

// Cambia números dichos con letras por cifras.
export function numerosEnCifras(texto) {
    const p = sinTildes(texto).replace(/(\d),(\d)/g, '$1.$2').split(/\s+/).filter(Boolean);
    const salida = [];
    for (let i = 0; i < p.length;) {
        const n = numeroEnLetras(p, i);
        if (n) { salida.push(String(n[0])); i += n[1]; } else { salida.push(p[i]); i += 1; }
    }
    return salida.join(' ').replace(/(\d+)\s+punto\s+(\d+)/g, '$1.$2');
}

const dosCifras = (n) => String(n).padStart(2, '0');

function fechaValida(a, m, d) {
    const f = new Date(Date.UTC(a, m - 1, d));
    return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

// Busca una fecha y devuelve { iso, texto } o null.
function extraerFecha(t, hoy) {
    let m = t.match(new RegExp(`(?:\\b(?:vence|vencimiento|vencen|vencera|caduca)\\s+)?(?:\\bel\\s+)?\\b(\\d{1,2})\\s*(?:de\\s+)?(${MES_RE})\\b(?:\\s*(?:del?|,)?\\s*(\\d{4}|\\d{2})\\b)?`));
    let dia, mes, anio, texto;
    if (m) { dia = Number(m[1]); mes = MESES[m[2]]; anio = m[3]; texto = m[0]; }
    else {
        m = t.match(/(?:\bvence\s+|\bvencimiento\s+)?(?:\bel\s+)?\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4}|\d{2})\b/);
        if (!m) return null;
        dia = Number(m[1]); mes = Number(m[2]); anio = m[3]; texto = m[0];
    }
    const [hA, hM, hD] = hoy.split('-').map(Number);
    let a;
    if (anio) a = anio.length === 2 ? 2000 + Number(anio) : Number(anio);
    else a = (mes < hM || (mes === hM && dia < hD)) ? hA + 1 : hA;
    if (!fechaValida(a, mes, dia)) return { iso: null, texto, invalida: true };
    return { iso: `${a}-${dosCifras(mes)}-${dosCifras(dia)}`, texto };
}

// Busca el costo y devuelve { valor, texto } o null.
function extraerCosto(t) {
    const re = /(?:\b(?:costo|costó|cuesta|cuestan|precio|a|cada\s+(?:uno|una)\s+a)\s+(?:de\s+)?)(?:s\/\.?\s*)?(\d+(?:\.\d+)?)\s*(soles|sol|centimos|centimo)?(?:\s+(?:con\s+)?(\d{1,2})\b(?:\s*centimos?)?)?/;
    let m = t.match(re);
    if (!m) m = t.match(/(?:s\/\.?\s*)?(\d+(?:\.\d+)?)\s*(soles|sol|centimos|centimo)\b(?:\s+(?:con\s+)?(\d{1,2})\b(?:\s*centimos?)?)?/);
    if (!m) return null;
    let valor = Number(m[1]);
    if (m[2] && m[2].startsWith('centimo')) valor /= 100;
    else if (m[3] !== undefined && valor === Math.trunc(valor)) valor += Number(m[3]) / 100;
    return { valor: Math.round(valor * 10000) / 10000, texto: m[0] };
}

const UBICACIONES = { mostrador: 'Mostrador', almacen: 'Almacén', vitrina: 'Vitrina', deposito: 'Depósito', trastienda: 'Trastienda' };

// "estante B1", "ubicación 3", "en el mostrador".
function extraerEstante(t) {
    let m = t.match(/\b(?:estante|ubicacion|ubicado en|ubicada en)\s+(?:numero\s+|el\s+|la\s+)?([a-z]{1,2}\s?\d{1,2}|\d{1,3}|[a-z]+)\b/);
    if (m) {
        let v = m[1].replace(/\s+/g, '');
        if (UBICACIONES[v]) v = UBICACIONES[v];
        else if (/^[a-z]{1,2}\d{1,2}$/.test(v)) v = v.toUpperCase();
        else v = v.charAt(0).toUpperCase() + v.slice(1);
        return { valor: v, texto: m[0] };
    }
    m = t.match(new RegExp(`(?:\\b(?:en|del)\\s+(?:el\\s+|la\\s+)?)?\\b(${Object.keys(UBICACIONES).join('|')})\\b`));
    if (m) return { valor: UBICACIONES[m[1]], texto: m[0] };
    return null;
}

// "precio de venta 0.8", "se vende a 0.8".
function extraerPrecioVenta(t) {
    const m = t.match(/\b(?:precio de venta|precio venta|se vende|lo vendo|vendo|venta|vende)\s*(?:a|en|de)?\s*(?:s\/\.?\s*)?(\d+(?:\.\d+)?)\s*(soles|sol|centimos|centimo)?(?:\s+(?:con\s+)?(\d{1,2})\b(?:\s*centimos?)?)?/);
    if (!m) return null;
    let valor = Number(m[1]);
    if (m[2] && m[2].startsWith('centimo')) valor /= 100;
    else if (m[3] !== undefined && valor === Math.trunc(valor)) valor += Number(m[3]) / 100;
    return { valor: Math.round(valor * 10000) / 10000, texto: m[0] };
}

function extraerCantidad(t) {
    const unidad = '(?:unidades?|unids?|und|unds|kilos?|kgs?|paquetes?|botellas?|bolsas?|latas?|sachets?|piezas?|galletas?|sobres?)';
    let m = t.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unidad}\\b`));
    if (m) return { valor: Number(m[1]), texto: m[0] };
    m = t.match(/^\s*(?:agrega\w*\s+|anota\w*\s+|registra\w*\s+)?(\d+(?:\.\d+)?)\s+(?!l\b|ml\b|g\b|kg\b|lt\b|litros?\b)/);
    if (m) return { valor: Number(m[1]), texto: m[0].trimEnd() };
    return null;
}

const RELLENO = new Set(['vence', 'vencimiento', 'vencen', 'vencera', 'caduca', 'fecha', 'sabor', 'costo', 'cuesta', 'cuestan', 'precio', 'unidad', 'unidades', 'agrega', 'agregar', 'agregame', 'anota', 'anotar', 'compre', 'compra', 'compramos', 'registra', 'registrar', 'producto', 'cada', 'uno', 'una', 'soles', 'sol', 'con', 'por', 'el', 'la', 'los', 'las', 'de', 'del', 'a', 'y']);

function quitar(t, trozo) {
    return trozo ? t.replace(trozo, ' ') : t;
}

// Elige el producto del catálogo que mejor corresponde al texto.
export function elegirProducto(texto, productos) {
    let quiero = palabras(texto).filter((w) => !RELLENO.has(w));
    if (!quiero.length) return { producto: null, opciones: [] };
    const campos = (p) => [p.codigo, p.nombre, p.categoria && p.categoria.nombre, p.marca && p.marca.nombre];

    const sinNumeros = quiero.filter((w) => !/^\d{1,3}$/.test(w));
    const descartoNumero = sinNumeros.length > 0 && sinNumeros.length < quiero.length;
    if (sinNumeros.length) quiero = sinNumeros;

    const todo = palabras(productos.flatMap((p) => campos(p).filter(Boolean)).join(' ')).join(' ');
    const conocidas = quiero.filter((w) => todo.includes(w));
    if (!conocidas.length) return { producto: null, opciones: [] };
    let aproximado = descartoNumero || conocidas.length < quiero.length;
    quiero = conocidas;
    const consulta = quiero.join(' ');

    let lista = productos.filter((p) => coincide(consulta, ...campos(p)));
    if (!lista.length) {
        const puntaje = productos.map((p) => {
            const tengo = palabras(campos(p).filter(Boolean).join(' ')).join(' ');
            return { p, n: quiero.filter((w) => tengo.includes(w)).length };
        });
        const mejor = Math.max(0, ...puntaje.map((x) => x.n));
        if (mejor < Math.max(1, Math.ceil(quiero.length * 0.6))) return { producto: null, opciones: [] };
        lista = puntaje.filter((x) => x.n === mejor).map((x) => x.p);
        aproximado = true;
    }
    if (lista.length === 1) return { producto: lista[0], opciones: [], aproximado };
    const enNombre = lista.filter((p) => coincide(consulta, p.nombre));
    if (enNombre.length === 1) return { producto: enNombre[0], opciones: [], aproximado };
    const ordenadas = lista.slice().sort((a, b) => a.nombre.length - b.nombre.length);
    return { producto: null, opciones: ordenadas.slice(0, 6), aproximado };
}

// hoy = 'AAAA-MM-DD'
export function interpretarDictado(textoOriginal, productos, hoy) {
    const avisos = [];
    let t = ' ' + numerosEnCifras(textoOriginal).replace(/s\/\s*\.?\s*/g, 's/') + ' ';
    t = t.replace(/s\/(\d)/g, 's/ $1');

    const fecha = extraerFecha(t, hoy);
    if (fecha) t = quitar(t, fecha.texto);
    const precioVenta = extraerPrecioVenta(t);
    if (precioVenta) t = quitar(t, precioVenta.texto);
    const estante = extraerEstante(t);
    if (estante) t = quitar(t, estante.texto);
    const costo = extraerCosto(t);
    if (costo) t = quitar(t, costo.texto);
    const cant = extraerCantidad(t);
    if (cant) t = quitar(t, cant.texto);

    const { producto, opciones, aproximado } = elegirProducto(t.replace(/[^a-z0-9. ]+/g, ' '), productos);

    let vencimiento = '';
    if (fecha && fecha.invalida) avisos.push('La fecha de vencimiento no existe. Revísala.');
    else if (fecha) {
        vencimiento = fecha.iso;
        if (vencimiento < hoy) avisos.push('Esa fecha de vencimiento ya pasó. Revísala.');
    } else avisos.push('No entendí el vencimiento.');
    if (!cant) avisos.push('No entendí la cantidad.');
    if (!costo) avisos.push('No entendí el costo.');
    if (!producto && !opciones.length) avisos.push('No encontré el producto.');
    if (aproximado && (producto || opciones.length)) avisos.push('Ignoré algunas palabras para encontrar el producto. Confirma que sea el correcto.');

    return {
        producto,
        opciones,
        cantidad: cant ? cant.valor : null,
        costo: costo ? costo.valor : null,
        precioVenta: precioVenta ? precioVenta.valor : null,
        estante: estante ? estante.valor : '',
        vencimiento,
        avisos
    };
}
