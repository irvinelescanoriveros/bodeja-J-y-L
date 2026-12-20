// admin/js/api.js
// ÚNICO archivo de Administración que habla con Supabase.
// Lee las tablas por tandas de 1000 filas (el máximo que entrega Supabase por consulta).
import { supabase } from '../../comun/js/supabase.js';

const TANDA = 1000;

// [tabla, texto, columnas para ordenar]
export const TABLAS = [
    ['perfil_usuario', 'Usuarios', ['id']],
    ['categoria', 'Categorías', ['id']],
    ['marca', 'Marcas', ['id']],
    ['proveedor', 'Proveedores', ['id']],
    ['producto', 'Productos', ['id']],
    ['presentacion_producto', 'Presentaciones', ['id']],
    ['producto_proveedor', 'Producto por proveedor', ['producto_id', 'proveedor_id']],
    ['compra', 'Compras', ['id']],
    ['detalle_compra', 'Detalle de compras', ['id']],
    ['compra_foto', 'Fotos de comprobantes (rutas)', ['id']],
    ['recepcion', 'Recepciones', ['id']],
    ['detalle_recepcion', 'Detalle de recepciones', ['id']],
    ['inventario', 'Inventario (lotes)', ['id']],
    ['kardex', 'Kardex', ['id']],
    ['devolucion_proveedor', 'Devoluciones', ['id']],
    ['detalle_devolucion', 'Detalle de devoluciones', ['id']],
    ['pago_compra', 'Pagos', ['id']],
    ['bitacora', 'Bitácora', ['id']]
];

export async function contarFilas(tabla) {
    const { count, error } = await supabase.from(tabla).select('*', { count: 'exact', head: true });
    if (error) throw error;
    return count || 0;
}

export async function leerTabla(tabla, orden, alAvanzar) {
    const filas = [];
    for (let desde = 0; ; desde += TANDA) {
        let consulta = supabase.from(tabla).select('*');
        for (const col of orden) consulta = consulta.order(col, { ascending: true });
        const { data, error } = await consulta.range(desde, desde + TANDA - 1);
        if (error) throw error;
        filas.push(...data);
        if (alAvanzar) alAvanzar(filas.length);
        if (data.length < TANDA) break;
    }
    return filas;
}
