// catalogos/js/categorias.js
import { crearCatalogo } from './lista-formulario.js';
import * as api from './api.js';

const dias = (n) => (n === null || n === undefined ? '—' : `${n} días`);

export function iniciarCategorias(raiz) {
    return crearCatalogo({
        raiz,
        nombre: 'categoría',
        columnas: [
            { titulo: 'Categoría', celda: (c) => c.nombre },
            { titulo: 'Vida útil sugerida', celda: (c) => dias(c.vida_util_dias) },
            { titulo: 'Avisar vencimiento antes de', celda: (c) => dias(c.dias_aviso_vencimiento) }
        ],
        campos: [
            { nombre: 'nombre', etiqueta: 'Nombre', tipo: 'texto', maximo: 60 },
            { nombre: 'vida_util_dias', etiqueta: 'Vida útil sugerida (días)', tipo: 'numero', minimo: 1, paso: '1',
              ayuda: 'Se propone al crear un producto de esta categoría. Cada producto puede cambiarla.' },
            { nombre: 'dias_aviso_vencimiento', etiqueta: 'Avisar vencimiento (días antes)', tipo: 'numero', minimo: 0, paso: '1',
              ayuda: 'Si el producto no define el suyo, se usa este. Si tampoco, se avisa 7 días antes.' },
            { nombre: 'activo', etiqueta: 'Activa', tipo: 'casilla' }
        ],
        cargar: api.listarCategorias,
        guardar: (v, fila) => api.guardarCategoria({ id: fila ? fila.id : null, ...v })
    });
}
