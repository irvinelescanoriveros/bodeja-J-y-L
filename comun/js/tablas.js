
// comun/js/tablas.js
// Arma tablas sin usar innerHTML (todo se escribe con textContent).
//
// columnas = [{ titulo: 'Fecha', num: false, celda: (fila) => 'texto' | Nodo }]
export function crearTabla(columnas, filas, { vacio = 'No hay datos.' } = {}) {
    const contenedor = document.createElement('div');
    contenedor.className = 'tabla-contenedor';

    if (!filas || filas.length === 0) {
        const p = document.createElement('p');
        p.className = 'vacio';
        p.textContent = vacio;
        contenedor.appendChild(p);
        return contenedor;
    }

    const tabla = document.createElement('table');
    tabla.className = 'tabla';

    const cabecera = tabla.createTHead().insertRow();
    for (const c of columnas) {
        const th = document.createElement('th');
        th.textContent = c.titulo;
        if (c.num) th.className = 'num';
        cabecera.appendChild(th);
    }

    const cuerpo = tabla.createTBody();
    for (const fila of filas) {
        const tr = cuerpo.insertRow();
        for (const c of columnas) {
            const td = tr.insertCell();
            if (c.num) td.className = 'num';
            const valor = c.celda(fila);
            if (valor instanceof Node) td.appendChild(valor);
            else td.textContent = valor === null || valor === undefined ? '' : String(valor);
        }
    }
    contenedor.appendChild(tabla);
    return contenedor;
}

