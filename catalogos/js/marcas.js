// catalogos/js/marcas.js
import { crearCatalogo } from './lista-formulario.js';
import * as api from './api.js';

export function iniciarMarcas(raiz) {
    return crearCatalogo({
        raiz,
        nombre: 'marca',
        columnas: [{ titulo: 'Marca', celda: (m) => m.nombre }],
        campos: [
            { nombre: 'nombre', etiqueta: 'Nombre', tipo: 'texto', maximo: 60 },
            { nombre: 'activo', etiqueta: 'Activa', tipo: 'casilla' }
        ],
        cargar: api.listarMarcas,
        guardar: (v, fila) => api.guardarMarca({ id: fila ? fila.id : null, ...v })
    });
}
