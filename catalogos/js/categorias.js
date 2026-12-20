// catalogos/js/categorias.js
import { crearCatalogo } from './lista-formulario.js';
import * as api from './api.js';

export function iniciarCategorias(raiz) {
    return crearCatalogo({
        raiz,
        nombre: 'categoría',
        columnas: [
            { titulo: 'Categoría', celda: (c) => c.nombre }
        ],
        campos: [
            { nombre: 'nombre', etiqueta: 'Nombre', tipo: 'texto', maximo: 60 },
            { nombre: 'activo', etiqueta: 'Activa', tipo: 'casilla' }
        ],
        cargar: api.listarCategorias,
        // La vida util y el aviso de vencimiento ya no se editan aqui (viven en cada producto),
        // pero se conservan los valores que la categoria ya tenia guardados.
        guardar: (v, fila) => api.guardarCategoria({
            vida_util_dias: fila ? fila.vida_util_dias : null,
            dias_aviso_vencimiento: fila ? fila.dias_aviso_vencimiento : null,
            id: fila ? fila.id : null,
            ...v
        })
    });
}
