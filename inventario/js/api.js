
// inventario/js/api.js
// ÚNICO archivo de Inventario que habla con Supabase.
import { supabase } from '../../comun/js/supabase.js';

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

// Compras que todavia esperan mercaderia (registradas o recibidas parcialmente)
export async function listarComprasPorRecibir() {
    return resultado(await supabase
        .from('vista_compra')
        .select('id, fecha_compra, proveedor, tipo_comprobante, nro_comprobante, total, estado')
        .in('estado', ['registrada', 'parcial'])
        .order('fecha_compra', { ascending: true })
        .order('id', { ascending: true }));
}

export async function lineasDeCompra(compraId) {
    return resultado(await supabase
        .from('vista_detalle_compra')
        .select('*')
        .eq('compra_id', compraId)
        .order('id'));
}

// items = [{ detalle_compra_id, cantidad_recibida, cantidad_defectuosa, estante, fecha_vencimiento }]
export async function confirmarRecepcion(compraId, observacion, items) {
    return Number(resultado(await supabase.rpc('confirmar_recepcion', {
        p_compra_id: compraId,
        p_observacion: observacion,
        p_items: items
    })));
}

export async function cerrarRecepcion(compraId, observacion) {
    resultado(await supabase.rpc('cerrar_recepcion', { p_compra_id: compraId, p_observacion: observacion }));
}

// =====================================================================
// Stock, lotes y Kardex
// =====================================================================
export const LIMITE_KARDEX = 300;

export async function listarStockProductos() {
    const filas = resultado(await supabase
        .from('vista_stock_producto')
        .select('*')
        .order('producto'));
    // La categoria y la marca solo se usan para que la busqueda encuentre "gaseosa" o "Backus".
    const etiquetas = resultado(await supabase
        .from('producto')
        .select('id, categoria(nombre), marca(nombre)'));
    const porId = new Map(etiquetas.map((e) => [e.id, e]));
    return filas.map((f) => {
        const e = porId.get(f.producto_id);
        return { ...f, categoria: e && e.categoria ? e.categoria.nombre : '', marca: e && e.marca ? e.marca.nombre : '' };
    });
}

export async function listarLotes(productoId) {
    return resultado(await supabase
        .from('vista_inventario')
        .select('*')
        .eq('producto_id', productoId)
        .order('fecha_vencimiento')
        .order('id'));
}

export async function registrarSalida(inventarioId, cantidad, motivo, observacion) {
    resultado(await supabase.rpc('registrar_salida_manual', {
        p_inventario_id: inventarioId, p_cantidad: cantidad, p_motivo: motivo, p_observacion: observacion
    }));
}

export async function ajustarStock(inventarioId, nuevoStock, observacion) {
    resultado(await supabase.rpc('ajustar_stock', {
        p_inventario_id: inventarioId, p_nuevo_stock: nuevoStock, p_observacion: observacion
    }));
}

export async function darBajaLote(inventarioId, observacion) {
    resultado(await supabase.rpc('dar_baja_lote', { p_inventario_id: inventarioId, p_observacion: observacion }));
}

export async function actualizarEstante(inventarioId, estante) {
    resultado(await supabase.rpc('actualizar_estante', { p_inventario_id: inventarioId, p_estante: estante }));
}

export async function listarProductosSimple() {
    return resultado(await supabase.from('producto').select('id, codigo, nombre').order('nombre'));
}

// filtros = { productoId, motivo, desde, hasta }  (desde/hasta en hora de Lima, AAAA-MM-DD)
export async function listarKardex(f) {
    let consulta = supabase
        .from('kardex')
        .select('id, fecha, movimiento, motivo, cantidad, cantidad_defectuosa, stock_despues, defectuoso_despues, costo_unitario, usuario_id, observacion, tipo_referencia, id_referencia, producto(codigo, nombre, unidad_base), inventario(lote)',
                { count: 'exact' })
        .order('fecha', { ascending: false })
        .order('id', { ascending: false })
        .limit(LIMITE_KARDEX);

    if (f.productoId) consulta = consulta.eq('producto_id', f.productoId);
    if (f.motivo) consulta = consulta.eq('motivo', f.motivo);
    // las fechas son de Lima (UTC-5): el dia empieza a las 05:00 UTC
    if (f.desde) consulta = consulta.gte('fecha', `${f.desde}T00:00:00-05:00`);
    if (f.hasta) consulta = consulta.lt('fecha', siguienteDia(f.hasta));

    const { data, error, count } = await consulta;
    if (error) throw error;

    const perfiles = resultado(await supabase.from('perfil_usuario').select('id, nombre'));
    const nombres = Object.fromEntries(perfiles.map((p) => [p.id, p.nombre]));
    return {
        total: count ?? (data || []).length,
        filas: (data || []).map((k) => ({ ...k, usuario: nombres[k.usuario_id] || '—' }))
    };
}

function siguienteDia(texto) {
    const [a, m, d] = texto.split('-').map(Number);
    const f = new Date(Date.UTC(a, m - 1, d + 1));
    return `${f.toISOString().slice(0, 10)}T00:00:00-05:00`;
}

// =====================================================================
// Alertas y reposicion
// =====================================================================
export async function listarAlertasVencimiento() {
    return resultado(await supabase
        .from('vista_alertas_vencimiento')
        .select('*')
        .order('fecha_vencimiento')
        .order('producto'));
}

export async function listarReposicion() {
    return resultado(await supabase
        .from('vista_reposicion')
        .select('*')
        .order('producto'));
}
