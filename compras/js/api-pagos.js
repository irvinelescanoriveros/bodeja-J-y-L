// compras/js/api-pagos.js
// Cuentas por pagar: compras a crédito y sus pagos. Habla con Supabase solo desde aquí.
import { supabase } from '../../comun/js/supabase.js';

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

// filtros = { proveedorId, vista: 'pendientes' | 'vencidas' | 'todas' }
export async function listarCuentas({ proveedorId, vista = 'pendientes' } = {}) {
    let consulta = supabase
        .from('vista_compra')
        .select('id, fecha_compra, proveedor_id, proveedor, tipo_comprobante, nro_comprobante, total, pagado, saldo, estado_pago, fecha_limite_pago, deuda_vencida')
        .eq('condicion_pago', 'credito')
        .neq('estado', 'anulada');
    if (proveedorId) consulta = consulta.eq('proveedor_id', proveedorId);
    if (vista === 'vencidas') consulta = consulta.eq('deuda_vencida', true);
    else if (vista === 'pendientes') consulta = consulta.in('estado_pago', ['pendiente', 'parcial']);
    return resultado(await consulta
        .order('fecha_limite_pago', { ascending: true })
        .order('id', { ascending: true }));
}

export async function listarProveedores() {
    return resultado(await supabase.from('proveedor').select('id, empresa').order('empresa'));
}

export async function listarPagos(compraId) {
    return resultado(await supabase.from('pago_compra').select('*').eq('compra_id', compraId).order('id'));
}

export async function registrarPago({ compraId, fecha, monto, medio, observacion }) {
    return resultado(await supabase.rpc('registrar_pago', {
        p_compra_id: compraId, p_fecha: fecha, p_monto: monto, p_medio: medio, p_observacion: observacion
    }));
}

export async function anularPago(pagoId, motivo) {
    return resultado(await supabase.rpc('anular_pago', { p_pago_id: pagoId, p_motivo: motivo }));
}
