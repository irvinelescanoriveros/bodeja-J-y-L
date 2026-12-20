// compras/js/api.js
// ÚNICO archivo de Compras que habla con Supabase.
// Las pantallas llaman a estas funciones; si algo cambia en la base de datos,
// se corrige aqui y las pantallas no se tocan.
import { supabase } from '../../comun/js/supabase.js';

const BUCKET_COMPROBANTES = 'comprobantes';

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

export async function listarProveedores() {
    return resultado(await supabase
        .from('proveedor')
        .select('id, empresa, ruc, plazo_credito_dias')
        .eq('activo', true)
        .order('empresa'));
}

// Productos activos con sus presentaciones (caja, saco...). Se traen todas las columnas
// porque para cambiar el precio hay que reenviar el producto completo.
export async function listarProductos() {
    const productos = resultado(await supabase
        .from('producto')
        .select('*, presentacion_producto(id, nombre, unidades_base, activo)')
        .eq('activo', true)
        .order('nombre'));

    return productos.map((p) => ({
        ...p,
        presentaciones: (p.presentacion_producto || []).filter((x) => x.activo)
    }));
}

export async function ultimaCompraProducto(productoId) {
    const filas = resultado(await supabase.rpc('ultima_compra_producto', { p_producto_id: productoId }));
    return (filas && filas[0]) || null;
}

// datos = { proveedorId, fecha, tipo, nro, descuento, isc, igv, percepcion, total,
//           condicion, plazo, observacion, items }
export async function registrarCompra(datos) {
    const id = resultado(await supabase.rpc('registrar_compra', {
        p_proveedor_id: datos.proveedorId,
        p_fecha: datos.fecha,
        p_tipo_comprobante: datos.tipo,
        p_nro_comprobante: datos.nro,
        p_descuento: datos.descuento,
        p_isc: datos.isc,
        p_igv: datos.igv,
        p_percepcion: datos.percepcion,
        p_total: datos.total,
        p_condicion_pago: datos.condicion,
        p_plazo_credito_dias: datos.plazo,
        p_observacion: datos.observacion,
        p_items: datos.items
    }));

    return Number(id);
}

// Sube el archivo al almacen privado y lo registra en la compra.
export async function subirFotoComprobante(compraId, blob, nombreArchivo) {
    const ruta = `${compraId}/${nombreArchivo}`;

    const { error: errorSubida } = await supabase.storage
        .from(BUCKET_COMPROBANTES)
        .upload(ruta, blob, { contentType: 'image/jpeg', upsert: false });

    if (errorSubida) throw errorSubida;

    const { error } = await supabase.rpc('agregar_foto_compra', {
        p_compra_id: compraId,
        p_ruta: ruta
    });

    if (error) {
        await supabase.storage.from(BUCKET_COMPROBANTES).remove([ruta]);
        throw error;
    }

    return ruta;
}

// guardar_producto reemplaza todos los campos, por eso se reenvian los actuales.
export async function cambiarPrecioVenta(producto, precioNuevo) {
    resultado(await supabase.rpc('guardar_producto', {
        p_id: producto.id,
        p_codigo: producto.codigo,
        p_nombre: producto.nombre,
        p_categoria_id: producto.categoria_id,
        p_marca_id: producto.marca_id,
        p_unidad_base: producto.unidad_base,
        p_tipo: producto.tipo,
        p_conservacion: producto.conservacion,
        p_vida_util_dias: producto.vida_util_dias,
        p_dias_aviso: producto.dias_aviso_vencimiento,
        p_stock_minimo: producto.stock_minimo,
        p_dias_cobertura: producto.dias_cobertura,
        p_precio_venta: precioNuevo,
        p_activo: producto.activo
    }));
}

// =====================================================================
// Historial y detalle de compras
// =====================================================================
export const LIMITE_HISTORIAL = 200;

// filtros = { desde, hasta, proveedorId, estado, estadoPago, texto }
export async function listarCompras(f) {
    let consulta = supabase
        .from('vista_compra')
        .select('id, fecha_compra, proveedor, tipo_comprobante, nro_comprobante, total, estado, estado_pago, deuda_vencida, usuario, fotos',
                { count: 'exact' })
        .order('fecha_compra', { ascending: false })
        .order('id', { ascending: false })
        .limit(LIMITE_HISTORIAL);

    if (f.desde) consulta = consulta.gte('fecha_compra', f.desde);
    if (f.hasta) consulta = consulta.lte('fecha_compra', f.hasta);
    if (f.proveedorId) consulta = consulta.eq('proveedor_id', f.proveedorId);
    if (f.estado) consulta = consulta.eq('estado', f.estado);
    if (f.estadoPago) consulta = consulta.eq('estado_pago', f.estadoPago);
    if (f.texto) consulta = consulta.ilike('nro_comprobante', `%${f.texto}%`);

    const { data, error, count } = await consulta;
    if (error) throw error;

    return { filas: data || [], total: count ?? (data || []).length };
}

// Todo lo de una compra en una sola llamada
export async function obtenerCompra(id) {
    const [cab, lineas, recepciones, pagos, fotos, perfiles] = await Promise.all([
        supabase.from('vista_compra').select('*').eq('id', id).maybeSingle(),
        supabase.from('vista_detalle_compra').select('*').eq('compra_id', id).order('id'),
        supabase.from('recepcion').select('*, detalle_recepcion(*)').eq('compra_id', id).order('id'),
        supabase.from('pago_compra').select('*').eq('compra_id', id).order('id'),
        supabase.from('compra_foto').select('id, ruta').eq('compra_id', id).order('id'),
        supabase.from('perfil_usuario').select('id, nombre')
    ]);

    for (const r of [cab, lineas, recepciones, pagos, fotos, perfiles]) {
        if (r.error) throw r.error;
    }

    if (!cab.data) return null;

    const nombres = Object.fromEntries((perfiles.data || []).map((p) => [p.id, p.nombre]));

    return {
        compra: cab.data,
        lineas: lineas.data || [],
        recepciones: (recepciones.data || []).map((r) => ({
            ...r,
            usuario: nombres[r.usuario_id] || '—'
        })),
        pagos: pagos.data || [],
        fotos: fotos.data || []
    };
}

// Direcciones temporales (10 min) para ver las fotos del bucket privado
export async function urlsDeFotos(rutas) {
    if (!rutas.length) return [];

    const { data, error } = await supabase.storage
        .from(BUCKET_COMPROBANTES)
        .createSignedUrls(rutas, 600);

    if (error) throw error;

    return data.filter((x) => x.signedUrl);
}

export async function anularCompra(compraId, motivo) {
    resultado(await supabase.rpc('anular_compra', {
        p_compra_id: compraId,
        p_motivo: motivo
    }));
}

export async function revertirRecepcion(recepcionId, motivo) {
    resultado(await supabase.rpc('revertir_recepcion', {
        p_recepcion_id: recepcionId,
        p_motivo: motivo
    }));
}