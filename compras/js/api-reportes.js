// compras/js/api-reportes.js
// Reportes de Compras. Habla con Supabase solo desde aquí.
import { supabase } from '../../comun/js/supabase.js';

const TANDA = 1000;
const GRUPO_IDS = 100;

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

// Compras no anuladas entre dos fechas (yyyy-mm-dd); lee por tandas por si son muchas
export async function listarComprasRango({ desde, hasta }) {
    const filas = [];
    for (let i = 0; ; i += TANDA) {
        let consulta = supabase
            .from('vista_compra')
            .select('id, fecha_compra, proveedor_id, proveedor, total, saldo, estado, deuda_vencida')
            .neq('estado', 'anulada');
        if (desde) consulta = consulta.gte('fecha_compra', desde);
        if (hasta) consulta = consulta.lte('fecha_compra', hasta);
        const data = resultado(await consulta.order('id').range(i, i + TANDA - 1));
        filas.push(...data);
        if (data.length < TANDA) break;
    }
    return filas;
}

// Lineas de varias compras (de a 100 compras por consulta para no armar una URL gigante)
export async function lineasDeCompras(ids) {
    const lineas = [];
    for (let i = 0; i < ids.length; i += GRUPO_IDS) {
        const grupo = ids.slice(i, i + GRUPO_IDS);
        lineas.push(...resultado(await supabase
            .from('vista_detalle_compra')
            .select('compra_id, producto_id, codigo, producto, unidad_base, cantidad_base, costo_unitario_base')
            .in('compra_id', grupo)));
    }
    return lineas;
}

export async function listarProductosSimple() {
    return resultado(await supabase.from('producto').select('id, codigo, nombre').order('nombre'));
}

export const LIMITE_PRECIOS = 500;

export async function historialPrecios({ productoId, desde, hasta }) {
    let consulta = supabase
        .from('vista_historial_precios')
        .select('producto_id, codigo, producto, compra_id, fecha_compra, proveedor, presentacion_nombre, precio_presentacion, costo_unitario_base, costo_anterior, variacion_pct', { count: 'exact' });
    if (productoId) consulta = consulta.eq('producto_id', productoId);
    if (desde) consulta = consulta.gte('fecha_compra', desde);
    if (hasta) consulta = consulta.lte('fecha_compra', hasta);
    const { data, error, count } = await consulta
        .order('fecha_compra', { ascending: false })
        .order('compra_id', { ascending: false })
        .limit(LIMITE_PRECIOS);
    if (error) throw error;
    return { filas: data, total: count ?? data.length };
}
