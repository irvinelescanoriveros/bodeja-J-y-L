
// compras/js/api-devoluciones.js
// Devoluciones y reclamos a proveedores. Habla con Supabase solo desde aquí.
import { supabase } from '../../comun/js/supabase.js';

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

export const LIMITE_COMPRAS = 150;

export async function listarProveedores() {
    return resultado(await supabase.from('proveedor').select('id, empresa').order('empresa'));
}

// filtros = { proveedorId, resolucion }
export async function listarDevoluciones({ proveedorId, resolucion } = {}) {
    let consulta = supabase
        .from('vista_devolucion')
        .select('id, fecha, compra_id, nro_comprobante, proveedor_id, proveedor, motivo, resolucion, observacion, lineas');
    if (proveedorId) consulta = consulta.eq('proveedor_id', proveedorId);
    if (resolucion) consulta = consulta.eq('resolucion', resolucion);
    return resultado(await consulta.order('id', { ascending: false }).limit(200));
}

// Las compras mas recientes que no estan anuladas
export async function listarComprasDevolvibles() {
    return resultado(await supabase
        .from('vista_compra')
        .select('id, fecha_compra, proveedor, tipo_comprobante, nro_comprobante, estado')
        .neq('estado', 'anulada')
        .order('id', { ascending: false })
        .limit(LIMITE_COMPRAS));
}

// Lineas de la compra con lo recibido, lo pendiente y lo que hay en el lote (stock y defectuosos)
export async function lineasDeCompra(compraId) {
    const lineas = resultado(await supabase.from('vista_detalle_compra')
        .select('id, producto, codigo, unidad_base, presentacion_nombre, cantidad_base, recibido, pendiente')
        .eq('compra_id', compraId).order('id'));
    if (lineas.length === 0) return [];
    const lotes = resultado(await supabase.from('inventario')
        .select('detalle_compra_id, lote, stock, stock_defectuoso')
        .in('detalle_compra_id', lineas.map((l) => l.id)));
    const porLinea = new Map(lotes.map((i) => [i.detalle_compra_id, i]));
    return lineas.map((l) => ({ ...l, lote: porLinea.get(l.id) || null }));
}

export async function registrarDevolucion({ compraId, motivo, resolucion, observacion, items }) {
    return resultado(await supabase.rpc('registrar_devolucion', {
        p_compra_id: compraId, p_motivo: motivo, p_resolucion: resolucion, p_observacion: observacion, p_items: items
    }));
}

export async function resolverDevolucion(id, resolucion) {
    return resultado(await supabase.rpc('resolver_devolucion', { p_devolucion_id: id, p_resolucion: resolucion }));
}
