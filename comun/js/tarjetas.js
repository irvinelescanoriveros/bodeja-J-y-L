// comun/js/tarjetas.js
// Tarjeta de producto para el celular: foto, nombre, datos principales y botones.
// Se arma sin innerHTML (todo con textContent).
import { crearImagenProducto } from './imagenes.js';

function el(etiqueta, clase, texto) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
}

// lineas: textos o nodos (un nodo permite poner una parte en negrita)
// insignias: nodos ya hechos (por ejemplo crearInsignia([...]))
// acciones: botones
export function crearTarjetaProducto({ codigo, nombre, lineas = [], insignias = [], acciones = [] }) {
    const tarjeta = el('div', 'tarjeta-producto');

    const cuerpo = el('div', 'tp-cuerpo');
    cuerpo.appendChild(crearImagenProducto(codigo, nombre, { miniatura: true }));

    const texto = el('div', 'tp-texto');
    texto.appendChild(el('div', 'tp-nombre', nombre));
    for (const linea of lineas) {
        if (linea === null || linea === undefined || linea === '') continue;
        const fila = el('div', 'tp-detalle');
        if (typeof linea === 'string') fila.textContent = linea;
        else fila.appendChild(linea);
        texto.appendChild(fila);
    }
    if (insignias.length) {
        const caja = el('div', 'tp-insignias');
        caja.append(...insignias);
        texto.appendChild(caja);
    }
    cuerpo.appendChild(texto);
    tarjeta.appendChild(cuerpo);

    if (acciones.length) {
        const botones = el('div', 'tp-acciones');
        botones.append(...acciones);
        tarjeta.appendChild(botones);
    }
    return tarjeta;
}

export function crearListaTarjetas(tarjetas, { vacio = 'No hay datos.' } = {}) {
    const lista = el('div', 'lista-tarjetas');
    if (!tarjetas.length) {
        lista.appendChild(el('p', 'vacio', vacio));
        return lista;
    }
    lista.append(...tarjetas);
    return lista;
}
