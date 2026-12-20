// catalogos/js/proveedores.js
import { crearCatalogo } from './lista-formulario.js';
import * as api from './api.js';

export function iniciarProveedores(raiz) {
    return crearCatalogo({
        raiz,
        nombre: 'proveedor',
        valoresNuevo: { plazo_credito_dias: 0 },
        columnas: [
            { titulo: 'Empresa', celda: (p) => p.empresa },
            { titulo: 'RUC', celda: (p) => p.ruc || 'Sin RUC' },
            { titulo: 'Contacto', celda: (p) => [p.contacto, p.telefono].filter(Boolean).join(' · ') || '—' },
            { titulo: 'Crédito', celda: (p) => (p.plazo_credito_dias > 0 ? `${p.plazo_credito_dias} días` : 'Solo contado') }
        ],
        campos: [
            { nombre: 'empresa', etiqueta: 'Empresa o nombre', tipo: 'texto', maximo: 120 },
            { nombre: 'ruc', etiqueta: 'RUC (opcional)', tipo: 'texto', maximo: 11, ayuda: '11 dígitos. Déjalo vacío si es un proveedor informal.' },
            { nombre: 'contacto', etiqueta: 'Contacto', tipo: 'texto', maximo: 80 },
            { nombre: 'telefono', etiqueta: 'Teléfono', tipo: 'texto', maximo: 20 },
            { nombre: 'correo', etiqueta: 'Correo', tipo: 'texto', maximo: 120 },
            { nombre: 'direccion', etiqueta: 'Dirección', tipo: 'texto', maximo: 200 },
            { nombre: 'plazo_credito_dias', etiqueta: 'Plazo de crédito (días)', tipo: 'numero', minimo: 0, paso: '1',
              ayuda: '0 si solo vende al contado. Se propone al comprar a crédito.' },
            { nombre: 'activo', etiqueta: 'Activo', tipo: 'casilla' }
        ],
        cargar: api.listarProveedores,
        guardar: (v, fila) => api.guardarProveedor({ id: fila ? fila.id : null, ...v, plazo_credito_dias: v.plazo_credito_dias ?? 0 })
    });
}
