
// inventario/js/api-inicial.js
// ÚNICO archivo de Inventario inicial que habla con Supabase.
import { supabase } from '../../comun/js/supabase.js';
import { BUCKET_FOTOS, claveFotoProducto } from '../../comun/js/imagenes.js';

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

// ---- listas para los desplegables (solo activos)
export async function listarCategorias() {
    return resultado(await supabase.from('categoria').select('id, nombre').eq('activo', true).order('nombre'));
}
export async function listarMarcas() {
    return resultado(await supabase.from('marca').select('id, nombre').eq('activo', true).order('nombre'));
}
export async function listarProveedores() {
    const filas = resultado(await supabase.from('proveedor').select('id, empresa').eq('activo', true).order('empresa'));
    return filas.filter((p) => String(p.empresa).toLowerCase() !== 'stock inicial');   // proveedor interno
}

// ---- crear al vuelo (solo con el nombre; el resto se completa en Catalogos)
export async function crearCategoria(nombre) {
    return Number(resultado(await supabase.rpc('guardar_categoria', {
        p_id: null, p_nombre: nombre, p_vida_util_dias: null, p_dias_aviso: null, p_activo: true
    })));
}
export async function crearMarca(nombre) {
    return Number(resultado(await supabase.rpc('guardar_marca', { p_id: null, p_nombre: nombre, p_activo: true })));
}
export async function crearProveedor(empresa) {
    return Number(resultado(await supabase.rpc('guardar_proveedor', {
        p_id: null, p_empresa: empresa, p_ruc: null, p_contacto: null, p_telefono: null,
        p_correo: null, p_direccion: null, p_plazo_credito_dias: 0, p_activo: true
    })));
}

// ---- producto por codigo (sin distinguir mayusculas; % y _ se buscan tal cual)
export async function buscarProducto(codigo) {
    const patron = String(codigo).replace(/[\\%_]/g, (c) => `\\${c}`);
    return resultado(await supabase
        .from('producto')
        .select('id, codigo, nombre, categoria_id, marca_id, unidad_base, conservacion, vida_util_dias, stock_minimo, precio_venta, activo')
        .ilike('codigo', patron)
        .limit(1)
        .maybeSingle());
}

// Stock actual del producto (null si no tiene movimientos)
export async function stockDeProducto(productoId) {
    return resultado(await supabase
        .from('vista_stock_producto')
        .select('stock, lotes_con_stock')
        .eq('producto_id', productoId)
        .maybeSingle());
}

// Guarda el producto y, si hay cantidad, su stock inicial. Devuelve { producto_id, inventario_id, lote }
export async function cargarProductoInicial(d) {
    return resultado(await supabase.rpc('cargar_producto_inicial', {
        p_producto_id: d.producto_id,
        p_codigo: d.codigo,
        p_nombre: d.nombre,
        p_categoria_id: d.categoria_id,
        p_marca_id: d.marca_id,
        p_unidad_base: d.unidad_base,
        p_conservacion: d.conservacion,
        p_vida_util_dias: d.vida_util_dias,
        p_stock_minimo: d.stock_minimo,
        p_precio_venta: d.precio_venta,
        p_proveedor_id: d.proveedor_id,
        p_cantidad: d.cantidad,
        p_costo: d.costo,
        p_fecha_vencimiento: d.fecha_vencimiento,
        p_estante: d.estante
    }));
}

// Sube la foto normal y la miniatura (si ya existían, las reemplaza)
export async function subirFotoProducto(codigo, normal, miniatura) {
    const cubo = supabase.storage.from(BUCKET_FOTOS);
    const opciones = { contentType: 'image/jpeg', upsert: true, cacheControl: '3600' };
    const a = await cubo.upload(claveFotoProducto(codigo, false), normal, opciones);
    if (a.error) throw a.error;
    const b = await cubo.upload(claveFotoProducto(codigo, true), miniatura, opciones);
    if (b.error) throw b.error;
}

// Lotes cargados con Inventario inicial desde una fecha, sin los anulados.
export async function lotesCargados(desde) {
    return resultado(await supabase
        .from('vista_lote_inicial')
        .select('inventario_id, codigo, producto, unidad_base, lote, stock, costo_unitario_base, fecha_vencimiento, estante, fecha_recepcion, editable')
        .eq('anulado', false)
        .gte('fecha_recepcion', `${desde}T00:00:00-05:00`)
        .order('recepcion_id', { ascending: false })
        .limit(80));
}

// Cambia cantidad, costo, vencimiento y estante de un lote cargado por Inventario inicial
export async function corregirLote(inventarioId, d) {
    resultado(await supabase.rpc('corregir_lote_inicial', {
        p_inventario_id: inventarioId,
        p_cantidad: d.cantidad,
        p_costo: d.costo,
        p_fecha_vencimiento: d.fecha_vencimiento,
        p_estante: d.estante
    }));
}

// Quita por completo un lote cargado por Inventario inicial
export async function anularLote(inventarioId, motivo) {
    resultado(await supabase.rpc('anular_lote_inicial', { p_inventario_id: inventarioId, p_motivo: motivo }));
}

// Catálogo para entender lo que se dicta: productos activos con su categoría y marca.
export async function listarProductosDictado() {
    return resultado(await supabase
        .from('producto')
        .select('id, codigo, nombre, unidad_base, categoria(nombre), marca(nombre)')
        .eq('activo', true)
        .order('nombre'));
}
